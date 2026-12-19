/* =========================================================
   Shared helpers for Day 6 Inquiries & Appointments
   ========================================================= */

import { add, getAll } from './database.js';
import { showToast } from './ui.js';

export const INQUIRY_STATUSES = ['new', 'contacted', 'interested', 'closed'];
export const APPOINTMENT_STATUSES = ['pending', 'approved', 'rejected', 'completed'];

export const INQUIRY_LABEL = {
  new: 'New',
  contacted: 'Contacted',
  interested: 'Interested',
  closed: 'Closed',
};

export const APPOINTMENT_LABEL = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  completed: 'Completed',
};

export async function notifyUser(userId, title, message) {
  if (!userId) return;
  try {
    await add('notifications', {
      userId: Number(userId),
      title,
      message,
      read: false,
      createdAt: Date.now(),
    });
  } catch (error) {
    console.warn('[notifyUser]', error);
  }
}

export async function buildLookupMaps() {
  const [users, properties, agentsProfiles] = await Promise.all([
    getAll('users'),
    getAll('properties'),
    getAll('agentProfiles'),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const propertyMap = new Map(properties.map((p) => [p.id, p]));
  const profileByUser = new Map(agentsProfiles.map((pr) => [pr.userId, pr]));

  const agents = users.filter((u) => u.role === 'agent');

  return { users, properties, userMap, propertyMap, profileByUser, agents };
}

export function propertyThumb(property) {
  return (property && property.images && property.images[0]) || '';
}

export function formatSlot(dateStr, timeStr) {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T${timeStr || '00:00'}:00`);
  if (Number.isNaN(d.getTime())) return `${dateStr} ${timeStr || ''}`.trim();
  return d.toLocaleDateString('en-GB', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  }) + (timeStr ? ` · ${timeStr}` : '');
}

export function isFutureDate(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  return target.getTime() >= today.getTime();
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function statusPillHtml(status, type = 'inquiry') {
  const cls = type === 'inquiry' ? 'inq-status' : 'appt-status';
  const label = type === 'inquiry'
    ? (INQUIRY_LABEL[status] || status)
    : (APPOINTMENT_LABEL[status] || status);
  return `<span class="${cls} ${cls}--${status}">${label}</span>`;
}

export function showErrorToast(error, fallback = 'Operation failed.') {
  console.error(error);
  showToast((error && error.message) || fallback, 'error');
}