/* =========================================================
   Authentication — register / login / logout / session
   Day 9 Hardened:
   - Public register allows ONLY customer or agent (never admin)
   - Session never stores passwordHash / sensitive data
   - Strict validation & safe session parsing
   ========================================================= */

import { add, get, getByIndex, update } from './database.js';
import {
  isEmail, isPhone, isStrongEnoughPassword,
  setFieldError, clearFieldError, clearFormErrors, passwordScore,
} from './validation.js';
import {
  sanitizeText, sanitizeEmail, isValidRole, safeJsonParse, safeStorageSet, safeStorageGet,
} from './security.js';
import { hydrateIcons, showToast, initSoonLinks } from './ui.js';

const SESSION_KEY = 'rsh_session';
const ALLOWED_REGISTER_ROLES = ['customer', 'agent'];

/* ---------- hashing ---------- */

export async function hashPassword(password) {
  const data = new TextEncoder().encode(`rsh::${String(password)}`);

  if (globalThis.crypto && globalThis.crypto.subtle) {
    const buffer = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(buffer)]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  let hash = 0;
  for (const byte of data) hash = (hash * 31 + byte) >>> 0;
  return `fb${hash.toString(16)}`;
}

/* ---------- session ---------- */

export function getSession() {
  const parsed = safeStorageGet(SESSION_KEY);
  if (!parsed || typeof parsed !== 'object') return null;
  if (!parsed.id || !isValidRole(parsed.role)) return null;
  return parsed;
}

export function setSession(user) {
  if (!user || !user.id || !isValidRole(user.role)) return;
  // Store ONLY non-sensitive fields
  const safeSession = {
    id: user.id,
    name: sanitizeText(user.name || 'User', 80),
    email: sanitizeEmail(user.email || ''),
    phone: sanitizeText(user.phone || '', 30),
    role: user.role,
    avatar: user.avatar || '',
    loginAt: Date.now(),
  };
  safeStorageSet(SESSION_KEY, safeSession);
}

export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch (err) {
    console.warn('[auth]', err);
  }
}

export function logoutUser() {
  clearSession();
  const root = document.body.dataset.root || '';
  location.href = `${root}index.html`;
}

/* ---------- register / login ---------- */

export async function registerUser({ name, email, phone, password, role = 'customer' }) {
  const cleanName = sanitizeText(name, 80);
  const cleanEmail = sanitizeEmail(email);
  const cleanPhone = sanitizeText(phone, 30);
  const cleanRole = String(role).toLowerCase();

  if (!ALLOWED_REGISTER_ROLES.includes(cleanRole)) {
    throw new Error('Only customer or agent accounts can be registered here.');
  }

  const existing = await getByIndex('users', 'email', cleanEmail);
  if (existing.length) throw new Error('This email is already registered.');

  const passwordHash = await hashPassword(password);
  const avatar = `https://i.pravatar.cc/160?u=${encodeURIComponent(cleanEmail)}`;

  const id = await add('users', {
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    role: cleanRole,
    passwordHash,
    avatar,
    active: true,
    createdAt: Date.now(),
  });

  if (cleanRole === 'agent') {
    await add('agentProfiles', {
      userId: id,
      agency: 'Independent advisor',
      experience: 'New agent',
      rating: 4.5,
      bio: '',
      createdAt: Date.now(),
    });
  }

  return { id, name: cleanName, email: cleanEmail, phone: cleanPhone, role: cleanRole, avatar, active: true };
}

export async function loginUser(email, password) {
  const cleanEmail = sanitizeEmail(email);
  const users = await getByIndex('users', 'email', cleanEmail);
  const user = users[0];

  if (!user) throw new Error('No account found with this email.');

  const hash = await hashPassword(password);
  if (hash !== user.passwordHash) throw new Error('Incorrect password. Please try again.');

  if (user.active === false) throw new Error('This account has been deactivated. Contact an administrator.');

  setSession(user);
  return user;
}

export async function changeUserPassword(userId, currentPassword, newPassword) {
  const user = await get('users', userId);
  if (!user) throw new Error('Account not found.');

  const currentHash = await hashPassword(currentPassword);
  if (currentHash !== user.passwordHash) throw new Error('Current password is incorrect.');

  if (!isStrongEnoughPassword(newPassword)) {
    throw new Error('New password must be at least 8 characters with letters and numbers.');
  }

  const newHash = await hashPassword(newPassword);
  await update('users', userId, { passwordHash: newHash, updatedAt: Date.now() });
  return true;
}

/* ---------- page controllers ---------- */

function rootPath() {
  return document.body.dataset.root || '';
}

function initLoginPage() {
  const root = rootPath();
  const session = getSession();
  if (session) {
    location.replace(`${root}${session.role}/index.html`);
    return;
  }

  hydrateIcons();
  initSoonLinks();

  const form = document.getElementById('loginForm');
  if (!form) return;

  const emailInput = form.querySelector('#loginEmail');
  const passwordInput = form.querySelector('#loginPassword');

  form.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = form.querySelector(`#${btn.dataset.togglePassword}`);
      if (!target) return;
      target.type = target.type === 'password' ? 'text' : 'password';
      btn.classList.toggle('is-on');
    });
  });

  document.querySelectorAll('[data-demo]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const accounts = {
        admin: ['admin@realstatehub.com', 'Admin@123'],
        agent: ['agent@realstatehub.com', 'Agent@123'],
        customer: ['customer@realstatehub.com', 'Customer@123'],
      };
      const [email, password] = accounts[chip.dataset.demo] || [];
      if (!email) return;
      emailInput.value = email;
      passwordInput.value = password;
      clearFormErrors(form);
      showToast(`Demo ${chip.dataset.demo} credentials filled.`, 'info');
    });
  });

  [emailInput, passwordInput].forEach((input) => {
    input.addEventListener('input', () => clearFieldError(input));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(form);

    let ok = true;
    if (!isEmail(emailInput.value)) { setFieldError(emailInput, 'Enter a valid email address.'); ok = false; }
    if (!passwordInput.value) { setFieldError(passwordInput, 'Password is required.'); ok = false; }
    if (!ok) return;

    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    submit.textContent = 'Signing in…';

    try {
      const user = await loginUser(emailInput.value, passwordInput.value);
      showToast(`Welcome back, ${String(user.name || 'User').split(' ')[0]}!`, 'success');
      location.href = `${root}${user.role}/index.html`;
    } catch (error) {
      setFieldError(passwordInput, error.message);
      showToast(error.message, 'error');
      submit.disabled = false;
      submit.textContent = 'Log in';
    }
  });
}

function initRegisterPage() {
  const root = rootPath();
  const session = getSession();
  if (session) {
    location.replace(`${root}${session.role}/index.html`);
    return;
  }

  hydrateIcons();
  initSoonLinks();

  const form = document.getElementById('registerForm');
  if (!form) return;

  const fields = {
    name: form.querySelector('#regName'),
    email: form.querySelector('#regEmail'),
    phone: form.querySelector('#regPhone'),
    role: form.querySelector('#regRole'),
    password: form.querySelector('#regPassword'),
    confirm: form.querySelector('#regConfirm'),
  };

  const meter = document.getElementById('passwordMeter');
  const bars = meter ? [...meter.querySelectorAll('i')] : [];

  fields.password.addEventListener('input', () => {
    const score = passwordScore(fields.password.value);
    bars.forEach((bar, index) => {
      bar.classList.toggle('is-on', index < score);
      bar.classList.toggle('is-strong', score >= 3 && index < score);
    });
  });

  form.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = form.querySelector(`#${btn.dataset.togglePassword}`);
      if (!target) return;
      target.type = target.type === 'password' ? 'text' : 'password';
      btn.classList.toggle('is-on');
    });
  });

  Object.values(fields).forEach((input) => {
    if (!input) return;
    input.addEventListener('input', () => clearFieldError(input));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(form);

    let ok = true;
    if (sanitizeText(fields.name.value, 80).length < 3) {
      setFieldError(fields.name, 'Please enter your full name (3+ characters).');
      ok = false;
    }
    if (!isEmail(fields.email.value)) {
      setFieldError(fields.email, 'Enter a valid email address.');
      ok = false;
    }
    if (!isPhone(fields.phone.value)) {
      setFieldError(fields.phone, 'Enter a valid phone number (7–20 digits).');
      ok = false;
    }
    if (!ALLOWED_REGISTER_ROLES.includes(fields.role.value)) {
      setFieldError(fields.role, 'Select customer or agent role.');
      ok = false;
    }
    if (!isStrongEnoughPassword(fields.password.value)) {
      setFieldError(fields.password, 'Use at least 8 characters with letters and numbers.');
      ok = false;
    }
    if (fields.password.value !== fields.confirm.value) {
      setFieldError(fields.confirm, 'Passwords do not match.');
      ok = false;
    }
    if (!ok) return;

    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    submit.textContent = 'Creating account…';

    try {
      const user = await registerUser({
        name: fields.name.value,
        email: fields.email.value,
        phone: fields.phone.value,
        password: fields.password.value,
        role: fields.role.value,
      });

      setSession(user);
      showToast('Account created. Opening your dashboard…', 'success');
      location.href = `${root}${user.role}/index.html`;
    } catch (error) {
      setFieldError(fields.email, error.message);
      showToast(error.message, 'error');
      submit.disabled = false;
      submit.textContent = 'Create account';
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'login') initLoginPage();
  if (page === 'register') initRegisterPage();
});