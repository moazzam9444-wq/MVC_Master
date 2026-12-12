const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const pager=require('../wwwroot/js/data-pager.js');
const code=fs.readFileSync(require('node:path').join(__dirname,'../wwwroot/js/table-pagination.js'),'utf8');
function fixture(count=33,server=false){
 const navs=[],body={rows:[]},table={dataset:{},tBodies:[body],tHead:{rows:[{cells:[1,2,3]}]},getAttribute:()=>null,closest:s=>s.includes('[data-no-pagination]')&&server?table:null,after:n=>{if(!navs.includes(n))navs.push(n)},dispatchEvent(){}};
 const row=name=>{const r={dataset:{search:name.toLowerCase()},textContent:name,cells:[{colSpan:1}],hidden:false};r.hasAttribute=k=>k==='data-page-empty'&&Object.hasOwn(r.dataset,'pageEmpty');return r;};
 body.rows=Array.from({length:count},(_,i)=>row('Record '+(i+1)));
 body.insertRow=()=>{const r={dataset:{},cells:[],hasAttribute:k=>k==='data-page-empty'&&Object.hasOwn(r.dataset,'pageEmpty'),insertCell(){const td={};r.cells.push(td);return td},remove(){body.rows.splice(body.rows.indexOf(r),1)}};body.rows.push(r);return r;};
 table.querySelector=()=>body.rows.find(r=>r.dataset.pageEmpty!==undefined)||null;
 const document={readyState:'complete',body:{},documentElement:{lang:'en'},querySelectorAll:s=>s==='table'?[table]:[],createElement:()=>({className:'',setAttribute(){},querySelector:()=>({focus(){}})})};
 const testPager={...pager,html:options=>pager.html({...options,ar:document.documentElement.lang.startsWith('ar')})};
 const window={KicksPager:testPager};vm.runInNewContext(code,{window,document,KicksPager:testPager,location:{pathname:'/test',hash:'#users'},MutationObserver:class{observe(){}},CustomEvent:class{},queueMicrotask});
 const page=n=>navs[0].onclick({target:{closest:()=>({dataset:{page:n},disabled:false})}});
 return {table,window,document,navs,page,visible:()=>body.rows.filter(r=>!r.hidden&&!Object.hasOwn(r.dataset,'pageEmpty')),rows:body.rows};
}
test('client pagination displays eight and preserves original row nodes/actions',()=>{
 const f=fixture(),original=f.rows.slice();assert.equal(f.visible().length,8);f.page(2);assert.equal(f.visible()[0],original[8]);f.page(5);assert.equal(f.visible().length,1);assert.equal(f.visible()[0],original[32]);assert.deepEqual(f.rows,original);
});
test('filter from last page resets to first and counts only matched rows',()=>{
 const f=fixture();f.page(5);assert.equal(f.window.KicksTablePagination.filter(f.table,'Record 1'),11);assert.equal(f.visible()[0].textContent,'Record 1');assert.match(f.navs[0].innerHTML,/Showing 1–8 of 11/);f.page(2);assert.equal(f.visible().length,3);
});
test('zero matches announces empty state and clear search restores all records',()=>{
 const f=fixture();assert.equal(f.window.KicksTablePagination.filter(f.table,'unmatched'),0);assert.equal(f.visible().length,0);assert.match(f.navs[0].innerHTML,/Showing 0–0 of 0/);assert.equal(f.window.KicksTablePagination.filter(f.table,''),33);assert.equal(f.visible().length,8);
});
test('reordering and replacing rows refreshes the visible slice, without duplicate pagers',()=>{
 const f=fixture();f.rows.reverse();f.window.KicksTablePagination.refresh();assert.equal(f.visible()[0].textContent,'Record 33');f.window.KicksTablePagination.refresh();assert.equal(f.navs.length,1);
});
test('server-paged tables are never paginated again',()=>{
 const f=fixture(20,true);assert.equal(f.visible().length,20);assert.equal(f.navs.length,0);assert.equal(f.window.KicksTablePagination.filter(f.table,'query'),0);
});
test('language change updates count without changing the selected page',()=>{
 const f=fixture();f.page(2);f.document.documentElement.lang='ar';f.window.KicksTablePagination.refresh();assert.equal(f.visible()[0].textContent,'Record 9');assert.match(f.navs[0].innerHTML,/عرض 9–16 من 33 سجل/);
});
