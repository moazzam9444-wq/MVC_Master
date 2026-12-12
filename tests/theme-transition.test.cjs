const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../wwwroot/js/theme.js'),'utf8');
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject};}
function fixture({reduced=false,unsupported=false,throws=false}={}){
 const attrs=new Map(),captures=[],animations=[],values=new Map(),events=[];
 const html={dataset:{},style:{},lang:'en',setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),animate(frames,options){const d=deferred(),a={frames,options,finished:d.promise,finish:()=>d.resolve(),cancel:()=>d.reject(Error('cancelled'))};animations.push(a);return a;}};
 const media=q=>({matches:q.includes('reduced')?reduced:false,addEventListener(){},removeEventListener(){}});
 const document={documentElement:html,visibilityState:'visible',readyState:'loading',addEventListener(){},querySelector(){return null}};
 if(!unsupported)document.startViewTransition=cb=>{if(throws)throw Error('capture failed');const ready=deferred(),done=deferred();const t={ready:ready.promise,finished:done.promise,capture(){cb();ready.resolve()},skipTransition(){cb();ready.reject(Error('skipped'));done.resolve()},finish(){done.resolve()}};captures.push(t);return t;};
 const ctx={document,innerWidth:1000,innerHeight:700,matchMedia:media,localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},MutationObserver:class{observe(){}},CustomEvent:class{constructor(type,options){this.detail=options.detail}},dispatchEvent:e=>events.push(e),addEventListener(){}};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(source,ctx);
 const button={isConnected:true,getBoundingClientRect:()=>({left:830,top:30,width:40,height:40})};
 return {api:ctx.KicksTheme,html,attrs,captures,animations,values,button};
}
test('real new-theme snapshot expands from the button center at reference timing',async()=>{
 const f=fixture(),work=f.api.toggleFrom(f.button);f.captures[0].capture();await new Promise(setImmediate);
 assert.equal(f.html.dataset.theme,'dark');const a=f.animations[0];assert.equal(a.options.duration,700);assert.equal(a.options.easing,'ease-in-out');assert.equal(a.options.pseudoElement,'::view-transition-new(root)');
 assert.equal(a.frames.clipPath[0],'circle(0px at 850px 50px)');assert.ok(a.frames.clipPath[1].includes(String(Math.hypot(850,650))));
 a.finish();f.captures[0].finish();await work;assert.equal(f.attrs.has('data-theme-transition'),false);
});
test('dark-to-light uses the same new-view reveal',async()=>{
 const f=fixture();f.api.set('dark');const work=f.api.toggleFrom(f.button);f.captures[0].capture();await new Promise(setImmediate);assert.equal(f.html.dataset.theme,'light');f.animations[0].finish();f.captures[0].finish();await work;
});
test('rapid toggles ignore skipped old capture callbacks',async()=>{
 const f=fixture(),first=f.api.toggleFrom(f.button),second=f.api.toggleFrom(f.button);f.captures[0].capture();f.captures[1].capture();await new Promise(setImmediate);assert.equal(f.html.dataset.theme,'light');f.animations.at(-1).finish();f.captures[1].finish();await Promise.all([first,second]);assert.equal(f.values.get('kicks-theme'),'light');assert.equal(f.attrs.size,0);
});
test('explicit set interrupts a pending transition without stale persistence',async()=>{
 const f=fixture(),work=f.api.toggleFrom(f.button);f.api.set('light');f.captures[0].capture();await work;assert.equal(f.html.dataset.theme,'light');assert.equal(f.attrs.size,0);
});
for(const option of [{reduced:true},{unsupported:true},{throws:true}])test('safe immediate fallback '+JSON.stringify(option),async()=>{
 const f=fixture(option);await f.api.toggleFrom(f.button);assert.equal(f.html.dataset.theme,'dark');assert.equal(f.attrs.size,0);
});
