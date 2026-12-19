/* =========================================================
   Customer Dashboard controller (Day 7)
   Stats, upcoming visit, saved properties, inquiries, appointments, notifications
   ========================================================= */

import { requireRole, initShell, statCard, tableRow } from './dashboard.js';
import {
  getAll, getByIndex, update,
} from './database.js';
import {
  hydrateIcons, showToast, escapeHtml, formatDate,
} from './ui.js';
import { formatPKR } from './properties.js';
import {
  initFavoritesGlobal, refreshFavoriteButtons, getFavoriteRecords,
} from './favorites.js';

let session = null;

init();

async function init() {
  session = await requireRole('customer');
  if (!session) return;

  initShell(session);
  initFavoritesGlobal();

  document.addEventListener('favorites:changed', () => {
    loadCustomer(session).catch((error) => console.error(error));
  });

  try {
    await loadCustomer(session);
  } catch (error) {
    console.error(error);
    showToast('Customer dashboard could not be loaded.', 'error');
  }

  bindMarkAllRead();
}

async function loadCustomer(user) {
  const [
    properties,
    users,
    favorites,
    inquiries,
    appointments,
    notifications,
  ] = await Promise.all([
    getAll('properties'),
    getAll('users'),
    getFavoriteRecords(user.id),
    getByIndex('inquiries', 'customerId', user.id),
    getByIndex('appointments', 'customerId', user.id),
    getByIndex('notifications', 'userId', user.id),
  ]);

  const propMap = new Map(properties.map((p) => [p.id, p]));
  const agentMap = new Map(
    users.filter((u) => u.role === 'agent').map((u) => [u.id, u])
  );

  const myFavProperties = favorites
    .map((f) => propMap.get(Number(f.propertyId)))
    .filter(Boolean);

  const myInquiries = [...inquiries].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const myAppointments = [...appointments].sort((a, b) =>
    `${b.date}T${b.time || '00:00'}`.localeCompare(`${a.date}T${a.time || '00:00'}`)
  );
  const myNotifications = [...notifications].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const upcoming = getUpcomingAppointment(myAppointments);

  /* Main Stats */
  const grid = document.getElementById('statGrid');
  if (grid) {
    grid.innerHTML = [
      statCard('heart', myFavProperties.length, 'Saved properties'),
      statCard('mail', myInquiries.length, 'Inquiries sent'),
      statCard('calendar', myAppointments.length, 'Visits booked'),
      statCard('clock', upcoming ? 1 : 0, 'Upcoming visit'),
    ].join('');
    hydrateIcons(grid);
  }

  renderProfileStrip(user);
  renderUpcomingVisit(upcoming, propMap, agentMap);
  renderSavedProperties(myFavProperties, agentMap);
  renderRecentInquiries(myInquiries, propMap);
  renderRecentAppointments(myAppointments, propMap);
  renderNotifications(myNotifications);
}

function getUpcomingAppointment(appointments) {
  const now = new Date();
  const candidates = appointments.filter((a) => {
    const status = a.status || 'pending';
    if (status !== 'pending' && status !== 'approved') return false;
    const d = new Date(`${a.date}T${a.time || '00:00'}:00`);
    return !Number.isNaN(d.getTime()) && d.getTime() >= now.getTime() - 3600000;
  });

  candidates.sort((a, b) =>
    `${a.date}T${a.time || '00:00'}`.localeCompare(`${b.date}T${b.time || '00:00'}`)
  );

  return candidates[0] || null;
}

function renderProfileStrip(user) {
  const nameEls = document.querySelectorAll('[data-profile-name]');
  nameEls.forEach((el) => (el.textContent = user.name || 'Customer'));

  const emailEls = document.querySelectorAll('[data-profile-email]');
  emailEls.forEach((el) => (el.textContent = user.email || ''));

  const phoneEls = document.querySelectorAll('[data-profile-phone]');
  phoneEls.forEach((el) => (el.textContent = user.phone || 'No phone added'));

  const joinedEls = document.querySelectorAll('[data-profile-joined]');
  joinedEls.forEach((el) => (el.textContent = formatDate(user.createdAt)));
}

function renderUpcomingVisit(appt, propMap, agentMap) {
  const box = document.getElementById('upcomingVisit');
  if (!box) return;

  if (!appt) {
    box.innerHTML = `
      <div class="empty-state" style="padding:1.4rem">
        <p style="margin-bottom:.8rem">No upcoming visits scheduled.</p>
        <a class="btn btn-outline btn-sm" href="../properties.html">
          <span data-icon="search"></span> Find a property to visit
        </a>
      </div>`;
    hydrateIcons(box);
    return;
  }

  const prop = propMap.get(Number(appt.propertyId));
  const agent = appt.agentId ? agentMap.get(Number(appt.agentId)) : null;
  const status = appt.status || 'pending';
  const cover = (prop?.images && prop.images[0]) || '';

  box.innerHTML = `
    <div class="upcoming-visit-card">
      <div class="upcoming-visit-media">
        <img src="${escapeHtml(cover)}" alt="${escapeHtml(prop?.title || 'Property')}">
      </div>
      <div class="upcoming-visit-body">
        <div style="display:flex;justify-content:space-between;gap:.6rem;align-items:center;flex-wrap:wrap">
          <span class="appt-status appt-status--${escapeHtml(status)}">${status}</span>
          <span class="muted">${agent ? `Agent: ${escapeHtml(agent.name)}` : 'Agent: Unassigned'}</span>
        </div>
        <h3 style="margin-top:.55rem">${prop ? escapeHtml(prop.title) : 'Property #' + appt.propertyId}</h3>
        <p class="cell-sub">${prop ? `${escapeHtml(prop.area)}, ${escapeHtml(prop.city)}` : ''}</p>
        <p class="upcoming-visit-slot">
          <span data-icon="calendar"></span> ${formatDateOnly(appt.date)}
          <span data-icon="clock"></span> ${escapeHtml(appt.time || '—')}
        </p>
        <div style="display:flex;gap:.55rem;flex-wrap:wrap;margin-top:.75rem">
          ${prop ? `<a class="btn btn-outline btn-sm" href="../property-details.html?id=${prop.id}">View property</a>` : ''}
          <a class="btn btn-primary btn-sm" href="appointments.html">Manage visits</a>
        </div>
      </div>
    </div>`;
  hydrateIcons(box);
}

function renderSavedProperties(list, agentMap) {
  const grid = document.getElementById('savedPropertiesGrid');
  const empty = document.getElementById('savedEmpty');
  if (!grid) return;

  const items = list.slice(0, 3);

  if (!items.length) {
    grid.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }

  if (empty) empty.hidden = true;

  // Import propertyCard dynamically to avoid circular top-level issues
  import('./properties.js').then(({ propertyCard }) => {
    grid.innerHTML = items
      .map((p) => propertyCard(p, agentMap.get(p.agentId), '../'))
      .join('');
    hydrateIcons(grid);
    refreshFavoriteButtons(grid);
  });
}

function renderRecentInquiries(list, propMap) {
  const tbody = document.querySelector('#recentInquiriesTable tbody');
  if (!tbody) return;

  const recent = list.slice(0, 5);

  if (!recent.length) {
    tbody.innerHTML = tableRow([
      '<span class="cell-sub">No inquiries yet.</span>', '—', '—', '—',
    ]);
    return;
  }

  tbody.innerHTML = recent.map((inq) => {
    const prop = propMap.get(Number(inq.propertyId));
    const status = inq.status || 'new';
    return tableRow([
      `<div class="cell-title">${prop ? escapeHtml(prop.title) : 'Property #' + inq.propertyId}</div>
       <div class="cell-sub">${prop ? `${escapeHtml(prop.area)}, ${escapeHtml(prop.city)}` : ''}</div>`,
      `<div class="cell-sub" style="max-width:240px;white-space:normal">${escapeHtml((inq.message || '').slice(0, 90))}${(inq.message || '').length > 90 ? '…' : ''}</div>`,
      `<span class="inq-status-pill inq-status--${escapeHtml(status)}">${escapeHtml(status)}</span>`,
      `<span class="cell-sub">${formatDate(inq.createdAt)}</span>`,
    ]);
  }).join('');
}

function renderRecentAppointments(list, propMap) {
  const tbody = document.querySelector('#recentAppointmentsTable tbody');
  if (!tbody) return;

  const recent = list.slice(0, 5);

  if (!recent.length) {
    tbody.innerHTML = tableRow([
      '<span class="cell-sub">No visits booked yet.</span>', '—', '—',
    ]);
    return;
  }

  tbody.innerHTML = recent.map((appt) => {
    const prop = propMap.get(Number(appt.propertyId));
    const status = appt.status || 'pending';
    return tableRow([
      `<div class="cell-title">${prop ? escapeHtml(prop.title) : 'Property #' + appt.propertyId}</div>
       <div class="cell-sub">${prop ? `${escapeHtml(prop.area)}, ${escapeHtml(prop.city)}` : ''}</div>`,
      `<div class="appt-date">
         <strong>${formatDateOnly(appt.date)}</strong>
         <span><span data-icon="clock"></span> ${escapeHtml(appt.time || '—')}</span>
       </div>`,
      `<span class="appt-status appt-status--${escapeHtml(status)}">${escapeHtml(status)}</span>`,
    ]);
  }).join('');
}

function renderNotifications(list) {
  const wrap = document.getElementById('notificationsList');
  const badge = document.getElementById('unreadCount');
  const markBtn = document.getElementById('markAllReadBtn');
  if (!wrap) return;

  const unread = list.filter((n) => !n.read).length;

  if (badge) {
    badge.textContent = String(unread);
    badge.hidden = unread === 0;
  }
  if (markBtn) markBtn.hidden = unread === 0;

  if (!list.length) {
    wrap.innerHTML = '<p class="cell-sub" style="padding:.8rem">No notifications yet.</p>';
    return;
  }

  wrap.innerHTML = list.slice(0, 6).map((n) => `
    <div class="notif-item ${n.read ? '' : 'is-unread'}">
      <span class="notif-dot"></span>
      <div style="flex:1;min-width:0">
        <strong>${escapeHtml(n.title || 'Notification')}</strong>
        <p>${escapeHtml(n.message || '')}</p>
        <span class="cell-sub">${formatDate(n.createdAt)}</span>
      </div>
      ${!n.read ? `<button class="btn-icon-sm" type="button" title="Mark read" data-read-id="${n.id}">
        <span data-icon="check"></span>
      </button>` : ''}
    </div>
  `).join('');

  hydrateIcons(wrap);

  wrap.querySelectorAll('[data-read-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.readId);
      try {
        await update('notifications', id, { read: true });
        await loadCustomer(session);
      } catch (error) {
        console.error(error);
        showToast('Could not mark as read.', 'error');
      }
    });
  });
}

function bindMarkAllRead() {
  const btn = document.getElementById('markAllReadBtn');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    try {
      const list = await getByIndex('notifications', 'userId', session.id);
      const unread = list.filter((n) => !n.read);
      for (const n of unread) {
        await update('notifications', n.id, { read: true });
      }
      showToast('All notifications marked as read.', 'success');
      await loadCustomer(session);
    } catch (error) {
      console.error(error);
      showToast('Could not update notifications.', 'error');
    }
  });
}

function formatDateOnly(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  });
}