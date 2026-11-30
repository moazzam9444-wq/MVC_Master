/* Presentation only. contact.js owns validation and server submission. */
(() => {
  'use strict';
  const root = document.querySelector('.kx-contact-letter');
  const form = root?.querySelector('#feedbackForm');
  if (!form) return;
  const preview = root.querySelector('.letter-preview');
  const signature = preview.querySelector('[data-note-signature]');
  const date = preview.querySelector('[data-note-date]');
  const today = new Date();
  date.dateTime = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  date.textContent = new Intl.DateTimeFormat('en-GB', { day:'numeric', month:'short', year:'numeric' }).format(today);
  const bindings = [...preview.querySelectorAll('[data-note-for]')].map(note => {
    const field = form.elements.namedItem(note.dataset.noteFor === 'feedbackName' ? 'name' : note.dataset.noteFor === 'feedbackEmail' ? 'email' : 'message');
    return { note, field };
  });
  const sync = () => {
    bindings.forEach(({note,field}) => {
      const value = field.value.trim();
      note.textContent = value || note.dataset.placeholder;
      note.classList.toggle('is-placeholder', !value);
    });
    const name = form.elements.namedItem('name').value.trim();
    signature.textContent = name || 'Your name';
    preview.classList.toggle('has-name', Boolean(name));
    const rating = form.querySelector('[name="rating"]:checked')?.value;
    const ratingNote = preview.querySelector('[data-note-rating]');
    ratingNote.textContent = rating ? `${'★'.repeat(Number(rating))}${'☆'.repeat(5-Number(rating))}  ${rating} / 5` : 'Choose a rating';
    ratingNote.classList.toggle('is-placeholder', !rating);
  };
  form.addEventListener('input', sync);
  form.addEventListener('change', sync);
  form.addEventListener('reset', () => requestAnimationFrame(sync));
  form.addEventListener('focusin', event => {
    preview.querySelectorAll('[data-note-row]').forEach(row => row.classList.toggle('is-active', row.dataset.noteRow === (event.target.name === 'rating' ? 'rating' : event.target.id)));
  });
  form.addEventListener('focusout', () => preview.querySelectorAll('.is-active').forEach(row => row.classList.remove('is-active')));
  window.addEventListener('pageshow', sync);
  sync();
})();
