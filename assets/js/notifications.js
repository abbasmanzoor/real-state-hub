/* =========================================================
   Day 8–10 — Notification Centre (Topbar bell + popover)
   Fixed: closes when sidebar opens / overlay clicked / Esc pressed
   ========================================================= */

import {
  getAll, getByIndex, add, update,
} from './database.js';
import {
  hydrateIcons, escapeHtml, formatDate, showToast,
} from './ui.js';

let activeSession = null;
let popoverEl = null;

export async function initNotificationBell(session) {
  activeSession = session;
  if (!session) return;

  ensureBellButton();
  ensurePopover();
  bindGlobalEvents();

  try {
    await syncSystemNotifications(session);
    await refreshBellState();
  } catch (error) {
    console.error('[notifications]', error);
  }
}

function ensureBellButton() {
  const btn = document.getElementById('notifBellBtn');
  if (btn) return;

  const actions = document.querySelector('.topbar-actions');
  if (!actions) return;

  const wrapper = document.createElement('button');
  wrapper.type = 'button';
  wrapper.className = 'icon-btn notif-btn';
  wrapper.id = 'notifBellBtn';
  wrapper.setAttribute('aria-label', 'Notifications');
  wrapper.innerHTML = `
    <span data-icon="bell"></span>
    <span class="notif-badge" id="notifBadge" hidden>0</span>`;
  actions.prepend(wrapper);
  hydrateIcons(wrapper);
}

function ensurePopover() {
  if (popoverEl) return;

  popoverEl = document.createElement('div');
  popoverEl.className = 'notif-popover';
  popoverEl.id = 'notifPopover';
  popoverEl.innerHTML = `
    <div class="notif-pop-head">
      <h4>Notifications</h4>
      <button class="btn btn-ghost btn-sm" id="notifMarkAllBtn" type="button">
        <span data-icon="check"></span> Mark all read
      </button>
    </div>
    <div class="notif-pop-list" id="notifPopList"></div>
    <div class="notif-pop-foot">
      <span id="notifUnreadLabel">0 unread</span>
      <button class="btn btn-outline btn-sm" id="notifRefreshBtn" type="button">
        <span data-icon="refresh"></span> Refresh
      </button>
    </div>`;

  document.body.appendChild(popoverEl);
  hydrateIcons(popoverEl);

  popoverEl.querySelector('#notifMarkAllBtn')?.addEventListener('click', markAllRead);
  popoverEl.querySelector('#notifRefreshBtn')?.addEventListener('click', async () => {
    await refreshBellState();
    showToast('Notifications refreshed.', 'info');
  });
}

function closePopover() {
  popoverEl?.classList.remove('is-open');
}

function bindGlobalEvents() {
  if (document.body.dataset.notifBound === '1') return;
  document.body.dataset.notifBound = '1';

  document.addEventListener('click', (event) => {
    const bell = event.target.closest('#notifBellBtn');
    if (bell) {
      event.preventDefault();
      event.stopPropagation();
      popoverEl?.classList.toggle('is-open');
      return;
    }

    // Close popover if sidebar toggle/overlay/sidebar clicked
    if (event.target.closest('#sideToggle') || event.target.closest('#sideOverlay') || event.target.closest('#sidebar')) {
      closePopover();
      return;
    }

    if (popoverEl && !event.target.closest('#notifPopover') && !event.target.closest('#notifBellBtn')) {
      closePopover();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closePopover();
  });

  document.addEventListener('click', async (event) => {
    const readBtn = event.target.closest('[data-notif-read]');
    if (!readBtn) return;

    const id = Number(readBtn.dataset.notifRead);
    try {
      await update('notifications', id, { read: true });
      await refreshBellState();
    } catch (error) {
      console.error(error);
    }
  });
}

async function syncSystemNotifications(session) {
  if (session.role !== 'admin') return;

  const existing = await getByIndex('notifications', 'userId', session.id);
  const existingKeys = new Set(existing.map((n) => n.refKey).filter(Boolean));

  const [inquiries, appointments, messages] = await Promise.all([
    getAll('inquiries'),
    getAll('appointments'),
    getAll('contactMessages'),
  ]);

  const candidates = [];

  inquiries.slice(-5).forEach((inq) => {
    candidates.push({
      refKey: `inq-${inq.id}`,
      title: 'New property inquiry',
      message: `${inq.name || 'Customer'} asked about property #${inq.propertyId}.`,
      createdAt: inq.createdAt || Date.now(),
    });
  });

  appointments.slice(-5).forEach((appt) => {
    candidates.push({
      refKey: `appt-${appt.id}`,
      title: 'Visit request',
      message: `Visit requested for ${appt.date} at ${appt.time} (property #${appt.propertyId}).`,
      createdAt: appt.createdAt || Date.now(),
    });
  });

  messages.slice(-5).forEach((msg) => {
    candidates.push({
      refKey: `msg-${msg.id}`,
      title: 'New contact message',
      message: `${msg.name || 'Visitor'} sent a message: ${String(msg.message || '').slice(0, 60)}`,
      createdAt: msg.createdAt || Date.now(),
    });
  });

  for (const c of candidates) {
    if (existingKeys.has(c.refKey)) continue;
    try {
      await add('notifications', {
        userId: session.id,
        title: c.title,
        message: c.message,
        read: false,
        refKey: c.refKey,
        createdAt: c.createdAt,
      });
    } catch (err) {
      console.warn(err);
    }
  }
}

export async function refreshBellState() {
  if (!activeSession) return;

  const list = await getByIndex('notifications', 'userId', activeSession.id);
  list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const unread = list.filter((n) => !n.read);

  const badge = document.getElementById('notifBadge');
  if (badge) {
    badge.textContent = unread.length > 99 ? '99+' : String(unread.length);
    badge.hidden = unread.length === 0;
  }

  const unreadLabel = document.getElementById('notifUnreadLabel');
  if (unreadLabel) unreadLabel.textContent = `${unread.length} unread`;

  const markAllBtn = document.getElementById('notifMarkAllBtn');
  if (markAllBtn) markAllBtn.hidden = unread.length === 0;

  const listEl = document.getElementById('notifPopList');
  if (!listEl) return;

  if (!list.length) {
    listEl.innerHTML = '<p class="cell-sub" style="padding:1rem;text-align:center">No notifications yet.</p>';
    return;
  }

  listEl.innerHTML = list.slice(0, 15).map((n) => `
    <div class="notif-item ${n.read ? '' : 'is-unread'}">
      <span class="notif-dot"></span>
      <div style="flex:1;min-width:0">
        <strong>${escapeHtml(n.title || 'Notification')}</strong>
        <p>${escapeHtml(n.message || '')}</p>
        <span class="cell-sub">${formatDate(n.createdAt)}</span>
      </div>
      ${!n.read ? `
        <button class="btn-icon-sm" type="button" title="Mark read" data-notif-read="${n.id}">
          <span data-icon="check"></span>
        </button>` : ''}
    </div>
  `).join('');

  hydrateIcons(listEl);
}

async function markAllRead() {
  if (!activeSession) return;

  try {
    const list = await getByIndex('notifications', 'userId', activeSession.id);
    for (const n of list) {
      if (!n.read) await update('notifications', n.id, { read: true });
    }
    await refreshBellState();
    showToast('All notifications marked as read.', 'success');
  } catch (error) {
    console.error(error);
    showToast('Could not update notifications.', 'error');
  }
}