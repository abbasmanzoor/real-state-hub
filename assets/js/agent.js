import { requireRole, initShell, statCard, tableRow } from './dashboard.js';
import { getAll } from './database.js';
import { hydrateIcons, showToast, escapeHtml } from './ui.js';
import { formatPKR } from './properties.js';

init();

async function init() {
  const session = await requireRole('agent');
  if (!session) return;

  initShell(session);

  try {
    await loadAgent(session);
  } catch (error) {
    console.error(error);
    showToast('Agent dashboard could not be loaded.', 'error');
  }
}

async function loadAgent(session) {
  const [properties, inquiries, appointments] = await Promise.all([
    getAll('properties'),
    getAll('inquiries'),
    getAll('appointments'),
  ]);

  const mine = properties.filter((p) => p.agentId === session.id);
  const myInquiries = inquiries.filter((i) => i.agentId === session.id);
  const myAppointments = appointments.filter((a) => a.agentId === session.id);

  const grid = document.getElementById('statGrid');
  if (grid) {
    grid.innerHTML = [
      statCard('building', mine.length, 'My listings'),
      statCard('mail', myInquiries.length, 'Assigned inquiries'),
      statCard('calendar', myAppointments.length, 'Visits scheduled'),
    ].join('');
    hydrateIcons(grid);
  }

  const tbody = document.querySelector('#recentTable tbody');
  if (!tbody) return;

  if (!mine.length) {
    tbody.innerHTML = tableRow([
      '<span class="cell-sub">No listings assigned yet.</span>', '—', '—',
    ]);
    return;
  }

  tbody.innerHTML = [...mine]
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, 5)
    .map((p) => tableRow([
      `<div class="cell-title">${escapeHtml(p.title)}</div>
       <div class="cell-sub">${escapeHtml(p.area)}, ${escapeHtml(p.city)}</div>`,
      `<span class="tag tag--${p.purpose}">${p.purpose === 'rent' ? 'Rent' : 'Sale'}</span>`,
      formatPKR(p.price),
    ])).join('');
}