/* =========================================================
   UI kit — 3D icons, toasts, reveal animations, helpers
   Updated: smarter icon hydration + safe date formatting
   ========================================================= */

const ICONS = {
  home: '<path d="M3 11.3 12 4l9 7.3"/><path d="M5.7 10.6V19a1 1 0 0 0 1 1h3.2v-4.4h4.2V20h3.2a1 1 0 0 0 1-1v-8.4"/>',
  building: '<path d="M4 20.5V6a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v14.5"/><path d="M14 10h5a1 1 0 0 1 1 1v9.5"/><path d="M2.5 20.5h19"/><path d="M7 9h2M7 12.5h2M7 16h2"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M15.9 15.9 20.5 20.5"/>',
  user: '<path d="M15.8 8.2a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 0 1 7.6 0Z"/><path d="M4.8 19.7c0-3.4 3.2-5.6 7.2-5.6s7.2 2.2 7.2 5.6"/>',
  users: '<path d="M12.6 8.4a3.1 3.1 0 1 1-6.2 0 3.1 3.1 0 0 1 6.2 0Z"/><path d="M3.6 19.2c0-2.9 2.7-4.9 6-4.9s6 2 6 4.9"/><path d="M16.6 6.2a2.9 2.9 0 0 1 0 5.6"/><path d="M17.8 13.4c2.4.4 4.1 2 4.1 4.3"/>',
  shield: '<path d="M12 3.4 19 6v5.3c0 4.3-2.9 7.6-7 9.4-4.1-1.8-7-5.1-7-9.4V6l7-2.6Z"/><path d="M9.1 11.9l2.1 2.1 3.9-4"/>',
  chart: '<path d="M3.5 20h17"/><path d="M7.4 20v-5.4"/><path d="M12 20V8"/><path d="M16.6 20v-8.8"/>',
  heart: '<path d="M12 20.2s-7.6-4.6-7.6-9.6A4.3 4.3 0 0 1 12 7.9a4.3 4.3 0 0 1 7.6 2.7c0 5-7.6 9.6-7.6 9.6Z"/>',
  calendar: '<rect x="3.5" y="6.5" width="17" height="13.5" rx="2.5"/><path d="M8 4.4v4M16 4.4v4M3.5 12h17"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.8 7.2 12 13l8.2-5.8"/>',
  phone: '<path d="M7.3 4.6h2.4l1.4 3.4-2 1.4a11.6 11.6 0 0 0 5.4 5.4l1.4-2 3.4 1.4v2.4a2 2 0 0 1-2.2 2C10.6 18.2 5.8 13.4 5.2 6.8a2 2 0 0 1 2.1-2.2Z"/>',
  pin: '<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  logout: '<path d="M14.5 4.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3"/><path d="M10.5 8 6.5 12l4 4"/><path d="M6.5 12H15"/>',
  settings: '<path d="M4 7h9M18.5 7H20M4 17h3.5M13 17h7"/><circle cx="16" cy="7" r="2.2"/><circle cx="10.5" cy="17" r="2.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  star: '<path d="M12 4.4l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 10.1l5.4-.8L12 4.4Z"/>',
  key: '<circle cx="8.4" cy="15.6" r="3.6"/><path d="M10.9 13.1 19 5"/><path d="M15.8 8.2 18.4 10.8"/>',
  bed: '<path d="M3.5 19v-7.2a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1V19"/><path d="M3.5 15.6h17"/><path d="M6.6 10.8V8.4a1 1 0 0 1 1-1h3.8v3.4"/>',
  bath: '<path d="M4 11.6h16v3.2a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3.2Z"/><path d="M6.6 11.6V6.8a2.3 2.3 0 0 1 4.4-.9"/>',
  area: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.6 15.4V8.6h6.8"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.6V12l3.2 2"/>',
  eye: '<path d="M2.8 12S6.2 6.6 12 6.6 21.2 12 21.2 12 17.8 17.4 12 17.4 2.8 12 2.8 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  bell: '<path d="M18 16.4H6l1.2-1.8V10a4.8 4.8 0 0 1 9.6 0v4.6l1.2 1.8Z"/><path d="M10.2 19.3a2 2 0 0 0 3.6 0"/>',
  globe: '<circle cx="12" cy="12" r="8.2"/><path d="M3.8 12h16.4"/><path d="M12 3.8c2.4 2.3 3.7 5.1 3.7 8.2s-1.3 5.9-3.7 8.2c-2.4-2.3-3.7-5.1-3.7-8.2S9.6 6.1 12 3.8Z"/>',
  spark: '<path d="M12 4.2l1.7 3.9 3.9 1.7-3.9 1.7L12 15.4l-1.7-3.9L6.4 9.8l3.9-1.7L12 4.2Z"/><path d="M18.4 15.6l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8.8-1.8Z"/>',
  tag: '<path d="M11.5 4.5H19a.5.5 0 0 1 .5.5v7.5l-8 8-7.5-7.5 8-8Z"/><circle cx="15.6" cy="8.4" r="1.3"/>',
  filter: '<path d="M4 6.5h16M7 12h10M10 17.5h4"/>',
  trash: '<path d="M4.5 7h15"/><path d="M9.5 7V5.2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7"/><path d="M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12"/>',
  edit: '<path d="M4 20h4.2L19.4 8.8l-4.2-4.2L4 15.8V20Z"/><path d="M13.2 6.6l4.2 4.2"/>',
  ban: '<circle cx="12" cy="12" r="8.2"/><path d="M6.2 17.8 17.8 6.2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  camera: '<path d="M4.5 8.5h3l1.3-2h6.4l1.3 2h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19.5 19.5h-15A1.5 1.5 0 0 1 3 18v-8a1.5 1.5 0 0 1 1.5-1.5Z"/><circle cx="12" cy="13.6" r="3.2"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.4L4 8.5"/><path d="M4 4.5v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.4L20 15.5"/><path d="M20 19.5v-4h-4"/>',
  userPlus: '<path d="M13.5 8.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z"/><path d="M3.5 19.5c0-3.1 2.9-5.2 6.5-5.2 1 0 2 .2 2.8.5"/><path d="M18.5 11v6M15.5 14h6"/>',
  dot: '<circle cx="12" cy="12" r="7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
};

export function icon(name, extraClass = '') {
  const key = String(name || 'dot').trim();
  const body = ICONS[key] || ICONS.dot;
  return `<svg class="ico ${extraClass}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <g class="ico-extrude" transform="translate(0,1.2)">${body}</g>
    <g class="ico-face">${body}</g>
  </svg>`;
}

export function hydrateIcons(root = document) {
  if (!root) return;

  const targets = [];

  if (root.nodeType === 1 && root.matches('[data-icon]')) {
    targets.push(root);
  }

  if (typeof root.querySelectorAll === 'function') {
    root.querySelectorAll('[data-icon]').forEach((el) => targets.push(el));
  }

  targets.forEach((el) => {
    const name = el.dataset.icon;
    if (!name) return;

    const alreadyRendered =
      el.dataset.iconRendered === name &&
      el.querySelector('svg.ico');

    if (alreadyRendered) return;

    el.innerHTML = icon(name);
    el.dataset.iconRendered = name;
    el.dataset.iconReady = '1';
  });
}

export function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

export function showToast(message, type = 'info', timeout = 3400) {
  if (!document.body) return;

  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'toast-wrap';
    document.body.appendChild(wrap);
  }

  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  const iconName = type === 'error' ? 'ban' : type === 'success' ? 'check' : 'spark';
  el.innerHTML = `<span class="toast-ico" data-icon="${iconName}"></span><span>${escapeHtml(message)}</span>`;
  hydrateIcons(el);
  wrap.appendChild(el);

  setTimeout(() => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 300);
  }, timeout);
}

export function observeReveal(root = document) {
  if (!root) return;

  const items = root.querySelectorAll('.reveal:not(.is-visible)');
  if (!items.length) return;

  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });

  items.forEach((el) => io.observe(el));
}

export function initSoonLinks() {
  if (!document.body) return;
  if (document.body.dataset.soonBound === '1') return;
  document.body.dataset.soonBound = '1';

  document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-soon]');
    if (!el) return;
    event.preventDefault();
    showToast(el.dataset.soon, 'info');
  });
}

export function formatDate(ts, fallback = '—') {
  if (!ts) return fallback;
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}