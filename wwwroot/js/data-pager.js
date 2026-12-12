/* Shared presentation only: server pages retain their existing request hooks. */
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KicksPager = api;
})(typeof window === 'object' ? window : globalThis, () => {
  'use strict';
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function range(page, total, size) {
    total = Math.max(0, Math.trunc(Number(total)) || 0);
    size = Math.max(1, Math.trunc(Number(size)) || 8);
    const pages = Math.max(1, Math.ceil(total / size));
    page = Math.min(pages, Math.max(1, Math.trunc(Number(page)) || 1));
    const visible = new Set([1, pages, page - 1, page, page + 1]);
    if (page <= 3) [2,3,4].forEach(n => visible.add(n));
    if (page >= pages - 2) [pages-1,pages-2,pages-3].forEach(n => visible.add(n));
    const numbers = [...visible].filter(n => n >= 1 && n <= pages).sort((a,b) => a-b);
    return {page, total, size, pages, numbers, start: total ? (page-1)*size+1 : 0, end: Math.min(page*size,total)};
  }
  function html(options) {
    const r = range(options.page, options.total, options.size);
    const ar = options.ar ?? (typeof document === 'object' && document.documentElement.lang.startsWith('ar'));
    const attr = /^data-[a-z][a-z0-9-]*$/.test(options.attribute) ? options.attribute : 'data-page';
    const label = options.label || 'records';
    const extra = options.review == null ? '' : ` data-review="${escape(options.review)}"`;
    const button = (n, text, disabled, current = false, name = '') => `<button type="button" ${attr}="${n}"${extra} aria-label="${name || (ar?'الصفحة':'Page')+' '+n}"${disabled?' disabled':''}${current?' aria-current="page"':''}>${text}</button>`;
    let last = 0, numbers = '';
    for (const n of r.numbers) { if (last && n-last>1) numbers += '<span class="table-page-gap" aria-hidden="true">…</span>'; numbers += button(n,n,false,n===r.page); last=n; }
    const arNoun = {contacts: 'جهة اتصال'}[label] || 'سجل';
    const summary = ar ? `عرض ${r.start}–${r.end} من ${r.total} ${arNoun}` :`Showing ${r.start}–${r.end} of ${r.total} ${escape(label)}`;
    // is-single marks a list that fits on one page; dashboards hide that pager (CSS), other pages keep it as it was.
    return `<span class="table-page-summary" role="status" aria-live="polite">${summary}</span><div class="table-page-buttons${r.pages <= 1 ? ' is-single' : ''}">${button(Math.max(1,r.page-1),ar?'السابق':'Previous',r.page===1,false,ar?'الصفحة السابقة':'Previous page')}${numbers}${button(Math.min(r.pages,r.page+1),ar?'التالي':'Next',r.page===r.pages,false,ar?'الصفحة التالية':'Next page')}</div>`;
  }
  function mount(nav, options) {
    nav.classList.add('data-pagination');
    nav.setAttribute('data-kx-pager','');
    Object.assign(nav.dataset,{page:String(options.page),total:String(options.total),size:String(options.size),pageAttribute:options.attribute,recordLabel:options.label||'records'});
    nav.innerHTML = html(options);
  }
  return {range, html, mount};
});
