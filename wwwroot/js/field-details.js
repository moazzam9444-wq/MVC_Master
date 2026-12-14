(async () => {
 const select=id=>document.getElementById(id);
 function showName(element, name) {
   const pair = name.split(' | ');
   if (pair.length !== 2 || !/\p{Script=Arabic}/u.test(pair[0]) || !/[a-z]/i.test(pair[1])) {
     element.textContent = name;
     return;
   }
   element.replaceChildren();
   for (const [i, lang] of ['ar','en'].entries()) {
     const part = document.createElement('bdi');
     part.lang = lang;
     part.textContent = pair[i];
     element.append(part);
   }
 }

 function mountDays() {
   const date = select('bookingDate'), strip = select('matchDays');
   if (!strip || !date.min) return;
   const days = [];
   const sync = () => {
     for (const button of days) {
       button.disabled = date.disabled;
       button.setAttribute('aria-pressed', String(date.value === button.value));
     }
   };
   const labelDays = () => {
     const locale = document.documentElement.lang === 'ar' ? 'ar-JO' : 'en-GB';
     const short = new Intl.DateTimeFormat(locale, { weekday:'short', timeZone:'UTC' });
     const full = new Intl.DateTimeFormat(locale, { dateStyle:'full', timeZone:'UTC' });
     for (const button of days) {
       const day = new Date(button.value);
       button.firstChild.textContent = short.format(day);
       button.setAttribute('aria-label', full.format(day));
     }
   };
   const day = new Date(date.min);
   for (let i = 0; i < 7; i++) {
     const button = document.createElement('button');
     button.type = 'button';
     button.value = day.toISOString().slice(0,10);
     if (date.max && button.value > date.max) break;
     button.append(document.createElement('span'), String(day.getUTCDate()));
     button.addEventListener('click', () => {
       if (date.disabled || date.value === button.value) return;
       date.value = button.value;
       date.dispatchEvent(new Event('change', { bubbles:true }));
     });
     days.push(button);
     strip.append(button);
     day.setUTCDate(day.getUTCDate() + 1);
   }
   labelDays();
   sync();
   date.addEventListener('input', sync);
   date.addEventListener('change', sync);
   new MutationObserver(sync).observe(date, {attributes:true, attributeFilter:['disabled']});
   new MutationObserver(labelDays).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
 }
 try {
  const id=new URLSearchParams(location.search).get('id'); if(!/^\d+$/.test(id||''))throw Error('Not found');
  const response=await fetch('/api/fields/'+id,{cache:'no-store'});if(!response.ok)throw Error('Not found');
  const raw=await response.json();const field={...raw,amenities:raw.amenities.map(a=>a.name).join(', ')};
  select("fieldContent").hidden = false;
  window.KicksLocation?.details(field);
  document.title = `${field.name} | KICKS`;
  const place = `${field.area}, ${field.city}`;
  for (const id of ["fieldName", "breadcrumbName"])
    showName(select(id), field.name);
  for (const id of ["fieldLocation", "mapLocation"])
    select(id).textContent = place;
  select("fieldRating").textContent = Number(field.rating || 0).toFixed(1);
  select("fieldFormat").textContent = field.type;
  select("hourlyPrice").textContent = field.price;
  select("fieldDescription").textContent =
    field.description ||
    `${field.name} is a ${field.type} football pitch in ${place}. A space for friendly games, weekly team sessions and your next kickabout.`;
  const amenities = document.querySelector(".amenity-grid");
  amenities.replaceChildren();
  const features = (field.amenities || "")
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
  for (const feature of features) {
    const label = document.createElement("span");
    label.textContent = feature;
    amenities.append(label);
  }
  if (!features.length)
    amenities.textContent = "No facilities listed by the venue yet.";
  for (const id of ["fieldPhoto", "largePhoto"]) {
    select(id).src = `${KicksAuth.fieldImage(field)}`;
    select(id).alt = `Football pitch at ${field.name}`;
  }
  const exact=field.locationPrecision==='exact'&&Number.isFinite(field.latitude)&&Number.isFinite(field.longitude);
  select("mapLink").href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(exact?field.latitude+','+field.longitude:place+", Jordan")}`;
  if(exact){const block=document.querySelector('.kx-location-block');block.querySelector('p').textContent='Exact venue location selected by the field owner · الموقع الذي حدده صاحب الملعب';select('mapLink').textContent='Open exact field location · افتح موقع الملعب';}

  for(const [selector,text] of [['[data-kx-location]',place],['[data-kx-format]',field.type]])document.querySelector(selector).textContent=text;
  document.querySelector('[data-kx-owner]').closest('dl>div').hidden=true;
  if(!field.images.length)document.querySelectorAll('.kx-photo-note,[data-kx-large-photo-note]').forEach(note=>note.textContent='Illustrative pitch image / no venue photograph uploaded.');
  document.querySelector('[data-kx-mobile-price]').textContent=field.price+' JOD';
  KicksBookings.mount(field);
  select('enlargePhoto').onclick=()=>select('photoDialog').showModal();
  mountDays();
  document.querySelector('[data-kx-mobile-label]').textContent='Per hour';
 }catch(error){select('missingField').hidden=false;select('fieldContent').hidden=true;}
})();
