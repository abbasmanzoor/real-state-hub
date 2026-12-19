/* =========================================================
   Public contact page controller (Day 4)
   Saves messages to IndexedDB 'contactMessages'
   ========================================================= */

import { add } from './database.js';
import { seedIfEmpty } from '../../database/seed.js';
import {
  hydrateIcons, showToast, escapeHtml, initSoonLinks,
} from './ui.js';
import { initPublicShell } from './public-shell.js';
import {
  isEmail, isPhone, setFieldError, clearFieldError, clearFormErrors,
} from './validation.js';

init();

async function init() {
  initPublicShell({ active: 'contact' });
  initSoonLinks();
  hydrateIcons();

  try {
    await seedIfEmpty();
  } catch (error) {
    console.warn('[seed]', error);
  }

  prefillFromQuery();
  bindForm();
}

function prefillFromQuery() {
  const params = new URLSearchParams(location.search);
  const agentParam = params.get('agent');
  if (!agentParam) return;

  const subject = document.getElementById('cpSubject');
  const message = document.getElementById('cpMessage');

  if (subject && !subject.value) subject.value = `Question about listings (agent #${agentParam})`;
  if (message && !message.value) {
    message.value = 'Hello, I would like to get more information about your property listings.';
  }
}

function bindForm() {
  const form = document.getElementById('contactPageForm');
  if (!form) return;

  form.querySelectorAll('input, textarea').forEach((el) => {
    el.addEventListener('input', () => clearFieldError(el));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(form);

    const name = form.querySelector('#cpName');
    const email = form.querySelector('#cpEmail');
    const phone = form.querySelector('#cpPhone');
    const subject = form.querySelector('#cpSubject');
    const message = form.querySelector('#cpMessage');

    let ok = true;

    if (name.value.trim().length < 3) {
      setFieldError(name, 'Please enter your full name (3+ characters).');
      ok = false;
    }
    if (!isEmail(email.value)) {
      setFieldError(email, 'Enter a valid email address.');
      ok = false;
    }
    if (phone.value.trim() && !isPhone(phone.value)) {
      setFieldError(phone, 'Enter a valid phone number.');
      ok = false;
    }
    if (message.value.trim().length < 10) {
      setFieldError(message, 'Please write at least 10 characters.');
      ok = false;
    }
    if (!ok) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      await add('contactMessages', {
        name: name.value.trim(),
        email: email.value.trim().toLowerCase(),
        phone: phone.value.trim(),
        subject: subject.value.trim() || 'General inquiry',
        message: message.value.trim(),
        read: false,
        createdAt: Date.now(),
      });

      form.reset();
      showToast('Message sent. Our team will reply within one working day.', 'success');
    } catch (error) {
      console.error(error);
      showToast('Could not save your message. Please try again.', 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}