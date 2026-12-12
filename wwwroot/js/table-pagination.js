/* Full-dataset tables only. Server-paged tables explicitly opt out. */
(() => {
  'use strict';
  const size = 8, states = new WeakMap(), pages = new Map(); let scheduled = false;
  const dataRows = table => [...table.tBodies].flatMap(body => [...body.rows]).filter(row => !row.hasAttribute('data-page-empty') && !(row.cells.length===1 && row.cells[0].colSpan>1));
  const keyFor = (table,index) => [location.pathname,location.hash,window.KicksAuth?.current()?.id||'guest',table.id||table.getAttribute('aria-label')||table.caption?.textContent||index].join('|');
  function paint(state) {
    const {table,rows,nav} = state, q = state.query.trim().toLocaleLowerCase();
    const matches = rows.filter(row => (row.dataset.search||row.textContent).toLocaleLowerCase().includes(q));
    const r = KicksPager.range(state.page,matches.length,state.size); state.page = r.page; pages.set(state.key,r.page);
    const visible = new Set(matches.slice(r.start ? r.start-1 : 0,r.end)); rows.forEach(row => row.hidden = !visible.has(row));
    nav.hidden = rows.length===0;
    nav.innerHTML = KicksPager.html({page:r.page,total:r.total,size:state.size,attribute:'data-page',label:table.dataset.recordLabel||'records'});
    const existing = table.querySelector('[data-page-empty]');
    if (!matches.length && rows.length) {
      if (!existing) { const empty = table.tBodies[0].insertRow(); empty.dataset.pageEmpty=''; const td = empty.insertCell(); td.colSpan = Math.max(1,table.tHead?.rows[0]?.cells.length||1); td.textContent = document.documentElement.lang.startsWith('ar')?'لا توجد نتائج مطابقة. جرّب بحثًا آخر.':'No matching records. Try another search.'; }
    } else existing?.remove();
    state.matches=r.total; state.totalPages=r.pages;
    table.dispatchEvent(new CustomEvent('kicks-table-page',{bubbles:true,detail:{page:r.page,pages:r.pages,matched:r.total,total:rows.length}}));
    return r.total;
  }
  function attach(table,index) {
    if (table.closest('[data-no-pagination],[data-server-paged]')) return null;
    if (index===undefined) index=[...document.querySelectorAll('table')].indexOf(table);
    const rows=dataRows(table),key=keyFor(table,index),old=states.get(table);
    if (old && old.key===key && old.rows.length===rows.length && old.rows.every((r,i)=>r===rows[i])) return old;
    const nav=old?.nav||document.createElement('nav');nav.className='kicks-table-pagination data-pagination';
    nav.setAttribute('aria-label',(table.getAttribute('aria-label')||table.caption?.textContent||'Table')+' pages');
    const state={table,rows,nav,key,size:old?.size||size,page:old?.page||pages.get(key)||1,query:old?.query||''}; states.set(table,state);
    (table.closest('.table-wrap,.table-responsive,.tu-scroll,.cliq-table')||table).after(nav);
    nav.onclick=event=>{const b=event.target.closest('button[data-page]');if(!b||b.disabled)return;state.page=Number(b.dataset.page);paint(state);nav.querySelector('[aria-current="page"]')?.focus({preventScroll:true});};
    paint(state);return state;
  }
  function refresh(root=document) {root.querySelectorAll('table').forEach((table,index)=>{const s=attach(table,index);if(s)paint(s);});}
  function filter(table,query) {const s=attach(table);if(!s)return 0;const next=String(query||'');if(s.query!==next)s.page=1;s.query=next;return paint(s);}
  window.KicksTablePagination={refresh,filter,pageSize:size};
  function start() {
    if (!window.KicksPager) return;
    refresh();new MutationObserver(records=>{
      if(records.every(r=>r.target.nodeType===1&&r.target.closest('.kicks-table-pagination,[data-page-empty]')))return;
      if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;document.querySelectorAll('table').forEach((t,i)=>attach(t,i));});
    }).observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
