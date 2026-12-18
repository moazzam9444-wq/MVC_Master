const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('wwwroot/js/assistant-location.js','utf8');
function app(kind='fields',lang='en'){
 const observers=[],requests=[],events=[];let yes,no,fail=false;
 class Element{
  constructor(){this.textContent='';this.attrs={};this.children=[];this.disabled=false;this.value='browse';this.span={textContent:''};this.handlers={};}
  setAttribute(k,v){this.attrs[k]=v}append(x){this.children.push(x)}querySelector(q){return q==='span'?this.span:null}addEventListener(k,f){this.handlers[k]=f}set innerHTML(v){this.html=v}get innerHTML(){return this.html}
 }
 const root={lang},toolbar=new Element(),sort=new Element(),mode=new Element();
 const path={fields:'/Pages/Fields/fields.html',games:'/Pages/OpenGames/open-games.html',tournaments:'/Pages/Tournaments/tournaments.html'}[kind];
 const rows=Array.from({length:26},(_,i)=>({id:kind==='fields'?i+1:1000+i,fieldId:i+1,name:'Pitch '+i}));
 const distances=new Map([[26,0],[2,.5],[22,19],[14,39.99]]);
 const document={documentElement:root,readyState:'complete',createElement:()=>new Element(),querySelector:q=>q==='#actFilters,#tuFilters,.results-toolbar'?toolbar:q==='#kicks-auth-state'?{textContent:'{"token":"test-token"}'}:q==='#sortFields,#gameSort,#cupSort'?sort:q==='#actMode,#tuMode'?mode:null,querySelectorAll:()=>[]};
 const window={dispatchEvent:e=>events.push(e.type)};
 const fetch=async(url,opts)=>{if(fail)throw Error('raw secret network trace');requests.push({url:String(url),opts});if(String(url)==='/api/assistant/search'){const body=JSON.parse(opts.body);assert.equal(body.location.radiusKm,40);assert.equal(body.filters.kind,'fields');return{ok:true,json:async()=>({items:[...distances].map(([id,distanceKm])=>({id,distanceKm})),total:4})}}
  const page=Number(new URL(url,'http://localhost').searchParams.get('Page')||1);return{ok:true,json:async()=>({items:rows.slice((page-1)*12,page*12),total:26,page,pageSize:12})};};
 const context={document,window,location:{pathname:path,origin:'http://localhost'},navigator:{geolocation:{getCurrentPosition:(a,b)=>{yes=a;no=b}}},fetch,URL,Intl,Map,Number,JSON,Event:class{constructor(type){this.type=type}},MutationObserver:class{constructor(f){observers.push(f)}observe(){}}};
 vm.runInNewContext(source,context);
 return{window,toolbar,sort,mode,requests,events,rows,click:()=>toolbar.children[0].onclick(),success:()=>yes({coords:{latitude:31.95,longitude:35.91}}),position:(latitude,longitude)=>yes({coords:{latitude,longitude}}),deny:code=>no({code}),lang:value=>{root.lang=value;observers.forEach(f=>f())},fail:()=>{fail=true},note:()=>toolbar.children[1].textContent,button:()=>toolbar.children[0]};
}
for(const kind of ['fields','games','tournaments']){
 test(kind+': 40 km ranks all pages and uses venue coordinates',async()=>{
  const a=app(kind);a.click();await a.success();assert.equal(a.button().attrs['aria-pressed'],'true');assert.equal(a.sort.disabled,true);
  const result=await a.window.KicksNearbyCatalogue.load(kind,'/api/catalogue?Page=1');
  assert.deepEqual(Array.from(result.items,r=>r.fieldId||r.id),[26,2,22,14]);assert.equal(result.total,4);assert.equal(result.items[3].distanceKm,39.99);
  const marker=kind==='fields'?26:1025;assert.match(a.window.KicksNearbyCatalogue.badge(marker),/Less than 100 m away/);
  assert.equal(a.requests.filter(r=>r.url.includes('/api/catalogue')).length,3);assert.match(a.note(),/40 km.*Closest first/);
  a.lang('ar');assert.match(a.note(),/٤٠ كم/);assert.match(a.window.KicksNearbyCatalogue.badge(marker),/يبعد أقل/);assert.match(a.button().span.textContent,/قريب مني/);
  a.click();assert.equal(a.sort.disabled,false);assert.equal(a.window.KicksNearbyCatalogue.badge(marker),'');assert.equal((await a.window.KicksNearbyCatalogue.load(kind,'/api/catalogue?Page=2')).items.length,12);
 });
}
for(const [code,word] of [[1,'declined'],[3,'too long'],[2,'unavailable']])test('permission outcome '+code+' permits retry',()=>{const a=app();a.click();a.deny(code);assert.match(a.note(),new RegExp(word));assert.equal(a.button().disabled,false);assert.equal(a.button().attrs['aria-pressed'],'false');a.lang('ar');assert.doesNotMatch(a.note(),/declined|unavailable|too long/)});
test('network failure never exposes raw exception',async()=>{const a=app();a.fail();a.click();await a.success();assert.match(a.note(),/unavailable/);assert.doesNotMatch(a.note(),/raw|secret|trace/);assert.equal(a.button().disabled,false)});
test('mode change invalidates a pending geolocation callback',async()=>{const a=app('games');a.click();a.mode.value='mine';a.mode.handlers.change();await a.success();assert.equal(a.button().attrs['aria-pressed'],'false');assert.equal(a.button().disabled,true);assert.equal(a.requests.length,0)});
test('distance badges reject invalid values and localize units',()=>{const a=app();for(const n of [null,undefined,NaN,Infinity,-1,'<script>'])assert.equal(a.window.KicksLocation.distanceBadge(n),'');assert.match(a.window.KicksLocation.distanceBadge(4.2),/4.2 km away/);a.lang('ar');assert.match(a.window.KicksLocation.distanceBadge(4.2),/يبعد عنك/);assert.equal(a.window.KicksLocation.radiusKm,40)});
test('shared chat location uses the browser-supplied Irbid point without a city fallback',()=>{const a=app();let received;const note={textContent:''};a.window.KicksLocation.request(a.window.KicksLocation.radiusKm,note,p=>received=p);a.position(32.55,35.85);assert.equal(received.latitude,32.55);assert.equal(received.longitude,35.85);assert.equal(received.radiusKm,40);assert.match(note.textContent,/approximate/)});
