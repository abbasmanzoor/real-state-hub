/* =========================================================
   Property manager — admin/properties.html & agent/properties.html
   Day 9 Hardened: ownership checks + safe actions
   ========================================================= */

import {
  requireRole, initShell, statCard, tableRow, renderTablePagination,
} from './dashboard.js';
import { getAll, update, remove, getByIndex } from './database.js';
import {
  formatPKR, getAgentNameMap, deletePropertyImages,
} from './properties.js';
import { canModifyRecord } from './security.js';
import { hydrateIcons, showToast, escapeHtml } from './ui.js';

const PAGE_SIZE = 6;

let session = null;
let roleMode = 'admin';
let propertiesCache = [];
let agentMap = new Map();
let agentsList = [];
let currentPage = 1;

init();

async function init() {
  roleMode = document.body.dataset.role || 'admin';
  session = await requireRole(roleMode);
  if (!session) return;

  initShell(session);
  ensurePaginationContainer();
  bindControls();

  try {
    await loadData();
  } catch (error) {
    console.error(error);
    showToast('Could not load properties.', 'error');
  }
}

function ensurePaginationContainer() {
  if (document.getElementById('propertiesPagination')) return;
  const wrap = document.querySelector('#propertiesTable')?.closest('.table-wrap');
  if (!wrap) return;
  const div = document.createElement('div');
  div.id = 'propertiesPagination';
  wrap.after(div);
}

async function loadData() {
  const [allProps, map, users] = await Promise.all([
    getAll('properties'),
    getAgentNameMap(),
    getAll('users'),
  ]);

  agentMap = map;
  agentsList = users.filter((u) => u.role === 'agent' && u.active !== false);

  propertiesCache = roleMode === 'agent'
    ? allProps.filter((p) => Number(p.agentId) === Number(session.id))
    : allProps;

  if (roleMode === 'admin') populateAgentFilter();
  renderStats();
  renderTable();
}

function populateAgentFilter() {
  const select = document.getElementById('agentFilter');
  if (!select) return;
  const current = select.value;
  select.innerHTML = '<option value="">All agents</option>' +
    '<option value="unassigned">Unassigned</option>' +
    agentsList.map((a) => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
  select.value = current;
}

function renderStats() {
  const grid = document.getElementById('statGrid');
  if (!grid) return;

  const total = propertiesCache.length;
  const available = propertiesCache.filter((p) => (p.status || 'available') === 'available').length;
  const featured = propertiesCache.filter((p) => p.featured).length;
  const closed = propertiesCache.filter((p) => p.status === 'sold' || p.status === 'rented').length;

  grid.innerHTML = [
    statCard('building', total, roleMode === 'agent' ? 'My listings' : 'Total properties'),
    statCard('check', available, 'Available'),
    statCard('star', featured, 'Featured'),
    statCard('key', closed, 'Sold / rented'),
  ].join('');
  hydrateIcons(grid);
}

function bindControls() {
  ['propSearch', 'statusFilter', 'purposeFilter', 'agentFilter'].forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => { currentPage = 1; renderTable(); });
    el?.addEventListener('change', () => { currentPage = 1; renderTable(); });
  });
}

function renderTable() {
  const query = (document.getElementById('propSearch')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('statusFilter')?.value || '';
  const purposeFilter = document.getElementById('purposeFilter')?.value || '';
  const agentFilter = document.getElementById('agentFilter')?.value || '';

  const tbody = document.querySelector('#propertiesTable tbody');
  if (!tbody) return;

  const filtered = propertiesCache
    .filter((p) => {
      if (query) {
        const agent = agentMap.get(p.agentId);
        const hay = `${p.title} ${p.city} ${p.area} ${p.type} ${agent?.name || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (statusFilter && (p.status || 'available') !== statusFilter) return false;
      if (purposeFilter && p.purpose !== purposeFilter) return false;

      if (roleMode === 'admin' && agentFilter) {
        if (agentFilter === 'unassigned' && p.agentId) return false;
        if (agentFilter !== 'unassigned' && Number(p.agentId) !== Number(agentFilter)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  if (!filtered.length) {
    const colCount = roleMode === 'admin' ? 6 : 5;
    tbody.innerHTML = `<tr><td colspan="${colCount}"><span class="cell-sub">No properties found.</span></td></tr>`;
  } else {
    tbody.innerHTML = pageItems.map((p) => {
      const cover = (p.images && p.images[0]) || '';
      const priceText = p.purpose === 'rent'
        ? `${formatPKR(p.price)}<small>/mo</small>`
        : formatPKR(p.price);

      const status = p.status || 'available';
      const statusHtml = `
        <select class="status-select" data-action="status" data-id="${p.id}">
          <option value="available" ${status === 'available' ? 'selected' : ''}>Available</option>
          <option value="sold" ${status === 'sold' ? 'selected' : ''}>Sold</option>
          <option value="rented" ${status === 'rented' ? 'selected' : ''}>Rented</option>
        </select>`;

      let agentCellHtml = '';
      if (roleMode === 'admin') {
        const options = ['<option value="">Unassigned</option>']
          .concat(agentsList.map((a) =>
            `<option value="${a.id}" ${Number(p.agentId) === Number(a.id) ? 'selected' : ''}>${escapeHtml(a.name)}</option>`
          )).join('');
        agentCellHtml = `
          <select class="assign-select" data-action="assign" data-id="${p.id}" title="Assign agent">
            ${options}
          </select>`;
      }

      return tableRow([
        `<div class="prop-cell">
           <img class="prop-thumb" src="${escapeHtml(cover)}" alt="" loading="lazy">
           <div>
             <strong>${escapeHtml(p.title)}</strong>
             <span>${escapeHtml(p.area)}, ${escapeHtml(p.city)} · ${escapeHtml(p.type)}</span>
           </div>
         </div>`,
        `<span class="tag tag--${p.purpose}">${p.purpose === 'rent' ? 'Rent' : 'Sale'}</span>`,
        `<strong style="font-size:.85rem;color:var(--forest-900)">${priceText}</strong>`,
        statusHtml,
        ...(roleMode === 'admin' ? [agentCellHtml] : []),
        `<div class="row-actions">
           <button class="btn-icon-sm" type="button" title="Featured" data-action="featured" data-id="${p.id}">
             <span data-icon="star"></span>
           </button>
           <a class="btn-icon-sm" href="../property-details.html?id=${p.id}" title="View">
             <span data-icon="eye"></span>
           </a>
           <a class="btn-icon-sm" href="add-property.html?id=${p.id}" title="Edit">
             <span data-icon="edit"></span>
           </a>
           <button class="btn-icon-sm btn-icon-sm--danger" type="button" title="Delete" data-action="delete" data-id="${p.id}">
             <span data-icon="trash"></span>
           </button>
         </div>`,
      ]);
    }).join('');
  }

  hydrateIcons(tbody);

  tbody.querySelectorAll('[data-action="featured"]').forEach((btn) => {
    const id = Number(btn.dataset.id);
    const prop = propertiesCache.find((p) => p.id === id);
    if (prop?.featured) btn.classList.add('is-featured');
  });

  bindTableActions();

  renderTablePagination({
    containerId: 'propertiesPagination',
    totalItems: filtered.length,
    page: currentPage,
    pageSize: PAGE_SIZE,
    label: 'properties',
    onPage: (p) => { currentPage = p; renderTable(); },
  });
}

function canManage(prop) {
  return roleMode === 'admin' || canModifyRecord(prop, session, 'agentId', { allowAdmin: false });
}

function bindTableActions() {
  const tbody = document.querySelector('#propertiesTable tbody');
  if (!tbody) return;

  tbody.querySelectorAll('[data-action="status"]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const id = Number(sel.dataset.id);
      const prop = propertiesCache.find((p) => p.id === id);
      if (!prop || !canManage(prop)) {
        showToast('Permission denied.', 'error');
        return;
      }
      try {
        await update('properties', id, { status: sel.value, updatedAt: Date.now() });
        prop.status = sel.value;
        showToast(`Status updated to ${sel.value}.`, 'success');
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
        showToast('Only admin can assign agents.', 'error');
        return;
      }
      const id = Number(sel.dataset.id);
      const agentId = sel.value ? Number(sel.value) : null;
      try {
        await update('properties', id, { agentId, updatedAt: Date.now() });
        const prop = propertiesCache.find((p) => p.id === id);
        if (prop) prop.agentId = agentId;
        const agent = agentId ? agentMap.get(agentId) : null;
        showToast(agent ? `Assigned to ${agent.name}.` : 'Property unassigned.', 'success');
      } catch (err) {
        console.error(err);
        showToast('Could not assign agent.', 'error');
      }
    });
  });

  tbody.querySelectorAll('[data-action="featured"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      const prop = propertiesCache.find((p) => p.id === id);
      if (!prop || !canManage(prop)) {
        showToast('Permission denied.', 'error');
        return;
      }

      const next = !prop.featured;
      try {
        await update('properties', id, { featured: next, updatedAt: Date.now() });
        prop.featured = next;
        btn.classList.toggle('is-featured', next);
        showToast(next ? 'Marked as featured.' : 'Removed from featured.', 'success');
        renderStats();
      } catch (err) {
        console.error(err);
        showToast('Could not update featured status.', 'error');
      }
    });
  });

  tbody.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      const prop = propertiesCache.find((p) => p.id === id);
      if (!prop) return;

      if (!canManage(prop)) {
        showToast('You can only delete your own property.', 'error');
        return;
      }

      if (!confirm(`Delete "${prop.title}" permanently?`)) return;

      try {
        await deletePropertyImages(id);

        // clean related favorites
        const favs = await getByIndex('favorites', 'propertyId', id);
        for (const f of favs) await remove('favorites', f.id);

        await remove('properties', id);
        propertiesCache = propertiesCache.filter((p) => p.id !== id);
        showToast('Property deleted.', 'success');
        renderStats();
        renderTable();
      } catch (err) {
        console.error(err);
        showToast('Could not delete property.', 'error');
      }
    });
  });
}