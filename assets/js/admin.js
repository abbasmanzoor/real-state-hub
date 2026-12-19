/* =========================================================
   Admin Dashboard Overview (Day 8 Complete)
   Stats, 3D SVG charts, agent performance, recent listings,
   recent inquiries, upcoming visits & activity timeline
   ========================================================= */

import { requireRole, initShell, statCard, tableRow } from './dashboard.js';
import { getAll } from './database.js';
import {
  hydrateIcons, showToast, escapeHtml, formatDate,
} from './ui.js';
import { formatPKR } from './properties.js';
import {
  renderMonthlyInquiriesChart,
  renderStatusDonutChart,
  renderHorizontalBars,
  renderAgentPerformanceChart,
} from './charts.js';

init();

async function init() {
  const session = await requireRole('admin');
  if (!session) return;

  initShell(session);

  try {
    await loadAdmin();
  } catch (error) {
    console.error(error);
    showToast('Dashboard data could not be loaded.', 'error');
  }
}

async function loadAdmin() {
  const [
    properties, users, inquiries, appointments,
    categories, locations, messages, favorites,
  ] = await Promise.all([
    getAll('properties'),
    getAll('users'),
    getAll('inquiries'),
    getAll('appointments'),
    getAll('categories'),
    getAll('locations'),
    getAll('contactMessages'),
    getAll('favorites'),
  ]);

  const agents = users.filter((u) => u.role === 'agent');
  const customers = users.filter((u) => u.role === 'customer');

  const available = properties.filter((p) => (p.status || 'available') === 'available').length;
  const sold = properties.filter((p) => p.status === 'sold').length;
  const rented = properties.filter((p) => p.status === 'rented').length;
  const featured = properties.filter((p) => p.featured).length;

  const pendingAppts = appointments.filter((a) => (a.status || 'pending') === 'pending').length;
  const approvedAppts = appointments.filter((a) => a.status === 'approved').length;
  const rejectedAppts = appointments.filter((a) => a.status === 'rejected').length;
  const completedAppts = appointments.filter((a) => a.status === 'completed').length;

  /* 1. Main stat cards */
  const grid = document.getElementById('statGrid');
  if (grid) {
    grid.innerHTML = [
      statCard('building', properties.length, 'Total properties'),
      statCard('users', agents.length, 'Agents'),
      statCard('user', customers.length, 'Customers'),
      statCard('mail', inquiries.length, 'Inquiries'),
    ].join('');
    hydrateIcons(grid);
  }

  /* 2. Mini stat strip */
  const mini = document.getElementById('miniStatGrid');
  if (mini) {
    mini.innerHTML = `
      <div class="mini-stat">
        <span class="tile-icon tile-icon--sm"><span data-icon="check"></span></span>
        <div><strong>${available}</strong><span>Available</span></div>
      </div>
      <div class="mini-stat">
        <span class="tile-icon tile-icon--sm"><span data-icon="star"></span></span>
        <div><strong>${featured}</strong><span>Featured</span></div>
      </div>
      <div class="mini-stat">
        <span class="tile-icon tile-icon--sm"><span data-icon="key"></span></span>
        <div><strong>${sold + rented}</strong><span>Sold / Rented</span></div>
      </div>
      <div class="mini-stat">
        <span class="tile-icon tile-icon--sm"><span data-icon="calendar"></span></span>
        <div><strong>${appointments.length}</strong><span>Appointments</span></div>
      </div>
      <div class="mini-stat">
        <span class="tile-icon tile-icon--sm"><span data-icon="heart"></span></span>
        <div><strong>${favorites.length}</strong><span>Favourites</span></div>
      </div>
      <div class="mini-stat">
        <span class="tile-icon tile-icon--sm"><span data-icon="tag"></span></span>
        <div><strong>${categories.length}</strong><span>Categories</span></div>
      </div>
      <div class="mini-stat">
        <span class="tile-icon tile-icon--sm"><span data-icon="pin"></span></span>
        <div><strong>${locations.length}</strong><span>Locations</span></div>
      </div>
      <div class="mini-stat">
        <span class="tile-icon tile-icon--sm"><span data-icon="bell"></span></span>
        <div><strong>${messages.length}</strong><span>Contact msgs</span></div>
      </div>`;
    hydrateIcons(mini);
  }

  /* 3. Dynamic 3D Charts */
  renderMonthlyInquiriesChart('chartMonthlyInquiries', inquiries);

  renderStatusDonutChart(
    'chartPropertyStatus',
    'legendPropertyStatus',
    [
      { label: 'Available', value: available, color: '#1E6450' },
      { label: 'Sold', value: sold, color: '#C49A5A' },
      { label: 'Rented', value: rented, color: '#8B5E3C' },
    ]
  );

  renderHorizontalBars('chartAppointmentStats', [
    { label: 'Pending', value: pendingAppts, color: 'linear-gradient(90deg,#C49A5A,#D9B67E)' },
    { label: 'Approved', value: approvedAppts, color: 'linear-gradient(90deg,#1E6450,#2A7C64)' },
    { label: 'Completed', value: completedAppts, color: 'linear-gradient(90deg,#2B3F6B,#3E588F)' },
    { label: 'Rejected', value: rejectedAppts, color: 'linear-gradient(90deg,#A8432A,#C97052)' },
  ]);

  renderAgentPerformanceChart('chartAgentPerformance', agents, properties, inquiries);

  /* 4. Recent Listings */
  const agentMap = new Map(agents.map((a) => [a.id, a]));
  const propMap = new Map(properties.map((p) => [p.id, p]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const recentProps = [...properties]
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, 5);

  const propBody = document.querySelector('#recentTable tbody');
  if (propBody) {
    if (!recentProps.length) {
      propBody.innerHTML = tableRow([
        '<span class="cell-sub">No properties yet.</span>', '—', '—', '—',
      ]);
    } else {
      propBody.innerHTML = recentProps.map((p) => {
        const cover = (p.images && p.images[0]) || '';
        return tableRow([
          `<div class="prop-cell">
             <img class="prop-thumb" src="${escapeHtml(cover)}" alt="" loading="lazy">
             <div>
               <strong>${escapeHtml(p.title)}</strong>
               <span>${escapeHtml(p.area)}, ${escapeHtml(p.city)}</span>
             </div>
           </div>`,
          `<span class="tag tag--${p.purpose}">${p.purpose === 'rent' ? 'Rent' : 'Sale'}</span>`,
          formatPKR(p.price),
          agentMap.get(p.agentId) ? escapeHtml(agentMap.get(p.agentId).name) : '—',
        ]);
      }).join('');
    }
  }

  /* 5. Recent Inquiries */
  const inqBody = document.querySelector('#recentInquiriesTable tbody');
  if (inqBody) {
    const recentInq = [...inquiries]
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, 5);

    if (!recentInq.length) {
      inqBody.innerHTML = tableRow([
        '<span class="cell-sub">No inquiries yet.</span>', '—', '—',
      ]);
    } else {
      inqBody.innerHTML = recentInq.map((i) => {
        const prop = propMap.get(i.propertyId);
        const status = i.status || 'new';
        return tableRow([
          `<div class="cell-title">${escapeHtml(i.name || 'Customer')}</div>
           <div class="cell-sub">${escapeHtml(i.email || '')}</div>`,
          `<div class="cell-sub">${prop ? escapeHtml(prop.title) : 'Property #' + i.propertyId}</div>`,
          `<span class="inq-status-pill inq-status--${escapeHtml(status)}">${escapeHtml(status)}</span>`,
        ]);
      }).join('');
    }
  }

  /* 6. Upcoming Appointments */
  const apptBody = document.querySelector('#upcomingAppointmentsTable tbody');
  if (apptBody) {
    const upcoming = [...appointments]
      .filter((a) => (a.status || 'pending') === 'pending' || a.status === 'approved')
      .sort((a, b) => `${a.date}T${a.time || '00:00'}`.localeCompare(`${b.date}T${b.time || '00:00'}`))
      .slice(0, 5);

    if (!upcoming.length) {
      apptBody.innerHTML = tableRow([
        '<span class="cell-sub">No upcoming visits.</span>', '—', '—',
      ]);
    } else {
      apptBody.innerHTML = upcoming.map((a) => {
        const prop = propMap.get(a.propertyId);
        const cust = userMap.get(a.customerId);
        const agent = a.agentId ? userMap.get(a.agentId) : null;
        const status = a.status || 'pending';
        return tableRow([
          `<div class="cell-title">${escapeHtml(prop ? prop.title : 'Property #' + a.propertyId)}</div>
           <div class="cell-sub">${cust ? escapeHtml(cust.name) : 'Customer #' + a.customerId}</div>`,
          `<div class="appt-date">
             <strong>${escapeHtml(a.date)}</strong>
             <span><span data-icon="clock"></span> ${escapeHtml(a.time || '—')}</span>
           </div>`,
          `<span class="appt-status appt-status--${escapeHtml(status)}">${escapeHtml(status)}</span>`,
        ]);
      }).join('');
    }
  }

  /* 7. Unified Recent Activity Timeline */
  renderActivityTimeline({
    properties, inquiries, appointments, messages, favorites, propMap, userMap,
  });
}

function renderActivityTimeline({ properties, inquiries, appointments, messages, favorites, propMap, userMap }) {
  const wrap = document.getElementById('activityTimeline');
  if (!wrap) return;

  const events = [];

  properties.forEach((p) => {
    events.push({
      ts: p.createdAt || 0,
      icon: 'building',
      title: 'Property published',
      text: `"${p.title}" in ${p.area}, ${p.city} (${formatPKR(p.price)})`,
    });
  });

  inquiries.forEach((i) => {
    events.push({
      ts: i.createdAt || 0,
      icon: 'mail',
      title: `Inquiry from ${i.name || 'Customer'}`,
      text: i.message ? String(i.message).slice(0, 90) : 'Property inquiry',
    });
  });

  appointments.forEach((a) => {
    const prop = propMap.get(a.propertyId);
    events.push({
      ts: a.createdAt || 0,
      icon: 'calendar',
      title: `Visit ${a.status || 'pending'}`,
      text: `${prop ? prop.title : 'Property #' + a.propertyId} · ${a.date} at ${a.time}`,
    });
  });

  messages.forEach((m) => {
    events.push({
      ts: m.createdAt || 0,
      icon: 'bell',
      title: `Contact message from ${m.name || 'Visitor'}`,
      text: String(m.message || '').slice(0, 90),
    });
  });

  favorites.forEach((f) => {
    const prop = propMap.get(f.propertyId);
    const cust = userMap.get(f.customerId);
    events.push({
      ts: f.createdAt || 0,
      icon: 'heart',
      title: 'Property saved',
      text: `${cust ? cust.name : 'Customer'} saved "${prop ? prop.title : 'Property #' + f.propertyId}"`,
    });
  });

  events.sort((a, b) => b.ts - a.ts);

  const top = events.slice(0, 12);

  if (!top.length) {
    wrap.innerHTML = '<p class="cell-sub" style="padding:1rem">No activity recorded yet.</p>';
    return;
  }

  wrap.innerHTML = top.map((ev) => `
    <div class="activity-item">
      <span class="tile-icon tile-icon--sm"><span data-icon="${ev.icon}"></span></span>
      <div class="activity-body">
        <strong>${escapeHtml(ev.title)}</strong>
        <p>${escapeHtml(ev.text)}</p>
      </div>
      <span class="activity-time">${formatDate(ev.ts)}</span>
    </div>
  `).join('');

  hydrateIcons(wrap);
}