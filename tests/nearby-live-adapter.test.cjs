const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const original=fs.readFileSync(require('node:path').join(__dirname,'../wwwroot/js/assistant-location.js'),'utf8');
// Run the complete module rather than slicing at a changeable internal comment.
const source=original;
function fixture({rankStalls=false,listStalls=false}={}){
 let success,denied,changes=0;const span={textContent:''},note={textContent:'',setAttribute(){}},sort={disabled:false},requests=[];
 const button={disabled:false,setAttribute(k,v){this[k]=v},querySelector:()=>span};
 const toolbar={append(){}};
 const rows=Array.from({length:150},(_,i)=>({id:i+1,name:'Field '+(i+1)}));
 const nearby=Array.from({length:105},(_,i)=>({id:150-i,distanceKm:i/10}));
 const document={querySelectorAll:()=>[],readyState:'complete',documentElement:{lang:'en'},querySelector:s=>s==='#kicks-auth-state'?{textContent:'{"token":"isolated-test"}'}:s==='#actFilters,#tuFilters,.results-toolbar'?toolbar:s==='#sortFields,#gameSort,#cupSort'?sort:null,createElement:tag=>tag==='button'?button:note};
 const fetch=async(url,options)=>{
  requests.push(String(url));if(String(url)==='/api/assistant/search'){const q=JSON.parse(options.body);assert.equal(q.location.radiusKm,40);assert.equal(q.location.latitude,31.95);const items=rankStalls&&q.page>1?nearby.slice(0,100):nearby.slice((q.page-1)*100,q.page*100);return{ok:true,json:async()=>({items,total:105,page:q.page})};}
  const q=new URL(url),page=Number(q.searchParams.get('Page')||1),filtered=q.searchParams.get('Search')==='filtered'?rows.filter(x=>x.id>=120):rows;
  const items=listStalls&&page>1?filtered.slice(0,12):filtered.slice((page-1)*12,page*12);
  return{ok:true,json:async()=>({items,total:filtered.length,page,pageSize:12})};
 };
 const window={dispatchEvent(){changes++}};
 vm.runInNewContext(source,{window,document,fetch,location:{pathname:'/Pages/Fields/fields.html',origin:'http://localhost:5621'},navigator:{geolocation:{getCurrentPosition(ok,fail){success=ok;denied=fail}}},URL,Event,Intl,MutationObserver:class{observe(){}}});
 return {window,button,span,note,sort,requests,start:async()=>{button.onclick();await success({coords:{latitude:31.95,longitude:35.91}})},deny:()=>{button.onclick();denied({code:1})},changes:()=>changes};
}
test('nearby finds closest fields across all pages, including records beyond the first 100',async()=>{
 const f=fixture();await f.start();assert.equal(f.button['aria-pressed'],'true');assert.equal(f.sort.disabled,true);
 const data=await f.window.KicksNearbyCatalogue.load('fields','/api/fields?Page=1');assert.equal(data.total,105);assert.equal(data.items.length,12);assert.equal(data.items[0].id,150);assert.equal(data.items.at(-1).id,139);assert.ok(f.requests.length>12);
});
test('active catalogue filters and page two are preserved after proximity ordering',async()=>{
 const f=fixture();await f.start();const data=await f.window.KicksNearbyCatalogue.load('fields','/api/fields?Search=filtered&Page=2');assert.equal(data.total,31);assert.equal(data.page,2);assert.equal(data.items[0].id,138);assert.ok(data.items.every(x=>x.id>=120));
});
test('clear proximity restores normal server results, sorting and removes badges',async()=>{
 const f=fixture();await f.start();await f.window.KicksNearbyCatalogue.load('fields','/api/fields?Page=1');assert.ok(f.window.KicksNearbyCatalogue.badge(150).includes('Less than 100 m'));f.button.onclick();assert.equal(f.sort.disabled,false);assert.equal(f.window.KicksNearbyCatalogue.badge(150),'');const data=await f.window.KicksNearbyCatalogue.load('fields','/api/fields?Page=2');assert.equal(data.items[0].id,13);
});
test('permission denial recovers without requesting catalogue data',()=>{
 const f=fixture();f.deny();assert.equal(f.button.disabled,false);assert.equal(f.requests.length,0);assert.match(f.note.textContent,/permission was declined/);
});
test('duplicate proximity pages stop with a retry state rather than looping',async()=>{
 const f=fixture({rankStalls:true});await f.start();assert.match(f.note.textContent,/unavailable/);assert.equal(f.requests.length,2);assert.equal(f.button.disabled,false);
});
test('duplicate catalogue pages reject without hiding the error in partial results',async()=>{
 const f=fixture({listStalls:true});await f.start();await assert.rejects(()=>f.window.KicksNearbyCatalogue.load('fields','/api/fields?Page=1'),/Could not load nearby places/);
});
