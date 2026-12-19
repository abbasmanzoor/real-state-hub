/* =========================================================
   Property form — admin/add-property.html & agent/add-property.html
   Day 9 Hardened:
   - Ownership check on edit (agent only own property)
   - Strict validation (price, rooms, area, images)
   - Sanitized inputs
   ========================================================= */

import { requireRole, initShell } from './dashboard.js';
import { add, get, getAll, update } from './database.js';
import {
  compressImageFile, savePropertyImages, getPropertyImages,
} from './properties.js';
import {
  setFieldError, clearFieldError, clearFormErrors,
  isPositiveNumber, isNonNegativeInt,
} from './validation.js';
import {
  sanitizeText, sanitizeMultiline, sanitizeNumber, validateImageFile,
} from './security.js';
import { hydrateIcons, showToast, escapeHtml } from './ui.js';

const DEFAULT_TYPES = ['Villa', 'House', 'Apartment', 'Penthouse', 'Plot', 'Commercial'];
const MAX_IMAGES = 6;

let session = null;
let roleMode = 'admin';
let editingId = null;
let images = [];

init();

async function init() {
  roleMode = document.body.dataset.role || 'admin';
  session = await requireRole(roleMode);
  if (!session) return;

  initShell(session);
  hydrateIcons();

  await populateDropdowns();
  bindImageEvents();
  bindFormEvents();

  const params = new URLSearchParams(location.search);
  const idParam = params.get('id');

  if (idParam) {
    editingId = Number(idParam);
    await loadExistingProperty(editingId);
  } else {
    setPageMode('add');
    await showAgentAssignmentField();
  }
}

function setPageMode(mode) {
  const heading = document.getElementById('formHeading');
  const subtitle = document.getElementById('formSubtitle');
  const submitBtn = document.getElementById('submitPropertyBtn');

  if (mode === 'edit') {
    if (heading) heading.textContent = 'Edit property';
    if (subtitle) subtitle.textContent = 'Update listing details, images and assignment.';
    if (submitBtn) submitBtn.innerHTML = '<span data-icon="check"></span> Save changes';
  } else {
    if (heading) heading.textContent = 'Add property';
    if (subtitle) subtitle.textContent = 'Fill in the details and upload up to 6 photos.';
    if (submitBtn) submitBtn.innerHTML = '<span data-icon="plus"></span> Publish property';
  }
  hydrateIcons(document);
}

async function populateDropdowns() {
  const typeSelect = document.getElementById('pfType');
  const categories = await getAll('categories');
  const typeNames = categories.length ? categories.map((c) => c.name) : DEFAULT_TYPES;

  if (typeSelect) {
    typeSelect.innerHTML = '<option value="">Select type</option>' +
      typeNames.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
  }

  const cityList = document.getElementById('cityList');
  if (cityList) {
    const locations = await getAll('locations');
    const cities = [...new Set(locations.map((l) => l.city).filter(Boolean))];
    cityList.innerHTML = cities.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('');
  }
}

async function showAgentAssignmentField() {
  const group = document.getElementById('agentAssignGroup');
  const select = document.getElementById('pfAgent');

  if (!group || !select) return;

  if (roleMode !== 'admin') {
    group.hidden = true;
    return;
  }

  group.hidden = false;
  const users = await getAll('users');
  const agents = users.filter((u) => u.role === 'agent' && u.active !== false);

  select.innerHTML = '<option value="">Unassigned</option>' +
    agents.map((a) => `<option value="${a.id}">${escapeHtml(a.name)} (${escapeHtml(a.email)})</option>`).join('');
}

async function loadExistingProperty(id) {
  try {
    const property = await get('properties', id);
    if (!property) {
      showToast('Property not found.', 'error');
      setTimeout(() => (location.href = 'properties.html'), 800);
      return;
    }

    if (roleMode === 'agent' && Number(property.agentId) !== Number(session.id)) {
      showToast('You cannot edit a property assigned to another agent.', 'error');
      setTimeout(() => (location.href = 'properties.html'), 900);
      return;
    }

    setPageMode('edit');
    await showAgentAssignmentField();

    const form = document.getElementById('propertyForm');
    form.querySelector('#pfTitle').value = property.title || '';
    form.querySelector('#pfDescription').value = property.description || '';
    form.querySelector('#pfPurpose').value = property.purpose || 'sale';
    form.querySelector('#pfType').value = property.type || '';
    form.querySelector('#pfStatus').value = property.status || 'available';
    form.querySelector('#pfFeatured').checked = Boolean(property.featured);
    form.querySelector('#pfCity').value = property.city || '';
    form.querySelector('#pfArea').value = property.area || '';
    form.querySelector('#pfAddress').value = property.address || '';
    form.querySelector('#pfAreaSize').value = property.areaSize || '';
    form.querySelector('#pfAreaUnit').value = property.areaUnit || 'sqft';
    form.querySelector('#pfPrice').value = property.price || '';
    form.querySelector('#pfBedrooms').value = property.bedrooms ?? 0;
    form.querySelector('#pfBathrooms').value = property.bathrooms ?? 0;

    const agentSelect = document.getElementById('pfAgent');
    if (agentSelect && roleMode === 'admin') {
      agentSelect.value = property.agentId ? String(property.agentId) : '';
    }

    const storedImages = await getPropertyImages(id);
    images = storedImages.length
      ? storedImages.map((r) => r.dataUrl)
      : [...(property.images || [])].slice(0, MAX_IMAGES);

    renderImagePreviews();
  } catch (error) {
    console.error(error);
    showToast('Could not load property.', 'error');
  }
}

function bindImageEvents() {
  const fileInput = document.getElementById('propImagesInput');
  const pickBtn = document.getElementById('pickImagesBtn');
  const urlInput = document.getElementById('propImageUrl');
  const addUrlBtn = document.getElementById('addImageUrlBtn');

  pickBtn?.addEventListener('click', () => fileInput?.click());

  fileInput?.addEventListener('change', async () => {
    const files = [...(fileInput.files || [])];
    if (!files.length) return;

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      showToast(`Maximum ${MAX_IMAGES} images allowed.`, 'error');
      fileInput.value = '';
      return;
    }

    const toProcess = files.slice(0, remaining);

    for (const file of toProcess) {
      const check = validateImageFile(file);
      if (!check.ok) {
        showToast(check.error, 'error');
        continue;
      }
      try {
        const dataUrl = await compressImageFile(file);
        images.push(dataUrl);
      } catch (err) {
        showToast(err.message, 'error');
      }
    }

    fileInput.value = '';
    renderImagePreviews();
  });

  addUrlBtn?.addEventListener('click', () => {
    const url = (urlInput?.value || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      showToast('Enter a valid image URL starting with http(s)://', 'error');
      return;
    }
    if (images.length >= MAX_IMAGES) {
      showToast(`Maximum ${MAX_IMAGES} images allowed.`, 'error');
      return;
    }
    images.push(url);
    if (urlInput) urlInput.value = '';
    renderImagePreviews();
  });
}

function renderImagePreviews() {
  const grid = document.getElementById('imagePreviewGrid');
  const counter = document.getElementById('imageCount');
  if (!grid) return;

  if (counter) counter.textContent = `${images.length} / ${MAX_IMAGES} images`;

  if (!images.length) {
    grid.innerHTML = '<p class="uploader-hint">No images added yet. Upload photos or paste image URLs.</p>';
    return;
  }

  grid.innerHTML = images.map((src, index) => `
    <div class="img-preview-item">
      <img src="${escapeHtml(src)}" alt="Property image ${index + 1}">
      ${index === 0 ? '<span class="img-cover-badge">Cover</span>' : ''}
      <button class="img-remove-btn" type="button" data-remove-image="${index}" aria-label="Remove image">
        <span data-icon="close"></span>
      </button>
      ${index !== 0 ? `<button class="img-cover-btn" type="button" data-cover-image="${index}">Set cover</button>` : ''}
    </div>
  `).join('');

  hydrateIcons(grid);

  grid.querySelectorAll('[data-remove-image]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.removeImage);
      images.splice(idx, 1);
      renderImagePreviews();
    });
  });

  grid.querySelectorAll('[data-cover-image]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.coverImage);
      const [picked] = images.splice(idx, 1);
      images.unshift(picked);
      renderImagePreviews();
    });
  });
}

function bindFormEvents() {
  const form = document.getElementById('propertyForm');
  if (!form) return;

  form.querySelectorAll('input, textarea, select').forEach((el) => {
    el.addEventListener('input', () => clearFieldError(el));
    el.addEventListener('change', () => clearFieldError(el));
  });

  form.addEventListener('submit', handleSubmit);
}

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  clearFormErrors(form);

  const title = form.querySelector('#pfTitle');
  const description = form.querySelector('#pfDescription');
  const purpose = form.querySelector('#pfPurpose');
  const type = form.querySelector('#pfType');
  const status = form.querySelector('#pfStatus');
  const featured = form.querySelector('#pfFeatured');
  const city = form.querySelector('#pfCity');
  const area = form.querySelector('#pfArea');
  const address = form.querySelector('#pfAddress');
  const areaSize = form.querySelector('#pfAreaSize');
  const areaUnit = form.querySelector('#pfAreaUnit');
  const price = form.querySelector('#pfPrice');
  const bedrooms = form.querySelector('#pfBedrooms');
  const bathrooms = form.querySelector('#pfBathrooms');
  const agentSelect = document.getElementById('pfAgent');

  const cleanTitle = sanitizeText(title.value, 120);
  const cleanDescription = sanitizeMultiline(description.value, 2000);
  const cleanCity = sanitizeText(city.value, 60);
  const cleanArea = sanitizeText(area.value, 80);
  const cleanAddress = sanitizeText(address.value, 180);

  let ok = true;

  if (cleanTitle.length < 5) { setFieldError(title, 'Title must be at least 5 characters.'); ok = false; }
  if (cleanDescription.length < 20) { setFieldError(description, 'Description must be at least 20 characters.'); ok = false; }
  if (!['sale', 'rent'].includes(purpose.value)) { setFieldError(purpose, 'Select a valid purpose.'); ok = false; }
  if (!type.value) { setFieldError(type, 'Select property type.'); ok = false; }
  if (cleanCity.length < 2) { setFieldError(city, 'City is required.'); ok = false; }
  if (cleanArea.length < 2) { setFieldError(area, 'Area / locality is required.'); ok = false; }
  if (!isPositiveNumber(areaSize.value)) { setFieldError(areaSize, 'Enter a valid area size (> 0).'); ok = false; }
  if (!isPositiveNumber(price.value)) { setFieldError(price, 'Enter a valid price (> 0).'); ok = false; }
  if (!isNonNegativeInt(bedrooms.value)) { setFieldError(bedrooms, 'Bedrooms must be 0 or a whole number.'); ok = false; }
  if (!isNonNegativeInt(bathrooms.value)) { setFieldError(bathrooms, 'Bathrooms must be 0 or a whole number.'); ok = false; }

  if (!images.length) {
    showToast('Add at least 1 property image.', 'error');
    ok = false;
  }

  if (!ok) return;

  let agentId = session.id;
  if (roleMode === 'admin') {
    const val = agentSelect?.value || '';
    agentId = val ? Number(val) : null;
  }

  const cleanPrice = sanitizeNumber(price.value, { min: 1 });
  const cleanAreaSize = sanitizeNumber(areaSize.value, { min: 1 });
  const cleanBedrooms = sanitizeNumber(bedrooms.value, { min: 0, integer: true }) ?? 0;
  const cleanBathrooms = sanitizeNumber(bathrooms.value, { min: 0, integer: true }) ?? 0;

  const propertyData = {
    title: cleanTitle,
    description: cleanDescription,
    price: cleanPrice,
    purpose: purpose.value,
    type: sanitizeText(type.value, 40),
    city: cleanCity,
    area: cleanArea,
    address: cleanAddress,
    areaSize: cleanAreaSize,
    areaUnit: ['sqft', 'marla', 'kanal', 'acre'].includes(areaUnit.value) ? areaUnit.value : 'sqft',
    bedrooms: cleanBedrooms,
    bathrooms: cleanBathrooms,
    images: images.slice(0, MAX_IMAGES),
    status: ['available', 'sold', 'rented'].includes(status.value) ? status.value : 'available',
    featured: Boolean(featured.checked),
    agentId,
    updatedAt: Date.now(),
  };

  const submitBtn = document.getElementById('submitPropertyBtn');
  if (submitBtn) submitBtn.disabled = true;

  try {
    if (editingId) {
      await update('properties', editingId, propertyData);
      await savePropertyImages(editingId, propertyData.images);
      showToast('Property updated successfully.', 'success');
    } else {
      const newId = await add('properties', { ...propertyData, createdAt: Date.now() });
      await savePropertyImages(newId, propertyData.images);
      showToast('Property published successfully.', 'success');
    }

    setTimeout(() => {
      location.href = 'properties.html';
    }, 700);
  } catch (error) {
    console.error(error);
    showToast(error.message || 'Could not save property.', 'error');
    if (submitBtn) submitBtn.disabled = false;
  }
}