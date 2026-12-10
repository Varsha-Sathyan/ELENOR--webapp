// Confirmation submits the original form only after approval (CSRF stays intact).
const deleteDialog = document.getElementById('delete-dialog');
if (deleteDialog) {
  let pending = null;
  document.querySelectorAll('[data-delete-name]').forEach(form => form.addEventListener('submit', event => {
    event.preventDefault(); pending = form;
    document.getElementById('delete-description').textContent = `Delete “${form.dataset.deleteName}”? It will be hidden from the store; its record will be retained.`;
    deleteDialog.showModal();
  }));
  deleteDialog.querySelector('[data-cancel-delete]').onclick = () => deleteDialog.close();
  deleteDialog.querySelector('[data-confirm-delete]').onclick = () => {
    if (!pending) return;
    const form = pending; pending = null; deleteDialog.close();
    HTMLFormElement.prototype.submit.call(form);
  };
  deleteDialog.addEventListener('close', () => { pending = null; });
}

const form = document.querySelector('[data-product-form]');
if (form) {
  const fileInput = form.querySelector('[data-product-files]');
  const panel = form.querySelector('[data-crop-panel]');
  const canvas = panel.querySelector('canvas');
  const context = canvas.getContext('2d');
  const zoom = panel.querySelector('[data-crop-zoom]');
  const horizontal = panel.querySelector('[data-crop-x]');
  const vertical = panel.querySelector('[data-crop-y]');
  const error = form.querySelector('[data-image-error]');
  const submit = form.querySelector('[data-submit-product]');
  const uploads = [];
  let queue = [], image = null, processing = false, generation = 0;
  const kept = () => [...form.querySelectorAll('[data-keep-index]:checked')].map(input => Number(input.dataset.keepIndex));
  function update() {
    form.querySelector('[name=keepImages]').value = JSON.stringify(kept());
    form.querySelector('[name=newImages]').value = JSON.stringify(uploads);
    const count = kept().length + uploads.length;
    form.querySelector('[data-image-count]').textContent = `${count} of 8 images ready (minimum 3).`;
    submit.disabled = processing || count < 3 || count > 8;
  }
  function draw() {
    if (!image) return;
    const scale = Math.max(800 / image.naturalWidth, 800 / image.naturalHeight) * Number(zoom.value);
    const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
    context.fillStyle = '#fff'; context.fillRect(0, 0, 800, 800);
    context.drawImage(image, (800 - width) / 2 + Number(horizontal.value) * (width - 800) / 2, (800 - height) / 2 + Number(vertical.value) * (height - 800) / 2, width, height);
  }
  function renderUploads() {
    const container = form.querySelector('[data-new-images]'); container.replaceChildren();
    uploads.forEach((data, index) => {
      const card = document.createElement('div'); card.className = 'catalog-thumbnail';
      const preview = document.createElement('img'); preview.src = data; preview.alt = `Cropped image ${index + 1}`;
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'catalog-button secondary'; remove.textContent = 'Remove';
      remove.onclick = () => { uploads.splice(index, 1); renderUploads(); update(); };
      card.append(preview, remove); container.append(card);
    });
  }
  function next() {
    const version = ++generation;
    image = null;
    if (!queue.length || kept().length + uploads.length >= 8) {
      if (queue.length) error.textContent = 'Maximum 8 images. Remove an image before adding more.';
      queue = []; panel.hidden = true; processing = false; fileInput.disabled = false; update(); return;
    }
    const file = queue.shift();
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      error.textContent = 'Skipped an unsupported file. Use JPEG, PNG or WebP up to 10 MB.'; next(); return;
    }
    processing = true; fileInput.disabled = true; panel.hidden = false; update();
    panel.querySelector('[data-crop-heading]').textContent = `Crop: ${file.name}`;
    const objectUrl = URL.createObjectURL(file);
    const candidate = new Image();
    candidate.onload = () => { URL.revokeObjectURL(objectUrl); if (version !== generation) return; image = candidate; zoom.value = '1'; horizontal.value = vertical.value = '0'; draw(); };
    candidate.onerror = () => { URL.revokeObjectURL(objectUrl); error.textContent = 'Could not read this image. Try another photo.'; next(); };
    candidate.src = objectUrl;
  }
  fileInput.addEventListener('change', () => { error.textContent = ''; queue = [...fileInput.files]; fileInput.value = ''; next(); });
  [zoom, horizontal, vertical].forEach(control => control.addEventListener('input', draw));
  panel.querySelector('[data-crop-save]').onclick = () => {
    if (!image) return;
    let data;
    for (const quality of [0.86,0.75,0.65,0.5]) { data = canvas.toDataURL('image/jpeg', quality); if (data.length <= 840000) break; }
    if (data.length > 840000) { error.textContent = 'This photo is too detailed to upload. Try another image.'; return; }
    uploads.push(data); renderUploads(); next();
  };
  panel.querySelector('[data-crop-skip]').onclick = next;
  form.querySelectorAll('[data-keep-index]').forEach(input => input.addEventListener('change', update));
  form.addEventListener('submit', event => {
    update();
    if (submit.disabled) { event.preventDefault(); error.textContent = 'Finish cropping and keep 3–8 images before saving.'; }
    else { submit.disabled = true; submit.textContent = 'Saving…'; }
  });
  update();
}
