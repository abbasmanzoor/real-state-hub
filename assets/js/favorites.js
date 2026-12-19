/* =========================================================
   Favorites system + Customer Favorites page controller (Day 7)
   Used by public pages (via import) and customer/favorites.html (direct)
   ========================================================= */

import {
  getAll, getByIndex, add, remove, update,
} from './database.js';
import { getSession } from './auth.js';
import {
  hydrateIcons, showToast, escapeHtml, observeReveal,
} from './ui.js';
import { propertyCard } from './properties.js';

let favoritesPageRefresh = null;

/* ---------- Low-level DB helpers ---------- */

export async function getFavoriteRecords(customerId) {
  if (!customerId) return [];
  const list = await getByIndex('favorites', 'customerId', Number(customerId));
  return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function isPropertyFavorite(customerId, propertyId) {
  if (!customerId || !propertyId) return false;
  const list = await getByIndex('favorites', 'customerId', Number(customerId));
  return list.some((f) => Number(f.propertyId) === Number(propertyId));
}

export async function toggleFavoriteRecord(customerId, propertyId) {
  const list = await getByIndex('favorites', 'customerId', Number(customerId));
  const existing = list.find((f) => Number(f.propertyId) === Number(propertyId));

  if (existing) {
    await remove('favorites', existing.id);
    return { isFavorite: false, favoriteId: null };
  }

  const id = await add('favorites', {
    customerId: Number(customerId),
    propertyId: Number(propertyId),
    createdAt: Date.now(),
  });
  return { isFavorite: true, favoriteId: id };
}

export async function removeFavoriteByProperty(customerId, propertyId) {
  const list = await getByIndex('favorites', 'customerId', Number(customerId));
  const existing = list.find((f) => Number(f.propertyId) === Number(propertyId));
  if (existing) await remove('favorites', existing.id);
}

/* ---------- UI state sync ---------- */

export async function refreshFavoriteButtons(root = document) {
  if (!root) return;
  const buttons = root.querySelectorAll('[data-fav-id]');
  if (!buttons.length) return;

  const session = getSession();
  let favSet = new Set();

  if (session && session.role === 'customer') {
    const list = await getByIndex('favorites', 'customerId', Number(session.id));
    favSet = new Set(list.map((f) => Number(f.propertyId)));
  }

  buttons.forEach((btn) => {
    const pid = Number(btn.dataset.favId);
    const active = favSet.has(pid);
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));

    const label = btn.querySelector('.fav-label');
    if (label) label.textContent = active ? 'Saved' : 'Save';
  });
}

/* ---------- Global click binding ---------- */

export function initFavoritesGlobal() {
  if (!document.body || document.body.dataset.favBound === '1') return;
  document.body.dataset.favBound = '1';

  document.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-fav-id]');
    if (!btn) return;

    // If button inside <a>, prevent navigation; otherwise just handle
    if (btn.tagName === 'A') event.preventDefault();
    event.stopPropagation();

    const session = getSession();
    if (!session) {
      showToast('Please log in as a customer to save favorites.', 'info');
      const root = document.body.dataset.root || '';
      setTimeout(() => (location.href = `${root}login.html`), 800);
      return;
    }
    if (session.role !== 'customer') {
      showToast('Only customer accounts can save favorites.', 'info');
      return;
    }

    const propertyId = Number(btn.dataset.favId);
    if (!propertyId) return;

    try {
      const { isFavorite } = await toggleFavoriteRecord(session.id, propertyId);
      showToast(
        isFavorite ? 'Added to your favorites.' : 'Removed from favorites.',
        'success'
      );

      await refreshFavoriteButtons(document);

      document.dispatchEvent(new CustomEvent('favorites:changed', {
        detail: { propertyId, isFavorite },
      }));

      if (favoritesPageRefresh) {
        await favoritesPageRefresh();
      }
    } catch (error) {
      console.error(error);
      showToast('Could not update favorites.', 'error');
    }
  });
}

/* ---------- Customer Favorites Page (customer/favorites.html) ---------- */

async function initFavoritesPage() {
  const { requireRole, initShell, statCard } = await import('./dashboard.js');

  const session = await requireRole('customer');
  if (!session) return;

  initShell(session);
  initFavoritesGlobal();

  async function loadFavoritesPage() {
    const [favs, properties, users] = await Promise.all([
      getFavoriteRecords(session.id),
      getAll('properties'),
      getAll('users'),
    ]);

    const propMap = new Map(properties.map((p) => [p.id, p]));
    const agentMap = new Map(users.filter((u) => u.role === 'agent').map((u) => [u.id, u]));

    const favProperties = favs
      .map((f) => propMap.get(Number(f.propertyId)))
      .filter(Boolean);

    /* Stats */
    const grid = document.getElementById('statGrid');
    if (grid) {
      const forSale = favProperties.filter((p) => p.purpose === 'sale').length;
      const forRent = favProperties.filter((p) => p.purpose === 'rent').length;
      const cities = new Set(favProperties.map((p) => p.city).filter(Boolean)).size;

      grid.innerHTML = [
        statCard('heart', favProperties.length, 'Saved properties'),
        statCard('building', forSale, 'For sale'),
        statCard('key', forRent, 'For rent'),
        statCard('pin', cities, 'Cities'),
      ].join('');
      hydrateIcons(grid);
    }

    /* Grid */
    const wrap = document.getElementById('favoritesGrid');
    const empty = document.getElementById('emptyState');
    const clearBtn = document.getElementById('clearFavoritesBtn');
    const searchInput = document.getElementById('favSearch');

    const query = (searchInput?.value || '').trim().toLowerCase();

    const filtered = favProperties.filter((p) => {
      if (!query) return true;
      const agent = agentMap.get(p.agentId);
      return `${p.title} ${p.city} ${p.area} ${p.type} ${agent?.name || ''}`
        .toLowerCase()
        .includes(query);
    });

    if (clearBtn) clearBtn.hidden = favs.length === 0;

    if (!wrap) return;

    if (!filtered.length) {
      wrap.innerHTML = '';
      if (empty) empty.hidden = false;
      return;
    }

    if (empty) empty.hidden = true;

    wrap.innerHTML = filtered
      .map((p) => propertyCard(p, agentMap.get(p.agentId), '../'))
      .join('');

    hydrateIcons(wrap);
    await refreshFavoriteButtons(wrap);
    observeReveal(wrap);
  }

  favoritesPageRefresh = loadFavoritesPage;

  await loadFavoritesPage();

  /* Search */
  document.getElementById('favSearch')?.addEventListener('input', loadFavoritesPage);

  /* Clear all */
  document.getElementById('clearFavoritesBtn')?.addEventListener('click', async () => {
    if (!confirm('Remove all saved properties?')) return;
    try {
      const favs = await getFavoriteRecords(session.id);
      for (const f of favs) {
        await remove('favorites', f.id);
      }
      showToast('All favorites removed.', 'success');
      await loadFavoritesPage();
    } catch (error) {
      console.error(error);
      showToast('Could not clear favorites.', 'error');
    }
  });
}

/* ---------- Auto-init ---------- */

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoInit);
} else {
  autoInit();
}

function autoInit() {
  if (!document.body) return;

  if (document.body.dataset.page === 'favorites') {
    initFavoritesPage().catch((error) => {
      console.error(error);
      showToast('Could not load favorites.', 'error');
    });
  } else {
    initFavoritesGlobal();
  }
}