/* =========================================================
   Public site shell — navbar, mobile drawer, session buttons
   Mobile: Top bar = Brand + Hamburger;
   Menu ke andar Log in / Get started (ya Dashboard / Log out)
   ========================================================= */

import { getSession, logoutUser } from './auth.js';
import { hydrateIcons, initSoonLinks } from './ui.js';

export function initPublicShell({ active = '' } = {}) {
  document.documentElement.classList.add('js-ready');
  hydrateIcons();
  initSoonLinks();

  renderNavActions();
  bindMobileNav();
  bindHeaderScroll();
  bindLogout();
  fillYear();

  /* Active nav link */
  document.querySelectorAll('.nav-link').forEach((a) => {
    const isActive = active && a.dataset.nav === active;
    a.classList.toggle('is-active', Boolean(isActive));
  });
}

function renderNavActions() {
  const actions = document.getElementById('navActions');
  const links = document.getElementById('navLinks');
  const session = getSession();

  /* Desktop topbar buttons */
  const desktopHtml = session
    ? `
      <a class="btn btn-ghost btn-sm" href="${session.role}/index.html">
        <span data-icon="grid"></span> Dashboard
      </a>
      <button class="btn btn-primary btn-sm" type="button" data-logout>
        <span data-icon="logout"></span> Log out
      </button>`
    : `
      <a class="btn btn-ghost btn-sm" href="login.html">Log in</a>
      <a class="btn btn-primary btn-sm" href="register.html">
        <span data-icon="spark"></span> Get started
      </a>`;

  /* Mobile dropdown menu buttons */
  const mobileHtml = session
    ? `
      <a class="btn btn-outline btn-sm btn-block" href="${session.role}/index.html">
        <span data-icon="grid"></span> Dashboard
      </a>
      <button class="btn btn-primary btn-sm btn-block" type="button" data-logout>
        <span data-icon="logout"></span> Log out
      </button>`
    : `
      <a class="btn btn-outline btn-sm btn-block" href="login.html">
        Log in
      </a>
      <a class="btn btn-primary btn-sm btn-block" href="register.html">
        <span data-icon="spark"></span> Get started
      </a>`;

  if (actions) {
    actions.innerHTML = desktopHtml;
    hydrateIcons(actions);
  }

  if (links) {
    links.querySelectorAll('.nav-mobile-actions').forEach((el) => el.remove());

    const li = document.createElement('li');
    li.className = 'nav-mobile-actions';
    li.innerHTML = mobileHtml;
    links.appendChild(li);
    hydrateIcons(li);
  }
}

function bindMobileNav() {
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');

  toggle?.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = links?.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(Boolean(open)));
  });

  links?.addEventListener('click', (event) => {
    if (event.target.closest('a') || event.target.closest('[data-logout]')) {
      links.classList.remove('is-open');
      toggle?.setAttribute('aria-expanded', 'false');
    }
  });

  document.addEventListener('click', (event) => {
    if (!links?.classList.contains('is-open')) return;
    if (event.target.closest('#navLinks') || event.target.closest('#navToggle')) return;
    links.classList.remove('is-open');
    toggle?.setAttribute('aria-expanded', 'false');
  });
}

function bindHeaderScroll() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 14);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function bindLogout() {
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-logout]')) {
      event.preventDefault();
      logoutUser();
    }
  });
}

function fillYear() {
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
}