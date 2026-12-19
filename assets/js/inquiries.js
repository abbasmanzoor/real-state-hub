/* =========================================================
   Inquiries management controller (Day 9 Hardened)
   - Admin: all + assign + delete
   - Agent: only assigned + status/notes
   - Customer: read-only own cards
   ========================================================= */

import {
  requireRole, initShell, statCard, tableRow, renderTablePagination,
} from './dashboard.js';
import { getAll, getByIndex, update, remove } from './database.js';
import {
  hydrateIcons, showToast, escapeHtml, formatDate,
} from './ui.js';
import {
  INQUIRY_STATUSES, INQUIRY_LABEL, notifyUser,
  buildLookupMaps, propertyThumb, statusPillHtml,
} from './bookings-common.js';
import { formatPKR } from './properties.js';
import { sanitizeMultiline, canModifyRecord } from './security.js';

const PAGE_SIZE = 8;

let session = null;
let roleMode = 'admin';
let allInquiries = [];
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
    showToast('Could not load inquiries.', 'error');
  }
}

function ensurePaginationContainer() {
  if (document.getElementById('inquiriesPagination')) return;
  const wrap = document.querySelector('#inquiriesTable')?.closest('.table-wrap');
  if (!wrap) return;
  const div = document.createElement('div');
  div.id = 'inquiriesPagination';
  wrap.after(div);
}

async function loadData() {
  const maps = await buildLookupMaps();
  userMap = maps.userMap;
  propertyMap = maps.propertyMap;
  agents = maps.agents;

  const list = await getAll('inquiries');

  if (roleMode === 'agent') {
    allInquiries = list.filter((i) => Number(i.agentId) === Number(session.id));
  } else if (roleMode === 'customer') {
    allInquiries = list.filter((i) => Number(i.customerId) === Number(session.id));
  } else {
    allInquiries = list;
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

  const total = allInquiries.length;
  const open = allInquiries.filter((i) => (i.status || 'new') !== 'closed').length;
  const interested = allInquiries.filter((i) => i.status === 'interested').length;
  const closed = allInquiries.filter((i) => i.status === 'closed').length;

  grid.innerHTML = [
    statCard('mail', total, roleMode === 'agent' ? 'Assigned inquiries' : 'Total inquiries'),
    statCard('spark', open, 'Open'),
    statCard('star', interested, 'Interested'),
    statCard('check', closed, 'Closed'),
  ].join('');
  hydrateIcons(grid);
}

function bindToolbar() {
  ['inqSearch', 'statusFilter', 'agentFilter'].forEach((id) => {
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

/* ---------- Customer read-only cards ---------- */

function renderCustomerCards() {
  const wrap = document.getElementById('inquiryList');
  const empty = document.getElementById('emptyState');
  if (!wrap) return;

  const query = (document.getElementById('inqSearch')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('statusFilter')?.value || '';

  const filtered = allInquiries
    .filter((i) => {
      if (statusFilter && (i.status || 'new') !== statusFilter) return false;
      if (query) {
        const prop = propertyMap.get(i.propertyId);
        const hay = `${i.message} ${i.name} ${prop?.title || ''} ${prop?.city || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  if (!filtered.length) {
    wrap.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;

  wrap.innerHTML = filtered.map((inq) => {
    const prop = propertyMap.get(inq.propertyId);
    const agent = inq.agentId ? userMap.get(inq.agentId) : null;
    const status = inq.status || 'new';

    return `
    <article class="booking-card">
      <div class="booking-card-head">
        <div>
          <h3 class="booking-card-title">${prop ? escapeHtml(prop.title) : 'Property #' + inq.propertyId}</h3>
          <p class="booking-card-sub">${prop ? `${escapeHtml(prop.area)}, ${escapeHtml(prop.city)} · ${formatPKR(prop.price)}` : 'Listing removed'}</p>
        </div>
        ${statusPillHtml(status, 'inquiry')}
      </div>

      <div class="booking-card-body">
        <p class="booking-card-sub"><strong>Message:</strong></p>
        <div class="inq-message">${escapeHtml(inq.message || '')}</div>
        ${inq.notes ? `<p class="booking-card-sub"><strong>Agent note:</strong></p><div class="notes-box">${escapeHtml(inq.notes)}</div>` : ''}
      </div>

      <div class="booking-card-foot">
        <span>${agent ? `Agent: ${escapeHtml(agent.name)}` : 'Agent: Unassigned'} · ${formatDate(inq.createdAt)}</span>
        ${prop ? `<a class="btn btn-outline btn-sm" href="../property-details.html?id=${prop.id}">View property</a>` : ''}
      </div>
    </article>`;
  }).join('');

  hydrateIcons(wrap);
}

/* ---------- Admin / Agent table ---------- */

function renderStaffTable() {
  const tbody = document.querySelector('#inquiriesTable tbody');
  if (!tbody) return;

  const query = (document.getElementById('inqSearch')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('statusFilter')?.value || '';
  const agentFilter = document.getElementById('agentFilter')?.value || '';

  const filtered = allInquiries
    .filter((i) => {
      if (statusFilter && (i.status || 'new') !== statusFilter) return false;
      if (roleMode === 'admin' && agentFilter) {
        if (agentFilter === 'unassigned' && i.agentId) return false;
        if (agentFilter !== 'unassigned' && Number(i.agentId) !== Number(agentFilter)) return false;
      }
      if (query) {
        const prop = propertyMap.get(i.propertyId);
        const hay = `${i.name} ${i.email} ${i.phone} ${i.message} ${prop?.title || ''} ${prop?.city || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const colCount = roleMode === 'admin' ? 6 : 5;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="${colCount}"><span class="cell-sub">No inquiries found.</span></td></tr>`;
  } else {
    tbody.innerHTML = pageItems.map((inq) => {
      const prop = propertyMap.get(inq.propertyId);
      const cover = propertyThumb(prop);
      const status = inq.status || 'new';
      const canEdit = roleMode === 'admin' || canModifyRecord(inq, session, 'agentId', { allowAdmin: false });

      const statusSelect = `
        <select class="status-select" data-action="status" data-id="${inq.id}" ${canEdit ? '' : 'disabled'}>
          ${INQUIRY_STATUSES.map((s) =>
            `<option value="${s}" ${status === s ? 'selected' : ''}>${INQUIRY_LABEL[s]}</option>`
          ).join('')}
        </select>`;

      let agentCell = '';
      if (roleMode === 'admin') {
        const options = ['<option value="">Unassigned</option>']
          .concat(agents.map((a) =>
            `<option value="${a.id}" ${Number(inq.agentId) === Number(a.id) ? 'selected' : ''}>${escapeHtml(a.name)}</option>`
          )).join('');
        agentCell = `
          <select class="assign-select" data-action="assign" data-id="${inq.id}">
            ${options}
          </select>`;
      }

      return tableRow([
        `<div class="user-cell">
           <div>
             <strong>${escapeHtml(inq.name || 'Customer')}</strong>
             <span>${escapeHtml(inq.email || '')}${inq.phone ? ' · ' + escapeHtml(inq.phone) : ''}</span>
           </div>
         </div>`,
        `<div class="prop-cell">
           <img class="prop-thumb" src="${escapeHtml(cover)}" alt="" loading="lazy">
           <div>
             <strong>${prop ? escapeHtml(prop.title) : 'Property #' + inq.propertyId}</strong>
             <span>${prop ? `${escapeHtml(prop.area)}, ${escapeHtml(prop.city)}` : 'Removed'}</span>
           </div>
         </div>`,
        statusSelect,
        ...(roleMode === 'admin' ? [agentCell] : []),
        `<span class="cell-sub">${formatDate(inq.createdAt)}</span>`,
        `<div class="row-actions">
           <button class="btn-icon-sm" type="button" title="View / Notes" data-action="view" data-id="${inq.id}">
             <span data-icon="eye"></span>
           </button>
           ${roleMode === 'admin' ? `
           <button class="btn-icon-sm btn-icon-sm--danger" type="button" title="Delete" data-action="delete" data-id="${inq.id}">
             <span data-icon="trash"></span>
           </button>` : ''}
         </div>`,
      ]);
    }).join('');
  }

  hydrateIcons(tbody);
  bindRowActions();

  renderTablePagination({
    containerId: 'inquiriesPagination',
    totalItems: filtered.length,
    page: currentPage,
    pageSize: PAGE_SIZE,
    label: 'inquiries',
    onPage: (p) => { currentPage = p; renderStaffTable(); },
  });
}

function bindRowActions() {
  const tbody = document.querySelector('#inquiriesTable tbody');
  if (!tbody) return;

  tbody.querySelectorAll('[data-action="status"]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const id = Number(sel.dataset.id);
      const rec = allInquiries.find((i) => i.id === id);
      if (!rec) return;

      if (roleMode !== 'admin' && !canModifyRecord(rec, session, 'agentId', { allowAdmin: false })) {
        showToast('You can only update inquiries assigned to you.', 'error');
        return;
      }

      const old = rec.status;
      const next = sel.value;
      try {
        await update('inquiries', id, { status: next, updatedAt: Date.now() });
        rec.status = next;
        if (rec.customerId && old !== next) {
          await notifyUser(
            rec.customerId,
            'Inquiry status updated',
            `Your inquiry #${id} is now "${INQUIRY_LABEL[next] || next}".`
          );
        }
        showToast(`Status updated to ${INQUIRY_LABEL[next] || next}.`, 'success');
        renderStats();
      } catch (err) {
        console.error(err);
        showToast('Could not update status.', 'error');
      }
    });
  });

  tbody.querySelectorAll('[data-action="assign"]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      if (roleMode !== 'admin') {
        showToast('Only admin can assign inquiries.', 'error');
        return;
      }
      const id = Number(sel.dataset.id);
      const rec = allInquiries.find((i) => i.id === id);
      if (!rec) return;
      const agentId = sel.value ? Number(sel.value) : null;
      try {
        await update('inquiries', id, { agentId, updatedAt: Date.now() });
        rec.agentId = agentId;
        const agent = agentId ? userMap.get(agentId) : null;
        if (agentId) {
          await notifyUser(
            agentId,
            'Inquiry assigned',
            `Inquiry #${id} (${rec.name}) was assigned to you.`
          );
        }
        showToast(agent ? `Assigned to ${agent.name}.` : 'Inquiry unassigned.', 'success');
      } catch (err) {
        console.error(err);
        showToast('Could not assign agent.', 'error');
      }
    });
  });

  tbody.querySelectorAll('[data-action="view"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      const rec = allInquiries.find((i) => i.id === id);
      if (rec) openDetailsModal(rec);
    });
  });

  tbody.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (roleMode !== 'admin') {
        showToast('Only admin can delete inquiries.', 'error');
        return;
      }
      const id = Number(btn.dataset.id);
      if (!confirm(`Delete inquiry #${id} permanently?`)) return;
      try {
        await remove('inquiries', id);
        allInquiries = allInquiries.filter((i) => i.id !== id);
        showToast('Inquiry deleted.', 'success');
        renderStats();
        renderList();
      } catch (err) {
        console.error(err);
        showToast('Could not delete inquiry.', 'error');
      }
    });
  });
}

function bindModal() {
  const backdrop = document.getElementById('inquiryModal');
  if (!backdrop) return;

  backdrop.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });

  const form = document.getElementById('inquiryNoteForm');
  form?.addEventListener('submit', handleNoteSave);
}

function closeModal() {
  document.getElementById('inquiryModal')?.classList.remove('is-open');
}

function openDetailsModal(inq) {
  const backdrop = document.getElementById('inquiryModal');
  const form = document.getElementById('inquiryNoteForm');
  if (!backdrop || !form) return;

  const prop = propertyMap.get(inq.propertyId);
  const agent = inq.agentId ? userMap.get(inq.agentId) : null;

  form.dataset.id = String(inq.id);

  backdrop.querySelector('#imCustomer').textContent = `${inq.name || 'Customer'} · ${inq.email || ''}${inq.phone ? ' · ' + inq.phone : ''}`;
  backdrop.querySelector('#imProperty').textContent = prop ? `${prop.title} — ${prop.area}, ${prop.city}` : `Property #${inq.propertyId}`;
  backdrop.querySelector('#imAgent').textContent = agent ? agent.name : 'Unassigned';
  backdrop.querySelector('#imMessage').textContent = inq.message || '';
  backdrop.querySelector('#imStatus').value = inq.status || 'new';
  backdrop.querySelector('#imNotes').value = inq.notes || '';

  backdrop.classList.add('is-open');
  hydrateIcons(backdrop);
}

async function handleNoteSave(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const id = Number(form.dataset.id);
  const rec = allInquiries.find((i) => i.id === id);
  if (!rec) return;

  if (roleMode !== 'admin' && !canModifyRecord(rec, session, 'agentId', { allowAdmin: false })) {
    showToast('Permission denied.', 'error');
    return;
  }

  const statusVal = form.querySelector('#imStatus').value;
  const notesVal = sanitizeMultiline(form.querySelector('#imNotes').value, 1000);

  try {
    await update('inquiries', id, {
      status: statusVal,
      notes: notesVal,
      updatedAt: Date.now(),
    });

    const oldStatus = rec.status;
    rec.status = statusVal;
    rec.notes = notesVal;

    if (rec.customerId && oldStatus !== statusVal) {
      await notifyUser(
        rec.customerId,
        'Inquiry updated',
        `Your inquiry #${id} status is now "${INQUIRY_LABEL[statusVal] || statusVal}".`
      );
    }

    showToast('Inquiry updated.', 'success');
    closeModal();
    renderStats();
    renderList();
  } catch (error) {
    console.error(error);
    showToast('Could not save notes.', 'error');
  }
}