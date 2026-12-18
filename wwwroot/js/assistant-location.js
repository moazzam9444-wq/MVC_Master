(() => {
 const radiusKm=40, ar=()=>document.documentElement.lang.startsWith('ar'), t=(en,arabic)=>ar()?arabic:en;
 const pin='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
 function distanceText(km){const number=new Intl.NumberFormat(ar()?'ar-JO':'en-GB',{maximumFractionDigits:1,minimumFractionDigits:1}).format(km);return km<.1?t('Less than 100 m away','يبعد أقل من ١٠٠ م'):t(number+' km away','يبعد عنك '+number+' كم')}
 function distanceBadge(km,cls='ka-distance'){return Number.isFinite(km)&&km>=0?'<span class="'+cls+'" data-near-distance="'+km+'">'+pin+'<span data-near-label>'+distanceText(km)+'</span></span>':''}
 function refreshBadges(){document.querySelectorAll('[data-near-distance]').forEach(b=>{const text=b.querySelector('[data-near-label]');if(text)text.textContent=distanceText(Number(b.dataset.nearDistance))})}
 function request(radius=radiusKm,note,done){if(!navigator.geolocation){note.textContent=t('Location is unavailable. Search by city instead.','الموقع غير متاح. ابحث حسب المدينة بدلًا منه.');return;}note.textContent=t('Waiting for location permission…','بانتظار السماح باستخدام موقعك…');navigator.geolocation.getCurrentPosition(p=>{note.textContent=t('Distances are approximate, not driving distances.','المسافات تقريبية وليست مسافة الطريق.');done({latitude:p.coords.latitude,longitude:p.coords.longitude,radiusKm:Number(radius)});},e=>{note.textContent=e.code===1?t('Location permission was declined. You can search by city.','لم تسمح باستخدام موقعك. بتقدر تبحث حسب المدينة.'):e.code===3?t('Finding your location took too long. Try again or search by city.','تحديد موقعك أخذ وقت طويل. حاول مجددًا أو ابحث حسب المدينة.'):t('Location is unavailable. Search by city instead.','الموقع غير متاح. ابحث حسب المدينة بدلًا منه.');},{timeout:12000,maximumAge:0,enableHighAccuracy:true});}
 async function editor(form,field){
 const box=document.createElement('fieldset');box.className='ka-map-editor';box.innerHTML='<legend>Exact pitch location · موقع الملعب</legend><p>Click the map or drag the marker onto the actual pitch. اضغط على موقع الملعب أو اسحب العلامة.</p><div class="ka-map-canvas" role="region" aria-label="Choose field location"></div><div class="ka-coordinate-inputs"><label>Latitude <input type="number" name="Latitude" step="any" min="-90" max="90"></label><label>Longitude <input type="number" name="Longitude" step="any" min="-180" max="180"></label></div><input type="hidden" name="LocationSelected" value="false"><button type="button" class="dash-btn secondary" data-map-current>Use current location · موقعي الحالي</button><p role="status"></p>';
 form.querySelector('.editor-fields').append(box);
 const lat=box.querySelector('[name=Latitude]'),lng=box.querySelector('[name=Longitude]'),selected=box.querySelector('[name=LocationSelected]'),note=box.querySelector('[role=status]'),controller=new AbortController();let map;
 if(field?.latitude!=null&&field?.longitude!=null&&field?.locationPrecision==='exact'){lat.value=field.latitude;lng.value=field.longitude;selected.value='true';}
 const coordinates=()=>lat.value!==''&&lng.value!==''&&lat.validity.valid&&lng.validity.valid?{latitude:Number(lat.value),longitude:Number(lng.value)}:null;
 function set(a,b,pan=false){lat.value=a.toFixed(6);lng.value=b.toFixed(6);selected.value='true';map?.set(a,b,pan);note.textContent='Save field to publish this exact location · احفظ الملعب لاعتماد الموقع';}
 function manual(){const p=coordinates();if(p)set(p.latitude,p.longitude,true);else{selected.value='false';note.textContent='Enter a valid coordinate pair · أدخل إحداثيات صحيحة';}}
 lat.onchange=manual;lng.onchange=manual;
 box.querySelector('[data-map-current]').onclick=()=>request(radiusKm,note,p=>{if(!controller.signal.aborted)set(p.latitude,p.longitude,true);});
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
 window.KicksLocation={radiusKm,request,editor,details,distanceBadge,distanceText};

 // Keep each page's own filters and cards, but rank the complete matching set before paging.
 let position=null,revision=0,ranksPromise=null,ranks=new Map(),mountedKind;
 const failure=()=>Error(t('Could not load nearby places. Please try again.','تعذّر تحميل الأماكن القريبة. حاول مرة ثانية.'));
 const json=async url=>{try{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw failure();return await r.json()}catch{throw failure()}};
 async function rank(){
  if(!ranksPromise){const selected={...position},kind='fields';ranksPromise=(async()=>{
   const found=new Map(),token=JSON.parse(document.querySelector('#kicks-auth-state')?.textContent||'{}').token||'';let page=1,total=0;
   do{const r=await fetch('/api/assistant/search',{method:'POST',headers:{'Content-Type':'application/json',RequestVerificationToken:token},cache:'no-store',body:JSON.stringify({filters:{kind},location:selected,page,size:100})});if(!r.ok)throw Error('nearby');const data=await r.json(),before=found.size;for(const x of data.items||[])if(Number.isFinite(x.distanceKm)&&x.distanceKm>=0)found.set(x.id,x.distanceKm);total=data.total;page++;if(found.size===before&&found.size<total)throw Error('changed');}while(found.size<total);
   return found;
  })();}return ranksPromise;
 }
 async function catalogueData(kind,url){
  const u=new URL(url,location.origin);if(!position||kind!==mountedKind||(u.searchParams.get('Mode')||'browse')!=='browse')return json(u);
  const started=revision,distances=await rank();u.searchParams.set('Page','1');const first=await json(u),all=new Map(first.items.map(x=>[x.id,x]));
  for(let page=2;all.size<first.total;page++){u.searchParams.set('Page',page);const next=await json(u),before=all.size;for(const x of next.items)all.set(x.id,x);if(all.size===before)throw failure();}
  if(started!==revision)return catalogueData(kind,url);
  const venueId=x=>kind==='fields'?x.id:x.fieldId;
  const matching=[...all.values()].filter(x=>distances.has(venueId(x))).sort((a,b)=>distances.get(venueId(a))-distances.get(venueId(b))||a.id-b.id);
  ranks=new Map(matching.map(x=>[x.id,distances.get(venueId(x))]));
  const size=first.pageSize||12,requested=Math.max(1,Number(new URL(url,location.origin).searchParams.get('Page')||1)),page=Math.min(requested,Math.max(1,Math.ceil(matching.length/size)));
  return {...first,items:matching.slice((page-1)*size,page*size).map(x=>({...x,distanceKm:distances.get(venueId(x))})),total:matching.length,page};
 }
 window.KicksNearbyCatalogue={load:catalogueData,badge:id=>position&&ranks.has(id)?distanceBadge(ranks.get(id)):''};
 function catalogue(){
  const path=location.pathname;mountedKind=/\/Fields\/fields\.html$/i.test(path)?'fields':/\/OpenGames\/open-games\.html$/i.test(path)?'games':/\/Tournaments\/tournaments\.html$/i.test(path)?'tournaments':null;if(!mountedKind)return;
  const toolbar=document.querySelector('#actFilters,#tuFilters,.results-toolbar');if(!toolbar)return;
  const button=document.createElement('button');button.type='button';button.className='ka-near-button';button.innerHTML=pin+'<span></span>';toolbar.append(button);
  const note=document.createElement('p');note.className='ka-near-note';note.setAttribute('role','status');note.setAttribute('aria-live','polite');toolbar.append(note);
  const mode=document.querySelector('#actMode,#tuMode');let status='idle';
  function labels(){
   button.setAttribute('aria-pressed',String(!!position));button.disabled=status==='locating'||status==='searching'||!!mode&&mode.value!=='browse';
   button.querySelector('span').textContent=status==='locating'?t('Locating…','جاري تحديد موقعك…'):status==='searching'?t('Finding nearby…','جاري البحث بالقرب منك…'):position?t('Near Me · 40 km ×','قريب مني · ٤٠ كم ×'):t('Near Me','قريب مني');
   button.setAttribute('aria-label',position?t('Clear nearby search within 40 km','إلغاء البحث القريب ضمن ٤٠ كم'):t('Find nearby within 40 km','البحث بالقرب منك ضمن ٤٠ كم'));
   const messages={idle:['',''],locating:['Allow location access to find nearby places.','اسمح باستخدام موقعك للعثور على أماكن قريبة.'],searching:['Finding nearby places…','جاري البحث عن أماكن قريبة…'],active:['Within 40 km · Closest first. Distances are approximate, not driving distances.','ضمن ٤٠ كم · الأقرب أولًا. المسافات تقريبية وليست مسافة الطريق.'],empty:['No results within 40 km. Try searching by city.','ما في نتائج ضمن ٤٠ كم. جرّب البحث حسب المدينة.'],denied:['Location permission was declined. You can search by city.','لم تسمح باستخدام موقعك. بتقدر تبحث حسب المدينة.'],timeout:['Finding your location took too long. Try again or search by city.','تحديد موقعك أخذ وقت طويل. حاول مجددًا أو ابحث حسب المدينة.'],error:['Nearby search is unavailable. Try again or search by city.','تعذّر البحث بالقرب منك. حاول مجددًا أو ابحث حسب المدينة.']};
   note.textContent=t(...messages[status]);
  }
  function changed(){const sort=document.querySelector('#sortFields,#gameSort,#cupSort');if(sort)sort.disabled=!!position;window.dispatchEvent(new Event('kicks-nearby-change'))}
  function clear(){revision++;position=null;ranksPromise=null;ranks=new Map();status='idle';labels();changed()}
  button.onclick=()=>{
   if(position){clear();return}const current=++revision;status='locating';labels();
   if(!navigator.geolocation){status='error';labels();return}
   navigator.geolocation.getCurrentPosition(async result=>{
    if(current!==revision)return;position={latitude:result.coords.latitude,longitude:result.coords.longitude,radiusKm};ranksPromise=null;status='searching';labels();
    try{const found=await rank();if(current!==revision)return;ranks=found;status=found.size?'active':'empty';changed()}
    catch{if(current!==revision)return;position=null;ranksPromise=null;status='error'}
    finally{if(current===revision)labels()}
   },error=>{if(current!==revision)return;status=error.code===1?'denied':error.code===3?'timeout':'error';labels()},{timeout:12000,maximumAge:0,enableHighAccuracy:true});
  };
  mode?.addEventListener('change',clear);new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});labels();
 }
 new MutationObserver(refreshBadges).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',catalogue);else catalogue();
})();
