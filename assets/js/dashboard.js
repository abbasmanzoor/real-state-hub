/* =========================================================
   Dashboard shell — guard, identity, sidebar, bell, pagination
   Day 9 Hardened: session & DB verification
   ========================================================= */

import { get } from './database.js';
import { getSession, setSession, clearSession, logoutUser } from './auth.js';
import { hydrateIcons, initSoonLinks, showToast, escapeHtml } from './ui.js';
import { initNotificationBell } from './notifications.js';
import { isValidRole } from './security.js';

const ROLE_LABEL = {
  admin: 'Administrator',
  agent: 'Property agent',
  customer: 'Customer',
};

function buildFallbackAvatar(user = {}) {
  const key = user.email || user.name || user.id || 'user';
  return `https://i.pravatar.cc/160?u=${encodeURIComponent(String(key))}`;
}

export async function requireRole(...allowedRoles) {
  const session = getSession();
  const root = document.body.dataset.root || '../';

  if (!session || !isValidRole(session.role)) {
    clearSession();
    location.replace(`${root}login.html`);
    return null;
  }

  let user = null;
  try {
    user = await get('users', session.id);
  } catch (error) {
    console.error('[guard]', error);
  }

  if (!user || user.active === false) {
    clearSession();
    location.replace(`${root}login.html`);
    return null;
  }

  if (allowedRoles.length && !allowedRoles.includes(user.role)) {
    location.replace(`${root}${user.role}/index.html`);
    return null;
  }

  if (!user.avatar) user.avatar = buildFallbackAvatar(user);

  setSession(user);
  return user;
}

export function initShell(session) {
  document.documentElement.classList.add('js-ready');

  hydrateIcons();
  initSoonLinks();
  syncShellIdentity(session);
  hydrateIcons();

  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sideOverlay');
  const toggle = document.getElementById('sideToggle');

  if (toggle && toggle.dataset.shellBound !== '1') {
    toggle.dataset.shellBound = '1';
    toggle.addEventListener('click', () => {
      sidebar?.classList.toggle('is-open');
      overlay?.classList.toggle('is-visible');
    });
  }

  if (overlay && overlay.dataset.shellBound !== '1') {
    overlay.dataset.shellBound = '1';
    overlay.addEventListener('click', () => {
      sidebar?.classList.remove('is-open');
      overlay?.classList.remove('is-visible');
    });
  }

  if (document.body.dataset.logoutBound !== '1') {
    document.body.dataset.logoutBound = '1';
    document.addEventListener('click', (event) => {
      if (event.target.closest('[data-logout]')) {
        event.preventDefault();
        logoutUser();
      }
    });
  }

  initNotificationBell(session).catch((err) => console.warn('[bell]', err));
}

export function syncShellIdentity(session = {}) {
  const role = session.role || 'customer';
  const roleLabel = ROLE_LABEL[role] || role;

  const name = (session.name && String(session.name).trim())
    || (session.email ? String(session.email).split('@')[0] : '')
    || roleLabel
    || 'User';

  const avatar = session.avatar || buildFallbackAvatar({ ...session, name });

  document.querySelectorAll('[data-user-name]').forEach((el) => {
    el.textContent = name;
  });

  document.querySelectorAll('[data-user-role]').forEach((el) => {
    el.textContent = roleLabel;
  });

  document.querySelectorAll('[data-user-avatar]').forEach((el) => {
    if (el.tagName === 'IMG') {
      el.src = avatar;
      el.alt = name;
      el.onerror = () => {
        el.onerror = null;
        el.src = buildFallbackAvatar({ ...session, name });
      };
    }
  });

  const profileImg = document.getElementById('profileAvatarImg');
  if (profileImg) {
    profileImg.src = avatar;
    profileImg.alt = name;
  }

  document.querySelectorAll('[data-profile-name]').forEach((el) => {
    el.textContent = name;
  });

  document.querySelectorAll('[data-profile-email]').forEach((el) => {
    el.textContent = session.email || '';
  });

  document.querySelectorAll('[data-profile-role]').forEach((el) => {
    el.textContent = roleLabel;
  });
}

export function statCard(iconName, value, label) {
  return `
  <article class="stat">
    <span class="tile-icon"><span data-icon="${iconName}"></span></span>
    <div>
      <div class="stat-value">${value}</div>
      <div class="stat-label">${label}</div>
    </div>
  </article>`;
}

export function tableRow(cells) {
  return `<tr>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`;
}

export function renderTablePagination({
  containerId,
  totalItems,
  page,
  pageSize,
  onPage,
  label = 'items',
}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  if (!totalItems) {
    container.innerHTML = '';
    return;
  }

  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const buttons = [];

  buttons.push(`
    <button class="tpage-btn" type="button" data-tpage="${safePage - 1}"
            ${safePage === 1 ? 'disabled' : ''}>Prev</button>`);

  for (let i = 1; i <= totalPages; i += 1) {
    if (totalPages > 7 && Math.abs(i - safePage) > 1 && i !== 1 && i !== totalPages) {
      if (i === 2 || i === totalPages - 1) {
        buttons.push('<span class="muted" style="padding:0 .2rem">…</span>');
      }
      continue;
    }
    buttons.push(`
      <button class="tpage-btn ${i === safePage ? 'is-active' : ''}" type="button" data-tpage="${i}">
        ${i}
      </button>`);
  }

  buttons.push(`
    <button class="tpage-btn" type="button" data-tpage="${safePage + 1}"
            ${safePage === totalPages ? 'disabled' : ''}>Next</button>`);

  container.innerHTML = `
    <div class="table-pagination">
      <span class="table-pagination-info">
        Showing ${start}–${end} of ${totalItems} ${escapeHtml(label)}
      </span>
      <div class="table-pagination-controls">
        ${buttons.join('')}
      </div>
    </div>`;

  container.querySelectorAll('[data-tpage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = Number(btn.dataset.tpage);
      if (next < 1 || next > totalPages || next === safePage) return;
      onPage(next);
    });
  });
}

export { showToast };