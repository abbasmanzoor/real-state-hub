/* =========================================================
   Appointments management controller (Day 9 Hardened)
   - Admin: all + assign + delete
   - Agent: only assigned visits + status
   - Customer: own cards + cancel only pending own visit
   ========================================================= */

import {
  requireRole, initShell, statCard, tableRow, renderTablePagination,
} from './dashboard.js';
import { getAll, update, remove } from './database.js';
import {
  hydrateIcons, showToast, escapeHtml, formatDate,
} from './ui.js';
import {
  APPOINTMENT_STATUSES, APPOINTMENT_LABEL, notifyUser,
  buildLookupMaps, propertyThumb, statusPillHtml, formatSlot,
} from './bookings-common.js';
import { formatPKR } from './properties.js';
import { canModifyRecord } from './security.js';

const PAGE_SIZE = 8;

let session = null;
let roleMode = 'admin';
let allAppointments = [];
let userMap = new Map();
let propertyMap = new Map();
let agents = [];
let currentPage = 1;

init();

async function init() {
  roleMode = document.body.dataset.role || 'admin';
  session = await requireRole(roleMode);
  if (!session) return;

  initShell(session);
  if (roleMode !== 'customer') ensurePaginationContainer();
  bindToolbar();
  bindModal();

  try {
    await loadData();
  } catch (error) {
    console.error(error);
    showToast('Could not load appointments.', 'error');
  }
}

function ensurePaginationContainer() {
  if (document.getElementById('appointmentsPagination')) return;
  const wrap = document.querySelector('#appointmentsTable')?.closest('.table-wrap');
  if (!wrap) return;
  const div = document.createElement('div');
  div.id = 'appointmentsPagination';
  wrap.after(div);
}

async function loadData() {
  const maps = await buildLookupMaps();
  userMap = maps.userMap;
  propertyMap = maps.propertyMap;
  agents = maps.agents;

  const list = await getAll('appointments');

  if (roleMode === 'agent') {
    allAppointments = list.filter((a) => Number(a.agentId) === Number(session.id));
  } else if (roleMode === 'customer') {
    allAppointments = list.filter((a) => Number(a.customerId) === Number(session.id));
  } else {
    allAppointments = list;
  }

  if (roleMode === 'admin') populateAgentFilter();

  renderStats();
  renderList();
}

function populateAgentFilter() {
  const select = document.getElementById('agentFilter');
  if (!select) return;
  const current = select.value;
  select.innerHTML = '<option value="">All agents</option><option value="unassigned">Unassigned</option>' +
    agents.map((a) => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
  select.value = current;
}

function renderStats() {
  const grid = document.getElementById('statGrid');
  if (!grid) return;

  const total = allAppointments.length;
  const pending = allAppointments.filter((a) => (a.status || 'pending') === 'pending').length;
  const approved = allAppointments.filter((a) => a.status === 'approved').length;
  const done = allAppointments.filter((a) => a.status === 'completed').length;

  grid.innerHTML = [
    statCard('calendar', total, roleMode === 'agent' ? 'Assigned visits' : 'Total visits'),
    statCard('clock', pending, 'Pending'),
    statCard('check', approved, 'Approved'),
    statCard('shield', done, 'Completed'),
  ].join('');
  hydrateIcons(grid);
}

function bindToolbar() {
  ['apptSearch', 'statusFilter', 'agentFilter'].forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => { currentPage = 1; renderList(); });
    el?.addEventListener('change', () => { currentPage = 1; renderList(); });
  });
}

function renderList() {
  if (roleMode === 'customer') {
    renderCustomerCards();
    return;
  }
  renderStaffTable();
}

/* ---------- Customer cards ---------- */

function renderCustomerCards() {
  const wrap = document.getElementById('appointmentList');
  const empty = document.getElementById('emptyState');
  if (!wrap) return;

  const query = (document.getElementById('apptSearch')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('statusFilter')?.value || '';

  const filtered = allAppointments
    .filter((a) => {
      if (statusFilter && (a.status || 'pending') !== statusFilter) return false;
      if (query) {
        const prop = propertyMap.get(a.propertyId);
        const hay = `${prop?.title || ''} ${prop?.city || ''} ${a.date} ${a.time} ${a.note || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));

  if (!filtered.length) {
    wrap.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;

  wrap.innerHTML = filtered.map((appt) => {
    const prop = propertyMap.get(appt.propertyId);
    const agent = appt.agentId ? userMap.get(appt.agentId) : null;
    const status = appt.status || 'pending';
    const ownPending = Number(appt.customerId) === Number(session.id) && status === 'pending';

    return `
    <article class="booking-card">
      <div class="booking-card-head">
        <div>
          <h3 class="booking-card-title">${prop ? escapeHtml(prop.title) : 'Property #' + appt.propertyId}</h3>
          <p class="booking-card-sub">${prop ? `${escapeHtml(prop.area)}, ${escapeHtml(prop.city)} · ${formatPKR(prop.price)}` : 'Listing removed'}</p>
        </div>
        ${statusPillHtml(status, 'appointment')}
      </div>

      <div class="booking-card-body">
        <div class="appt-date">
          <strong>${formatSlot(appt.date, appt.time)}</strong>
          <span><span data-icon="user"></span> Agent: ${agent ? escapeHtml(agent.name) : 'Unassigned'}</span>
        </div>
        ${appt.note ? `<div class="notes-box">${escapeHtml(appt.note)}</div>` : ''}
      </div>

      <div class="booking-card-foot">
        <span>Requested ${formatDate(appt.createdAt)}</span>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">
          ${prop ? `<a class="btn btn-outline btn-sm" href="../property-details.html?id=${prop.id}">View property</a>` : ''}
          ${ownPending ? `
          <button class="btn btn-ghost btn-sm" type="button" data-action="cancel" data-id="${appt.id}">
            Cancel request
          </button>` : ''}
        </div>
      </div>
    </article>`;
  }).join('');

  hydrateIcons(wrap);

  wrap.querySelectorAll('[data-action="cancel"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      const rec = allAppointments.find((a) => a.id === id);
      if (!rec || Number(rec.customerId) !== Number(session.id) || rec.status !== 'pending') {
        showToast('Only your pending requests can be cancelled.', 'error');
        return;
      }
      if (!confirm('Cancel this visit request?')) return;
      try {
        await remove('appointments', id);
        allAppointments = allAppointments.filter((a) => a.id !== id);
        if (rec.agentId) {
          await notifyUser(
            rec.agentId,
            'Visit request cancelled',
            `A customer cancelled visit #${id}.`
          );
        }
        showToast('Visit request cancelled.', 'success');
        renderStats();
        renderList();
      } catch (err) {
        console.error(err);
        showToast('Could not cancel request.', 'error');
      }
    });
  });
}

/* ---------- Admin / Agent table ---------- */

function renderStaffTable() {
  const tbody = document.querySelector('#appointmentsTable tbody');
  if (!tbody) return;

  const query = (document.getElementById('apptSearch')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('statusFilter')?.value || '';
  const agentFilter = document.getElementById('agentFilter')?.value || '';

  const filtered = allAppointments
    .filter((a) => {
      if (statusFilter && (a.status || 'pending') !== statusFilter) return false;
      if (roleMode === 'admin' && agentFilter) {
        if (agentFilter === 'unassigned' && a.agentId) return false;
        if (agentFilter !== 'unassigned' && Number(a.agentId) !== Number(agentFilter)) return false;
      }
      if (query) {
        const prop = propertyMap.get(a.propertyId);
        const customer = userMap.get(a.customerId);
        const hay = `${customer?.name || ''} ${customer?.email || ''} ${prop?.title || ''} ${prop?.city || ''} ${a.date} ${a.time}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));

  const colCount = roleMode === 'admin' ? 6 : 5;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="${colCount}"><span class="cell-sub">No appointments found.</span></td></tr>`;
  } else {
    tbody.innerHTML = pageItems.map((appt) => {
      const prop = propertyMap.get(appt.propertyId);
      const customer = userMap.get(appt.customerId);
      const cover = propertyThumb(prop);
      const status = appt.status || 'pending';
      const canEdit = roleMode === 'admin' || canModifyRecord(appt, session, 'agentId', { allowAdmin: false });

      const statusSelect = `
        <select class="status-select" data-action="status" data-id="${appt.id}" ${canEdit ? '' : 'disabled'}>
          ${APPOINTMENT_STATUSES.map((s) =>
            `<option value="${s}" ${status === s ? 'selected' : ''}>${APPOINTMENT_LABEL[s]}</option>`
          ).join('')}
        </select>`;

      let agentCell = '';
      if (roleMode === 'admin') {
        const options = ['<option value="">Unassigned</option>']
          .concat(agents.map((a) =>
            `<option value="${a.id}" ${Number(appt.agentId) === Number(a.id) ? 'selected' : ''}>${escapeHtml(a.name)}</option>`
          )).join('');
        agentCell = `
          <select class="assign-select" data-action="assign" data-id="${appt.id}">
            ${options}
          </select>`;
      }

      return tableRow([
        `<div class="user-cell">
           <div>
             <strong>${customer ? escapeHtml(customer.name) : (appt.name || 'Customer')}</strong>
             <span>${customer ? escapeHtml(customer.email || '') : (appt.email || '')}</span>
           </div>
         </div>`,
        `<div class="prop-cell">
           <img class="prop-thumb" src="${escapeHtml(cover)}" alt="" loading="lazy">
           <div>
             <strong>${prop ? escapeHtml(prop.title) : 'Property #' + appt.propertyId}</strong>
             <span>${prop ? `${escapeHtml(prop.area)}, ${escapeHtml(prop.city)}` : 'Removed'}</span>
           </div>
         </div>`,
        `<div class="appt-date">
           <strong>${formatSlot(appt.date, appt.time)}</strong>
           <span>Requested ${formatDate(appt.createdAt)}</span>
         </div>`,
        statusSelect,
        ...(roleMode === 'admin' ? [agentCell] : []),
        `<div class="row-actions">
           <button class="btn-icon-sm" type="button" title="View details" data-action="view" data-id="${appt.id}">
             <span data-icon="eye"></span>
           </button>
           ${roleMode === 'admin' ? `
           <button class="btn-icon-sm btn-icon-sm--danger" type="button" title="Delete" data-action="delete" data-id="${appt.id}">
             <span data-icon="trash"></span>
           </button>` : ''}
         </div>`,
      ]);
    }).join('');
  }

  hydrateIcons(tbody);
  bindRowActions();

  renderTablePagination({
    containerId: 'appointmentsPagination',
    totalItems: filtered.length,
    page: currentPage,
    pageSize: PAGE_SIZE,
    label: 'appointments',
    onPage: (p) => { currentPage = p; renderStaffTable(); },
  });
}

function bindRowActions() {
  const tbody = document.querySelector('#appointmentsTable tbody');
  if (!tbody) return;

  tbody.querySelectorAll('[data-action="status"]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const id = Number(sel.dataset.id);
      const rec = allAppointments.find((a) => a.id === id);
      if (!rec) return;

      if (roleMode !== 'admin' && !canModifyRecord(rec, session, 'agentId', { allowAdmin: false })) {
        showToast('You can only manage visits assigned to you.', 'error');
        return;
      }

      const old = rec.status;
      const next = sel.value;
      try {
        await update('appointments', id, { status: next, updatedAt: Date.now() });
        rec.status = next;
        if (rec.customerId && old !== next) {
          await notifyUser(
            rec.customerId,
            'Visit status updated',
            `Your visit request #${id} is now "${APPOINTMENT_LABEL[next] || next}".`
          );
        }
        showToast(`Appointment ${APPOINTMENT_LABEL[next] || next}.`, 'success');
        renderStats();
      } catch (err) {
        console.error(err);
        showToast('Could not update appointment status.', 'error');
      }
    });
  });

  tbody.querySelectorAll('[data-action="assign"]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      if (roleMode !== 'admin') {
        showToast('Only admin can assign visits.', 'error');
        return;
      }
      const id = Number(sel.dataset.id);
      const rec = allAppointments.find((a) => a.id === id);
      if (!rec) return;
      const agentId = sel.value ? Number(sel.value) : null;
      try {
        await update('appointments', id, { agentId, updatedAt: Date.now() });
        rec.agentId = agentId;
        if (agentId) {
          await notifyUser(
            agentId,
            'Visit assigned',
            `Visit #${id} on ${rec.date} at ${rec.time} was assigned to you.`
          );
        }
        showToast('Appointment assignment updated.', 'success');
      } catch (err) {
        console.error(err);
        showToast('Could not assign agent.', 'error');
      }
    });
  });

  tbody.querySelectorAll('[data-action="view"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      const rec = allAppointments.find((a) => a.id === id);
      if (rec) openDetailsModal(rec);
    });
  });

  tbody.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (roleMode !== 'admin') {
        showToast('Only admin can delete appointments.', 'error');
        return;
      }
      const id = Number(btn.dataset.id);
      if (!confirm(`Delete appointment #${id} permanently?`)) return;
      try {
        await remove('appointments', id);
        allAppointments = allAppointments.filter((a) => a.id !== id);
        showToast('Appointment deleted.', 'success');
        renderStats();
        renderList();
      } catch (err) {
        console.error(err);
        showToast('Could not delete appointment.', 'error');
      }
    });
  });
}

function bindModal() {
  const backdrop = document.getElementById('appointmentModal');
  if (!backdrop) return;

  backdrop.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => backdrop.classList.remove('is-open'));
  });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.classList.remove('is-open');
  });
}

function openDetailsModal(appt) {
  const backdrop = document.getElementById('appointmentModal');
  if (!backdrop) return;

  const prop = propertyMap.get(appt.propertyId);
  const customer = userMap.get(appt.customerId);
  const agent = appt.agentId ? userMap.get(appt.agentId) : null;

  backdrop.querySelector('#amCustomer').textContent = customer
    ? `${customer.name} · ${customer.email || ''} · ${customer.phone || ''}`
    : `Customer #${appt.customerId}`;
  backdrop.querySelector('#amProperty').textContent = prop
    ? `${prop.title} — ${prop.area}, ${prop.city}`
    : `Property #${appt.propertyId}`;
  backdrop.querySelector('#amSlot').textContent = formatSlot(appt.date, appt.time);
  backdrop.querySelector('#amAgent').textContent = agent ? agent.name : 'Unassigned';
  backdrop.querySelector('#amStatus').innerHTML = statusPillHtml(appt.status || 'pending', 'appointment');
  backdrop.querySelector('#amNote').textContent = appt.note || 'No additional note.';

  backdrop.classList.add('is-open');
  hydrateIcons(backdrop);
}