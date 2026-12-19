/* =========================================================
   Admin Categories & Locations CRUD (Day 8 with pagination)
   ========================================================= */

import {
  requireRole, initShell, statCard, tableRow, renderTablePagination,
} from './dashboard.js';
import {
  add, getAll, getByIndex, update, remove,
} from './database.js';
import {
  setFieldError, clearFieldError, clearFormErrors,
} from './validation.js';
import {
  hydrateIcons, showToast, escapeHtml, formatDate,
} from './ui.js';

const PAGE_SIZE = 8;

const DEFAULT_CATEGORIES = ['Villa', 'House', 'Apartment', 'Penthouse', 'Plot', 'Commercial'];
const DEFAULT_LOCATIONS = [
  ['Lahore', 'DHA Phase 6'],
  ['Lahore', 'Gulberg III'],
  ['Lahore', 'Bahria Orchard'],
  ['Karachi', 'Clifton Block 5'],
  ['Karachi', 'Emaar Oceanfront'],
  ['Islamabad', 'Bahria Town Phase 4'],
  ['Islamabad', 'F-7'],
  ['Murree', 'Kashmir Point'],
];

let adminUser = null;
let mode = 'categories';
let records = [];
let properties = [];
let currentPage = 1;

init();

async function init() {
  adminUser = await requireRole('admin');
  if (!adminUser) return;

  initShell(adminUser);
  mode = document.body.dataset.manage || 'categories';

  ensurePaginationContainer();
  bindToolbar();
  bindModal();

  try {
    await loadData();
  } catch (error) {
    console.error(error);
    showToast('Could not load data.', 'error');
  }
}

function ensurePaginationContainer() {
  if (document.getElementById('taxonomyPagination')) return;
  const wrap = document.querySelector('#taxonomyTable')?.closest('.table-wrap');
  if (!wrap) return;
  const div = document.createElement('div');
  div.id = 'taxonomyPagination';
  wrap.after(div);
}

async function loadData() {
  const [cats, locs, props] = await Promise.all([
    getAll('categories'),
    getAll('locations'),
    getAll('properties'),
  ]);

  properties = props;
  records = mode === 'categories' ? cats : locs;
  records.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  if (mode === 'locations') populateCityFilter();
  renderStats();
  renderTable();
}

function usageCount(record) {
  if (mode === 'categories') {
    return properties.filter((p) => p.type === record.name).length;
  }
  return properties.filter((p) => p.city === record.city && p.area === record.area).length;
}

function renderStats() {
  const grid = document.getElementById('statGrid');
  if (!grid) return;

  if (mode === 'categories') {
    const used = records.filter((r) => usageCount(r) > 0).length;
    grid.innerHTML = [
      statCard('tag', records.length, 'Total categories'),
      statCard('check', used, 'In use'),
      statCard('building', properties.length, 'Properties'),
    ].join('');
  } else {
    const cities = new Set(records.map((r) => r.city)).size;
    grid.innerHTML = [
      statCard('pin', records.length, 'Total locations'),
      statCard('globe', cities, 'Cities covered'),
      statCard('building', properties.length, 'Properties'),
    ].join('');
  }

  hydrateIcons(grid);
}

function populateCityFilter() {
  const select = document.getElementById('cityFilter');
  if (!select) return;

  const cities = [...new Set(records.map((r) => r.city).filter(Boolean))].sort();
  const current = select.value;

  select.innerHTML = '<option value="">All cities</option>' +
    cities.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');

  select.value = current;
}

function renderTable() {
  const query = (document.getElementById('taxonomySearch')?.value || '').trim().toLowerCase();
  const cityFilter = document.getElementById('cityFilter')?.value || '';
  const tbody = document.querySelector('#taxonomyTable tbody');
  if (!tbody) return;

  const filtered = records.filter((item) => {
    if (mode === 'categories') {
      if (!query) return true;
      return String(item.name || '').toLowerCase().includes(query)
        || String(item.description || '').toLowerCase().includes(query);
    }

    if (cityFilter && item.city !== cityFilter) return false;
    if (!query) return true;
    return String(item.city || '').toLowerCase().includes(query)
      || String(item.area || '').toLowerCase().includes(query);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="5"><span class="cell-sub">No ${mode} found.</span></td></tr>`;
  } else if (mode === 'categories') {
    tbody.innerHTML = pageItems.map((item) => {
      const used = usageCount(item);
      return tableRow([
        `<div class="cell-title">${escapeHtml(item.name)}</div>
         <div class="cell-sub">${escapeHtml(item.description || 'Property category')}</div>`,
        `<span class="taxonomy-badge"><span data-icon="tag"></span> ${escapeHtml(item.name)}</span>`,
        `<strong style="color:var(--forest-900)">${used}</strong> <span class="cell-sub">listings</span>`,
        `<span class="cell-sub">${formatDate(item.createdAt)}</span>`,
        `<div class="row-actions">
           <button class="btn-icon-sm" type="button" title="Edit" data-action="edit" data-id="${item.id}">
             <span data-icon="edit"></span>
           </button>
           <button class="btn-icon-sm btn-icon-sm--danger" type="button" title="Delete" data-action="delete" data-id="${item.id}">
             <span data-icon="trash"></span>
           </button>
         </div>`,
      ]);
    }).join('');
  } else {
    tbody.innerHTML = pageItems.map((item) => {
      const used = usageCount(item);
      return tableRow([
        `<span class="taxonomy-badge"><span data-icon="pin"></span> ${escapeHtml(item.city)}</span>`,
        `<div class="cell-title">${escapeHtml(item.area)}</div>`,
        `<strong style="color:var(--forest-900)">${used}</strong> <span class="cell-sub">listings</span>`,
        `<span class="cell-sub">${formatDate(item.createdAt)}</span>`,
        `<div class="row-actions">
           <button class="btn-icon-sm" type="button" title="Edit" data-action="edit" data-id="${item.id}">
             <span data-icon="edit"></span>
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
    containerId: 'taxonomyPagination',
    totalItems: filtered.length,
    page: currentPage,
    pageSize: PAGE_SIZE,
    label: mode,
    onPage: (p) => { currentPage = p; renderTable(); },
  });
}

function bindRowActions() {
  const tbody = document.querySelector('#taxonomyTable tbody');
  if (!tbody) return;

  tbody.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      const rec = records.find((r) => r.id === id);
      if (!rec) return;

      if (btn.dataset.action === 'edit') openModal(rec);
      if (btn.dataset.action === 'delete') await deleteRecord(rec);
    });
  });
}

async function deleteRecord(record) {
  const used = usageCount(record);
  const label = mode === 'categories' ? record.name : `${record.area}, ${record.city}`;

  const msg = used > 0
    ? `"${label}" is used by ${used} propert${used === 1 ? 'y' : 'ies'}. Delete anyway?`
    : `Delete "${label}" permanently?`;

  if (!confirm(msg)) return;

  try {
    await remove(mode === 'categories' ? 'categories' : 'locations', record.id);
    showToast(`${mode === 'categories' ? 'Category' : 'Location'} deleted.`, 'success');
    await loadData();
  } catch (error) {
    console.error(error);
    showToast('Could not delete record.', 'error');
  }
}

function bindToolbar() {
  document.getElementById('taxonomySearch')?.addEventListener('input', () => {
    currentPage = 1;
    renderTable();
  });
  document.getElementById('cityFilter')?.addEventListener('change', () => {
    currentPage = 1;
    renderTable();
  });
  document.getElementById('addBtn')?.addEventListener('click', () => openModal(null));
  document.getElementById('restoreDefaultsBtn')?.addEventListener('click', restoreDefaults);
}

function bindModal() {
  const backdrop = document.getElementById('taxonomyModal');
  backdrop?.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });

  backdrop?.addEventListener('click', (event) => {
    if (event.target === backdrop) closeModal();
  });

  const form = document.getElementById('taxonomyForm');
  form?.addEventListener('submit', handleSubmit);
  form?.querySelectorAll('input, textarea').forEach((el) => {
    el.addEventListener('input', () => clearFieldError(el));
  });
}

function openModal(record) {
  const backdrop = document.getElementById('taxonomyModal');
  const form = document.getElementById('taxonomyForm');
  const title = document.getElementById('modalTitle');
  const catGroup = document.getElementById('catFieldsGroup');
  const locGroup = document.getElementById('locFieldsGroup');
  if (!backdrop || !form) return;

  form.reset();
  clearFormErrors(form);

  const editing = Boolean(record);
  form.dataset.editingId = editing ? String(record.id) : '';

  if (mode === 'categories') {
    title.textContent = editing ? 'Edit category' : 'Add category';
    catGroup.hidden = false;
    locGroup.hidden = true;

    if (editing) {
      form.querySelector('#tmName').value = record.name || '';
      form.querySelector('#tmDescription').value = record.description || '';
    }
  } else {
    title.textContent = editing ? 'Edit location' : 'Add location';
    catGroup.hidden = true;
    locGroup.hidden = false;

    if (editing) {
      form.querySelector('#tmCity').value = record.city || '';
      form.querySelector('#tmArea').value = record.area || '';
    }
  }

  backdrop.classList.add('is-open');
  hydrateIcons(backdrop);
  form.querySelector('input:not([type="hidden"])')?.focus();
}

function closeModal() {
  document.getElementById('taxonomyModal')?.classList.remove('is-open');
}

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  clearFormErrors(form);

  const editingId = form.dataset.editingId ? Number(form.dataset.editingId) : null;
  const editing = Boolean(editingId);

  try {
    if (mode === 'categories') {
      const nameInput = form.querySelector('#tmName');
      const descInput = form.querySelector('#tmDescription');
      const newName = nameInput.value.trim();

      if (newName.length < 2) {
        setFieldError(nameInput, 'Category name must be at least 2 characters.');
        return;
      }

      const allCats = await getAll('categories');
      const duplicate = allCats.find(
        (c) => c.id !== editingId && c.name.toLowerCase() === newName.toLowerCase()
      );
      if (duplicate) {
        setFieldError(nameInput, 'This category already exists.');
        return;
      }

      if (editing) {
        const oldRec = allCats.find((c) => c.id === editingId);
        const oldName = oldRec?.name || '';

        await update('categories', editingId, {
          name: newName,
          description: descInput.value.trim(),
          updatedAt: Date.now(),
        });

        if (oldName && oldName !== newName) {
          const props = await getAll('properties');
          for (const p of props) {
            if (p.type === oldName) {
              await update('properties', p.id, { type: newName, updatedAt: Date.now() });
            }
          }
        }
        showToast('Category updated.', 'success');
      } else {
        await add('categories', {
          name: newName,
          description: descInput.value.trim(),
          createdAt: Date.now(),
        });
        showToast('Category added.', 'success');
      }
    } else {
      const cityInput = form.querySelector('#tmCity');
      const areaInput = form.querySelector('#tmArea');
      const city = cityInput.value.trim();
      const area = areaInput.value.trim();

      let ok = true;
      if (city.length < 2) { setFieldError(cityInput, 'City name is required.'); ok = false; }
      if (area.length < 2) { setFieldError(areaInput, 'Area / locality is required.'); ok = false; }
      if (!ok) return;

      const allLocs = await getAll('locations');
      const duplicate = allLocs.find(
        (l) => l.id !== editingId
          && l.city.toLowerCase() === city.toLowerCase()
          && l.area.toLowerCase() === area.toLowerCase()
      );
      if (duplicate) {
        setFieldError(areaInput, 'This city + area already exists.');
        return;
      }

      if (editing) {
        const oldRec = allLocs.find((l) => l.id === editingId);
        const oldCity = oldRec?.city || '';
        const oldArea = oldRec?.area || '';

        await update('locations', editingId, {
          city,
          area,
          updatedAt: Date.now(),
        });

        if ((oldCity && oldCity !== city) || (oldArea && oldArea !== area)) {
          const props = await getAll('properties');
          for (const p of props) {
            if (p.city === oldCity && p.area === oldArea) {
              await update('properties', p.id, { city, area, updatedAt: Date.now() });
            }
          }
        }
        showToast('Location updated.', 'success');
      } else {
        await add('locations', {
          city,
          area,
          createdAt: Date.now(),
        });
        showToast('Location added.', 'success');
      }
    }

    closeModal();
    await loadData();
  } catch (error) {
    console.error(error);
    showToast(error.message || 'Save failed.', 'error');
  }
}

async function restoreDefaults() {
  const ok = confirm('Add any missing default categories/locations?');
  if (!ok) return;

  try {
    if (mode === 'categories') {
      const allCats = await getAll('categories');
      const names = new Set(allCats.map((c) => c.name.toLowerCase()));
      for (const name of DEFAULT_CATEGORIES) {
        if (!names.has(name.toLowerCase())) {
          await add('categories', { name, description: 'Default category', createdAt: Date.now() });
        }
      }
      showToast('Default categories restored.', 'success');
    } else {
      const allLocs = await getAll('locations');
      const keys = new Set(allLocs.map((l) => `${l.city}|${l.area}`.toLowerCase()));
      for (const [city, area] of DEFAULT_LOCATIONS) {
        if (!keys.has(`${city}|${area}`.toLowerCase())) {
          await add('locations', { city, area, createdAt: Date.now() });
        }
      }
      showToast('Default locations restored.', 'success');
    }
    await loadData();
  } catch (error) {
    console.error(error);
    showToast('Could not restore defaults.', 'error');
  }
}