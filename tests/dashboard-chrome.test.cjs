const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const original=fs.readFileSync(path.join(__dirname,'../wwwroot/js/dashboard/workspace.js'),'utf8');
const source=original.slice(0,original.indexOf('    const view ='))+'})();';
function emitter(extra={}){const handlers={};return Object.assign({addEventListener:(k,fn)=>(handlers[k]??=[]).push(fn),fire(k,e={}){for(const fn of handlers[k]||[])fn(e);}},extra);}
function fixture(role,mobile=false,saved=false){
 const attrs=new Map(),classes=new Set(),storage=new Map([['kicks.dashboard.compact',saved?'1':'0']]);
 const toggle=emitter({setAttribute:(k,v)=>attrs.set('toggle:'+k,v)}),opener=emitter({setAttribute:(k,v)=>attrs.set('opener:'+k,v),focus(){attrs.set('focus','opener')}}),close=emitter({focus(){attrs.set('focus','close')}}),details={open:false};
 const sidebar=emitter({inert:false,contains:n=>n==='inside',querySelector:s=>s==='.drawer-close'?close:s==='details'?details:null}),main={inert:false},backdrop=emitter({hidden:true});
 const body={dataset:{dashboard:role},classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k)},contains:k=>classes.has(k),remove:k=>classes.delete(k)}};
 const document=emitter({body,activeElement:null,querySelector:s=>({'#workspaceSidebar':sidebar,'#site-header [data-theme-control]':null,'#dashboardMain':main,'.rail-toggle':toggle,'.drawer-backdrop':backdrop,'.drawer-open-control':opener}[s]||null)});
 const screen=emitter({matches:mobile}),reduce=emitter({matches:false});const context={document,matchMedia:q=>q.includes('960px')?screen:reduce,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
 vm.createContext(context);vm.runInContext(source,context);return {classes,attrs,storage,toggle,opener,close,sidebar,main,backdrop,document,screen};
}
for(const role of ['player','owner','admin']){
 test(role+': bottom control persists compact state and can restore without header toggle',()=>{const f=fixture(role);f.toggle.fire('click');assert.ok(f.classes.has('rail-compact'));assert.equal(f.attrs.get('toggle:aria-expanded'),'false');assert.equal(f.storage.get('kicks.dashboard.compact'),'1');f.toggle.fire('click');assert.ok(!f.classes.has('rail-compact'));assert.equal(f.attrs.get('toggle:aria-expanded'),'true');});
 test(role+': source hover/focus preview is reversible and does not overwrite preference',()=>{const f=fixture(role,false,true);f.sidebar.fire('pointerenter');assert.ok(f.classes.has('rail-preview'));assert.equal(f.attrs.get('toggle:aria-expanded'),'true');f.sidebar.fire('pointerleave');assert.ok(!f.classes.has('rail-preview'));f.sidebar.fire('focusin');assert.ok(f.classes.has('rail-preview'));f.document.fire('keydown',{key:'Escape'});assert.ok(!f.classes.has('rail-preview'));assert.equal(f.storage.get('kicks.dashboard.compact'),'1');});
 test(role+': mobile drawer preserves focus/inert and desktop preference across breakpoint',()=>{const f=fixture(role,true,true);assert.equal(f.sidebar.inert,true);f.opener.fire('click');assert.ok(f.classes.has('drawer-open'));assert.equal(f.main.inert,true);assert.equal(f.backdrop.hidden,false);assert.equal(f.attrs.get('focus'),'close');f.document.fire('keydown',{key:'Escape',preventDefault(){}});assert.equal(f.main.inert,false);assert.equal(f.sidebar.inert,true);assert.equal(f.attrs.get('focus'),'opener');f.screen.matches=false;f.screen.fire('change');assert.ok(f.classes.has('rail-compact'));assert.equal(f.sidebar.inert,false);});
}
test('repeated bottom toggles keep the final selected state',()=>{const f=fixture('admin');for(let i=0;i<6;i++)f.toggle.fire('click');assert.ok(!f.classes.has('rail-compact'));assert.equal(f.storage.get('kicks.dashboard.compact'),'0');});
