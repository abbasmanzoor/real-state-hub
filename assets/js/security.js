/* =========================================================
   Day 9 — Security & Sanitization helpers
   XSS protection, URL/image validation, ownership checks
   ========================================================= */

const VALID_ROLES = ['admin', 'agent', 'customer'];

export function sanitizeText(value = '', maxLength = 500) {
  const str = String(value ?? '')
    .replace(/<[^>]*>/g, '')          // strip HTML tags
    .replace(/[<>]/g, '')             // strip angle brackets
    .replace(/\s+/g, ' ')
    .trim();
  return str.slice(0, maxLength);
}

export function sanitizeMultiline(value = '', maxLength = 2000) {
  const str = String(value ?? '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .trim();
  return str.slice(0, maxLength);
}

export function sanitizeEmail(value = '') {
  return String(value ?? '').trim().toLowerCase().slice(0, 120);
}

export function sanitizeNumber(value, { min = 0, max = Number.MAX_SAFE_INTEGER, integer = false } = {}) {
  let n = Number(value);
  if (!Number.isFinite(n)) return null;
  if (integer) n = Math.floor(n);
  if (n < min || n > max) return null;
  return n;
}

export function isSafeUrl(url = '') {
  const u = String(url).trim();
  if (!u) return true;
  if (/^(javascript:|data:text\/html|vbscript:|file:\/\/)/i.test(u)) return false;
  if (/^[a-zA-Z]:\\/.test(u)) return false;
  return /^(https?:\/\/|\/|\.\.\/|data:image\/(png|jpeg|jpg|webp);base64,)/i.test(u);
}

export function validateImageFile(file, { maxBytes = 5 * 1024 * 1024, allowedTypes = ['image/jpeg', 'image/png', 'image/webp'] } = {}) {
  if (!file) return { ok: false, error: 'No file selected.' };
  if (!allowedTypes.includes(file.type)) {
    return { ok: false, error: 'Invalid image type. Use JPG, PNG or WebP.' };
  }
  if (file.size > maxBytes) {
    return { ok: false, error: `Image too large (max ${Math.round(maxBytes / (1024 * 1024))} MB).` };
  }
  return { ok: true, error: '' };
}

export function isValidRole(role) {
  return VALID_ROLES.includes(String(role));
}

/**
 * Checks if session user can access a given role dashboard.
 */
export function canAccessRole(session, role) {
  if (!session || !isValidRole(session.role) || !isValidRole(role)) return false;
  if (session.role === 'admin') return true; // admin can access admin (and we still guard specific dashboards)
  return session.role === role;
}

/**
 * Ownership check for records.
 * Admin can modify anything (unless allowAdmin=false).
 * Agent/Customer can modify only if record[ownerField] === session.id.
 */
export function canModifyRecord(record, session, ownerField = 'agentId', { allowAdmin = true } = {}) {
  if (!record || !session) return false;
  if (session.role === 'admin') return allowAdmin;
  if (!ownerField) return false;
  return Number(record[ownerField]) === Number(session.id);
}

export function assertOwnership(record, session, ownerField = 'agentId', message = 'You do not have permission to modify this record.') {
  if (!canModifyRecord(record, session, ownerField)) {
    throw new Error(message);
  }
}

export function safeJsonParse(raw, fallback = null) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function safeStorageSet(key, value) {
  try {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn('[storage]', err);
    return false;
  }
}

export function safeStorageGet(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? safeJsonParse(raw, null) : null;
  } catch {
    return null;
  }
}