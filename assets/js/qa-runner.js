/* =========================================================
   Day 9 — Automated QA Test Runner
   Runs 12 checks against IndexedDB, security & validation
   ========================================================= */

import {
  openDB, add, get, update, remove, getAll,
} from './database.js';
import {
  hashPassword, setSession, getSession, clearSession,
} from './auth.js';
import {
  isEmail, isPhone, passwordScore, isFutureOrToday, isValidTime, isSafeAvatarUrl,
} from './validation.js';
import {
  sanitizeText, sanitizeMultiline, isSafeUrl, validateImageFile, canModifyRecord,
} from './security.js';
import { escapeHtml } from './ui.js';
import { STORE_SCHEMA } from '../database/db.js';

const tests = [];
let passed = 0;
let failed = 0;

function test(name, description, fn) {
  tests.push({ name, description, fn });
}

/* ---------- Define Tests ---------- */

test(
  'IndexedDB open & stores',
  'All 11 object stores exist in real_state_hub',
  async () => {
    const db = await openDB();
    const missing = STORE_SCHEMA
      .map((s) => s.name)
      .filter((name) => !db.objectStoreNames.contains(name));
    if (missing.length) throw new Error(`Missing stores: ${missing.join(', ')}`);
    return `${db.objectStoreNames.length} stores verified`;
  }
);

test(
  'Password hashing',
  'Passwords are stored as SHA-256/fb hash, never plain text',
  async () => {
    const raw = 'Admin@123';
    const hash = await hashPassword(raw);
    if (!hash || hash === raw || hash.length < 16) {
      throw new Error('Hash looks invalid');
    }
    return `Hash length: ${hash.length}`;
  }
);

test(
  'Session privacy',
  'LocalStorage session never contains passwordHash',
  async () => {
    const backup = getSession();
    setSession({
      id: 999,
      name: 'QA Tester',
      email: 'qa@test.com',
      phone: '1234567890',
      role: 'customer',
      avatar: '',
      passwordHash: 'SHOULD_NOT_BE_STORED',
    });
    const raw = localStorage.getItem('rsh_session') || '';
    const hasLeak = raw.toLowerCase().includes('passwordhash') || raw.includes('SHOULD_NOT_BE_STORED');
    if (backup) setSession(backup); else clearSession();
    if (hasLeak) throw new Error('passwordHash leaked into LocalStorage!');
    return 'Session sanitized';
  }
);

test(
  'Email validation',
  'Valid emails pass, invalid emails fail',
  async () => {
    if (!isEmail('user@example.com') || !isEmail('ali.raza@domain.pk')) {
      throw new Error('Valid email rejected');
    }
    if (isEmail('not-an-email') || isEmail('a@b') || isEmail('')) {
      throw new Error('Invalid email accepted');
    }
    return 'Email regex verified';
  }
);

test(
  'Phone validation',
  'Valid phone numbers pass, short/text values fail',
  async () => {
    if (!isPhone('+92 300 1234567') || !isPhone('0300-1234567')) {
      throw new Error('Valid phone rejected');
    }
    if (isPhone('abc') || isPhone('123')) {
      throw new Error('Invalid phone accepted');
    }
    return 'Phone regex verified';
  }
);

test(
  'Password strength',
  'Weak passwords score low; strong passwords score high',
  async () => {
    if (passwordScore('123') >= 2) throw new Error('Weak password scored too high');
    if (passwordScore('Strong@123') < 3) throw new Error('Strong password scored too low');
    return 'Strength meter verified';
  }
);

test(
  'Date & time validation',
  'Past dates rejected; valid times accepted',
  async () => {
    if (isFutureOrToday('2000-01-01')) throw new Error('Past date accepted');
    if (!isFutureOrToday('2099-12-31')) throw new Error('Future date rejected');
    if (!isValidTime('16:30') || isValidTime('25:99')) throw new Error('Time validation broken');
    return 'Date/time checks passed';
  }
);

test(
  'XSS sanitization',
  'Script tags & angle brackets are stripped/escaped',
  async () => {
    const dirty = '<script>alert("xss")</script>Hello <b>World</b>';
    const clean = sanitizeText(dirty);
    const multi = sanitizeMultiline('<img src=x onerror=alert(1)>Safe text');
    const escaped = escapeHtml('<script>alert(1)</script>');

    if (clean.includes('<') || clean.includes('>')) throw new Error('Tags remained in sanitizeText');
    if (multi.includes('<') || multi.includes('>')) throw new Error('Tags remained in sanitizeMultiline');
    if (escaped.includes('<script>')) throw new Error('escapeHtml did not escape tags');
    return 'XSS protection working';
  }
);

test(
  'Unsafe URL blocking',
  'javascript:, file:// and Windows C:\\ paths are blocked',
  async () => {
    if (isSafeUrl('javascript:alert(1)')) throw new Error('javascript: URL allowed');
    if (isSafeUrl('file:///C:/secret.txt')) throw new Error('file:// URL allowed');
    if (isSafeUrl('C:\\Users\\test\\img.jpg')) throw new Error('Windows path allowed');
    if (isSafeAvatarUrl('javascript:alert(1)')) throw new Error('Unsafe avatar URL allowed');
    if (!isSafeUrl('https://example.com/a.jpg')) throw new Error('HTTPS URL rejected');
    if (!isSafeAvatarUrl('/real-estate-management/assets/images/website/a.jpg')) {
      throw new Error('Relative project path rejected');
    }
    return 'URL security verified';
  }
);

test(
  'Image file validation',
  'Rejects non-image MIME and oversized files; accepts valid JPG',
  async () => {
    const badType = validateImageFile({ type: 'application/pdf', size: 1000 });
    if (badType.ok) throw new Error('PDF accepted as image');

    const tooBig = validateImageFile({ type: 'image/jpeg', size: 10 * 1024 * 1024 });
    if (tooBig.ok) throw new Error('Oversized image accepted');

    const good = validateImageFile({ type: 'image/jpeg', size: 500 * 1024 });
    if (!good.ok) throw new Error('Valid image rejected');

    return 'Image MIME/size checks passed';
  }
);

test(
  'Ownership / role rules',
  'Agent cannot modify another agent record; admin can',
  async () => {
    const rec = { id: 1, agentId: 5 };
    const agent5 = { id: 5, role: 'agent' };
    const agent9 = { id: 9, role: 'agent' };
    const admin = { id: 1, role: 'admin' };

    if (!canModifyRecord(rec, agent5, 'agentId', { allowAdmin: false })) {
      throw new Error('Owner agent denied');
    }
    if (canModifyRecord(rec, agent9, 'agentId', { allowAdmin: false })) {
      throw new Error('Other agent allowed');
    }
    if (!canModifyRecord(rec, admin, 'agentId')) {
      throw new Error('Admin denied');
    }
    return 'Ownership checks passed';
  }
);

test(
  'IndexedDB CRUD round-trip',
  'Add → Get → Update → Remove works on contactMessages store',
  async () => {
    const tempPayload = {
      name: 'QA Temp',
      email: 'qa-temp@example.com',
      phone: '',
      subject: 'QA round-trip',
      message: 'Temporary QA test record',
      read: false,
      createdAt: Date.now(),
    };
    const id = await add('contactMessages', tempPayload);
    const fetched = await get('contactMessages', id);
    if (!fetched || fetched.subject !== 'QA round-trip') {
      throw new Error('Add/Get failed');
    }
    await update('contactMessages', id, { read: true });
    const updated = await get('contactMessages', id);
    if (!updated?.read) throw new Error('Update failed');

    await remove('contactMessages', id);
    const gone = await get('contactMessages', id);
    if (gone) throw new Error('Remove failed');

    return 'CRUD round-trip verified';
  }
);

/* ---------- Runner ---------- */

async function runAllTests() {
  passed = 0;
  failed = 0;

  const listEl = document.getElementById('qaList');
  if (!listEl) return;

  listEl.innerHTML = '';
  const results = [];

  for (const t of tests) {
    try {
      const detail = await t.fn();
      passed += 1;
      results.push({ ...t, ok: true, detail: detail || 'OK' });
    } catch (err) {
      failed += 1;
      results.push({ ...t, ok: false, detail: err.message || 'Failed' });
    }
  }

  listEl.innerHTML = results.map((r) => `
    <div class="qa-row">
      <div>
        <strong>${escapeHtml(r.name)}</strong>
        <p>${escapeHtml(r.description)}</p>
        <p style="margin-top:.2rem;color:${r.ok ? '#14503E' : '#8C3B2B'};font-weight:700">
          ${r.ok ? '✓' : '✕'} ${escapeHtml(r.detail)}
        </p>
      </div>
      <span class="qa-badge ${r.ok ? 'qa-badge--pass' : 'qa-badge--fail'}">
        ${r.ok ? 'PASS' : 'FAIL'}
      </span>
    </div>
  `).join('');

  updateSummary();
}

function updateSummary() {
  const totalEl = document.getElementById('qaTotal');
  const passEl = document.getElementById('qaPass');
  const failEl = document.getElementById('qaFail');
  const statusEl = document.getElementById('qaStatus');

  if (totalEl) totalEl.textContent = String(passed + failed);
  if (passEl) passEl.textContent = String(passed);
  if (failEl) failEl.textContent = String(failed);

  if (statusEl) {
    statusEl.textContent = failed === 0
      ? 'All checks passed — project ready for Day 10 submission.'
      : `${failed} check(s) failed — review the red items above.`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('runQaBtn')?.addEventListener('click', runAllTests);
  const counts = document.querySelectorAll('[data-qa-total]');
  counts.forEach((el) => (el.textContent = String(tests.length)));
  runAllTests();
});