/* =========================================================
   Public property details controller (Day 7)
   Gallery, specs, agent card, favorite button, inquiry/visit modal
   ========================================================= */

import { get, getAll } from './database.js';
import {
  getPropertyImages, formatPKR, propertyCard, getAgentNameMap,
} from './properties.js';
import {
  hydrateIcons, observeReveal, initSoonLinks,
} from './ui.js';
import { initPublicShell } from './public-shell.js';
import { handleBookingAction } from './booking.js';
import {
  initFavoritesGlobal, refreshFavoriteButtons,
} from './favorites.js';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80';

let galleryImages = [];
let currentIndex = 0;
let currentProperty = null;

init();

async function init() {
  initPublicShell({ active: 'properties' });
  initSoonLinks();
  initFavoritesGlobal();

  const params = new URLSearchParams(location.search);
  const id = Number(params.get('id'));

  if (!id) {
    showNotFound();
    return;
  }

  try {
    const property = await get('properties', id);
    if (!property) {
      showNotFound();
      return;
    }

    currentProperty = property;

    const [storedImages, agent, profiles, allProperties, agentMap] = await Promise.all([
      getPropertyImages(id),
      property.agentId ? get('users', property.agentId) : Promise.resolve(null),
      getAll('agentProfiles'),
      getAll('properties'),
      getAgentNameMap(),
    ]);

    galleryImages = storedImages.length
      ? storedImages.map((r) => r.dataUrl)
      : [...(property.images || [])];

    if (!galleryImages.length) galleryImages = [FALLBACK_IMAGE];

    const profile = agent ? profiles.find((p) => p.userId === agent.id) : null;

    renderDetails(property, agent, profile);
    renderSimilar(property, allProperties, agentMap);
  } catch (error) {
    console.error(error);
    showNotFound();
  }
}

function showNotFound() {
  const shell = document.getElementById('detailsRoot');
  if (!shell) return;

  shell.innerHTML = `
    <div class="empty-state surface-raised" style="padding:3rem 1.5rem">
      <span class="tile-icon" style="margin:0 auto 1rem"><span data-icon="building"></span></span>
      <h2 style="margin-bottom:.5rem">Property not found</h2>
      <p style="margin-bottom:1.4rem">The listing you are looking for does not exist or was removed.</p>
      <a class="btn btn-primary" href="properties.html">
        <span data-icon="arrow"></span> Browse all properties
      </a>
    </div>`;
  hydrateIcons(shell);
}

function renderDetails(property, agent, profile) {
  const shell = document.getElementById('detailsRoot');
  if (!shell) return;

  document.title = `${property.title} — Real State Hub`;

  currentIndex = 0;
  const cover = galleryImages[0];
  const isRent = property.purpose === 'rent';

  const priceText = isRent
    ? `${formatPKR(property.price)}<small>/month</small>`
    : formatPKR(property.price);

  const status = property.status || 'available';
  const statusBadge = status !== 'available'
    ? `<span class="p-status p-status--${escapeHtml(status)}">${escapeHtml(status)}</span>`
    : '';

  const agentBlock = agent
    ? `<div class="agent-strip">
         <img src="${escapeHtml(agent.avatar || '')}" alt="${escapeHtml(agent.name)}">
         <div style="flex:1">
           <strong>${escapeHtml(agent.name)}</strong>
           <span>${escapeHtml(profile?.agency || 'Property consultant')} · ${escapeHtml(profile?.experience || 'Experienced')}</span>
         </div>
         <a class="btn btn-outline btn-sm" href="properties.html?agent=${agent.id}">Listings</a>
       </div>`
    : `<div class="agent-strip">
         <div><strong>Unassigned agent</strong><span>Contact our office for viewing</span></div>
       </div>`;

  shell.innerHTML = `
    <div class="details-grid">
      <section class="surface details-gallery">
        <div class="details-main-media">
          <img id="detailsMainImg" src="${escapeHtml(cover)}" alt="${escapeHtml(property.title)}">
          <div class="gallery-controls">
            <button class="gallery-nav" id="galleryPrev" type="button" aria-label="Previous image">
              <span data-icon="arrow" style="transform:rotate(180deg)"></span>
            </button>
            <span class="gallery-counter" id="galleryCounter">1 / ${galleryImages.length}</span>
            <button class="gallery-nav" id="galleryNext" type="button" aria-label="Next image">
              <span data-icon="arrow"></span>
            </button>
          </div>
          <div class="p-badges" style="position:absolute;top:.8rem;left:.8rem">
            <span class="p-badge ${isRent ? 'p-badge--rent' : ''}">${isRent ? 'For Rent' : 'For Sale'}</span>
            ${property.featured ? '<span class="p-badge p-badge--star">Featured</span>' : ''}
          </div>
          ${statusBadge}
        </div>

        <div class="thumb-strip" id="thumbStrip">
          ${galleryImages.map((src, i) => `
            <button class="thumb-btn ${i === 0 ? 'is-active' : ''}" type="button" data-thumb-index="${i}">
              <img src="${escapeHtml(src)}" alt="Thumbnail ${i + 1}">
            </button>`).join('')}
        </div>
      </section>

      <aside class="surface details-info">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:.6rem;flex-wrap:wrap">
          <span class="tag tag--${property.purpose}">${isRent ? 'For Rent' : 'For Sale'}</span>
          <span class="muted">${escapeHtml(property.type)} · Listed ${formatDate(property.createdAt)}</span>
        </div>

        <h1>${escapeHtml(property.title)}</h1>

        <p class="p-loc" style="font-size:.9rem">
          <span data-icon="pin"></span>
          ${escapeHtml(property.address || property.area)}, ${escapeHtml(property.city)}
        </p>

        <div class="details-price">${priceText}</div>

        <div class="details-specs">
          <div class="spec-pill"><span data-icon="bed"></span> ${property.bedrooms} Bedrooms</div>
          <div class="spec-pill"><span data-icon="bath"></span> ${property.bathrooms} Bathrooms</div>
          <div class="spec-pill"><span data-icon="area"></span> ${Number(property.areaSize || 0).toLocaleString()} ${escapeHtml(property.areaUnit || 'sqft')}</div>
          <div class="spec-pill"><span data-icon="tag"></span> ${escapeHtml(property.type)}</div>
        </div>

        <p class="details-desc">${escapeHtml(property.description)}</p>

        ${agentBlock}

        <div class="details-cta">
          <button class="btn btn-primary" type="button" data-action="inquiry">
            <span data-icon="mail"></span> Send inquiry
          </button>
          <button class="btn btn-brass" type="button" data-action="visit">
            <span data-icon="calendar"></span> Book a visit
          </button>
          <button class="btn btn-outline fav-toggle-btn" type="button"
                  data-fav-id="${property.id}" aria-pressed="false">
            <span data-icon="heart"></span>
            <span class="fav-label">Save</span>
          </button>
        </div>
      </aside>
    </div>

    <section class="section" id="similarSection" hidden>
      <div class="section-head">
        <div>
          <span class="eyebrow">Similar homes</span>
          <h2>You may also like</h2>
        </div>
      </div>
      <div class="property-grid" id="similarGrid"></div>
    </section>`;

  hydrateIcons(shell);
  refreshFavoriteButtons(shell);
  bindGallery();
  bindActionButtons();
}

function bindGallery() {
  const mainImg = document.getElementById('detailsMainImg');
  const counter = document.getElementById('galleryCounter');
  const prev = document.getElementById('galleryPrev');
  const next = document.getElementById('galleryNext');
  const strip = document.getElementById('thumbStrip');

  const update = () => {
    if (mainImg) mainImg.src = galleryImages[currentIndex];
    if (counter) counter.textContent = `${currentIndex + 1} / ${galleryImages.length}`;
    strip?.querySelectorAll('.thumb-btn').forEach((b, idx) => {
      b.classList.toggle('is-active', idx === currentIndex);
    });
  };

  prev?.addEventListener('click', () => {
    currentIndex = (currentIndex - 1 + galleryImages.length) % galleryImages.length;
    update();
  });

  next?.addEventListener('click', () => {
    currentIndex = (currentIndex + 1) % galleryImages.length;
    update();
  });

  strip?.querySelectorAll('[data-thumb-index]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentIndex = Number(btn.dataset.thumbIndex);
      update();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (!document.getElementById('detailsMainImg')) return;
    if (e.key === 'ArrowLeft') prev?.click();
    if (e.key === 'ArrowRight') next?.click();
  });
}

function bindActionButtons() {
  document.querySelectorAll('[data-action="inquiry"], [data-action="visit"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.action === 'inquiry' ? 'inquiry' : 'visit';
      handleBookingAction(type, currentProperty);
    });
  });
}

function renderSimilar(current, allProperties, agentMap) {
  const section = document.getElementById('similarSection');
  const grid = document.getElementById('similarGrid');
  if (!section || !grid) return;

  const similar = allProperties
    .filter((p) => p.id !== current.id)
    .filter((p) => p.city === current.city || p.type === current.type || p.purpose === current.purpose)
    .sort((a, b) => {
      const aScore = (a.city === current.city ? 2 : 0) + (a.type === current.type ? 1 : 0);
      const bScore = (b.city === current.city ? 2 : 0) + (b.type === current.type ? 1 : 0);
      return bScore - aScore;
    })
    .slice(0, 3);

  if (!similar.length) return;

  section.hidden = false;
  grid.innerHTML = similar
    .map((p) => propertyCard(p, agentMap.get(p.agentId), ''))
    .join('');

  hydrateIcons(grid);
  refreshFavoriteButtons(grid);
  observeReveal(grid);
}

function formatDate(ts) {
  if (!ts) return 'recently';
  return new Date(ts).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

function escapeHtml(v = '') {
  return String(v).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}