/* =========================================================
   Form validation helpers (Day 9 Hardened)
   ========================================================= */

export function isEmail(value = '') {
  const v = String(value).trim();
  return v.length <= 120 && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v);
}

export function isPhone(value = '') {
  const v = String(value).trim();
  return /^[0-9+\-\s()]{7,20}$/.test(v);
}

export function passwordScore(value = '') {
  const v = String(value);
  let score = 0;
  if (v.length >= 8) score += 1;
  if (/[A-Za-z]/.test(v) && /[0-9]/.test(v)) score += 1;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score += 1;
  if (/[^A-Za-z0-9]/.test(v) || v.length >= 12) score += 1;
  return Math.min(score, 4);
}

export function isStrongEnoughPassword(value = '') {
  const v = String(value);
  return v.length >= 8 && passwordScore(v) >= 2;
}

export function isPositiveNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
}

export function isNonNegativeInt(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0;
}

export function isFutureOrToday(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr))) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return false;
  return target.getTime() >= today.getTime();
}

export function isValidTime(timeStr) {
  if (!timeStr) return false;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(timeStr));
}

export function isSafeAvatarUrl(value = '') {
  const url = String(value).trim().replace(/^["']|["']$/g, '');
  if (!url) return true; // optional
  if (/^(javascript:|data:text\/html|vbscript:|file:\/\/)/i.test(url)) return false;
  if (/^[a-zA-Z]:\\/.test(url)) return false;
  if (!/^(https?:\/\/|\/|\.\.\/|data:image\/(png|jpeg|jpg|webp);base64,)/i.test(url)) return false;
  return url.length <= 2048;
}

export function setFieldError(input, message) {
  if (!input) return;
  const field = input.closest('.field');
  const errorEl = document.querySelector(`[data-error-for="${input.id}"]`);
  if (field) field.classList.add('has-error');
  if (errorEl) errorEl.textContent = message;
}

export function clearFieldError(input) {
  if (!input) return;
  const field = input.closest('.field');
  const errorEl = document.querySelector(`[data-error-for="${input.id}"]`);
  if (field) field.classList.remove('has-error');
  if (errorEl) errorEl.textContent = '';
}

export function clearFormErrors(form) {
  if (!form) return;
  form.querySelectorAll('.field').forEach((f) => f.classList.remove('has-error'));
  form.querySelectorAll('.field-error').forEach((e) => (e.textContent = ''));
}