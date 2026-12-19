/* =========================================================
   Property details — Inquiry & Appointment booking modal
   Day 9 Hardened:
   - Input sanitization & strict validation
   - Future date/time validation
   - Duplicate pending appointment guard
   ========================================================= */

import { add, getAll, getByIndex } from './database.js';
import { getSession } from './auth.js';
import {
  hydrateIcons, showToast, escapeHtml,
} from './ui.js';
import {
  setFieldError, clearFieldError, clearFormErrors,
  isFutureOrToday, isValidTime,
} from './validation.js';
import {
  sanitizeMultiline, sanitizeText,
} from './security.js';
import {
  notifyUser, propertyThumb,
} from './bookings-common.js';
import { formatPKR } from './properties.js';

let modalBackdrop = null;

export function openBookingModal({ type, property, session }) {
  if (!session) {
    showToast('Please log in as a customer to continue.', 'info');
    setTimeout(() => (location.href = 'login.html'), 850);
    return;
  }
  if (session.role !== 'customer') {
    showToast('Log in with a customer account to inquire or book a visit.', 'info');
    return;
  }
  if (!property) return;

  ensureModal();
  const isInquiry = type === 'inquiry';

  modalBackdrop.querySelector('#bookingModalTitle').textContent = isInquiry
    ? 'Send property inquiry'
    : 'Book a property visit';

  modalBackdrop.querySelector('#bookingModalSub').textContent = isInquiry
    ? 'Ask about price, documents or availability.'
    : 'Choose a date and time for your visit.';

  const cover = propertyThumb(property);
  modalBackdrop.querySelector('#bookingSummary').innerHTML = `
    <img src="${escapeHtml(cover)}" alt="">
    <div>
      <strong>${escapeHtml(property.title)}</strong>
      <span>${escapeHtml(property.area)}, ${escapeHtml(property.city)} · ${formatPKR(property.price)}</span>
    </div>`;

  const inqFields = modalBackdrop.querySelector('#inquiryFields');
  const apptFields = modalBackdrop.querySelector('#appointmentFields');

  inqFields.hidden = !isInquiry;
  apptFields.hidden = isInquiry;

  const form = modalBackdrop.querySelector('#bookingForm');
  clearFormErrors(form);
  form.reset();

  if (isInquiry) {
    form.querySelector('#bkMessage').value = `Hello, I am interested in "${property.title}". Please share more details.`;
  } else {
    const dateInput = form.querySelector('#bkDate');
    const today = new Date();
    const isoToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    dateInput.min = isoToday;
    dateInput.value = '';
    form.querySelector('#bkTime').value = '16:00';
    form.querySelector('#bkNote').value = '';
  }

  modalBackdrop.dataset.type = type;
  modalBackdrop.dataset.propertyId = String(property.id);
  modalBackdrop.dataset.agentId = property.agentId ? String(property.agentId) : '';

  modalBackdrop.classList.add('is-open');
  hydrateIcons(modalBackdrop);

  setTimeout(() => {
    const first = isInquiry ? form.querySelector('#bkMessage') : form.querySelector('#bkDate');
    first?.focus();
  }, 60);
}

function ensureModal() {
  if (modalBackdrop) return;

  modalBackdrop = document.createElement('div');
  modalBackdrop.className = 'modal-backdrop booking-modal';
  modalBackdrop.id = 'bookingModal';
  modalBackdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="bookingModalTitle">
      <div class="modal-head">
        <div>
          <h3 id="bookingModalTitle">Send property inquiry</h3>
          <p id="bookingModalSub" class="muted" style="margin-top:.15rem">Ask about price, documents or availability.</p>
        </div>
        <button class="modal-close" type="button" data-close-booking aria-label="Close">
          <span data-icon="close"></span>
        </button>
      </div>

      <div class="booking-summary" id="bookingSummary"></div>

      <form id="bookingForm" novalidate>
        <div id="inquiryFields">
          <div class="field">
            <label for="bkMessage">Your message</label>
            <textarea id="bkMessage" maxlength="1000" placeholder="Write your question for the agent…"></textarea>
            <small class="field-error" data-error-for="bkMessage"></small>
          </div>
        </div>

        <div id="appointmentFields" hidden>
          <div class="form-grid-2">
            <div class="field">
              <label for="bkDate">Visit date</label>
              <input type="date" id="bkDate">
              <small class="field-error" data-error-for="bkDate"></small>
            </div>
            <div class="field">
              <label for="bkTime">Preferred time</label>
              <input type="time" id="bkTime" value="16:00">
              <small class="field-error" data-error-for="bkTime"></small>
            </div>
          </div>
          <div class="field" style="margin-top:.9rem">
            <label for="bkNote">Note for agent (optional)</label>
            <textarea id="bkNote" maxlength="400" placeholder="e.g. Interested in corner plot, need parking info…"></textarea>
          </div>
        </div>

        <div class="modal-foot">
          <button class="btn btn-ghost btn-sm" type="button" data-close-booking>Cancel</button>
          <button class="btn btn-primary btn-sm" id="bookingSubmitBtn" type="submit">Send request</button>
        </div>
      </form>
    </div>`;

  document.body.appendChild(modalBackdrop);
  hydrateIcons(modalBackdrop);

  modalBackdrop.querySelectorAll('[data-close-booking]').forEach((btn) => {
    btn.addEventListener('click', closeBookingModal);
  });

  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeBookingModal();
  });

  modalBackdrop.querySelectorAll('input, textarea').forEach((el) => {
    el.addEventListener('input', () => clearFieldError(el));
  });

  modalBackdrop.querySelector('#bookingForm').addEventListener('submit', handleBookingSubmit);
}

export function closeBookingModal() {
  modalBackdrop?.classList.remove('is-open');
}

async function handleBookingSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  clearFormErrors(form);

  const session = getSession();
  if (!session || session.role !== 'customer') {
    showToast('Session expired. Please log in again.', 'error');
    closeBookingModal();
    return;
  }

  const type = modalBackdrop.dataset.type;
  const propertyId = Number(modalBackdrop.dataset.propertyId);
  const agentId = modalBackdrop.dataset.agentId ? Number(modalBackdrop.dataset.agentId) : null;

  const submitBtn = modalBackdrop.querySelector('#bookingSubmitBtn');
  submitBtn.disabled = true;

  try {
    if (type === 'inquiry') {
      const messageInput = form.querySelector('#bkMessage');
      const message = sanitizeMultiline(messageInput.value, 1000);

      if (message.length < 10) {
        setFieldError(messageInput, 'Please write at least 10 characters.');
        submitBtn.disabled = false;
        return;
      }

      const newId = await add('inquiries', {
        propertyId,
        customerId: session.id,
        agentId,
        name: sanitizeText(session.name || 'Customer', 80),
        email: session.email || '',
        phone: sanitizeText(session.phone || '', 30),
        message,
        status: 'new',
        notes: '',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });

      if (agentId) {
        await notifyUser(
          agentId,
          'New property inquiry',
          `${session.name} sent an inquiry (#${newId}) for a property.`
        );
      }

      showToast('Inquiry sent successfully. The agent will contact you soon.', 'success');
      closeBookingModal();
    } else {
      const dateInput = form.querySelector('#bkDate');
      const timeInput = form.querySelector('#bkTime');
      const noteInput = form.querySelector('#bkNote');

      let ok = true;
      if (!isFutureOrToday(dateInput.value)) {
        setFieldError(dateInput, 'Select today or a future date.');
        ok = false;
      }
      if (!isValidTime(timeInput.value)) {
        setFieldError(timeInput, 'Select a valid preferred time.');
        ok = false;
      }
      if (!ok) {
        submitBtn.disabled = false;
        return;
      }

      // Duplicate pending/approved guard for same property & slot
      const existingAppts = await getByIndex('appointments', 'customerId', session.id);
      const duplicate = existingAppts.find((a) =>
        Number(a.propertyId) === propertyId &&
        a.date === dateInput.value &&
        a.time === timeInput.value &&
        (a.status === 'pending' || a.status === 'approved')
      );
      if (duplicate) {
        setFieldError(dateInput, 'You already requested this exact slot.');
        submitBtn.disabled = false;
        return;
      }

      const newId = await add('appointments', {
        propertyId,
        customerId: session.id,
        agentId,
        date: dateInput.value,
        time: timeInput.value,
        status: 'pending',
        note: sanitizeMultiline(noteInput.value, 400),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });

      if (agentId) {
        await notifyUser(
          agentId,
          'New visit request',
          `${session.name} requested a visit (#${newId}) on ${dateInput.value} at ${timeInput.value}.`
        );
      }

      showToast('Visit requested. You will be notified when the agent responds.', 'success');
      closeBookingModal();
    }
  } catch (error) {
    console.error(error);
    showToast('Could not submit request. Please try again.', 'error');
  } finally {
    submitBtn.disabled = false;
  }
}

export function handleBookingAction(type, property) {
  const session = getSession();
  openBookingModal({ type, property, session });
}