/* =========================================================
   Public agents directory controller (Day 4)
   Used by: agents.html
   ========================================================= */

import { getAll } from './database.js';
import { seedIfEmpty } from '../../database/seed.js';
import {
  hydrateIcons, showToast, escapeHtml, observeReveal,
} from './ui.js';
import { initPublicShell } from './public-shell.js';

let ALL_AGENTS = [];
let ALL_PROFILES = [];
let ALL_PROPERTIES = [];

init();

async function init() {
  initPublicShell({ active: 'agents' });

  try {
    await seedIfEmpty();
  } catch (error) {
    console.warn('[seed]', error);
  }

  try {
    await loadData();
    renderAgents();
  } catch (error) {
    console.error(error);
    showToast('Could not load agents.', 'error');
  }

  const search = document.getElementById('agentSearch');
  search?.addEventListener('input', renderAgents);
  observeReveal();
}

async function loadData() {
  const [users, profiles, properties] = await Promise.all([
    getAll('users'),
    getAll('agentProfiles'),
    getAll('properties'),
  ]);

  ALL_AGENTS = users.filter((u) => u.role === 'agent' && u.active !== false);
  ALL_PROFILES = profiles;
  ALL_PROPERTIES = properties;

  const countEl = document.getElementById('agentCount');
  if (countEl) countEl.textContent = String(ALL_AGENTS.length);
}

function renderAgents() {
  const grid = document.getElementById('agentGrid');
  const empty = document.getElementById('emptyAgents');
  if (!grid) return;

  const query = (document.getElementById('agentSearch')?.value || '').trim().toLowerCase();

  const filtered = ALL_AGENTS.filter((agent) => {
    if (!query) return true;
    const profile = ALL_PROFILES.find((p) => p.userId === agent.id) || {};
    const cities = [...new Set(
      ALL_PROPERTIES.filter((p) => p.agentId === agent.id).map((p) => p.city)
    )].join(' ');
    const hay = `${agent.name} ${agent.email} ${profile.agency || ''} ${profile.bio || ''} ${cities}`.toLowerCase();
    return hay.includes(query);
  });

  if (!filtered.length) {
    grid.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }

  if (empty) empty.hidden = true;

  grid.innerHTML = filtered.map((agent) => {
    const profile = ALL_PROFILES.find((p) => p.userId === agent.id) || {};
    const props = ALL_PROPERTIES.filter((p) => p.agentId === agent.id);
    const cities = [...new Set(props.map((p) => p.city).filter(Boolean))];

    return `
    <article class="agent-card agent-card--rich reveal">
      <div class="agent-photo">
        <img src="${escapeHtml(agent.avatar || '')}" alt="${escapeHtml(agent.name)}" loading="lazy">
      </div>

      <h3>${escapeHtml(agent.name)}</h3>
      <p class="agent-role">${escapeHtml(profile.agency || 'Property consultant')}</p>

      <div class="agent-meta">
        <span><span data-icon="star"></span> ${profile.rating ?? '4.8'}</span>
        <span>${escapeHtml(profile.experience || 'New')}</span>
        <span>${props.length} listings</span>
      </div>

      ${profile.bio ? `<p class="agent-bio">${escapeHtml(profile.bio)}</p>` : ''}

      ${cities.length ? `
        <p class="agent-cities">
          <span data-icon="pin"></span> ${escapeHtml(cities.join(', '))}
        </p>` : ''}

      <div class="agent-actions">
        <a class="btn btn-primary btn-sm" href="properties.html?agent=${agent.id}">
          View listings
        </a>
        <a class="btn btn-outline btn-sm" href="contact.html?agent=${agent.id}">
          Contact
        </a>
      </div>
    </article>`;
  }).join('');

  hydrateIcons(grid);
  observeReveal(grid);
}