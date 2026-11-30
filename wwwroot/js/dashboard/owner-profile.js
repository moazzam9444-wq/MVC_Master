/* Owner profile: authenticated presentation and self-service editing through Identity. */
(() => {
  'use strict';
  const esc = value => KicksStore.escape(String(value ?? ''));
  const icon = paths => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const pencil = icon('<path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15l-1 6 5-2"/>');
  let opening = false;
  function savedNotice() {
    try { const saved = sessionStorage.getItem('kicks-owner-profile-saved'); sessionStorage.removeItem('kicks-owner-profile-saved'); return saved ? '<p class="owner-profile-saved" role="status">Your profile has been updated.</p>' : ''; } catch { return ''; }
  }
  window.KicksOwnerProfile = {
    render(data, avatar, roleName) {
      const icons = {
        email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
        phone: '<path d="M7 3H4a1 1 0 0 0-1 1 17 17 0 0 0 17 17 1 1 0 0 0 1-1v-3l-5-2-2 2a12 12 0 0 1-7-7l2-2-2-5Z"/>',
        city: '<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
        address: '<path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-8h6v8"/>'
      };
      const entry = (key, label, value) => `<div class="owner-profile-entry" data-profile-key="${key}"><dt><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg><span>${label}</span></dt><dd ${value ? '' : 'class="is-missing"'} dir="${key === 'email' ? 'ltr' : 'auto'}">${esc(value || 'Not added yet')}</dd></div>`;
      return `
        <section id="ownerAccountProfile" class="kx-owner-profile" aria-label="Your profile">
          <div class="owner-profile-cover"><img src="/assets/images/field1-home.webp" alt="" width="800" height="600" aria-hidden="true"></div>
          <header class="owner-profile-identity" aria-labelledby="ownerProfileName">
            <img class="owner-profile-avatar" src="${esc(avatar)}" alt="${esc(data.name || 'Your account')}'s profile picture" width="112" height="112">
            <div class="owner-profile-intro">
              <dl class="owner-profile-name-block"><div class="owner-profile-entry" data-profile-key="name"><dt class="profile-visually-hidden">Full name</dt><dd><h2 id="ownerProfileName" dir="auto">${esc(data.name || 'Not added yet')}</h2></dd></div></dl>
              <p class="owner-profile-role">${esc(roleName)} account</p>
            </div>
            <button type="button" class="owner-profile-edit-button" id="editOwnerProfile">${pencil}<span>Edit profile</span></button>
          </header>
          ${savedNotice()}
          <section class="owner-profile-information" aria-labelledby="ownerProfileDetailsTitle">
            <h2 id="ownerProfileDetailsTitle">About</h2>
            <div class="owner-profile-groups">
              <section class="owner-profile-group" aria-labelledby="ownerProfileContactTitle"><h3 id="ownerProfileContactTitle">Contact</h3><dl class="owner-profile-data">${entry('email', 'Email address', data.email)}${entry('phone', 'Phone number', data.phone)}</dl></section>
              <section class="owner-profile-group" aria-labelledby="ownerProfileLocationTitle"><h3 id="ownerProfileLocationTitle">Location</h3><dl class="owner-profile-data">${entry('city', 'City', data.city)}${entry('address', 'Address', data.address)}</dl></section>
            </div>
          </section>
          <aside class="owner-profile-privacy" aria-labelledby="ownerProfilePrivacyTitle">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 8 4v5c0 5-8 9-8 9s-8-4-8-9V7l8-4Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>
            <div><h3 id="ownerProfilePrivacyTitle" class="profile-visually-hidden">Account privacy</h3><p>Your information is private to your account.</p><p>Use Edit profile to update your personal details. Contact the administrator for email or account access changes.</p></div>
          </aside>
        </section>`;
    },
    bind() { document.getElementById('editOwnerProfile')?.addEventListener('click', openEditor); }
  };

  async function openEditor() {
    if (opening || document.getElementById('ownerProfileEditor')) return;
    opening = true;
    const opener = document.getElementById('editOwnerProfile');
    const dialog = document.createElement('dialog');
    dialog.id = 'ownerProfileEditor';
    dialog.setAttribute('aria-labelledby', 'ownerProfileEditTitle');
    dialog.setAttribute('aria-describedby', 'ownerProfileEditDescription');
    dialog.innerHTML = `<header class="profile-editor-header"><div><h2 id="ownerProfileEditTitle">Edit profile</h2><p id="ownerProfileEditDescription">Keep your personal details up to date.</p></div><button type="button" class="profile-editor-close" aria-label="Close profile editor">${icon('<path d="m6 6 12 12M18 6 6 18"/>')}</button></header><div class="profile-editor-loading" role="status">Loading your details…</div>`;
    document.body.append(dialog);
    const controller = new AbortController();
    let saving = false, objectUrl = null;
    const close = () => { if (!saving) dialog.close(); };
    dialog.querySelector('.profile-editor-close').addEventListener('click', close);
    dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
    dialog.addEventListener('close', () => {
      if (saving) return;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      dialog.remove();
      opener?.focus({preventScroll:true});
    });
    KicksDialogs.open(dialog);
    try {
      const response = await fetch('/api/owner/profile', {credentials:'same-origin',cache:'no-store',signal:controller.signal});
      if (response.redirected || response.status === 401 || response.status === 403) throw Error('Your session has expired or access changed. Reload the page and sign in again.');
      if (!response.ok) throw Error('Your details could not be loaded. Close this window and try again.');
      const data = await response.json();
      if (!dialog.open) return;
      const field = (key, label, max, type = 'text', autocomplete = '') => `<div class="profile-editor-field"><label for="ownerProfile-${key}">${label}${key === 'Name' ? ' <span aria-hidden="true">*</span>' : ''}</label><input id="ownerProfile-${key}" name="${key}" value="${esc(data[key.toLowerCase()] || '')}" type="${type}" maxlength="${max}" ${key === 'Name' ? 'required minlength="2"' : ''} ${autocomplete ? `autocomplete="${autocomplete}"` : ''} dir="${type === 'tel' ? 'ltr' : 'auto'}" aria-describedby="ownerProfileError-${key}"><span class="profile-editor-field-error" id="ownerProfileError-${key}"></span></div>`;
      dialog.querySelector('.profile-editor-loading').outerHTML = `<form id="ownerProfileForm" data-async method="post" enctype="multipart/form-data"><div class="profile-editor-body"><div class="profile-editor-photo"><img id="ownerProfilePhotoPreview" src="${esc(data.avatar || '/assets/images/avatar.svg')}" alt="Your profile picture" width="72" height="72"><div><label class="profile-photo-label" for="ownerProfileAvatar">Profile photo</label><label class="profile-photo-upload" for="ownerProfileAvatar">${icon('<path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4"/>')}<span>Change photo</span><input type="file" name="Avatar" id="ownerProfileAvatar" accept="image/jpeg,image/png,image/webp"></label><p>JPG, PNG or WebP · up to 200 KB</p><label class="profile-photo-remove" ${data.avatar ? '' : 'hidden'}><input type="checkbox" name="RemoveAvatar" value="true">Remove current photo</label><span class="profile-editor-field-error" id="ownerProfileError-Avatar"></span><span id="ownerProfilePhotoStatus" role="status"></span></div></div>${field('Name','Full name',100,'text','name')}<div class="profile-editor-email"><span>Email address</span><p dir="ltr">${esc(data.email)}</p><small>Contact the administrator to change your sign-in email.</small></div><section class="profile-editor-section" aria-labelledby="profileEditContact"><h3 id="profileEditContact">Contact &amp; location</h3><div class="profile-editor-grid">${field('Phone','Phone number',30,'tel','tel')}${field('City','City',100,'text','address-level2')}<div class="profile-editor-field profile-editor-wide"><label for="ownerProfile-Address">Address</label><textarea id="ownerProfile-Address" name="Address" rows="2" maxlength="300" autocomplete="street-address" dir="auto" aria-describedby="ownerProfileError-Address">${esc(data.address || '')}</textarea><span class="profile-editor-field-error" id="ownerProfileError-Address"></span></div></div></section><p id="ownerProfileSaveError" class="profile-editor-error" role="alert" tabindex="-1" hidden></p></div><footer class="profile-editor-footer"><button type="button" class="profile-editor-cancel">Cancel</button><button type="submit" class="profile-editor-save">Save changes</button></footer></form>`;
      const form = dialog.querySelector('form'), photoInput = form.elements.Avatar;
      const photoError = document.getElementById('ownerProfileError-Avatar');
      const preview = document.getElementById('ownerProfilePhotoPreview');
      const photoStatus = document.getElementById('ownerProfilePhotoStatus');
      const remove = form.elements.RemoveAvatar;
      const errorBox = document.getElementById('ownerProfileSaveError');
      let photoLoading = false, photoVersion = 0;
      const defaultPhoto = '/assets/images/avatar.svg';
      form.querySelector('.profile-editor-cancel').addEventListener('click', close);
      remove.addEventListener('change', () => {
        photoVersion++; photoLoading = false;
        photoInput.value = ''; photoError.textContent = ''; photoStatus.textContent = '';
        if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
        preview.src = remove.checked ? defaultPhoto : (data.avatar || defaultPhoto);
      });
      photoInput.addEventListener('change', async () => {
        const file = photoInput.files[0], version = ++photoVersion;
        photoError.textContent = ''; photoStatus.textContent = ''; photoLoading = false;
        if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
        preview.src = remove.checked ? defaultPhoto : (data.avatar || defaultPhoto);
        if (!file) return;
        if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 204800 || !file.size) {
          photoInput.value = ''; photoError.textContent = 'Choose a JPG, PNG or WebP photo up to 200 KB.'; return;
        }
        photoLoading = true;
        const candidateUrl = URL.createObjectURL(file), image = new Image(); image.src = candidateUrl;
        try {
          await image.decode();
          if (version !== photoVersion || !dialog.isConnected) { URL.revokeObjectURL(candidateUrl); return; }
          objectUrl = candidateUrl; preview.src = candidateUrl; remove.checked = false;
          photoStatus.textContent = 'New photo selected. Save to apply.';
        } catch {
          URL.revokeObjectURL(candidateUrl);
          if (version === photoVersion) { photoInput.value = ''; photoError.textContent = 'This photo could not be opened. Choose another image.'; }
        } finally { if (version === photoVersion) photoLoading = false; }
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (saving) return;
        if (photoLoading) { photoError.textContent = 'Wait for the photo to finish loading.'; return; }
        form.querySelectorAll('.profile-editor-field-error').forEach(el => { el.textContent = ''; });
        form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
        errorBox.hidden = true;
        const body = new FormData(form);
        body.set('ConcurrencyStamp', data.concurrencyStamp);
        body.set('__RequestVerificationToken', JSON.parse(document.getElementById('kicks-auth-state').textContent).token);
        if (!photoInput.files.length) body.delete('Avatar');
        const save = form.querySelector('.profile-editor-save');
        saving = true; form.setAttribute('aria-busy','true');
        dialog.querySelectorAll('button,input,textarea').forEach(el => { el.disabled = true; });
        save.textContent = 'Saving…';
        try {
          const result = await fetch('/api/owner/profile',{method:'POST',body,credentials:'same-origin'});
          if (result.redirected || result.status === 401 || result.status === 403) throw Error('Your session has expired or access changed. Reload the page and sign in again.');
          if (result.status === 400) throw Error('Your session could not be verified. Reload the page and try again.');
          const feedback = await result.json().catch(() => ({}));
          if (!result.ok) {
            for (const [key,messages] of Object.entries(feedback.errors || {})) {
              const input = form.elements[key], target = document.getElementById('ownerProfileError-'+key);
              if (target) target.textContent = messages.join(' ');
              if (input) input.setAttribute('aria-invalid','true');
            }
            throw Error(feedback.message || 'Your changes could not be saved. Please try again.');
          }
          try { sessionStorage.setItem('kicks-owner-profile-saved','true'); } catch {}
          location.reload();
        } catch (error) {
          errorBox.textContent = error.message === 'Failed to fetch' ? 'Connection lost. Your changes could not be confirmed. Retry or reload to check your profile.' : error.message;
          errorBox.hidden = false;
          saving = false; form.removeAttribute('aria-busy');
          dialog.querySelectorAll('button,input,textarea').forEach(el => { el.disabled = false; });
          save.textContent = 'Save changes';
          const invalid = form.querySelector('[aria-invalid="true"]');
          (invalid || errorBox).focus();
          if (!dialog.open) KicksDialogs.open(dialog);
        }
      });
      form.elements.Name.focus();
    } catch (error) {
      if (error.name !== 'AbortError' && dialog.isConnected) {
        const status = dialog.querySelector('.profile-editor-loading');
        if (status) { status.textContent = error.message; status.setAttribute('role','alert'); }
      }
    } finally { opening = false; }
  }
})();
