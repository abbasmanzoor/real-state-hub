/* =========================================================
   Admin — Agents & Customers management (Day 8 with pagination)
   ========================================================= */

import {
  requireRole, initShell, statCard, tableRow, renderTablePagination,
} from './dashboard.js';
import {
  add, get, getAll, getByIndex, update, remove,
} from './database.js';
import { hashPassword } from './auth.js';
import {
  isEmail, isPhone, setFieldError, clearFieldError, clearFormErrors,
} from './validation.js';
import {
  hydrateIcons, showToast, escapeHtml, formatDate,
} from './ui.js';

const PAGE_SIZE = 8;

let currentAdmin = null;
let manageType = 'agents';
let allRecords = [];
let currentPage = 1;

init();

async function init() {
  currentAdmin = await requireRole('admin');
  if (!currentAdmin) return;

  initShell(currentAdmin);
  manageType = document.body.dataset.manage || 'agents';

  ensurePaginationContainer();
  bindToolbar();
  bindModalEvents();

  try {
    await refreshList();
  } catch (error) {
    console.error(error);
    showToast('Could not load records.', 'error');
  }
}

function ensurePaginationContainer() {
  if (document.getElementById('usersPagination')) return;
  const wrap = document.querySelector('#usersTable')?.closest('.table-wrap');
  if (!wrap) return;
  const div = document.createElement('div');
  div.id = 'usersPagination';
  wrap.after(div);
}

async function refreshList() {
  const [users, profiles, properties] = await Promise.all([
    getAll('users'),
    getAll('agentProfiles'),
    getAll('properties'),
  ]);

  if (manageType === 'agents') {
    allRecords = users
      .filter((u) => u.role === 'agent')
      .map((u) => {
        const profile = profiles.find((p) => p.userId === u.id) || {};
        const listingCount = properties.filter((p) => p.agentId === u.id).length;
        return {
          ...u,
          agency: profile.agency || 'Independent advisor',
          experience: profile.experience || '—',
          bio: profile.bio || '',
          rating: profile.rating ?? 4.8,
          listingCount,
        };
      });
  } else {
    allRecords = users.filter((u) => u.role === 'customer');
  }

  renderStats();
  renderTable();
}

function renderStats() {
  const grid = document.getElementById('statGrid');
  if (!grid) return;

  if (manageType === 'agents') {
    const active = allRecords.filter((a) => a.active !== false).length;
    const listings = allRecords.reduce((sum, a) => sum + (a.listingCount || 0), 0);
    grid.innerHTML = [
      statCard('users', allRecords.length, 'Total agents'),
      statCard('shield', active, 'Active agents'),
      statCard('building', listings, 'Assigned listings'),
    ].join('');
  } else {
    const active = allRecords.filter((c) => c.active !== false).length;
    grid.innerHTML = [
      statCard('user', allRecords.length, 'Total customers'),
      statCard('shield', active, 'Active customers'),
    ].join('');
  }

  hydrateIcons(grid);
}

function renderTable() {
  const query = (document.getElementById('userSearch')?.value || '').trim().toLowerCase();
  const tbody = document.querySelector('#usersTable tbody');
  if (!tbody) return;

  const filtered = allRecords.filter((item) => {
    if (!query) return true;
    return [item.name, item.email, item.phone, item.agency].some((v) =>
      String(v || '').toLowerCase().includes(query)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  if (!filtered.length) {
    tbody.innerHTML = tableRow([
      `<span class="cell-sub">No ${manageType} found${query ? ' for that search' : ''}.</span>`, '—', '—', '—', '—',
    ]);
  } else {
    tbody.innerHTML = pageItems.map((item) => {
      const status = item.active === false
        ? '<span class="status-pill status-pill--inactive">Inactive</span>'
        : '<span class="status-pill status-pill--active">Active</span>';

      const toggleLabel = item.active === false ? 'Activate' : 'Deactivate';
      const toggleIcon = item.active === false ? 'check' : 'ban';

      const extraCol = manageType === 'agents'
        ? `<div class="cell-title">${escapeHtml(item.agency)}</div><div class="cell-sub">${escapeHtml(item.experience)} · ${item.listingCount} listings</div>`
        : `<span class="cell-sub">${escapeHtml(item.phone || '—')}</span>`;

      return tableRow([
        `<div class="user-cell">
           <img src="${escapeHtml(item.avatar || '')}" alt="" loading="lazy">
           <div>
             <strong>${escapeHtml(item.name)}</strong>
             <span>${escapeHtml(item.email)}</span>
           </div>
         </div>`,
        extraCol,
        status,
        `<span class="cell-sub">${formatDate(item.createdAt)}</span>`,
        `<div class="row-actions">
           <button class="btn-icon-sm" type="button" title="Edit" data-action="edit" data-id="${item.id}">
             <span data-icon="edit"></span>
           </button>
           <button class="btn-icon-sm" type="button" title="${toggleLabel}" data-action="toggle" data-id="${item.id}">
             <span data-icon="${toggleIcon}"></span>
           </button>
           <button class="btn-icon-sm btn-icon-sm--danger" type="button" title="Delete" data-action="delete" data-id="${item.id}">
             <span data-icon="trash"></span>
           </button>
         </div>`,
      ]);
    }).join('');
  }

  hydrateIcons(tbody);
  bindRowActions();

  renderTablePagination({
    containerId: 'usersPagination',
    totalItems: filtered.length,
    page: currentPage,
    pageSize: PAGE_SIZE,
    label: manageType,
    onPage: (p) => { currentPage = p; renderTable(); },
  });
}

function bindRowActions() {
  const tbody = document.querySelector('#usersTable tbody');
  if (!tbody) return;

  tbody.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const action = btn.dataset.action;
      const id = Number(btn.dataset.id);
      const record = allRecords.find((r) => r.id === id);
      if (!record) return;

      if (action === 'edit') openModal(record);
      if (action === 'toggle') await toggleStatus(record);
      if (action === 'delete') await deleteRecord(record);
    });
  });
}

async function toggleStatus(record) {
  const nextActive = record.active === false;
  await update('users', record.id, { active: nextActive, updatedAt: Date.now() });
  showToast(`${record.name} ${nextActive ? 'activated' : 'deactivated'}.`, 'success');
  await refreshList();
}

async function deleteRecord(record) {
  const ok = confirm(`Delete ${record.name}? This cannot be undone.`);
  if (!ok) return;

  if (manageType === 'agents') {
    const properties = await getAll('properties');
    for (const p of properties) {
      if (p.agentId === record.id) {
        await update('properties', p.id, { agentId: null });
      }
    }
    const profiles = await getByIndex('agentProfiles', 'userId', record.id);
    for (const prof of profiles) await remove('agentProfiles', prof.id);
  } else {
    const [favs, inqs, apts, notifs] = await Promise.all([
      getByIndex('favorites', 'customerId', record.id),
      getByIndex('inquiries', 'customerId', record.id),
      getByIndex('appointments', 'customerId', record.id),
      getByIndex('notifications', 'userId', record.id),
    ]);
    for (const f of favs) await remove('favorites', f.id);
    for (const i of inqs) await remove('inquiries', i.id);
    for (const a of apts) await remove('appointments', a.id);
    for (const n of notifs) await remove('notifications', n.id);
  }

  await remove('users', record.id);
  showToast(`${record.name} deleted.`, 'success');
  await refreshList();
}

function bindToolbar() {
  const search = document.getElementById('userSearch');
  search?.addEventListener('input', () => {
    currentPage = 1;
    renderTable();
  });

  document.getElementById('addUserBtn')?.addEventListener('click', () => openModal(null));
}

function bindModalEvents() {
  const backdrop = document.getElementById('userModal');
  backdrop?.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });

  backdrop?.addEventListener('click', (event) => {
    if (event.target === backdrop) closeModal();
  });

  const form = document.getElementById('userForm');
  form?.addEventListener('submit', handleFormSubmit);
}

function openModal(record) {
  const backdrop = document.getElementById('userModal');
  const form = document.getElementById('userForm');
  const title = document.getElementById('modalTitle');
  const emailField = document.getElementById('umEmail');
  const passwordField = document.getElementById('umPasswordWrap');
  const agencyGroup = document.getElementById('agentFieldsGroup');

  if (!backdrop || !form) return;

  form.reset();
  clearFormErrors(form);

  const editing = Boolean(record);
  form.dataset.editingId = editing ? String(record.id) : '';

  if (manageType === 'agents') {
    title.textContent = editing ? 'Edit agent' : 'Add new agent';
    agencyGroup.hidden = false;
  } else {
    title.textContent = editing ? 'Edit customer' : 'Add new customer';
    agencyGroup.hidden = true;
  }

  emailField.disabled = editing;
  passwordField.hidden = editing;

  if (editing) {
    form.querySelector('#umName').value = record.name || '';
    form.querySelector('#umEmail').value = record.email || '';
    form.querySelector('#umPhone').value = record.phone || '';
    form.querySelector('#umActive').checked = record.active !== false;

    if (manageType === 'agents') {
      form.querySelector('#umAgency').value = record.agency || '';
      form.querySelector('#umExperience').value = record.experience || '';
      form.querySelector('#umBio').value = record.bio || '';
    }
  } else {
    form.querySelector('#umActive').checked = true;
  }

  backdrop.classList.add('is-open');
  hydrateIcons(backdrop);
  form.querySelector('#umName')?.focus();
}

function closeModal() {
  document.getElementById('userModal')?.classList.remove('is-open');
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  clearFormErrors(form);

  const nameInput = form.querySelector('#umName');
  const emailInput = form.querySelector('#umEmail');
  const phoneInput = form.querySelector('#umPhone');
  const passwordInput = form.querySelector('#umPassword');
  const activeInput = form.querySelector('#umActive');
  const agencyInput = form.querySelector('#umAgency');
  const expInput = form.querySelector('#umExperience');
  const bioInput = form.querySelector('#umBio');

  const editingId = form.dataset.editingId ? Number(form.dataset.editingId) : null;
  const editing = Boolean(editingId);

  let ok = true;
  if (nameInput.value.trim().length < 3) { setFieldError(nameInput, 'Enter full name (3+ characters).'); ok = false; }
  if (!editing && !isEmail(emailInput.value)) { setFieldError(emailInput, 'Enter a valid email.'); ok = false; }
  if (!isPhone(phoneInput.value)) { setFieldError(phoneInput, 'Enter a valid phone number.'); ok = false; }
  if (!editing && passwordInput.value.length < 8) { setFieldError(passwordInput, 'Minimum 8 characters.'); ok = false; }

  if (!ok) return;

  try {
    if (!editing) {
      const cleanEmail = emailInput.value.trim().toLowerCase();
      const existing = await getByIndex('users', 'email', cleanEmail);
      if (existing.length) {
        setFieldError(emailInput, 'This email already exists.');
        return;
      }

      const role = manageType === 'agents' ? 'agent' : 'customer';
      const avatar = `https://i.pravatar.cc/160?u=${encodeURIComponent(cleanEmail)}`;
      const passwordHash = await hashPassword(passwordInput.value);

      const newId = await add('users', {
        name: nameInput.value.trim(),
        email: cleanEmail,
        phone: phoneInput.value.trim(),
        role,
        passwordHash,
        avatar,
        active: activeInput.checked,
        createdAt: Date.now(),
      });

      if (role === 'agent') {
        await add('agentProfiles', {
          userId: newId,
          agency: agencyInput.value.trim() || 'Independent advisor',
          experience: expInput.value.trim() || 'New agent',
          bio: bioInput.value.trim(),
          rating: 4.8,
          createdAt: Date.now(),
        });
      }

      showToast(`${role === 'agent' ? 'Agent' : 'Customer'} created.`, 'success');
    } else {
      await update('users', editingId, {
        name: nameInput.value.trim(),
        phone: phoneInput.value.trim(),
        active: activeInput.checked,
        updatedAt: Date.now(),
      });

      if (manageType === 'agents') {
        const existingProfiles = await getByIndex('agentProfiles', 'userId', editingId);
        if (existingProfiles.length) {
          await update('agentProfiles', existingProfiles[0].id, {
            agency: agencyInput.value.trim() || 'Independent advisor',
            experience: expInput.value.trim() || 'New agent',
            bio: bioInput.value.trim(),
          });
        } else {
          await add('agentProfiles', {
            userId: editingId,
            agency: agencyInput.value.trim() || 'Independent advisor',
            experience: expInput.value.trim() || 'New agent',
            bio: bioInput.value.trim(),
            rating: 4.8,
            createdAt: Date.now(),
          });
        }
      }

      showToast('Changes saved.', 'success');
    }

    closeModal();
    await refreshList();
  } catch (error) {
    console.error(error);
    showToast(error.message || 'Operation failed.', 'error');
  }
}

document.addEventListener('input', (e) => {
  if (e.target.matches('#userForm input, #userForm textarea')) clearFieldError(e.target);
});