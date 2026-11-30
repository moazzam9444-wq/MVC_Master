/* Presentation and focus only. Validation constraints, payloads and endpoints stay authoritative. */
(() => {
  'use strict';
  const host = document.getElementById('dashboardView');
  let lastPanel = location.hash || '#overview', pendingPanel = false;
  window.KicksPanelFocus = {
    begin(key) {
      if (key !== lastPanel) { pendingPanel = true; lastPanel = key; host?.setAttribute('aria-busy', 'true'); }
    },
    capture(container) {
      const active = document.activeElement;
      if (!container?.contains(active)) return null;
      const id = active.id, name = active.name, href = active.getAttribute('href'), text = active.textContent.trim();
      const formId = active.form?.id, metric = active.querySelector('[data-metric]')?.getAttribute('data-metric');
      return () => {
        if(document.activeElement!==document.body&&!container.contains(document.activeElement))return;
        const scope = formId ? document.getElementById(formId) || container : container;
        const replacement = metric ? [...container.querySelectorAll('.stat-card')].find(el => el.querySelector('[data-metric]')?.getAttribute('data-metric') === metric) : id ? document.getElementById(id) : name
          ? [...scope.querySelectorAll('[name]')].find(el => el.name === name)
          : href ? [...scope.querySelectorAll('a[href]')].find(el => el.getAttribute('href') === href)
          : [...scope.querySelectorAll('button,a')].find(el => el.textContent.trim() === text);
        const target = replacement || container.querySelector('[role=alert],nav button,nav span,h2,button');
        if (target && !target.disabled) { if (!target.matches('button,a,input,select,textarea')) target.tabIndex = -1; target.focus({ preventScroll: true }); }
      };
    },
    complete(restore) {
      host?.removeAttribute('aria-busy');
      if (document.querySelector('dialog[open]')) return;
      if (pendingPanel) {
        pendingPanel = false;
        const heading = document.getElementById('viewTitle');
        if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); heading.scrollIntoView({ block: 'nearest', behavior: 'instant' }); }
      } else restore?.();
    }
  };

  const groups = {
    sqlFieldForm: [['Venue details', ['Name','City','Area','Description']], ['Booking details', ['HourlyPrice','Format']]],
    'team-form': [['Team identity', ['name','city','area']], ['How you play', ['level','format','capacity','schedule','bio']], ['Team appearance', ['color','initials','logo']]],
    tuForm: [['Tournament details', ['Name','Description','Capacity','Prize','Level']], ['Venue and match format', ['FieldId','MatchDurationMinutes','System']], ['Registration', ['RegistrationOpensLocal','RegistrationClosesLocal','EntryFee']], ['Event dates', ['StartsLocal','EndsLocal']]]
  };
  function groupForm(form) {
    const grid = form.querySelector('.form-grid,.tu-fields');
    if (!grid || grid.dataset.refined) return;
    grid.dataset.refined = 'true';
    for (const [title, names] of groups[form.id] || []) {
      const items = [...grid.children].filter(child => names.some(name => [...child.querySelectorAll('[name]')].some(input => input.name === name)));
      if (!items.length) continue;
      const section = document.createElement('fieldset'), legend = document.createElement('legend'), inner = document.createElement('div');
      section.className = 'p81-form-section wide span-2'; legend.textContent = title; inner.className = grid.className;
      grid.insertBefore(section, items[0]); section.append(legend, inner); items.forEach(item => inner.append(item));
    }
  }
  function improveForms() {
    for (const id of Object.keys(groups)) {
      const form = document.getElementById(id); if (!form) continue;
      groupForm(form);
      for (const field of form.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea')) {
        if (field.dataset.requirement) continue;
        field.dataset.requirement = 'true';
        const label = field.labels?.[0]; if (!label) continue;
        const hint = document.createElement('span'); hint.className = 'p81-necessity'; hint.textContent = field.required ? 'Required' : 'Optional';
        if (label.contains(field)) label.insertBefore(hint, field); else label.append(hint);
      }
    }
  }

  let fieldId = 0;
  function fieldLabel(field) {
    const label = field.labels?.[0];
    return label ? [...label.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join(' ').trim() || field.name : field.name;
  }
  function summary(form) {
    let box = form.querySelector('.p81-error-summary');
    if (!box) {
      box = document.createElement('div'); box.className = 'p81-error-summary'; box.tabIndex = -1; box.setAttribute('role','alert');
      form.prepend(box);
    }
    const invalid = [...form.elements].filter(field => field.willValidate && !field.validity.valid);
    box.replaceChildren(); box.hidden = !invalid.length;
    if (!invalid.length) return box;
    const heading = document.createElement('h3'), list = document.createElement('ul'); heading.textContent = 'Check these details'; box.append(heading,list);
    for (const field of invalid) {
      field.id ||= 'p81-field-' + (++fieldId);
      field.setAttribute('aria-invalid','true');
      let error = document.getElementById(field.id + '-validation');
      if (!error) { error = document.createElement('p'); error.id = field.id + '-validation'; error.className = 'p81-field-error'; field.after(error); }
      error.textContent = field.validationMessage;
      field.setAttribute('aria-describedby', [...new Set((field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean).concat(error.id))].join(' '));
      const item = document.createElement('li'), link = document.createElement('a'); link.href = '#' + field.id; link.textContent = fieldLabel(field) + ': ' + field.validationMessage;
      link.onclick = event => { event.preventDefault(); field.focus(); }; item.append(link); list.append(item);
    }
    return box;
  }
  const queued = new WeakSet();
  document.addEventListener('invalid', event => {
    const form = event.target.form;
    if (!form || form.id === 'authForm') return;
    event.preventDefault();
    if (queued.has(form)) return; queued.add(form);
    queueMicrotask(() => { queued.delete(form); summary(form).focus(); });
  }, true);
  document.addEventListener('input', event => {
    const field = event.target, form = field.form;
    if (!form || !field.validity || !form.querySelector('.p81-error-summary')) return;
    if (field.validity.valid) { field.removeAttribute('aria-invalid'); document.getElementById(field.id + '-validation')?.replaceChildren(); }
    summary(form);
  });
  const errorText = new WeakMap();
  function errors() {
    for (const error of document.querySelectorAll('.validation-summary-errors,#sqlFieldError,#form-error,#tuFormError,#tuMatchError,#actFormError')) {
      const text = error.textContent.trim();
      if (errorText.get(error) === text) continue; errorText.set(error,text);
      if (!text || !error.getClientRects().length || error.closest('dialog:not([open])')) continue;
      error.tabIndex = -1; requestAnimationFrame(() => { if (error.isConnected && error.textContent.trim() === text) error.focus(); });
    }
  }
  let frame;
  function update() { frame = null; improveForms(); errors(); }
  new MutationObserver(() => { if (!frame) frame = requestAnimationFrame(update); }).observe(document.body, { childList:true, subtree:true, characterData:true });
  update();
})();
