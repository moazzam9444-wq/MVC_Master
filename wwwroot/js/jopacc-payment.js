/* JoPACC payment page: language, hold countdown, and no double submits. The server decides every status. */
(() => {
  'use strict';
  const root = document.querySelector('[data-jopacc-payment]');
  if (!root) return;

  // Switch the page text with the site language.
  const translate = () => {
    const arabic = document.documentElement.lang.startsWith('ar');
    for (const el of root.querySelectorAll('[data-demo-en]')) el.textContent = arabic ? el.dataset.demoAr : el.dataset.demoEn;
  };
  translate();
  new MutationObserver(translate).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // Count down the hold, and reload when it ends so the page shows the real status.
  const countdown = document.getElementById('jopaccCountdown');
  let reloaded = false;
  const tick = () => {
    const seconds = Math.max(0, Math.ceil((Date.parse(root.dataset.expires) - Date.now()) / 1000));
    countdown.textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
    if (seconds === 0 && !reloaded) { reloaded = true; location.reload(); }
  };
  if (countdown) { tick(); setInterval(tick, 1000); }

  // One click per form: a second click while JoPACC is answering does nothing.
  let busy = false;
  for (const form of root.querySelectorAll('form')) {
    form.addEventListener('submit', e => {
      if (busy) { e.preventDefault(); return; }
      busy = true;
      form.setAttribute('aria-busy', 'true');
    });
  }
  addEventListener('pageshow', e => { busy = false; if (e.persisted) location.reload(); });

  // While a request is still being sent or confirmed, check again shortly.
  if (root.dataset.refresh === 'true') setTimeout(() => location.reload(), 4000);
})();
