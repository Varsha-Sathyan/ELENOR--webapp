document.querySelectorAll('[data-image-upload]').forEach(form => {
  const input = form.querySelector('[type=file]');
  const hidden = form.querySelector('[name=image]');
  const button = form.querySelector('[data-save-image]');
  const error = form.querySelector('[data-image-error]');
  let generation = 0;
  input.addEventListener('change', () => {
    const current = ++generation;
    hidden.value = ''; button.disabled = true; error.textContent = '';
    const file = input.files[0];
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      error.textContent = 'Choose a JPEG, PNG or WebP image no larger than 2 MB.'; return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (current !== generation) return;
      hidden.value = reader.result;
      form.closest('section').querySelector('.banner-preview').src = reader.result;
      button.disabled = false;
    };
    reader.onerror = () => { error.textContent = 'Could not read this image. Please choose another file.'; };
    reader.readAsDataURL(file);
  });
  form.addEventListener('submit', event => {
    if (!hidden.value) { event.preventDefault(); return; }
    button.disabled = true; button.textContent = 'Saving…';
  });
});
