'use strict';
(() => {
  // Isolated design demo: no production scripts, API calls, auth changes or shared storage.
  const body = document.body;
  const accounts = [...document.querySelectorAll('[data-account]')];
  const toast = document.querySelector('#previewToast');
  let toastTimer;
  let language = 'en';
  let saving = false;
  const text = (en, ar) => language === 'ar' ? ar : en;
  function announce(en, ar) {
    clearTimeout(toastTimer);
    toast.textContent = text(en, ar);
    toast.classList.add('is-visible');
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3200);
  }
  function setTheme(dark) {
    body.dataset.theme = dark ? 'dark' : 'light';
    document.querySelectorAll('[data-theme-toggle]').forEach(button => {
      button.setAttribute('aria-checked', String(dark));
      button.setAttribute('aria-label', text('Dark mode', 'الوضع الداكن'));
      button.title = text(dark ? 'Switch to light mode' : 'Switch to dark mode', dark ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن');
    });
  }
  document.querySelectorAll('[data-theme-toggle]').forEach(button => button.addEventListener('click', () => setTheme(body.dataset.theme !== 'dark')));
  function closeAccount(account, restoreFocus = false) {
    const trigger = account.querySelector('.ku-profile');
    trigger.setAttribute('aria-expanded', 'false');
    account.querySelector('.ku-account-menu').hidden = true;
    if (restoreFocus) trigger.focus();
  }
  function openAccount(account, focusFirst = false) {
    accounts.forEach(other => { if (other !== account) closeAccount(other); });
    account.querySelector('.ku-profile').setAttribute('aria-expanded', 'true');
    account.querySelector('.ku-account-menu').hidden = false;
    if (focusFirst) account.querySelector('.ku-menu-item').focus();
  }
  accounts.forEach(account => {
    const trigger = account.querySelector('.ku-profile');
    trigger.addEventListener('click', () => trigger.getAttribute('aria-expanded') === 'true' ? closeAccount(account) : openAccount(account));
    trigger.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        event.stopPropagation();
        openAccount(account, true);
        if (event.key === 'ArrowUp') account.querySelector('.ku-menu-item:last-child').focus();
      }
    });
    account.addEventListener('keydown', event => {
      if (event.key === 'Escape') { closeAccount(account, true); return; }
      const items = [...account.querySelectorAll('.ku-menu-item')];
      const index = items.indexOf(document.activeElement);
      if (index < 0) return;
      let next;
      if (event.key === 'ArrowDown') next = (index + 1) % items.length;
      if (event.key === 'ArrowUp') next = (index - 1 + items.length) % items.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = items.length - 1;
      if (next !== undefined) { event.preventDefault(); items[next].focus(); }
    });
    account.addEventListener('focusout', event => { if (!account.contains(event.relatedTarget)) closeAccount(account); });
  });
  document.addEventListener('click', event => accounts.forEach(account => { if (!account.contains(event.target)) closeAccount(account); }));
  document.querySelector('#openSidebarMenu').addEventListener('click', event => {
    event.stopPropagation();
    const account = document.querySelector('.ku-account--sidebar');
    openAccount(account, true);
  });
  document.querySelectorAll('[data-demo]').forEach(control => control.addEventListener('click', event => {
    event.preventDefault();
    const label = control.querySelector('[data-en]')?.textContent || control.textContent.trim() || control.getAttribute('aria-label');
    announce(`${label} — preview only. Nothing changed.`, `${label} — معاينة فقط، بدون أي تغيير فعلي.`);
    const account = control.closest('[data-account]');
    if (account) closeAccount(account, true);
  }));
  const favorite = document.querySelector('#favoriteButton');
  favorite.addEventListener('click', () => {
    const selected = favorite.getAttribute('aria-pressed') !== 'true';
    favorite.setAttribute('aria-pressed', String(selected));
    favorite.setAttribute('aria-label', text(selected ? 'Remove from favorites' : 'Save to favorites', selected ? 'إزالة من المفضلة' : 'إضافة للمفضلة'));
    announce(selected ? 'Saved — preview only.' : 'Removed — preview only.', selected ? 'تمت الإضافة — معاينة فقط.' : 'تمت الإزالة — معاينة فقط.');
  });
  const save = document.querySelector('#saveDemoButton');
  const saveLabel = document.querySelector('#saveDemoLabel');
  save.addEventListener('click', () => {
    if (saving) return;
    saving = true;
    save.disabled = true;
    save.setAttribute('aria-busy', 'true');
    saveLabel.textContent = text('Saving…', 'جاري الحفظ…');
    setTimeout(() => {
      save.removeAttribute('aria-busy');
      save.dataset.state = 'success';
      saveLabel.textContent = text('Saved', 'تم الحفظ');
      announce('Changes saved — preview only.', 'تم الحفظ — معاينة فقط.');
      setTimeout(() => {
        save.disabled = false;
        delete save.dataset.state;
        saveLabel.textContent = text('Save changes', 'حفظ التغييرات');
        saving = false;
      }, 1700);
    }, 1100);
  });
  const cancelDialog = document.querySelector('#cancelDialog');
  document.querySelector('#cancelDemoButton').addEventListener('click', () => cancelDialog.showModal());
  cancelDialog.addEventListener('close', () => {
    if (cancelDialog.returnValue === 'cancel') announce('Cancellation preview complete. No booking was changed.', 'انتهت تجربة الإلغاء. ما تغيّر أي حجز.');
  });
  document.querySelector('#hoverPreview').addEventListener('change', event => document.querySelectorAll('.button-roster .ku-btn:not(:disabled)').forEach(button => button.dataset.previewHover = String(event.target.checked)));
  const mobileButton = document.querySelector('#mobileNavButton');
  mobileButton.addEventListener('click', () => {
    const open = mobileButton.getAttribute('aria-expanded') !== 'true';
    mobileButton.setAttribute('aria-expanded', String(open));
    mobileButton.setAttribute('aria-label', text(open ? 'Close navigation' : 'Open navigation', open ? 'إغلاق التنقل' : 'فتح التنقل'));
    document.querySelector('#demoNavLinks').classList.toggle('is-open', open);
    mobileButton.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
  });
  const roleLabels = { player: ['Player account', 'حساب لاعب'], owner: ['Field owner', 'صاحب ملعب'], admin: ['Administrator', 'مدير النظام'] };
  function updateAccessibleLabels() {
    document.querySelector('#navAccountButton').setAttribute('aria-label', text('Account menu, Tariq Ahmad', 'قائمة حساب طارق أحمد'));
    document.querySelector('#sideAccountButton').setAttribute('aria-label', text(`Account menu, Tariq Ahmad, ${document.querySelector('#sidebarRole').textContent}`, `قائمة حساب طارق أحمد، ${document.querySelector('#sidebarRole').textContent}`));
    document.querySelector('#roleSelect').setAttribute('aria-label', text('Preview dashboard role', 'معاينة دور الحساب'));
    document.querySelector('[data-demo="Add new"]').setAttribute('aria-label', text('Add new', 'إضافة جديد'));
    document.querySelector('[data-demo="More options"]').setAttribute('aria-label', text('More options', 'خيارات إضافية'));
    mobileButton.setAttribute('aria-label', text(mobileButton.getAttribute('aria-expanded') === 'true' ? 'Close navigation' : 'Open navigation', mobileButton.getAttribute('aria-expanded') === 'true' ? 'إغلاق التنقل' : 'فتح التنقل'));
  }
  function updateRole() {
    const role = document.querySelector('#roleSelect').value;
    document.querySelector('#sidebarRole').textContent = text(...roleLabels[role]);
    updateAccessibleLabels();
  }
  document.querySelector('#roleSelect').addEventListener('change', updateRole);
  document.querySelector('#languageButton').addEventListener('click', () => {
    language = language === 'en' ? 'ar' : 'en';
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-en][data-ar]').forEach(node => node.textContent = node.dataset[language]);
    const languageButton = document.querySelector('#languageButton');
    languageButton.textContent = text('العربية', 'English');
    languageButton.setAttribute('aria-label', text('Switch to Arabic', 'التبديل للإنجليزية'));
    updateRole();
    setTheme(body.dataset.theme === 'dark');
    favorite.setAttribute('aria-label', text(favorite.getAttribute('aria-pressed') === 'true' ? 'Remove from favorites' : 'Save to favorites', favorite.getAttribute('aria-pressed') === 'true' ? 'إزالة من المفضلة' : 'إضافة للمفضلة'));
    if (saving) saveLabel.textContent = save.dataset.state === 'success' ? text('Saved', 'تم الحفظ') : text('Saving…', 'جاري الحفظ…');
  });
  setTheme(window.matchMedia('(prefers-color-scheme: dark)').matches);
  updateAccessibleLabels();
  document.querySelectorAll('svg').forEach(svg => svg.setAttribute('aria-hidden', 'true'));
})();
