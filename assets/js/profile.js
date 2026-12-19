/* =========================================================
   Profile & Security controller (Day 9 Hardened)
   - Role/email immutable from profile form
   - Safe avatar URL validation
   - Strict password change
   ========================================================= */

import { requireRole, initShell, syncShellIdentity } from './dashboard.js';
import {
  get, getByIndex, add, update, getAll, openDB,
} from './database.js';
import { changeUserPassword, setSession, clearSession } from './auth.js';
import {
  isPhone, isStrongEnoughPassword, passwordScore,
  setFieldError, clearFieldError, clearFormErrors, isSafeAvatarUrl,
} from './validation.js';
import { sanitizeText } from './security.js';
import { hydrateIcons, showToast } from './ui.js';
import { STORE_SCHEMA } from '../../database/db.js';
import { seedIfEmpty } from '../../database/seed.js';

let currentUser = null;
let currentProfile = null;
let roleMode = 'customer';

function fmtDate(ts) {
  if (!ts) return 'Recently';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return 'Recently';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

function fallbackAvatar(user) {
  const key = user.email || user.name || user.id || 'user';
  return `https://i.pravatar.cc/160?u=${encodeURIComponent(String(key))}`;
}

function sanitizeAvatarUrl(value = '') {
  let url = String(value).trim().replace(/^["']|["']$/g, '');
  if (!url) return '';
  if (/^(javascript:|data:text\/html|vbscript:|file:\/\/)/i.test(url)) return '';
  if (/^[a-zA-Z]:\\/.test(url)) return '';
  if (!/^(https?:\/\/|\/|\.\.\/|data:image\/(png|jpeg|jpg|webp);base64,)/i.test(url)) {
    url = `/real-estate-management/assets/images/website/${url}`;
  }
  return isSafeAvatarUrl(url) ? url : '';
}

hydrateIcons();
init();

async function init() {
  roleMode = document.body.dataset.role || 'customer';
  hydrateIcons();

  currentUser = await requireRole(roleMode);
  if (!currentUser) return;

  if (roleMode === 'agent') {
    const profiles = await getByIndex('agentProfiles', 'userId', currentUser.id);
    currentProfile = profiles[0] || null;
  }

  initShell(currentUser);
  hydrateIcons();

  paintProfileIdentity();
  bindAvatarEvents();
  bindProfileForm();
  bindPasswordForm();
  bindPasswordToggles();

  if (roleMode === 'admin') {
    bindAdminDatabaseTools();
    await loadAdminFacts();
  } else if (roleMode === 'customer') {
    await loadCustomerFacts();
  } else if (roleMode === 'agent') {
    await loadAgentFacts();
  }
}

function paintProfileIdentity() {
  if (!currentUser) return;

  const rawAvatar = sanitizeAvatarUrl(currentUser.avatar || '');
  const avatarSrc = rawAvatar || fallbackAvatar(currentUser);

  const avatarEl = document.getElementById('profileAvatarImg');
  if (avatarEl) {
    avatarEl.onerror = () => {
      avatarEl.onerror = null;
      avatarEl.src = fallbackAvatar(currentUser);
    };
    avatarEl.src = avatarSrc;
    avatarEl.alt = currentUser.name || 'User avatar';
  }

  document.querySelectorAll('[data-profile-name]').forEach((el) => {
    el.textContent = currentUser.name || 'User';
  });

  document.querySelectorAll('[data-profile-email]').forEach((el) => {
    el.textContent = currentUser.email || '';
  });

  const roleLabels = {
    admin: 'Administrator',
    agent: 'Property agent',
    customer: 'Customer',
  };
  document.querySelectorAll('[data-profile-role]').forEach((el) => {
    el.textContent = roleLabels[currentUser.role] || currentUser.role;
  });

  const joinedEl = document.getElementById('profileJoined');
  if (joinedEl) joinedEl.textContent = fmtDate(currentUser.createdAt);

  const nameInput = document.getElementById('pfName');
  const emailInput = document.getElementById('pfEmail');
  const phoneInput = document.getElementById('pfPhone');
  const avatarInput = document.getElementById('pfAvatar');

  if (nameInput) nameInput.value = currentUser.name || '';
  if (emailInput) emailInput.value = currentUser.email || '';
  if (phoneInput) phoneInput.value = currentUser.phone || '';
  if (avatarInput) avatarInput.value = currentUser.avatar || '';

  if (roleMode === 'agent') {
    const agencyInput = document.getElementById('pfAgency');
    const expInput = document.getElementById('pfExperience');
    const bioInput = document.getElementById('pfBio');
    if (agencyInput) agencyInput.value = currentProfile?.agency || '';
    if (expInput) expInput.value = currentProfile?.experience || '';
    if (bioInput) bioInput.value = currentProfile?.bio || '';
  }

  syncShellIdentity({ ...currentUser, avatar: avatarSrc });
}

function bindAvatarEvents() {
  const fileInput = document.getElementById('avatarFile');
  const urlInput = document.getElementById('pfAvatar');
  const preview = document.getElementById('profileAvatarImg');

  document.getElementById('avatarPickBtn')?.addEventListener('click', () => fileInput?.click());

  urlInput?.addEventListener('input', () => {
    const val = sanitizeAvatarUrl(urlInput.value);
    if (preview) {
      preview.onerror = () => {
        preview.onerror = null;
        preview.src = fallbackAvatar(currentUser);
      };
      preview.src = val || fallbackAvatar(currentUser);
    }
  });

  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Please select a JPG, PNG or WebP image.', 'error');
      return;
    }
    if (file.size > 800 * 1024) {
      showToast('Image is too large (max 800 KB for avatar).', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      if (urlInput) urlInput.value = dataUrl;
      if (preview) preview.src = dataUrl;
      showToast('Image ready — click Save changes to keep it.', 'info');
    };
    reader.readAsDataURL(file);
  });
}

function bindProfileForm() {
  const form = document.getElementById('profileForm');
  if (!form) return;

  form.querySelectorAll('input, textarea').forEach((input) => {
    input.addEventListener('input', () => clearFieldError(input));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(form);

    const nameInput = form.querySelector('#pfName');
    const phoneInput = form.querySelector('#pfPhone');
    const avatarInput = form.querySelector('#pfAvatar');

    const cleanName = sanitizeText(nameInput.value, 80);
    const cleanPhone = sanitizeText(phoneInput.value, 30);
    const typedAvatar = avatarInput ? sanitizeAvatarUrl(avatarInput.value) : '';

    let ok = true;
    if (cleanName.length < 3) {
      setFieldError(nameInput, 'Enter full name (3+ characters).');
      ok = false;
    }
    if (!isPhone(cleanPhone)) {
      setFieldError(phoneInput, 'Enter a valid phone number.');
      ok = false;
    }
    if (avatarInput && avatarInput.value.trim() && !typedAvatar) {
      setFieldError(avatarInput, 'Enter a valid image URL (/path or https://…)');
      ok = false;
    }
    if (!ok) return;

    try {
      const changes = {
        name: cleanName,
        phone: cleanPhone,
        avatar: typedAvatar || fallbackAvatar(currentUser),
        updatedAt: Date.now(),
      };

      // Never allow role/email/passwordHash overwrite here
      await update('users', currentUser.id, changes);
      currentUser = { ...currentUser, ...changes };

      if (roleMode === 'agent') {
        const agency = sanitizeText(form.querySelector('#pfAgency')?.value || '', 80);
        const experience = sanitizeText(form.querySelector('#pfExperience')?.value || '', 40);
        const bio = sanitizeText(form.querySelector('#pfBio')?.value || '', 600);

        if (currentProfile?.id) {
          await update('agentProfiles', currentProfile.id, { agency, experience, bio });
          currentProfile = { ...currentProfile, agency, experience, bio };
        } else {
          const id = await add('agentProfiles', {
            userId: currentUser.id, agency, experience, bio, rating: 4.8, createdAt: Date.now(),
          });
          currentProfile = { id, userId: currentUser.id, agency, experience, bio };
        }
      }

      setSession(currentUser);
      paintProfileIdentity();
      showToast('Profile updated successfully.', 'success');
    } catch (error) {
      console.error(error);
      showToast('Could not update profile.', 'error');
    }
  });
}

function bindPasswordForm() {
  const form = document.getElementById('passwordForm');
  if (!form) return;

  const currentInput = form.querySelector('#pwCurrent');
  const newInput = form.querySelector('#pwNew');
  const confirmInput = form.querySelector('#pwConfirm');
  const meter = document.getElementById('pwMeter');
  const bars = meter ? [...meter.querySelectorAll('i')] : [];

  newInput?.addEventListener('input', () => {
    const score = passwordScore(newInput.value);
    bars.forEach((bar, index) => {
      bar.classList.toggle('is-on', index < score);
      bar.classList.toggle('is-strong', score >= 3 && index < score);
    });
  });

  form.querySelectorAll('input').forEach((input) => {
    input.addEventListener('input', () => clearFieldError(input));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(form);

    let ok = true;
    if (!currentInput.value) { setFieldError(currentInput, 'Current password is required.'); ok = false; }
    if (!isStrongEnoughPassword(newInput.value)) {
      setFieldError(newInput, 'Use at least 8 characters with letters and numbers.');
      ok = false;
    }
    if (newInput.value !== confirmInput.value) {
      setFieldError(confirmInput, 'Passwords do not match.');
      ok = false;
    }
    if (!ok) return;

    try {
      await changeUserPassword(currentUser.id, currentInput.value, newInput.value);
      form.reset();
      bars.forEach((b) => b.classList.remove('is-on', 'is-strong'));
      showToast('Password changed successfully.', 'success');
    } catch (error) {
      setFieldError(currentInput, error.message);
      showToast(error.message, 'error');
    }
  });
}

function bindPasswordToggles() {
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.querySelector(`#${btn.dataset.togglePassword}`);
      if (!target) return;
      target.type = target.type === 'password' ? 'text' : 'password';
      btn.classList.toggle('is-on');
    });
  });
}

async function loadCustomerFacts() {
  const [favs, inqs, apts] = await Promise.all([
    getByIndex('favorites', 'customerId', currentUser.id),
    getByIndex('inquiries', 'customerId', currentUser.id),
    getByIndex('appointments', 'customerId', currentUser.id),
  ]);

  setFact('factFavorites', favs.length);
  setFact('factInquiries', inqs.length);
  setFact('factAppointments', apts.length);
  setFact('factJoined', fmtDate(currentUser.createdAt));
}

async function loadAgentFacts() {
  const [props, inqs, apts] = await Promise.all([
    getAll('properties'),
    getByIndex('inquiries', 'agentId', currentUser.id),
    getByIndex('appointments', 'agentId', currentUser.id),
  ]);

  const mine = props.filter((p) => Number(p.agentId) === Number(currentUser.id)).length;
  setFact('factListings', mine);
  setFact('factInquiries', inqs.length);
  setFact('factAppointments', apts.length);
  setFact('factJoined', fmtDate(currentUser.createdAt));
}

async function loadAdminFacts() {
  const [users, properties, inquiries] = await Promise.all([
    getAll('users'),
    getAll('properties'),
    getAll('inquiries'),
  ]);

  const map = {
    factUsers: users.length,
    factProperties: properties.length,
    factInquiries: inquiries.length,
    factAgents: users.filter((u) => u.role === 'agent').length,
  };

  Object.entries(map).forEach(([id, val]) => setFact(id, val));
}

function setFact(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = String(value);
}

function bindAdminDatabaseTools() {
  document.getElementById('reseedBtn')?.addEventListener('click', async () => {
    const ok = confirm('Reset database and restore demo accounts + sample listings?');
    if (!ok) return;

    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const storeNames = STORE_SCHEMA.map((s) => s.name);
        const tx = db.transaction(storeNames, 'readwrite');
        storeNames.forEach((name) => tx.objectStore(name).clear());
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });

      await seedIfEmpty();
      clearSession();
      showToast('Demo database restored. Please log in again.', 'success');
      setTimeout(() => {
        location.href = '../login.html';
      }, 900);
    } catch (error) {
      console.error(error);
      showToast('Could not reset database.', 'error');
    }
  });

  document.getElementById('clearSessionBtn')?.addEventListener('click', () => {
    clearSession();
    location.href = '../login.html';
  });
}