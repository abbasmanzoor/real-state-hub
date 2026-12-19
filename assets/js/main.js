/* =========================================================
   Public homepage controller (Day 7)
   ========================================================= */

import { add, getAll } from './database.js';
import { seedIfEmpty } from '../../database/seed.js';
import {
  hydrateIcons, observeReveal, showToast, escapeHtml,
} from './ui.js';
import { initPublicShell } from './public-shell.js';
import { propertyCard, getPropertiesSorted, formatPKR } from './properties.js';
import {
  isEmail, setFieldError, clearFieldError, clearFormErrors,
} from './validation.js';
import {
  initFavoritesGlobal, refreshFavoriteButtons,
} from './favorites.js';

let ALL_PROPERTIES = [];
let ALL_USERS = [];
let ALL_PROFILES = [];

init();

async function init() {
  initPublicShell({ active: 'home' });
  initFavoritesGlobal();

  try {
    await seedIfEmpty();
  } catch (error) {
    console.warn('[seed]', error);
  }

  try {
    await loadHomeData();
    await fillSearchOptions();
    await fillHeroStats();
    paintFeatured();
    renderAgentPreview();
  } catch (error) {
    console.error(error);
    showToast('Homepage data could not be loaded.', 'error');
  }

  bindHeroSearch();
  bindContactForm();
  observeReveal();
}

async function loadHomeData() {
  const [properties, users, profiles] = await Promise.all([
    getPropertiesSorted(),
    getAll('users'),
    getAll('agentProfiles'),
  ]);
  ALL_PROPERTIES = properties;
  ALL_USERS = users;
  ALL_PROFILES = profiles;
}

async function fillHeroStats() {
  const cities = new Set(ALL_PROPERTIES.map((p) => p.city));
  const map = {
    statProperties: ALL_PROPERTIES.length,
    statAgents: ALL_USERS.filter((u) => u.role === 'agent').length,
    statClients: ALL_USERS.filter((u) => u.role === 'customer').length,
    statCities: cities.size,
  };

  Object.entries(map).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  });
}

async function fillSearchOptions() {
  const citySelect = document.getElementById('searchCity');
  const typeSelect = document.getElementById('searchType');
  const categories = await getAll('categories');

  if (citySelect) {
    const cities = [...new Set(ALL_PROPERTIES.map((p) => p.city))].sort();
    citySelect.innerHTML = '<option value="">Any city</option>' +
      cities.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  }

  if (typeSelect) {
    const types = categories.length
      ? categories.map((c) => c.name)
      : [...new Set(ALL_PROPERTIES.map((p) => p.type))].sort();
    typeSelect.innerHTML = '<option value="">Any type</option>' +
      types.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
  }
}

function paintFeatured() {
  const grid = document.getElementById('featuredGrid');
  const empty = document.getElementById('featuredEmpty');
  const note = document.getElementById('featuredNote');
  if (!grid) return;

  const sorted = [...ALL_PROPERTIES].sort((a, b) => {
    if (Boolean(b.featured) !== Boolean(a.featured)) return b.featured ? 1 : -1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  const list = sorted.slice(0, 6);

  if (!list.length) {
    grid.innerHTML = '';
    if (empty) empty.hidden = false;
    if (note) note.textContent = '';
    return;
  }

  if (empty) empty.hidden = true;
  if (note) note.textContent = `Showing ${list.length} of ${ALL_PROPERTIES.length} live listings.`;

  const agentMap = new Map(ALL_USERS.filter((u) => u.role === 'agent').map((u) => [u.id, u]));

  grid.innerHTML = list
    .map((property) => propertyCard(property, agentMap.get(property.agentId), ''))
    .join('');

  hydrateIcons(grid);
  refreshFavoriteButtons(grid);
  observeReveal(grid);
}

function bindHeroSearch() {
  const form = document.getElementById('heroSearch');
  if (!form) return;

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    const city = form.querySelector('#searchCity')?.value || '';
    const purpose = form.querySelector('#searchPurpose')?.value || '';
    const type = form.querySelector('#searchType')?.value || '';

    const params = new URLSearchParams();
    if (city) params.set('city', city);
    if (purpose) params.set('purpose', purpose);
    if (type) params.set('type', type);

    location.href = `properties.html${params.toString() ? `?${params}` : ''}`;
  });
}

function renderAgentPreview() {
  const grid = document.getElementById('agentGrid');
  if (!grid) return;

  const agentMap = new Map(ALL_USERS.filter((u) => u.role === 'agent').map((u) => [u.id, u]));
  const agents = [...agentMap.values()].slice(0, 3);

  if (!agents.length) {
    grid.innerHTML = '<p class="empty-state">No agents added yet.</p>';
    return;
  }

  grid.innerHTML = agents.map((agent) => {
    const profile = ALL_PROFILES.find((p) => p.userId === agent.id) || {};
    const listingCount = ALL_PROPERTIES.filter((p) => p.agentId === agent.id).length;

    return `
    <article class="agent-card reveal">
      <div class="agent-photo">
        <img src="${escapeHtml(agent.avatar || '')}" alt="${escapeHtml(agent.name)}" loading="lazy">
      </div>
      <h3>${escapeHtml(agent.name)}</h3>
      <p class="agent-role">${escapeHtml(profile.agency || 'Property consultant')}</p>
      <div class="agent-meta">
        <span><span data-icon="star"></span> ${profile.rating ?? '4.8'}</span>
        <span>${listingCount} listings</span>
      </div>
      <a class="btn btn-outline btn-sm" href="properties.html?agent=${agent.id}">
        View listings
      </a>
    </article>`;
  }).join('');

  hydrateIcons(grid);
  observeReveal(grid);
}

function bindContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;

  form.querySelectorAll('input, textarea').forEach((el) => {
    el.addEventListener('input', () => clearFieldError(el));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(form);

    const name = form.querySelector('#contactName');
    const email = form.querySelector('#contactEmail');
    const message = form.querySelector('#contactMessage');

    let ok = true;

    if (name.value.trim().length < 3) {
      setFieldError(name, 'Please enter your full name.');
      ok = false;
    }
    if (!isEmail(email.value)) {
      setFieldError(email, 'Enter a valid email address.');
      ok = false;
    }
    if (message.value.trim().length < 10) {
      setFieldError(message, 'Tell us a little more (10+ characters).');
      ok = false;
    }
    if (!ok) return;

    try {
      await add('contactMessages', {
        name: name.value.trim(),
        email: email.value.trim(),
        subject: 'Homepage quick message',
        phone: '',
        message: message.value.trim(),
        read: false,
        createdAt: Date.now(),
      });

      form.reset();
      showToast('Message saved. We will reply within one working day.', 'success');
    } catch (error) {
      console.error(error);
      showToast('Message could not be saved. Please try again.', 'error');
    }
  });
}