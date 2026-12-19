/* =========================================================
   Public listing controller (Day 7)
   Used by: properties.html, buy.html, rent.html
   ========================================================= */

import { getAll } from './database.js';
import { seedIfEmpty } from '../../database/seed.js';
import {
  hydrateIcons, showToast, escapeHtml, observeReveal,
} from './ui.js';
import { initPublicShell } from './public-shell.js';
import { propertyCard, getAgentNameMap, formatPKR } from './properties.js';
import {
  initFavoritesGlobal, refreshFavoriteButtons,
} from './favorites.js';

const PAGE_SIZE = 4;

let ALL_PROPERTIES = [];
let AGENT_MAP = new Map();
let PURPOSE_LOCK = '';
let CURRENT_PAGE = 1;

init();

async function init() {
  PURPOSE_LOCK = document.body.dataset.purpose || '';
  initPublicShell({
    active: PURPOSE_LOCK === 'sale' ? 'buy' : PURPOSE_LOCK === 'rent' ? 'rent' : 'properties',
  });
  initFavoritesGlobal();

  try {
    await seedIfEmpty();
  } catch (error) {
    console.warn('[seed]', error);
  }

  try {
    await loadData();
    setupFiltersUI();
    readUrlParams();
    applyFilters(true);
  } catch (error) {
    console.error(error);
    showToast('Could not load properties.', 'error');
  }

  bindEvents();
}

async function loadData() {
  const [properties, map, categories] = await Promise.all([
    getAll('properties'),
    getAgentNameMap(),
    getAll('categories'),
  ]);

  ALL_PROPERTIES = properties;
  AGENT_MAP = map;

  populateSelects(categories);
}

function populateSelects(categories) {
  const citySelect = document.getElementById('filterCity');
  const typeSelect = document.getElementById('filterType');

  if (citySelect) {
    const cities = [...new Set(ALL_PROPERTIES.map((p) => p.city).filter(Boolean))].sort();
    citySelect.innerHTML = '<option value="">Any city</option>' +
      cities.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  }

  if (typeSelect) {
    const types = categories.length
      ? categories.map((c) => c.name)
      : [...new Set(ALL_PROPERTIES.map((p) => p.type).filter(Boolean))].sort();
    typeSelect.innerHTML = '<option value="">Any type</option>' +
      types.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
  }
}

function setupFiltersUI() {
  const purposeWrap = document.querySelector('.filter-purpose-wrap');
  const purposeSelect = document.getElementById('filterPurpose');

  if (PURPOSE_LOCK) {
    if (purposeWrap) purposeWrap.hidden = true;
    if (purposeSelect) {
      purposeSelect.value = PURPOSE_LOCK;
      purposeSelect.disabled = true;
    }
  }
}

function readUrlParams() {
  const params = new URLSearchParams(location.search);

  const setVal = (id, key) => {
    const el = document.getElementById(id);
    const v = params.get(key);
    if (el && v !== null) el.value = v;
  };

  setVal('filterQuery', 'q');
  setVal('filterCity', 'city');
  setVal('filterPurpose', 'purpose');
  setVal('filterType', 'type');
  setVal('filterMin', 'min');
  setVal('filterMax', 'max');
  setVal('filterBeds', 'beds');
  setVal('filterSort', 'sort');

  const agentParam = params.get('agent');
  if (agentParam) {
    document.body.dataset.agentFilter = agentParam;
  }

  const page = Number(params.get('page'));
  if (page > 0) CURRENT_PAGE = page;
}

function getFilterState() {
  const params = new URLSearchParams(location.search);
  const agentParam = params.get('agent') || document.body.dataset.agentFilter || '';

  return {
    q: (document.getElementById('filterQuery')?.value || '').trim().toLowerCase(),
    city: document.getElementById('filterCity')?.value || '',
    purpose: PURPOSE_LOCK || document.getElementById('filterPurpose')?.value || '',
    type: document.getElementById('filterType')?.value || '',
    min: Number(document.getElementById('filterMin')?.value || 0),
    max: Number(document.getElementById('filterMax')?.value || 0),
    beds: Number(document.getElementById('filterBeds')?.value || 0),
    sort: document.getElementById('filterSort')?.value || 'newest',
    agent: agentParam ? Number(agentParam) : null,
  };
}

function filterAndSort(state) {
  const list = ALL_PROPERTIES.filter((p) => {
    if (state.purpose && p.purpose !== state.purpose) return false;
    if (state.city && p.city !== state.city) return false;
    if (state.type && p.type !== state.type) return false;
    if (state.min && Number(p.price) < state.min) return false;
    if (state.max && Number(p.price) > state.max) return false;
    if (state.beds && Number(p.bedrooms || 0) < state.beds) return false;
    if (state.agent && Number(p.agentId) !== state.agent) return false;

    if (state.q) {
      const agent = AGENT_MAP.get(p.agentId);
      const hay = [
        p.title, p.description, p.city, p.area, p.address, p.type,
        agent?.name || '',
      ].join(' ').toLowerCase();
      if (!hay.includes(state.q)) return false;
    }
    return true;
  });

  switch (state.sort) {
    case 'price-asc':
      list.sort((a, b) => Number(a.price) - Number(b.price));
      break;
    case 'price-desc':
      list.sort((a, b) => Number(b.price) - Number(a.price));
      break;
    case 'beds-desc':
      list.sort((a, b) => Number(b.bedrooms || 0) - Number(a.bedrooms || 0));
      break;
    case 'newest':
    default:
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      break;
  }

  return list;
}

function applyFilters(resetPage = false) {
  if (resetPage) CURRENT_PAGE = 1;

  const state = getFilterState();
  const filtered = filterAndSort(state);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (CURRENT_PAGE > totalPages) CURRENT_PAGE = totalPages;
  if (CURRENT_PAGE < 1) CURRENT_PAGE = 1;

  const start = (CURRENT_PAGE - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  renderGrid(pageItems);
  renderSummary(filtered.length, start, pageItems.length);
  renderActiveChips(state);
  renderPagination(totalPages, filtered.length);
  syncUrl(state);
}

function renderGrid(items) {
  const grid = document.getElementById('propertyGrid');
  const empty = document.getElementById('emptyState');
  if (!grid) return;

  if (!items.length) {
    grid.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }

  if (empty) empty.hidden = true;

  grid.innerHTML = items
    .map((p) => propertyCard(p, AGENT_MAP.get(p.agentId), ''))
    .join('');

  hydrateIcons(grid);
  refreshFavoriteButtons(grid);
  observeReveal(grid);
}

function renderSummary(total, start, count) {
  const el = document.getElementById('resultSummary');
  if (!el) return;

  if (!total) {
    el.textContent = 'No properties match your filters.';
    return;
  }

  el.textContent = `Showing ${start + 1}–${start + count} of ${total} properties`;
}

function renderActiveChips(state) {
  const wrap = document.getElementById('activeFilters');
  if (!wrap) return;

  const chips = [];

  const addChip = (label, clearFn) => {
    chips.push({ label, clearFn });
  };

  if (state.agent) {
    const agent = AGENT_MAP.get(state.agent);
    addChip(`Agent: ${agent ? agent.name : state.agent}`, () => {
      delete document.body.dataset.agentFilter;
      const url = new URL(location.href);
      url.searchParams.delete('agent');
      history.replaceState(null, '', url);
    });
  }
  if (state.q) {
    addChip(`Search: "${state.q}"`, () => {
      const el = document.getElementById('filterQuery');
      if (el) el.value = '';
    });
  }
  if (state.city) {
    addChip(`City: ${state.city}`, () => {
      const el = document.getElementById('filterCity');
      if (el) el.value = '';
    });
  }
  if (state.purpose && !PURPOSE_LOCK) {
    addChip(`Purpose: ${state.purpose === 'rent' ? 'Rent' : 'Sale'}`, () => {
      const el = document.getElementById('filterPurpose');
      if (el) el.value = '';
    });
  }
  if (state.type) {
    addChip(`Type: ${state.type}`, () => {
      const el = document.getElementById('filterType');
      if (el) el.value = '';
    });
  }
  if (state.min) {
    addChip(`Min: ${formatPKR(state.min)}`, () => {
      const el = document.getElementById('filterMin');
      if (el) el.value = '';
    });
  }
  if (state.max) {
    addChip(`Max: ${formatPKR(state.max)}`, () => {
      const el = document.getElementById('filterMax');
      if (el) el.value = '';
    });
  }
  if (state.beds) {
    addChip(`${state.beds}+ beds`, () => {
      const el = document.getElementById('filterBeds');
      if (el) el.value = '';
    });
  }

  if (!chips.length) {
    wrap.innerHTML = '';
    return;
  }

  wrap.innerHTML = chips.map((chip, idx) => `
    <button class="filter-chip" type="button" data-chip-index="${idx}">
      ${escapeHtml(chip.label)}
      <span data-icon="close"></span>
    </button>
  `).join('');

  hydrateIcons(wrap);

  wrap.querySelectorAll('[data-chip-index]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.chipIndex);
      chips[idx]?.clearFn?.();
      applyFilters(true);
    });
  });
}

function renderPagination(totalPages, totalItems) {
  const nav = document.getElementById('pagination');
  if (!nav) return;

  if (totalItems <= PAGE_SIZE) {
    nav.innerHTML = '';
    return;
  }

  const buttons = [];

  buttons.push(`
    <button class="page-btn" type="button" data-page="${CURRENT_PAGE - 1}"
            ${CURRENT_PAGE === 1 ? 'disabled' : ''}>
      <span data-icon="arrow" style="transform:rotate(180deg)"></span> Prev
    </button>`);

  for (let i = 1; i <= totalPages; i += 1) {
    buttons.push(`
      <button class="page-btn ${i === CURRENT_PAGE ? 'is-active' : ''}" type="button" data-page="${i}">
        ${i}
      </button>`);
  }

  buttons.push(`
    <button class="page-btn" type="button" data-page="${CURRENT_PAGE + 1}"
            ${CURRENT_PAGE === totalPages ? 'disabled' : ''}>
      Next <span data-icon="arrow"></span>
    </button>`);

  nav.innerHTML = buttons.join('');
  hydrateIcons(nav);

  nav.querySelectorAll('[data-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const page = Number(btn.dataset.page);
      if (page < 1 || page > totalPages || page === CURRENT_PAGE) return;
      CURRENT_PAGE = page;
      applyFilters();
      document.getElementById('propertyGrid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function syncUrl(state) {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.city) params.set('city', state.city);
  if (state.purpose && !PURPOSE_LOCK) params.set('purpose', state.purpose);
  if (state.type) params.set('type', state.type);
  if (state.min) params.set('min', state.min);
  if (state.max) params.set('max', state.max);
  if (state.beds) params.set('beds', state.beds);
  if (state.sort && state.sort !== 'newest') params.set('sort', state.sort);
  if (state.agent) params.set('agent', state.agent);
  if (CURRENT_PAGE > 1) params.set('page', CURRENT_PAGE);

  const url = `${location.pathname}${params.toString() ? `?${params}` : ''}`;
  history.replaceState(null, '', url);
}

function bindEvents() {
  const form = document.getElementById('filterForm');
  const resetBtn = document.getElementById('resetFilters');

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    applyFilters(true);
  });

  form?.querySelectorAll('select').forEach((sel) => {
    sel.addEventListener('change', () => applyFilters(true));
  });

  let debounceTimer = null;
  form?.querySelectorAll('input').forEach((input) => {
    input.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => applyFilters(true), 280);
    });
  });

  resetBtn?.addEventListener('click', () => {
    form?.reset();
    delete document.body.dataset.agentFilter;
    if (PURPOSE_LOCK) {
      const purposeSelect = document.getElementById('filterPurpose');
      if (purposeSelect) purposeSelect.value = PURPOSE_LOCK;
    }
    CURRENT_PAGE = 1;
    applyFilters(true);
  });
}