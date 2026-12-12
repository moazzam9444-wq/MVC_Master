(() => {
 function request(radius,note,done){if(!navigator.geolocation){note.textContent='Location unavailable. Type your city instead. الموقع غير متاح، اكتب المدينة.';return;}note.textContent='Waiting for location permission… بانتظار إذن الموقع';navigator.geolocation.getCurrentPosition(p=>{note.textContent='Location used for this search only · يُستخدم الموقع لهذا البحث فقط';done({latitude:p.coords.latitude,longitude:p.coords.longitude,radiusKm:Number(radius)});},e=>{note.textContent=(e.code===1?'Location permission denied.':e.code===3?'Location timed out.':'Location unavailable.')+' Type your city instead. اكتب المدينة بدلًا من ذلك.';},{timeout:12000,maximumAge:0,enableHighAccuracy:true});}
 async function editor(form,field){
 const box=document.createElement('fieldset');box.className='ka-map-editor';box.innerHTML='<legend>Exact pitch location · موقع الملعب</legend><p>Click the map or drag the marker onto the actual pitch. اضغط على موقع الملعب أو اسحب العلامة.</p><div class="ka-map-canvas" role="region" aria-label="Choose field location"></div><div class="ka-coordinate-inputs"><label>Latitude <input type="number" name="Latitude" step="any" min="-90" max="90"></label><label>Longitude <input type="number" name="Longitude" step="any" min="-180" max="180"></label></div><input type="hidden" name="LocationSelected" value="false"><button type="button" class="dash-btn secondary" data-map-current>Use current location · موقعي الحالي</button><p role="status"></p>';
 form.querySelector('.editor-fields').append(box);
 const lat=box.querySelector('[name=Latitude]'),lng=box.querySelector('[name=Longitude]'),selected=box.querySelector('[name=LocationSelected]'),note=box.querySelector('[role=status]'),controller=new AbortController();let map;
 if(field?.latitude!=null&&field?.longitude!=null&&field?.locationPrecision==='exact'){lat.value=field.latitude;lng.value=field.longitude;selected.value='true';}
 const coordinates=()=>lat.value!==''&&lng.value!==''&&lat.validity.valid&&lng.validity.valid?{latitude:Number(lat.value),longitude:Number(lng.value)}:null;
 function set(a,b,pan=false){lat.value=a.toFixed(6);lng.value=b.toFixed(6);selected.value='true';map?.set(a,b,pan);note.textContent='Save field to publish this exact location · احفظ الملعب لاعتماد الموقع';}
 function manual(){const p=coordinates();if(p)set(p.latitude,p.longitude,true);else{selected.value='false';note.textContent='Enter a valid coordinate pair · أدخل إحداثيات صحيحة';}}
 lat.onchange=manual;lng.onchange=manual;
 box.querySelector('[data-map-current]').onclick=()=>request(15,note,p=>{if(!controller.signal.aborted)set(p.latitude,p.longitude,true);});
 form.closest('dialog')?.addEventListener('close',()=>{controller.abort();map?.remove();},{once:true});
 try{note.textContent='Loading map… · جاري تحميل الخريطة';const renderer=await import('/js/field-map.js');map=await renderer.create(box.querySelector('.ka-map-canvas'),{coordinates:coordinates(),editable:true,onSelect:(a,b)=>set(a,b),signal:controller.signal});const latest=coordinates();if(latest)map.set(latest.latitude,latest.longitude,true);if(!selected.value||selected.value==='false')note.textContent='Select the actual pitch, then save · حدد موقع الملعب ثم احفظ';else note.textContent='Saved field coordinates · إحداثيات الملعب المحفوظة';}catch(e){if(e.name!=='AbortError')note.textContent='Map unavailable. Enter coordinates manually · الخريطة غير متاحة، أدخل الإحداثيات يدويًا';}
 }
 async function details(field){
 const host=document.querySelector('.kx-location-block')?.parentElement||document.querySelector('#fieldContent');if(!host)return;
 const box=document.createElement('section');box.className='ka-field-map';box.innerHTML='<h2>Pitch location · موقع الملعب</h2>';host.append(box);
 if(field.latitude==null||field.longitude==null||field.locationPrecision!=='exact'){box.append(document.createTextNode('Exact coordinates have not been added by the owner yet · المالك لم يحدد الموقع الدقيق بعد'));return;}
 const button=document.createElement('button');button.type='button';button.className='kx-btn kx-btn--secondary';button.textContent='Show map · عرض الخريطة';box.append(button);const note=document.createElement('p');note.setAttribute('role','status');box.append(note);
 button.onclick=async()=>{button.disabled=true;const canvas=document.createElement('div');canvas.className='ka-map-canvas';box.append(canvas);try{const renderer=await import('/js/field-map.js');const map=await renderer.create(canvas,{coordinates:{latitude:field.latitude,longitude:field.longitude}});addEventListener('pagehide',()=>map.remove(),{once:true});button.remove();note.textContent='Exact location selected by the field owner · الموقع الذي حدده صاحب الملعب';}catch{canvas.remove();button.disabled=false;note.textContent='Map unavailable. Retry · تعذّر تحميل الخريطة، حاول مرة ثانية';}};
 }
 window.KicksLocation={request,editor,details};

 // A single catalogue adapter keeps the native card renderers and their filters.
 let position=null,revision=0,ranksPromise=null,ranks=new Map(),mountedKind;
 const json=async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('Unable to load nearby results. Please retry.');return r.json();};
 async function rank(){
  if(!ranksPromise){const selected={...position},kind=mountedKind;ranksPromise=(async()=>{
   const found=new Map(),token=JSON.parse(document.querySelector('#kicks-auth-state').textContent).token;let page=1,total=0;
   do{const r=await fetch('/api/assistant/search',{method:'POST',headers:{'Content-Type':'application/json',RequestVerificationToken:token},cache:'no-store',body:JSON.stringify({filters:{kind},location:selected,page,size:100})});if(!r.ok)throw Error('Nearby search unavailable. Please retry.');const data=await r.json();const before=found.size;for(const x of data.items||[])if(Number.isFinite(x.distanceKm))found.set(x.id,x.distanceKm);total=data.total;page++;if(found.size===before&&found.size<total)throw Error('Nearby results changed. Turn Near Me off and retry.');}while(found.size<total);
   return found;
  })();}return ranksPromise;
 }
 async function catalogueData(kind,url){
 const u=new URL(url,location.origin);if(!position||kind!==mountedKind||(u.searchParams.get('Mode')||'browse')!=='browse')return json(u);
 const started=revision,distances=await rank();u.searchParams.set('Page','1');const first=await json(u),all=new Map(first.items.map(x=>[x.id,x]));
 for(let page=2;all.size<first.total;page++){u.searchParams.set('Page',page);const next=await json(u),before=all.size;for(const x of next.items)all.set(x.id,x);if(all.size===before)throw Error('Results changed while loading. Please retry Near Me.');}
 if(started!==revision)return catalogueData(kind,url);
 ranks=distances;const matching=[...all.values()].filter(x=>distances.has(x.id)).sort((a,b)=>distances.get(a.id)-distances.get(b.id)||a.id-b.id);
 const size=first.pageSize||12,requested=Math.max(1,Number(new URL(url,location.origin).searchParams.get('Page')||1)),page=Math.min(requested,Math.max(1,Math.ceil(matching.length/size)));
 return {...first,items:matching.slice((page-1)*size,page*size).map(x=>({...x,distanceKm:distances.get(x.id)})),total:matching.length,page};
 }
 function changed(){const sort=document.querySelector('#sortFields');if(sort)sort.disabled=!!position;window.dispatchEvent(new Event('kicks-nearby-change'));}
 window.KicksNearbyCatalogue={load:catalogueData,badge:id=>position&&ranks.has(id)?'<span class="ka-distance">'+ranks.get(id).toFixed(1)+' km · straight-line</span>':''};
 function catalogue(){const path=location.pathname;mountedKind=/\/Fields\/fields\.html$/i.test(path)?'fields':/\/OpenGames\/open-games\.html$/i.test(path)?'games':/\/Tournaments\/tournaments\.html$/i.test(path)?'tournaments':null;if(!mountedKind)return;const toolbar=document.querySelector('#actFilters,#tuFilters,.results-toolbar');if(!toolbar)return;
 const button=document.createElement('button');button.type='button';button.className='ka-near-button';button.setAttribute('aria-pressed','false');button.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg><span>Near Me</span>';toolbar.append(button);const note=document.createElement('p');note.className='ka-near-note';note.setAttribute('role','status');toolbar.append(note);
 button.onclick=()=>{if(position){revision++;position=null;ranksPromise=null;ranks.clear();button.setAttribute('aria-pressed','false');button.querySelector('span').textContent='Near Me';note.textContent='';changed();return;}const current=++revision;button.disabled=true;button.querySelector('span').textContent='Locating…';note.textContent='';if(!navigator.geolocation){fail('Location unavailable. Search by city instead.');return;}navigator.geolocation.getCurrentPosition(async result=>{if(current!==revision)return;position={latitude:result.coords.latitude,longitude:result.coords.longitude,radiusKm:15};ranksPromise=null;button.querySelector('span').textContent='Finding pitches…';try{const found=await rank();if(current!==revision)return;ranks=found;button.setAttribute('aria-pressed','true');button.querySelector('span').textContent='Near Me · 15 km ×';note.textContent=document.documentElement.lang.startsWith('ar')?'الأقرب أولًا ضمن 15 كم · مسافة مباشرة · المواقع غير المحددة مستثناة':'Closest within 15 km · straight-line distance · fields without exact pins excluded';changed();}catch(e){position=null;ranksPromise=null;note.textContent=e.message;button.querySelector('span').textContent='Near Me';}finally{button.disabled=false;}},error=>fail((error.code===1?'Location permission denied.':error.code===3?'Location timed out.':'Location unavailable.')+' Search by city instead.'),{timeout:12000,maximumAge:0,enableHighAccuracy:true});
 function fail(message){button.disabled=false;button.querySelector('span').textContent='Near Me';note.textContent=message;}
 };
 const mode=document.querySelector('#actMode,#tuMode');mode?.addEventListener('change',()=>{button.disabled=mode.value!=='browse';if(position){position=null;ranksPromise=null;ranks.clear();revision++;button.setAttribute('aria-pressed','false');button.querySelector('span').textContent='Near Me';note.textContent='';changed();}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',catalogue);else catalogue();
})();
