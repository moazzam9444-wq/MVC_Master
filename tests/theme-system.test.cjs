// Dependency-free behavioral checks; these do not replace browser/assistive-tech review.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'wwwroot/js/theme.js'),'utf8');
function harness({saved=null,dark=false,blocked=false,custom=false,ready='loading'}={}) {
  const events=[],listeners={},dom={},observers=[],buttons=[];
  const values=new Map(saved?[['kicks-theme',saved]]:[]);
  const system={matches:dark,addEventListener(type,fn){this.change=fn}};
  const html={dataset:{},style:{},lang:'en'};
  const button=()=>({attrs:{},label:{},setAttribute(k,v){this.attrs[k]=v},querySelector(){return this.label},addEventListener(k,v){this[k]=v}});
  const target={append(b){buttons.push(b)}};
  const context={document:{documentElement:html,readyState:ready,
    querySelector(s){return s.includes('#theme,')?(custom?{}:null):target},
    createElement:button,addEventListener(k,v){dom[k]=v}},
    localStorage:{getItem(k){if(blocked)throw Error('blocked');return values.get(k)||null},setItem(k,v){if(blocked)throw Error('blocked');values.set(k,v)},removeItem(k){values.delete(k)}},
    matchMedia:()=>system,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail}},
    MutationObserver:class{constructor(fn){observers.push(fn)}observe(){}},
    dispatchEvent:e=>events.push(e),addEventListener:(k,v)=>listeners[k]=v};
  context.window=context;
  vm.createContext(context);
  const run=()=>vm.runInContext(source,context);
  run();
  return {context,html,events,listeners,dom,observers,system,values,buttons,run};
}
test('saved preference is applied before DOM ready; navigation retains it',()=>{
  const h=harness({saved:'dark'});
  assert.equal(h.html.dataset.theme,'dark');assert.equal(h.html.style.colorScheme,'dark');assert.equal(h.html.dataset.bsTheme,'dark');
  h.context.KicksTheme.set('light');
  assert.equal(harness({saved:h.values.get('kicks-theme')}).html.dataset.theme,'light');
});
test('invalid preferences and unavailable storage use the system safely',()=>{
  assert.equal(harness({saved:'invalid',dark:true}).html.dataset.theme,'dark');
  const h=harness({blocked:true});h.context.KicksTheme.set('dark');
  assert.equal(h.html.dataset.theme,'dark');
});
test('duplicate asset execution creates one controller, observer and switch',()=>{
  const h=harness();h.run();h.dom.DOMContentLoaded();
  assert.equal(h.buttons.length,1);assert.equal(h.observers.length,1);
  h.buttons[0].click();assert.equal(h.html.dataset.theme,'dark');
});
test('late mounting works and custom campaign/auth controls are not duplicated',()=>{
  assert.equal(harness({ready:'complete'}).buttons.length,1);
  assert.equal(harness({ready:'complete',custom:true}).buttons.length,0);
});
test('same-theme and language updates do not restart theme consumers',()=>{
  const h=harness({saved:'dark'});h.dom.DOMContentLoaded();
  const n=h.events.length;h.context.KicksTheme.set('dark');
  h.html.lang='ar';h.observers[0]();
  assert.equal(h.events.length,n);assert.equal(h.buttons[0].attrs['aria-checked'],'true');
  assert.equal(h.buttons[0].attrs['aria-label'],'الوضع الداكن');
});
test('cross-tab and system changes obey explicit preference and reset semantics',()=>{
  const h=harness({saved:'light'});h.system.matches=true;h.system.change();
  assert.equal(h.html.dataset.theme,'light');
  h.listeners.storage({key:'kicks-theme',newValue:'dark'});assert.equal(h.html.dataset.theme,'dark');
  h.listeners.storage({key:'unrelated',newValue:'light'});assert.equal(h.html.dataset.theme,'dark');
  h.listeners.storage({key:null,newValue:null});h.system.matches=false;h.system.change();
  assert.equal(h.html.dataset.theme,'light');h.context.KicksTheme.set(null);
  assert.equal(h.values.has('kicks-theme'),false);
});
const css=fs.readFileSync(path.join(root,'wwwroot/css/theme-tokens.css'),'utf8');
const sets=[...css.matchAll(/(?:^|\n)(:root|html\[data-theme=dark\])\s*\{([^}]+)\}/g)]
  .map(m=>Object.fromEntries([...m[2].matchAll(/--color-([\w-]+):\s*(#[\da-f]{6});/gi)].map(m=>[m[1],m[2]])));
sets[1]={...sets[0],...sets[1]};
function contrast(a,b){
  const luminance=x=>{const c=x.slice(1).match(/../g).map(n=>parseInt(n,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722};
  const [x,y]=[luminance(a),luminance(b)].sort((a,b)=>b-a);return (x+.05)/(y+.05);
}
assert.equal(sets.length,2,'Both palettes must be present');
for(const [i,colors]of sets.entries())test(`${i?'dark':'light'} semantic text, status and control contrast`,()=>{
  for(const surface of ['page','section','card','nested','elevated','hover','input'])
    for(const text of ['text','muted','placeholder'])assert.ok(contrast(colors[text],colors[surface])>=4.5,`${text}/${surface}: ${contrast(colors[text],colors[surface])}`);
  for(const status of ['success','warning','danger','info'])assert.ok(contrast(colors[status],colors[status+'-bg'])>=4.5,status);
  for(const surface of ['input','card','nested','elevated'])assert.ok(contrast(colors['control-border'],colors[surface])>=3,'control boundary/'+surface);
  assert.ok(contrast(colors['on-accent'],colors.accent)>=4.5);
  assert.ok(contrast(colors.link,colors.card)>=4.5);
  assert.ok(contrast(colors['selected-text'],colors.selected)>=4.5);
  assert.ok(contrast(colors.focus,colors.input)>=3);
});
test('every Razor document initializes theme before its component styles',()=>{
  function visit(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())visit(p);else if(p.endsWith('.cshtml')){const s=fs.readFileSync(p,'utf8');if(!/<html[\s>]/i.test(s))continue;const head=s.indexOf('<head'),theme=s.indexOf('PartialAsync("_ThemeAssets")');assert.ok(theme>head&&theme<s.indexOf('<link',head),p);}}}
  visit(path.join(root,'Views'));
});
