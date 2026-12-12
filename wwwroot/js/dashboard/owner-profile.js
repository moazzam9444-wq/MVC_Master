/* Shared player/owner/admin self-profile; existing owner component hooks retained. */
(() => {
  'use strict';
  const esc = value => KicksStore.escape(String(value ?? ''));
  const icon = paths => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const pencil = icon('<path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15l-1 6 5-2"/>');
  let opening = false, last = null;
  function savedNotice() {
    try { const saved = sessionStorage.getItem('kicks-owner-profile-saved'); sessionStorage.removeItem('kicks-owner-profile-saved'); return saved ? '<p class="owner-profile-saved" role="status">' + (document.documentElement.lang.startsWith('ar') ? 'تم تحديث ملفك.' : 'Your profile has been updated.') + '</p>' : ''; } catch { return ''; }
  }
  window.KicksOwnerProfile = {
    render(data, avatar, roleName) {
      last = {data, roleName};
      const role = document.body.dataset.dashboard || 'player';
      const t = (en, ar) => `<span data-ui-en="${esc(en)}" data-ui-ar="${esc(ar)}">${esc(document.documentElement.lang.startsWith('ar') ? ar : en)}</span>`;
      const svg = (paths, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
      const icons = {
        email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
        phone: '<path d="M7 3H4a1 1 0 0 0-1 1 17 17 0 0 0 17 17 1 1 0 0 0 1-1v-3l-5-2-2 2a12 12 0 0 1-7-7l2-2-2-5Z"/>',
        city: '<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
        address: '<path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-8h6v8"/>',
        photo: '<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="12" cy="12.5" r="3.5"/><path d="M8 5l1.5-2h5L16 5"/>',
        name: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
        check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
        lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
        arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
        bookings: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4m8-4v4"/>',
        team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
        games: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5.5 3.5-5.5 3.5Z"/>',
        fields: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.5"/>',
        trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4.5a3.5 3.5 0 0 0 3.7 3.5M16 6h3.5a3.5 3.5 0 0 1-3.7 3.5M12 13v4m-4 4h8l-1-4H9Z"/>',
        users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
        settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'
      };
      const roles = {
        player: {label: ['Player', 'لاعب'], links: [['bookings', 'bookings', 'My bookings', 'حجوزاتي', 'Upcoming and past sessions', 'الجلسات القادمة والسابقة'], ['teams', 'team', 'My team', 'فريقي', 'Squad, invites and requests', 'التشكيلة والدعوات والطلبات'], ['memberships', 'games', 'My games', 'مبارياتي', 'Open games you joined', 'المباريات المفتوحة التي انضممت إليها']]},
        owner: {label: ['Field owner', 'صاحب ملعب'], links: [['fields', 'fields', 'My fields', 'ملاعبي', 'Listings, prices and photos', 'الملاعب والأسعار والصور'], ['bookings', 'bookings', 'Bookings', 'الحجوزات', 'Reservations on your fields', 'الحجوزات على ملاعبك'], ['tournaments', 'trophy', 'Tournaments', 'البطولات', 'Competitions you host', 'البطولات التي تستضيفها']]},
        admin: {label: ['Administrator', 'مسؤول النظام'], links: [['users', 'users', 'Accounts', 'الحسابات', 'Approve and manage users', 'اعتماد المستخدمين وإدارتهم'], ['bookings', 'bookings', 'Reservations', 'الحجوزات', 'Every reservation on KICKS', 'كل حجوزات KICKS'], ['settings', 'settings', 'Site settings', 'إعدادات الموقع', 'Public details and contact', 'المعلومات العامة والتواصل']]}
      };
      const info = roles[role] || roles.player;
      // [key, English, Arabic, filled?, the editor field to focus when adding it]
      const checks = [
        ['name', 'Full name', 'الاسم الكامل', !!data.name, 'Name'],
        ['photo', 'Profile photo', 'صورة الملف', !!data.avatar, 'Avatar'],
        ['phone', 'Phone number', 'رقم الهاتف', !!data.phone, 'Phone'],
        ['city', 'City', 'المدينة', !!data.city, 'City'],
        ['address', 'Address', 'العنوان', !!data.address, 'Address']
      ];
      const fieldFor = key => checks.find(c => c[0] === key)?.[4] || 'Name';
      const filled = checks.filter(c => c[3]).length, percent = Math.round(filled / checks.length * 100);
      const circumference = 2 * Math.PI * 30;
      // City names in the page language (stored in English); anything else is shown as typed.
      const AR_CITY = {Amman:'عمّان',Irbid:'إربد',Zarqa:'الزرقاء',Ajloun:'عجلون',Jerash:'جرش',Salt:'السلط',Madaba:'مادبا',Aqaba:'العقبة',Mafraq:'المفرق',Karak:'الكرك',Tafilah:'الطفيلة',"Ma'an":'معان',Jordan:'الأردن'};
      const city = value => value && AR_CITY[value.trim()] ? t(value.trim(), AR_CITY[value.trim()]) : esc(value);
      const plus = svg('<path d="M12 5v14M5 12h14"/>', 15);
      const entry = (key, en, ar, value, dir = 'auto') => `<div class="kp-entry${value ? '' : ' is-missing'}" data-profile-key="${key}"><dt><span class="kp-entry-icon">${svg(icons[key])}</span>${t(en, ar)}</dt><dd dir="${dir}">${value ? (key === 'city' ? city(value) : esc(value)) : `<button type="button" class="kp-add" data-profile-add="${fieldFor(key)}" aria-label="${esc(document.documentElement.lang.startsWith('ar') ? 'أضف ' + ar : 'Add ' + en.toLowerCase())}">${plus}${t('Add', 'أضف')}</button>`}</dd></div>`;
      const missing = checks.filter(c => !c[3]);
      return `
        <section id="ownerAccountProfile" class="kx-owner-profile kp" data-role="${esc(role)}" aria-label="Your profile">
          <header class="kp-hero" aria-labelledby="ownerProfileName">
            <div class="kp-hero-pitch" aria-hidden="true"><img src="/assets/images/field1-home.webp" alt="" width="800" height="600"><svg class="kp-hero-lines" viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice"><rect x="8" y="8" width="384" height="144" rx="2"/><path d="M200 8v144"/><circle cx="200" cy="80" r="34"/><rect x="8" y="44" width="44" height="72"/><rect x="348" y="44" width="44" height="72"/></svg></div>
            <div class="kp-hero-body">
              <img class="owner-profile-avatar kp-avatar" data-avatar-name="${esc(data.name)}" src="${esc(avatar)}" alt="${esc(data.name || 'Your account')}'s profile picture" width="120" height="120">
              <div class="kp-identity">
                <p class="kp-role" data-role="${esc(role)}">${svg(role === 'admin' ? icons.lock : role === 'owner' ? icons.fields : icons.games, 15)}${t(info.label[0], info.label[1])}</p>
                <dl class="owner-profile-name-block"><div class="owner-profile-entry" data-profile-key="name"><dt class="profile-visually-hidden">${t('Full name', 'الاسم الكامل')}</dt><dd><h2 id="ownerProfileName" dir="auto">${esc(data.name || 'Not added yet')}</h2></dd></div></dl>
                <ul class="kp-facts">
                  <li dir="ltr">${svg(icons.email, 15)}<bdi>${esc(data.email || '')}</bdi></li>
                  ${data.phone ? `<li dir="ltr">${svg(icons.phone, 15)}<bdi>${esc(data.phone)}</bdi></li>` : ''}
                  ${data.city ? `<li>${svg(icons.city, 15)}<bdi>${city(data.city)}</bdi></li>` : ''}
                </ul>
              </div>
              <button type="button" class="owner-profile-edit-button kp-edit" id="editOwnerProfile">${pencil}${t('Edit profile', 'تعديل الملف')}</button>
            </div>
          </header>
          ${savedNotice()}
          <div class="kp-grid">
            <section class="kp-card kp-details owner-profile-information" aria-labelledby="ownerProfileDetailsTitle">
              <div class="kp-card-head"><h2 id="ownerProfileDetailsTitle">${t('Personal details', 'المعلومات الشخصية')}</h2><p>${t('Your contact and location details.', 'بيانات التواصل والموقع الخاصة بك.')}</p></div>
              <div class="kp-groups">
                <section class="kp-group" aria-labelledby="ownerProfileContactTitle"><h3 id="ownerProfileContactTitle">${t('Contact', 'التواصل')}</h3><dl class="kp-list">${entry('email', 'Email address', 'البريد الإلكتروني', data.email, 'ltr')}${entry('phone', 'Phone number', 'رقم الهاتف', data.phone, 'ltr')}</dl></section>
                <section class="kp-group" aria-labelledby="ownerProfileLocationTitle"><h3 id="ownerProfileLocationTitle">${t('Location', 'الموقع')}</h3><dl class="kp-list">${entry('city', 'City', 'المدينة', data.city)}${entry('address', 'Address', 'العنوان', data.address)}</dl></section>
              </div>
              <p class="kp-note owner-profile-privacy" id="ownerProfilePrivacyTitle">${svg(icons.lock, 15)}${role === 'admin' ? t('Only you can see and change these details.', 'لا يرى هذه البيانات ويعدّلها إلا أنت.') : t('Only you can see these details. Contact the administrator to change your sign-in email.', 'لا يرى هذه البيانات إلا أنت. لتغيير بريد تسجيل الدخول تواصل مع المسؤول.')}</p>
            </section>
            <section class="kp-card kp-complete" aria-labelledby="kpCompleteTitle">
              <div class="kp-card-head"><h2 id="kpCompleteTitle">${t('Profile strength', 'اكتمال الملف')}</h2><p>${percent === 100 ? t('All your details are filled in.', 'جميع بياناتك مكتملة.') : t('Keep your details complete and up to date.', 'احرص على أن تكون بياناتك مكتملة ومحدّثة.')}</p></div>
              <div class="kp-meter" role="img" aria-label="${percent}%">
                <svg viewBox="0 0 72 72" aria-hidden="true"><circle class="kp-meter-track" cx="36" cy="36" r="30"/><circle class="kp-meter-value" cx="36" cy="36" r="30" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference * (1 - percent / 100)}"/></svg>
                <strong>${percent}%</strong>
                <span>${t(filled + ' of ' + checks.length + ' details', filled + ' من ' + checks.length + ' بيانات')}</span>
              </div>
              ${missing.length ? `<div class="kp-missing"><h3>${t('Still missing', 'ما زال ناقصاً')}</h3><ul>${missing.map(c => `<li><button type="button" class="kp-chip" data-profile-add="${c[4]}">${plus}${t(c[1], c[2])}</button></li>`).join('')}</ul></div>
              <button type="button" class="kp-complete-button" data-profile-add="${missing[0][4]}">${t('Complete your profile', 'أكمل ملفك')}</button>` : `<p class="kp-all-done">${svg(icons.check, 16)}${t('Nothing left to add.', 'لا يوجد ما تضيفه.')}</p>`}
            </section>
          </div>
        </section>`;
    },
    bind() {
      document.getElementById('editOwnerProfile')?.addEventListener('click', openEditor);
      document.querySelectorAll('#ownerAccountProfile [data-profile-add]').forEach(button => button.addEventListener('click', openEditor));
      // A photo path whose file is gone does not count as a profile photo: re-render with it marked missing.
      const shown = last;
      if (shown?.data?.avatar && !shown.data.photoChecked) {
        const probe = new Image();
        probe.onerror = () => {
          const section = document.getElementById('ownerAccountProfile');
          if (!section || last !== shown) return;
          const data = {...shown.data, avatar: '', photoChecked: true};
          section.outerHTML = KicksOwnerProfile.render(data, KicksAvatar.url(data.name), shown.roleName);
          KicksOwnerProfile.bind();
        };
        probe.src = shown.data.avatar;
      }
    }
  };

  async function openEditor(event) {
    if (opening || document.getElementById('ownerProfileEditor')) return;
    const focusField = event?.currentTarget?.dataset?.profileAdd || 'Name';
    opening = true;
    const opener = event?.currentTarget instanceof HTMLElement ? event.currentTarget : document.getElementById('editOwnerProfile');
    const dialog = document.createElement('dialog');
    dialog.id = 'ownerProfileEditor';
    dialog.setAttribute('aria-labelledby', 'ownerProfileEditTitle');
    dialog.setAttribute('aria-describedby', 'ownerProfileEditDescription');
    const ar = document.documentElement.lang.startsWith('ar'), L = (en, arText) => ar ? arText : en;
    dialog.innerHTML = `<header class="profile-editor-header"><div><h2 id="ownerProfileEditTitle">${L('Edit profile', 'تعديل الملف')}</h2><p id="ownerProfileEditDescription">${L('Keep your personal details up to date.', 'حدّث بياناتك الشخصية.')}</p></div><button type="button" class="profile-editor-close" aria-label="${L('Close profile editor', 'إغلاق نافذة التعديل')}">${icon('<path d="m6 6 12 12M18 6 6 18"/>')}</button></header><div class="profile-editor-loading" role="status">${L('Loading your details…', 'جارٍ تحميل بياناتك…')}</div>`;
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
      const response = await fetch('/api/account/profile', {credentials:'same-origin',cache:'no-store',signal:controller.signal});
      if (response.redirected || response.status === 401 || response.status === 403) throw Error('Your session has expired or access changed. Reload the page and sign in again.');
      if (!response.ok) throw Error('Your details could not be loaded. Close this window and try again.');
      const data = await response.json();
      if (!dialog.open) return;
      const field = (key, label, max, type = 'text', autocomplete = '') => `<div class="profile-editor-field"><label for="ownerProfile-${key}">${label}${key === 'Name' ? ' <span aria-hidden="true">*</span>' : ''}</label><input id="ownerProfile-${key}" name="${key}" value="${esc(data[key.toLowerCase()] || '')}" type="${type}" maxlength="${max}" ${key === 'Name' ? 'required minlength="2"' : ''} ${type === 'tel' ? 'inputmode="tel" pattern="\\+?[0-9][0-9 \\(\\)\\-]{5,28}" data-pattern-en="Use digits only, for example +962 7X XXX XXXX." data-pattern-ar="استخدم أرقاماً فقط، مثل ‎+962 7X XXX XXXX."' : ''} ${autocomplete ? `autocomplete="${autocomplete}"` : ''} dir="${type === 'tel' ? 'ltr' : 'auto'}" aria-describedby="ownerProfileError-${key}"><span class="profile-editor-field-error" id="ownerProfileError-${key}"></span></div>`;
      dialog.querySelector('.profile-editor-loading').outerHTML = `<form id="ownerProfileForm" data-async method="post" enctype="multipart/form-data"><div class="profile-editor-body"><div class="profile-editor-photo"><img id="ownerProfilePhotoPreview" data-avatar-name="${esc(data.name)}" src="${esc(data.avatar || KicksAvatar.url(data.name))}" alt="${L('Your profile picture', 'صورة ملفك')}" width="72" height="72"><div><label class="profile-photo-label" for="ownerProfileAvatar">${L('Profile photo', 'صورة الملف')}</label><label class="profile-photo-upload" for="ownerProfileAvatar">${icon('<path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4"/>')}<span>${L('Change photo', 'تغيير الصورة')}</span><input type="file" name="Avatar" id="ownerProfileAvatar" accept="image/jpeg,image/png,image/webp"></label><p>${L('JPG, PNG or WebP, up to 200 KB', 'JPG أو PNG أو WebP، حتى 200 KB')}</p><label class="profile-photo-remove" ${data.avatar ? '' : 'hidden'}><input type="checkbox" name="RemoveAvatar" value="true">${L('Remove current photo', 'إزالة الصورة الحالية')}</label><span class="profile-editor-field-error" id="ownerProfileError-Avatar"></span><span id="ownerProfilePhotoStatus" role="status"></span></div></div>${field('Name',L('Full name','الاسم الكامل'),100,'text','name')}<div class="profile-editor-email"><span>${L('Email address','البريد الإلكتروني')}</span><p dir="ltr">${esc(data.email)}</p><small>${L('Contact the administrator to change your sign-in email.', 'لتغيير بريد تسجيل الدخول تواصل مع المسؤول.')}</small></div><section class="profile-editor-section" aria-labelledby="profileEditContact"><h3 id="profileEditContact">${L('Contact &amp; location', 'التواصل والموقع')}</h3><div class="profile-editor-grid">${field('Phone',L('Phone number','رقم الهاتف'),30,'tel','tel')}${field('City',L('City','المدينة'),100,'text','address-level2')}<div class="profile-editor-field profile-editor-wide"><label for="ownerProfile-Address">${L('Address', 'العنوان')}</label><textarea id="ownerProfile-Address" name="Address" rows="2" maxlength="300" autocomplete="street-address" dir="auto" aria-describedby="ownerProfileError-Address">${esc(data.address || '')}</textarea><span class="profile-editor-field-error" id="ownerProfileError-Address"></span></div></div></section><p id="ownerProfileSaveError" class="profile-editor-error" role="alert" tabindex="-1" hidden></p></div><footer class="profile-editor-footer"><button type="button" class="profile-editor-cancel">${L('Cancel', 'إلغاء')}</button><button type="submit" class="profile-editor-save">${L('Save changes', 'حفظ التغييرات')}</button></footer></form>`;
      const form = dialog.querySelector('form'), photoInput = form.elements.Avatar;
      const photoError = document.getElementById('ownerProfileError-Avatar');
      const preview = document.getElementById('ownerProfilePhotoPreview');
      const photoStatus = document.getElementById('ownerProfilePhotoStatus');
      const remove = form.elements.RemoveAvatar;
      const errorBox = document.getElementById('ownerProfileSaveError');
      let photoLoading = false, photoVersion = 0;
      const defaultPhoto = KicksAvatar.url(data.name);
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
          photoInput.value = ''; photoError.textContent = L('Choose a JPG, PNG or WebP photo up to 200 KB.', 'اختر صورة JPG أو PNG أو WebP حتى 200 KB.'); return;
        }
        photoLoading = true;
        const candidateUrl = URL.createObjectURL(file), image = new Image(); image.src = candidateUrl;
        try {
          await image.decode();
          if (version !== photoVersion || !dialog.isConnected) { URL.revokeObjectURL(candidateUrl); return; }
          objectUrl = candidateUrl; preview.src = candidateUrl; remove.checked = false;
          photoStatus.textContent = L('New photo selected. Save to apply.', 'تم اختيار صورة جديدة. احفظ لتطبيقها.');
        } catch {
          URL.revokeObjectURL(candidateUrl);
          if (version === photoVersion) { photoInput.value = ''; photoError.textContent = L('This photo could not be opened. Choose another image.', 'تعذّر فتح هذه الصورة. اختر صورة أخرى.'); }
        } finally { if (version === photoVersion) photoLoading = false; }
      });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (saving) return;
        if (photoLoading) { photoError.textContent = L('Wait for the photo to finish loading.', 'انتظر حتى يكتمل تحميل الصورة.'); return; }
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
        save.textContent = L('Saving…', 'جارٍ الحفظ…');
        try {
          const result = await fetch('/api/account/profile',{method:'POST',body,credentials:'same-origin'});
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
          save.textContent = L('Save changes', 'حفظ التغييرات');
          const invalid = form.querySelector('[aria-invalid="true"]');
          (invalid || errorBox).focus();
          if (!dialog.open) KicksDialogs.open(dialog);
        }
      });
      (form.elements[focusField] || form.elements.Name).focus();
    } catch (error) {
      if (error.name !== 'AbortError' && dialog.isConnected) {
        const status = dialog.querySelector('.profile-editor-loading');
        if (status) { status.textContent = error.message; status.setAttribute('role','alert'); }
      }
    } finally { opening = false; }
  }
})();
