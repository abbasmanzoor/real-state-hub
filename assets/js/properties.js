/* =========================================================
   Property helpers + image compression + IndexedDB sync
   Updated Day 7: heart button uses data-fav-id (NO data-soon)
   ========================================================= */

import { getAll, add, getByIndex, remove } from './database.js';
import { escapeHtml } from './ui.js';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=900&q=80';

export function formatPKR(value) {
  const amount = Number(value) || 0;

  if (amount >= 10000000) {
    return `PKR ${(amount / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (amount >= 100000) {
    return `PKR ${(amount / 100000).toFixed(1).replace(/\.0$/, '')} Lac`;
  }
  return `PKR ${new Intl.NumberFormat('en-US').format(amount)}`;
}

export function propertyCard(property, agent, root = '') {
  const cover = (property.images && property.images[0]) || FALLBACK_IMAGE;
  const isRent = property.purpose === 'rent';
  const detailHref = `${root}property-details.html?id=${property.id}`;

  const purposeBadge = isRent
    ? '<span class="p-badge p-badge--rent">For Rent</span>'
    : '<span class="p-badge">For Sale</span>';

  const featuredBadge = property.featured
    ? '<span class="p-badge p-badge--star">Featured</span>'
    : '';

  const statusBadge = property.status && property.status !== 'available'
    ? `<span class="p-status p-status--${escapeHtml(property.status)}">${escapeHtml(property.status)}</span>`
    : '';

  const price = isRent
    ? `${formatPKR(property.price)}<small>/mo</small>`
    : formatPKR(property.price);

  const agentBlock = agent
    ? `<span class="p-agent">
         <img src="${escapeHtml(agent.avatar || '')}" alt="${escapeHtml(agent.name)}" loading="lazy">
         ${escapeHtml(agent.name)}
       </span>`
    : '<span class="p-agent">Unassigned</span>';

  return `
  <article class="p-card reveal">
    <div class="p-media">
      <img src="${escapeHtml(cover)}" alt="${escapeHtml(property.title)}" loading="lazy"
           onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}'">
      <div class="p-badges">${purposeBadge}${featuredBadge}</div>
      ${statusBadge}
      <button class="p-fav" type="button"
              data-fav-id="${property.id}"
              aria-pressed="false"
              aria-label="Save ${escapeHtml(property.title)}">
        <span data-icon="heart"></span>
      </button>
    </div>

    <div class="p-body">
      <div class="p-top">
        <h3 class="p-title">${escapeHtml(property.title)}</h3>
        <span class="p-price">${price}</span>
      </div>

      <p class="p-loc">
        <span data-icon="pin"></span>
        ${escapeHtml(property.area)}, ${escapeHtml(property.city)}
      </p>

      <ul class="p-meta">
        <li><span data-icon="bed"></span>${property.bedrooms} Beds</li>
        <li><span data-icon="bath"></span>${property.bathrooms} Baths</li>
        <li><span data-icon="area"></span>${Number(property.areaSize || 0).toLocaleString()} ${escapeHtml(property.areaUnit || 'sqft')}</li>
      </ul>

      <div class="p-foot">
        ${agentBlock}
        <a class="btn btn-outline btn-sm" href="${detailHref}">
          View details
        </a>
      </div>
    </div>
  </article>`;
}

export async function getPropertiesSorted() {
  const list = await getAll('properties');
  return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function getAgentNameMap() {
  const users = await getAll('users');
  const map = new Map();
  users.filter((u) => u.role === 'agent').forEach((u) => map.set(u.id, u));
  return map;
}

export function compressImageFile(file, maxWidth = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG or WebP).'));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      reject(new Error('Image is too large. Maximum size is 5 MB per photo.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#F7F3EA';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        try {
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        } catch (err) {
          reject(new Error('Image could not be compressed.'));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function savePropertyImages(propertyId, dataUrls = []) {
  const existing = await getByIndex('propertyImages', 'propertyId', propertyId);
  for (const rec of existing) {
    await remove('propertyImages', rec.id);
  }

  for (let i = 0; i < dataUrls.length; i += 1) {
    await add('propertyImages', {
      propertyId,
      dataUrl: dataUrls[i],
      isCover: i === 0,
      createdAt: Date.now(),
    });
  }
}

export async function getPropertyImages(propertyId) {
  const list = await getByIndex('propertyImages', 'propertyId', propertyId);
  return list.sort((a, b) => {
    if (a.isCover && !b.isCover) return -1;
    if (!a.isCover && b.isCover) return 1;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });
}

export async function deletePropertyImages(propertyId) {
  const list = await getByIndex('propertyImages', 'propertyId', propertyId);
  for (const rec of list) {
    await remove('propertyImages', rec.id);
  }
}