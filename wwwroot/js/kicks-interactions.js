/* Shared presentation adapter. Existing controls, listeners, forms and permissions stay authoritative. */
(() => {
  'use strict';
  // Opt in through existing action components or submit semantics, never through the button tag alone.
  const actions = '.btn,.button,.dash-btn,.act-btn,.tu-btn,.kx-btn,.ab-button,.account-login,.auth-submit,.submit-auth,.kp-primary,.kp-close,.kp-recovery,.cliq-button,.home-game-join,.home-field-book,.home-team-action,.home-tournament-register,.challenge-action,.glory-primary,.glory-secondary,.club-directory,.faq-ai-action,.proof-upload-button,.icon-button,.icon-btn,.rail-toggle,.drawer-close,.dialog-close,.close-dialog,.reset-button,.clear-filters,.page-button,.page-btn,.table-page-button,.record-edit,.record-delete,.msg-refresh,.msg-back,.msg-earlier,.msg-send,[data-kicks-action]';
  const candidates = `:is(button,a,input):is(${actions}),input[type=submit],input[type=reset],button[type=submit],form button:not([type]),button[form]:not([type])`;
  const excluded = '#site-header .account-login,.ku-btn,.theme-toggle,.ku-profile,.ku-menu-item,.avatar-button,.avatar-link,.google-sign-in,.google-signin-button,.gsi-material-button,[data-google-signin],.password-toggle,[class^="ka-"],[class*=" ka-"],.kicks-chat-launcher,.kicks-chat-mascot,.kicks-chat-close,.drawer-backdrop,.kp-method,.premium-menu-toggle,.navbar-toggler,[role=tab],[role=radio],.home-faq-trigger,.faq-question,.kx-faq-question,[data-no-button-skin]';
  const primary = '.btn--green,.btn-primary,.primary,.button:not(.secondary):not(.danger),.dash-btn:not(.secondary):not(.danger),.act-btn:not(.secondary):not(.danger),.tu-btn:not(.secondary):not(.danger),.kx-btn--primary,.kp-primary,.auth-submit,.proof-upload-button,.challenge-action,.glory-primary,.faq-ai-action,[type=submit]';
  const secondary = '.btn--dark,.btn-dark,.btn-secondary,.kx-btn--ink,.secondary:not(.dash-btn):not(.act-btn):not(.tu-btn),.account-login';
  const danger = '.danger,.danger-btn,.btn-danger,.destructive,.record-delete,[data-booking-action=cancel],[data-field-archive],[data-delete],[data-action=delete],[data-action=reject],[name=Decision][value=reject],[name=Status][value=Inactive]';
  const icon = '.icon-button,.icon-btn,.rail-toggle,.drawer-close,.kp-close,.dialog-close,.close-dialog,[data-password]';
  const quiet = '.reset-button,.text-link,.kx-link,.clear-filters,.chat-suggestion,.carousel-prev,.carousel-next,.home-teams-prev,.home-teams-next';
  function skin(node) {
    if (!node.matches(candidates) || node.matches(excluded) || node.querySelector(':scope > img') || node.closest('#kicksChat,.kicks-chat,.g_id_signin')) return;
    // Disclosure headers, selection widgets and rich card/image surfaces own their geometry and typography.
    if (node.closest('summary') || node.matches('[aria-expanded]:not(.rail-toggle),[role=tab],[role=radio],[role=treeitem]') || node.querySelector('h1,h2,h3,h4,h5,h6,p,table,dl,article,section,figure,picture,details,summary')) return;
    let variant = node.matches(danger) ? 'danger' : node.matches(icon) ? 'icon' : node.matches(quiet) ? 'quiet' : node.matches(primary) ? 'primary' : node.matches(secondary) ? 'secondary' : 'outline';
    if (variant !== 'danger' && !node.textContent.trim() && node.querySelector('svg')) variant = 'icon';
    // Tabs, pagination and selection controls keep their selected semantics and layout.
    if (node.matches('[aria-pressed],[aria-current],.page-btn,.page-button,.slot-button,.time-slot') || node.closest('.table-page-buttons,.pagination,.slot-grid')) variant = 'outline';
    node.classList.add('ku-btn', `ku-btn--${variant}`);
    if (variant === 'outline' && node.closest('.kx-cinema,.home-closing,.closing,.challenge-invitation,.glory-invitation')) node.classList.add('ku-btn--on-night');
    if (node.matches('.btn-sm,.kx-btn--small,.small,.table-page-buttons button,.competition-pages button')) node.classList.add('ku-btn--small');
    if (node.matches('.btn-lg,.kx-btn--large')) node.classList.add('ku-btn--large');
    node.querySelectorAll('svg').forEach(svg => {
      if (svg.matches('[role=img]')) return;
      svg.classList.add('ku-icon');
      if (svg.querySelector('path[d*="M5 12"],path[d*="M5 19"],path[d*="m5 12"]')) svg.classList.add('ku-arrow');
    });
  }
  function localize(root = document) {
    const ar = document.documentElement.lang.startsWith('ar');
    root.querySelectorAll('[data-ui-en]').forEach(node => {
      const value = ar ? node.dataset.uiAr : node.dataset.uiEn;
      if (value && node.textContent !== value) node.textContent = value;
    });
    root.querySelectorAll('[data-ui-label-en]').forEach(node => node.setAttribute('aria-label', ar ? node.dataset.uiLabelAr : node.dataset.uiLabelEn));
  }
  function enhance(root) {
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.matches?.(candidates)) skin(root);
    root.querySelectorAll(candidates).forEach(skin);
    localize(root);
  }
  const groups = () => [...document.querySelectorAll('[data-kicks-account]')];
  function trigger(group) { return group.matches('details') ? group.querySelector('summary') : group.querySelector('#avatarMenuButton'); }
  function isOpen(group) { return group.matches('details') ? group.open : !group.querySelector('#avatarMenu')?.hidden; }
  function setOpen(group, open, restore = false) {
    if (group.matches('details')) group.open = open;
    else {
      const menu = group.querySelector('#avatarMenu');
      if (menu) menu.hidden = !open;
      trigger(group)?.setAttribute('aria-expanded', String(open));
    }
    if (open) groups().forEach(other => { if (other !== group) setOpen(other, false); });
    if (restore) trigger(group)?.focus();
  }
  document.addEventListener('click', event => {
    groups().forEach(group => {
      if (!group.contains(event.target)) setOpen(group, false);
      else if (event.target.closest('.ku-menu-item')) setOpen(group, false);
    });
  });
  document.addEventListener('focusout', event => {
    const group = event.target.closest?.('[data-kicks-account]');
    if (group && !group.contains(event.relatedTarget)) setOpen(group, false);
  });
  document.addEventListener('toggle', event => {
    const group = event.target;
    if (group.matches?.('details[data-kicks-account]') && group.open) groups().forEach(other => { if (other !== group) setOpen(other, false); });
  }, true);
  document.addEventListener('keydown', event => {
    const group = event.target.closest?.('[data-kicks-account]');
    if (!group) return;
    if (event.key === 'Escape' && isOpen(group)) { event.preventDefault(); event.stopPropagation(); setOpen(group, false, true); return; }
    const items = [...group.querySelectorAll('.ku-menu-item')];
    if (!items.length) return;
    if (event.target === trigger(group) && ['ArrowDown','ArrowUp'].includes(event.key)) {
      event.preventDefault(); setOpen(group, true); items[event.key === 'ArrowUp' ? items.length - 1 : 0].focus(); return;
    }
    const index = items.indexOf(event.target.closest('.ku-menu-item'));
    if (index < 0) return;
    const next = event.key === 'ArrowDown' ? (index + 1) % items.length : event.key === 'ArrowUp' ? (index - 1 + items.length) % items.length : event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : null;
    if (next !== null) { event.preventDefault(); items[next].focus(); }
  });
  function init() {
    enhance(document);
    const pending = new Set();
    let frame = 0;
    new MutationObserver(records => {
      records.forEach(record => record.addedNodes.forEach(node => { if (node.nodeType === 1) pending.add(node); }));
      if (!pending.size || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const nodes = [...pending]; pending.clear();
        nodes.filter(node => node.isConnected && !nodes.some(other => other !== node && other.contains(node))).forEach(enhance);
      });
    }).observe(document.body, {childList:true,subtree:true});
    new MutationObserver(() => localize()).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true}); else init();
})();

// In Arabic (RTL) pages, isolate text that is still English so its punctuation stays in place
// (".Your game" becomes "Your game."). Only plain text leaves are marked; CSS does the isolation.
(() => {
  // Number ranges ("19:00–20:00", "1–3") count too: in RTL their two ends swap places.
  const latin = /[A-Za-z]|\d\s*[–—-]\s*\d/, arabic = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
  const skip = 'script,style,svg,textarea,input,select,option,code,pre,[contenteditable]';
  const rtl = () => document.documentElement.dir === 'rtl';
  const leaf = el => [...el.children].every(child => child.tagName === 'BR' || child.tagName === 'WBR');
  function mark(el) {
    if (el.nodeType !== 1 || el.closest(skip)) return;
    const owned = el.hasAttribute('data-kx-bidi');
    if (el.hasAttribute('dir')) return;
    const text = el.textContent;
    const english = rtl() && leaf(el) && latin.test(text) && !arabic.test(text);
    // Remember start/end alignment before isolating, so the text stays on the same side.
    if (english && !owned) { const align = getComputedStyle(el).textAlign; el.setAttribute('data-kx-bidi', align === 'start' || align === 'end' ? align : ''); }
    else if (!english && owned) el.removeAttribute('data-kx-bidi');
  }
  function scan(root) {
    if (root.nodeType !== 1) return;
    mark(root);
    root.querySelectorAll('*').forEach(mark);
  }
  function clearAll() { document.querySelectorAll('[data-kx-bidi]').forEach(el => el.removeAttribute('data-kx-bidi')); }
  function start() {
    const pending = new Set();
    let frame = 0;
    const flush = () => {
      frame = 0;
      const nodes = [...pending]; pending.clear();
      if (!rtl()) return;
      nodes.filter(node => node.isConnected && !nodes.some(other => other !== node && other.contains(node))).forEach(scan);
    };
    const queue = node => { if (node) pending.add(node); if (!frame) frame = requestAnimationFrame(flush); };
    new MutationObserver(records => {
      if (!rtl()) return;
      records.forEach(record => {
        if (record.type === 'characterData') queue(record.target.parentElement);
        else { queue(record.target.nodeType === 1 ? record.target : record.target.parentElement); record.addedNodes.forEach(node => queue(node.nodeType === 1 ? node : node.parentElement)); }
      });
    }).observe(document.body, {childList:true, subtree:true, characterData:true});
    new MutationObserver(() => { if (rtl()) queue(document.body); else clearAll(); })
      .observe(document.documentElement, {attributes:true, attributeFilter:['dir','lang']});
    if (rtl()) queue(document.body);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true}); else start();
})();
