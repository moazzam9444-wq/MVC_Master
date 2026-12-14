/* Opt-in content presentation. Never mounts on home, navigation, header or footer. */
(() => {
  'use strict';
  if (!document.querySelector('meta[name="kicks-data-presentation"]')) return;
  const root = document.querySelector('#dashboardView') || document.querySelector('main');
  if (!root) return;
  // Mixed-script isolation is a dashboard refinement; internal pages and their dialogs are left as they are.
  const dashboard = document.querySelector('meta[name="kicks-data-presentation"]').content === 'dashboard';
  root.classList.add('kx-data-surface');
  const each = (scope, selector, fn) => { if (scope.matches?.(selector)) fn(scope); scope.querySelectorAll(selector).forEach(fn); };
  const classFor = (scope, selector, name) => each(scope, selector, node => node.classList.add(name));
  const collections = new WeakMap();
  function collection(list) {
    const items = [...list.children].filter(n => n.matches('.member,.tu-entry,li'));
    if (items.length <= 8 && !collections.has(list)) return;
    let state = collections.get(list);
    if (!state || state.items.length !== items.length || state.items.some((n,i) => n !== items[i])) {
      const nav = state?.nav || document.createElement('nav');nav.className='data-pagination';nav.setAttribute('aria-label','Collection pages');
      state={items,nav,page:1,lang:''};collections.set(list,state);list.after(nav);
      nav.onclick = event => {const b=event.target.closest('[data-collection-page]');if(!b||b.disabled)return;state.page=Number(b.dataset.collectionPage);paint();nav.querySelector('[aria-current=page]')?.focus({preventScroll:true});};
    }
    function paint() {
      const r=KicksPager.range(state.page,state.items.length,8);state.page=r.page;state.lang=document.documentElement.lang;
      state.items.forEach((item,i)=>item.hidden=i<r.start-1||i>=r.end);
      state.nav.innerHTML=KicksPager.html({page:r.page,total:r.total,size:8,attribute:'data-collection-page'});
    }
    if(state.lang!==document.documentElement.lang)paint();
  }
  function enhance(scope) {
    classFor(scope, '.table-wrap,.table-responsive,.tu-scroll:has(table),.cliq-table', 'data-table-shell');
    each(scope, 'table', table => {
      table.classList.add('data-table');
      const shell = table.closest('.data-table-shell');
      if (shell && !shell.hasAttribute('tabindex')) {
        shell.tabIndex = 0; shell.setAttribute('role','region');
        shell.setAttribute('aria-label',table.caption?.textContent.trim() || table.getAttribute('aria-label') || (document.documentElement.lang.startsWith('ar')?'جدول البيانات، مرّر لعرض الأعمدة':'Data table, scroll to view columns'));
      }
      const heads = [...table.querySelectorAll('thead tr:first-child th')];
      heads.forEach(th => th.scope = 'col');
      each(table, 'tbody tr', row => [...row.cells].forEach((td, i) => {
        if (td.colSpan > 1) return;
        if (!td.dataset.label) td.dataset.label = heads[i]?.textContent.trim() || '';
        if (/price|amount|total|JOD|USD/i.test(td.dataset.label)) td.classList.add('data-amount');
        if (/date|session|Amman/i.test(td.dataset.label)) td.classList.add('data-date');
      }));
    });
    // Text-only cells that mix Arabic and English ("#81 · سارة القضاة · 60 min", Arabic feedback ending in ".")
    // reorder under the page's base direction; isolating each " · " segment keeps every part in place.
    // Cells with markup are left alone, and a re-render (plain text again) is isolated afresh.
    if (dashboard) each(scope, 'table td', td => {
      if (td.children.length || !/[؀-ۿ]/.test(td.textContent)) return;
      const parts = td.textContent.trim().split(' · ');
      td.replaceChildren(...parts.flatMap((part, i) => {
        const bdi = document.createElement('bdi'); bdi.textContent = part;
        return i ? [document.createTextNode(' · '), bdi] : [bdi];
      }));
    });
    classFor(scope, '.phase8-filter,.reservations-tools,.competition-tools,.act-tools:not(nav),.tu-tools:not(nav),#filters,.kx-filters', 'data-toolbar');
    classFor(scope, '.kx-filter-panel,.kx-search-command,.kx-reservation,.phase8-settings', 'data-controls');
    classFor(scope, '.dash-panel,.tu-panel,.team-card,.game-match-card,.rival-card,.tournament-ticket,.field-catalog-card,.cliq-demo,.payment-review', 'data-panel');
    classFor(scope, '.act-grid,.team-grid,.tu-grid', 'data-collection');
    each(scope, '.roster-list,.tu-entries,.competition-roster', collection);
    classFor(scope, '.empty-dashboard,.phase8-empty,.competition-empty,.reservations-empty,.empty,.p8-loading,.p8-error,#actCards>p,#tuCards>p', 'data-feedback');
    classFor(scope, '.kicks-table-pagination,.sql-team-pages,.competition-pages,#actPages,#tuPages,#pagination', 'data-pagination');
    each(scope, '[data-kx-pager]', nav => {
      const signature = [document.documentElement.lang,nav.dataset.page,nav.dataset.total,nav.dataset.size].join('|');
      if (nav.dataset.pagerSignature === signature) return;
      const initial = !nav.dataset.pagerSignature;
      nav.dataset.pagerSignature = signature;
      if (initial && !document.documentElement.lang.startsWith('ar')) return;
      nav.innerHTML = KicksPager.html({page:nav.dataset.page,total:nav.dataset.total,size:nav.dataset.size,attribute:nav.dataset.pageAttribute,label:nav.dataset.recordLabel,review:nav.getAttribute('data-review')});
    });
  }
  // A dashboard table wider than its card is shown as cards (CSS: .data-table-stacked) instead of scrolling
  // sideways; the width it needs is remembered so it returns to a table when the card grows wide enough.
  const needed = new WeakMap();
  function fitTables() {
    if (!dashboard) return;
    root.querySelectorAll('.data-table-shell').forEach(shell => {
      if (!shell.clientWidth || !shell.querySelector('table.data-table')) return;
      if (shell.classList.contains('data-table-stacked')) {
        if (shell.clientWidth < (needed.get(shell) || Infinity)) return;
        shell.classList.remove('data-table-stacked');
      }
      const over = shell.scrollWidth - shell.clientWidth;
      if (over > 1) { needed.set(shell, shell.clientWidth + over); shell.classList.add('data-table-stacked'); }
    });
  }
  let fitting = false;
  const scheduleFit = () => { if (fitting) return; fitting = true; requestAnimationFrame(() => { fitting = false; fitTables(); }); };
  addEventListener('resize', scheduleFit);
  let pending = false;
  const observer = new MutationObserver(records => {
    if (pending || records.every(r => r.target.closest?.('.data-pagination,.desk-count'))) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; observer.disconnect(); enhance(root); document.querySelectorAll('dialog.kx-data-surface').forEach(enhance); observe(); scheduleFit(); });
  });
  function observe() { observer.observe(root,{childList:true,subtree:true}); document.querySelectorAll('dialog.kx-data-surface').forEach(d => observer.observe(d,{childList:true,subtree:true})); }
  function dialogs() { document.querySelectorAll('dialog:not(.ka-panel)').forEach(dialog => {dialog.classList.add('kx-data-surface');enhance(dialog);}); }
  enhance(root); dialogs(); observe(); scheduleFit();
  new MutationObserver(records => { if (records.some(r => [...r.addedNodes].some(n => n.nodeType === 1 && (n.matches('dialog') || n.querySelector('dialog'))))) {dialogs();observe();} }).observe(document.body,{childList:true});
  new MutationObserver(() => {enhance(root);dialogs();window.KicksTablePagination?.refresh(root);}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();

/* Active filters: one shared strip under each filter form that lists what is applied as removable chips,
   with "Clear all". It only reads and drives the page's own controls (set a value, then fire the event the
   page already listens to), so each page keeps its own filtering, search, pagination and requests. */
(() => {
  'use strict';
  if (!document.querySelector('meta[name="kicks-data-presentation"]')) return;
  const ar = () => document.documentElement.lang.startsWith('ar');
  const words = () => ar()
    ? {title: 'الفلاتر المفعّلة', clear: 'مسح الكل', remove: 'إزالة الفلتر', search: 'بحث'}
    : {title: 'Active filters', clear: 'Clear all', remove: 'Remove filter', search: 'Search'};
  // How each page applies a change. "submit": the form's submit handler; "live": the page listens to input;
  // "mixed": select changes apply at once, the search applies on submit.
  const groups = [
    {form: '#filterForm', apply: 'submit', extra: '#fieldSearch', anchor: '#fieldGrid', place: 'before', clear: () => document.querySelector('.clear-filters[data-clear]')?.click()},
    {form: '#filters', apply: 'live'},
    {form: '#actFilters', apply: 'mixed'},
    {form: '#tuFilters', apply: 'mixed'},
    {form: '#sqlBookingFilters', apply: 'submit', server: true},
    {form: '#sqlAccountFilters', apply: 'submit', server: true},
    {form: '[data-workspace-filter]', apply: 'submit', server: true}
  ];
  const clean = text => (text || '').replace(/\s+/g, ' ').trim();
  const isSearch = control => control.type === 'search' || /^(fieldSearch|actSearch|tuSearch)$/.test(control.id);
  function labelOf(control) {
    if (isSearch(control)) return words().search;
    const fieldset = control.closest('fieldset');
    if (control.type === 'radio' && fieldset) return clean(fieldset.querySelector('legend')?.textContent).replace(/\s*JOD$/, '');
    const label = control.labels?.[0];
    if (!label) return clean(control.getAttribute('aria-label') || control.name);
    const copy = label.cloneNode(true);
    copy.querySelectorAll('select,input,textarea,svg,option,.kx-sr-only:not(:only-child)').forEach(n => n.remove());
    return clean(copy.textContent) || clean(label.textContent);
  }
  const neutralOption = select => [...select.options].find(o => o.value === '' || o.value === 'all') || select.options[0];
  function controls(form) {
    return [...form.elements].filter(c => c.name !== undefined && !c.disabled && c.type !== 'submit' && c.type !== 'button' && c.type !== 'hidden' && c.tagName !== 'BUTTON' && c.tagName !== 'FIELDSET');
  }
  // The chips a control contributes: [{label, value, reset()}]. Neutral values give none.
  function chipsFor(control) {
    if (control.tagName === 'SELECT') {
      const neutral = neutralOption(control);
      if (!control.selectedOptions[0] || control.selectedOptions[0] === neutral) return [];
      return [{label: labelOf(control), value: clean(control.selectedOptions[0].text), option: control.selectedOptions[0], reset: () => { control.value = neutral.value; }}];
    }
    if (control.type === 'radio') {
      if (!control.checked) return [];
      const group = [...(control.form?.elements[control.name] || [control])];
      const neutral = group.find(r => r.value === '') || group[0];
      if (control === neutral) return [];
      return [{label: labelOf(control), value: clean(control.labels?.[0]?.textContent), reset: () => { neutral.checked = true; }}];
    }
    if (control.type === 'checkbox') {
      if (!control.checked) return [];
      return [{label: '', value: clean(control.labels?.[0]?.textContent) || control.name, reset: () => { control.checked = false; }}];
    }
    const value = clean(control.value);
    if (!value) return [];
    return [{label: labelOf(control), value: isSearch(control) ?'“' + value + '”' : value, reset: () => { control.value = ''; }}];
  }
  const states = new Map();
  function strip(group, form) {
    let bar = group.bar;
    if (!bar || !bar.isConnected) {
      bar = document.createElement('div');
      bar.className = 'kx-applied'; bar.hidden = true;
      bar.setAttribute('role', 'group');
      bar.innerHTML = '<span class="kx-applied-title"></span><ul class="kx-applied-list"></ul><button type="button" class="kx-applied-clear"></button>';
      const anchor = group.anchor ? document.querySelector(group.anchor) : null;
      if (anchor) anchor.before(bar); else form.after(bar);
      bar.addEventListener('click', event => {
        const chip = event.target.closest('[data-chip]');
        if (chip) { remove(group, Number(chip.dataset.chip)); return; }
        if (event.target.closest('.kx-applied-clear')) clearAll(group);
      });
      group.bar = bar;
    }
    return bar;
  }
  // The form's chips are read when the form is applied (refreshForm); a live search beside it (Fields) only
  // refreshes its own chip, so choices still waiting for "Apply filters" never show as applied.
  function snapshot(group, refreshForm = true) {
    const form = document.querySelector(group.form);
    if (!form) return;
    if (refreshForm || !group.formChips) group.formChips = controls(form).flatMap(control => chipsFor(control).map(chip => ({...chip, control})));
    const extra = group.extra && document.querySelector(group.extra);
    let chips = [...(extra ? chipsFor(extra).map(chip => ({...chip, control: extra})) : []), ...group.formChips];
    // A price range reads as one filter: "Price: 10–40 JOD", "Price: from 10 JOD", "Price: up to 40 JOD".
    const min = chips.find(c => c.control.name === 'min'), max = chips.find(c => c.control.name === 'max');
    if (min || max) {
      const a = ar(), unit = a ? 'د.أ' : 'JOD';
      const value = min && max ? `${min.control.value}–${max.control.value} ${unit}` : min ? `${a ? 'من' : 'from'} ${min.control.value} ${unit}` : `${a ? 'حتى' : 'up to'} ${max.control.value} ${unit}`;
      const parts = [min, max].filter(Boolean);
      const merged = {label: a ? 'السعر' : 'Price', value, control: parts[0].control, controls: parts.map(p => p.control), reset: () => parts.forEach(p => p.reset())};
      chips = chips.filter(c => !parts.includes(c));
      chips.splice(Math.min(...parts.map(p => chips.length)), 0, merged);
    }
    states.set(group, chips);
    paint(group, form);
  }
  function paint(group, form) {
    const chips = states.get(group) || [];
    const bar = strip(group, form), w = words();
    bar.setAttribute('aria-label', w.title);
    bar.querySelector('.kx-applied-title').textContent = w.title;
    bar.querySelector('.kx-applied-clear').textContent = w.clear;
    bar.querySelector('.kx-applied-list').innerHTML = chips.map((chip, i) => {
      const text = (chip.label ? chip.label + ': ' : '') + chip.value;
      const safe = text.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
      return `<li><button type="button" class="kx-chip" data-chip="${i}" aria-label="${w.remove}: ${safe}"><span class="kx-chip-text"><bdi>${safe}</bdi></span><svg class="kx-chip-x" viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 4.5 7 7m0-7-7 7"/></svg></button></li>`;
    }).join('');
    bar.hidden = chips.length === 0;
    bar.closest('section,main,.results-main,.kx-results')?.classList.toggle('kx-has-applied', chips.length > 0);
  }
  // Apply the controls' new values the same way the page does when a person changes them.
  function run(group, changed) {
    const form = document.querySelector(group.form);
    if (!form) return;
    if (changed.some(c => c.id === 'fieldSearch')) document.querySelector('#fieldSearch').dispatchEvent(new Event('input', {bubbles: true}));
    const inForm = changed.filter(c => form.contains(c));
    if (!inForm.length) { snapshot(group, false); return; }
    if (group.apply === 'live') inForm[0].dispatchEvent(new Event('input', {bubbles: true}));
    // Mixed pages: only a changed select fires "change" (which also resets Near Me); a search applies on submit.
    else if (group.apply === 'mixed') {
      const select = inForm.find(c => c.tagName === 'SELECT');
      if (select) select.dispatchEvent(new Event('change', {bubbles: true})); else form.requestSubmit();
    } else form.requestSubmit();
    snapshot(group, group.apply !== 'submit' || form.checkValidity());
  }
  function remove(group, index) {
    const chip = (states.get(group) || [])[index];
    if (!chip) return;
    chip.reset();
    run(group, [chip.control]);
    const bar = group.bar;
    requestAnimationFrame(() => (bar?.querySelector('.kx-chip') || bar?.querySelector('.kx-applied-clear:not([hidden])') ||
      document.querySelector(group.extra || group.form)?.querySelector?.('input,select') || document.querySelector(group.form + ' input, ' + group.form + ' select'))?.focus({preventScroll: true}));
  }
  function clearAll(group) {
    const chips = states.get(group) || [];
    if (group.clear) { group.clear(); snapshot(group); }
    else { chips.forEach(chip => chip.reset()); run(group, chips.map(chip => chip.control)); }
    document.querySelector(group.form)?.querySelector('input:not([type=hidden]),select')?.focus({preventScroll: true});
  }
  function mount() {
    for (const group of groups) {
      const form = document.querySelector(group.form);
      if (!form) continue;
      form.classList.add('kx-filter');
      if (group.server && form.dataset.kxApplied !== 'ready') { form.dataset.kxApplied = 'ready'; snapshot(group); }
      else if (!states.has(group)) snapshot(group);
      else if (!group.bar?.isConnected) paint(group, form);
    }
  }
  const groupOf = target => groups.find(g => target.closest?.(g.form) || (g.extra && target.matches?.(g.extra)));
  document.addEventListener('submit', event => {
    const group = groupOf(event.target);
    if (group) setTimeout(() => { if (event.target.checkValidity?.() !== false) snapshot(group); });
  });
  document.addEventListener('input', event => {
    const group = groupOf(event.target);
    if (!group) return;
    if (group.apply === 'live') snapshot(group);
    else if (group.extra && event.target.matches?.(group.extra)) snapshot(group, false);
  });
  document.addEventListener('change', event => {
    const group = groupOf(event.target);
    if (group && (group.apply === 'live' || (group.apply === 'mixed' && event.target.tagName === 'SELECT'))) snapshot(group);
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-clear],#clear-filters')) return;
    setTimeout(() => groups.forEach(g => document.querySelector(g.form) && snapshot(g)));
  });
  mount();
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; mount(); }); })
    .observe(document.body, {childList: true, subtree: true});
  // A language switch rebuilds the chips so their words ("Search", "Price") follow the page language.
  // It waits a task, so the page translator has already switched option and label text, then re-reads each applied chip's words.
  const relabel = chip => {
    const c = chip.control;
    if (c.tagName === 'SELECT') return {...chip, label: labelOf(c), value: clean((chip.option || c.selectedOptions[0])?.text)};
    if (c.type === 'radio') return {...chip, label: labelOf(c), value: clean(c.labels?.[0]?.textContent)};
    if (c.type === 'checkbox') return {...chip, value: clean(c.labels?.[0]?.textContent) || c.name};
    return chip.label ? {...chip, label: labelOf(c)} : chip;
  };
  new MutationObserver(() => setTimeout(() => groups.forEach(g => {
    if (!document.querySelector(g.form) || !states.has(g)) return;
    if (g.formChips) g.formChips = g.formChips.map(relabel);
    snapshot(g, !g.extra);
  })))
    .observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
})();

/* Quick-pick filters: short dropdowns (2-5 options, e.g. Show, Status) become a row of one-tap options.
   The original select stays in the form and does the work: a tap sets its value and fires the same event
   the page already listens to (change, then submit for forms that apply on submit). */
(() => {
    'use strict';
    const forms = '#sqlBookingFilters, #sqlAccountFilters, [data-workspace-filter], #actFilters, #tuFilters';
    const submitForms = '#sqlBookingFilters, #sqlAccountFilters, [data-workspace-filter]';
    const caption = (label, select) => { const c = label.cloneNode(true); c.querySelectorAll('select,input,textarea,button').forEach(n => n.remove()); return c.textContent.replace(/\s+/g, ' ').trim() || select.name; };
    let seq = 0, refocus = null;
    // Server-rendered filters are replaced after each submit; remember which group had focus so it can be restored.
    const keyOf = select => (select.form?.id || select.form?.getAttribute('data-workspace-filter') || '') + '|' + select.name;
    function sync(select) {
        const group = select.kxSeg; if (!group) return;
        group.querySelectorAll('[role=radio]').forEach(b => {
            const on = b.dataset.value === select.value, option = [...select.options].find(o => o.value === b.dataset.value);
            b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1;
            // The word lives in its own span when the option also carries a count; the count is left alone.
            const word = b.querySelector('.kx-seg-word') || b;
            if (option && word.textContent !== option.text) word.textContent = option.text;
        });
    }
    function choose(select, value) {
        if (select.value === value) return;
        refocus = select.kxSeg?.contains(document.activeElement) ? keyOf(select) : null;
        select.value = value;
        sync(select);
        select.dispatchEvent(new Event('input', {bubbles: true}));
        select.dispatchEvent(new Event('change', {bubbles: true}));
        const form = select.form;
        if (form?.matches(submitForms)) form.requestSubmit();
    }
    function mount() {
        document.querySelectorAll(forms).forEach(form => form.querySelectorAll('select').forEach(select => {
            if (select.kxSeg?.isConnected) { sync(select); return; }
            const options = [...select.options];
            const label = select.closest('label') || (select.id && form.querySelector(`label[for="${select.id}"]`));
            if (!label || options.length < 2 || options.length > 5 || options.reduce((n, o) => n + o.text.length, 0) > 64) return;
            const id = 'kxSeg' + (++seq);
            const field = document.createElement('div'); field.className = 'kx-seg-field';
            const cap = document.createElement('span'); cap.className = 'kx-seg-caption'; cap.id = id; cap.textContent = caption(label, select);
            const group = document.createElement('div'); group.className = 'kx-seg'; group.setAttribute('role', 'radiogroup'); group.setAttribute('aria-labelledby', id);
            options.forEach(o => {
                const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.value = o.value; b.textContent = o.text;
                // An option with data-count (admin account statuses) shows that number beside its word.
                if (o.dataset.count != null) {
                    const word = document.createElement('span'), count = document.createElement('span');
                    word.className = 'kx-seg-word'; word.textContent = o.text;
                    count.className = 'kx-seg-count' + (o.dataset.alert === 'true' ? ' is-alert' : ''); count.textContent = o.dataset.count;
                    b.textContent = ''; b.append(word, ' ', count); // the space keeps the accessible name "Pending 4", not "Pending4"
                }
                b.addEventListener('click', () => choose(select, o.value));
                group.append(b);
            });
            group.addEventListener('keydown', e => {
                const keys = document.documentElement.dir === 'rtl' ? {ArrowLeft: 1, ArrowRight: -1} : {ArrowLeft: -1, ArrowRight: 1};
                const step = keys[e.key] ?? ({ArrowUp: -1, ArrowDown: 1}[e.key]);
                if (!step) return;
                e.preventDefault();
                const buttons = [...group.children], i = buttons.indexOf(document.activeElement);
                const next = buttons[(i + step + buttons.length) % buttons.length];
                next.focus(); choose(select, next.dataset.value);
            });
            field.append(cap, group);
            label.classList.add('kx-seg-source');
            label.after(field);
            select.kxSeg = group;
            sync(select);
            if (refocus && refocus === keyOf(select)) { refocus = null; group.querySelector('[aria-checked=true]')?.focus(); }
        }));
    }
    // Keep the buttons in step when the value changes elsewhere: a removed filter chip, Clear all, or a reset.
    const resync = () => setTimeout(() => document.querySelectorAll(forms).forEach(f => f.querySelectorAll('select').forEach(sync)), 0);
    ['change', 'input', 'reset', 'click'].forEach(type => document.addEventListener(type, resync, true));
    const start = () => { mount(); new MutationObserver(mount).observe(document.body, {childList: true, subtree: true}); };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
