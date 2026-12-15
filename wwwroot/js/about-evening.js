/* About page: one evening told as a clock. Text swaps with the site language; the clock follows the reader's scroll. */
(()=>{'use strict';
 const page=document.querySelector('.ae');if(!page)return;
 const ar=()=>document.documentElement.lang.startsWith('ar');
 const PLACE_AR={Amman:'عمّان',Irbid:'إربد',Zarqa:'الزرقاء',Aqaba:'العقبة',Salt:'السلط',Jerash:'جرش',Karak:'الكرك',Madaba:'مادبا',Mafraq:'المفرق',Ajloun:'عجلون',Balqa:'البلقاء'};
 let fields=null,tournaments=null;

 function name(raw){const parts=String(raw||'').split('|').map(s=>s.trim());return ar()?parts[0]:(parts[1]||parts[0]);}
 function place(city){return ar()?(PLACE_AR[city]||city):city;}
 function plural(n,few,many){return n>=3&&n<=10?few:many;}

 function renderData(){
  if(fields&&fields.length){
   const rows=page.querySelectorAll('.ae-pitches li');
   fields.slice(0,rows.length).forEach((f,i)=>{
    const row=rows[i];
    row.querySelector('.ae-pitch-name').textContent=name(f.name);
    row.querySelector('.ae-pitch-meta').textContent=place(f.city);
    row.querySelector('.ae-pitch-size').textContent=f.type||'';
    row.querySelector('.ae-pitch-price').textContent=Math.round(Number(f.price)||0)+(ar()?' د.أ':' JOD');
   });

   const count=page.querySelector('.ae-count');
   const cities=new Set(fields.map(f=>f.city).filter(Boolean)).size,n=fields.length;
   const parts=ar()
    ?[`${n} ${plural(n,'ملاعب','ملعب')} في ${cities} ${plural(cities,'مدن','مدينة')}`,tournaments?` و${tournaments} ${plural(tournaments,'بطولات','بطولة')} عالجدول.`:'.']
    :[`${n} pitches in ${cities} cities`,tournaments?`, ${tournaments} tournaments on the calendar.`:'.'];
   count.textContent=parts.join('');count.hidden=false;
  }
 }
 function localize(){
  const isAr=ar();
  document.querySelectorAll('.ae [data-ab-en], .ae-page>.skip-link').forEach(node=>{const text=isAr?node.dataset.abAr:node.dataset.abEn;if(text&&node.textContent!==text)node.textContent=text;});
  renderData();
 }
 localize();
 new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 page.querySelector('[data-about-assistant]')?.addEventListener('click',()=>{if(window.KicksAssistant?.open)window.KicksAssistant.open();else document.querySelector('.ka-launch')?.click();});

 Promise.all([
  fetch('/api/fields').then(r=>r.ok?r.json():null).catch(()=>null),
  fetch('/api/tournaments').then(r=>r.ok?r.json():null).catch(()=>null)
 ]).then(([f,t])=>{
  const list=(f?.items||f||[]).filter(x=>x&&!x.isArchived);
  if(list.length)fields=list;
  const tl=t?.items||t;if(Array.isArray(tl))tournaments=t.totalCount||t.total||tl.length;
  renderData();
 });

 // The clock: whichever step sits in the middle of the screen sets the time.
 const steps=[...page.querySelectorAll('.ae-step')];
 const visual=page.querySelector('.ae-visual');let joinTimer;
 const face=page.querySelector('.ae-clock-time'),track=page.querySelector('.ae-clock-track i');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const toMin=t=>{const[h,m]=t.split(':').map(Number);return h*60+m;};
 const fmt=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 let shown=toMin(steps[0]?.dataset.time||'17:04'),target=shown,raf=0,current=-1;
 function paint(m){face.textContent=fmt(Math.round(m));track.style.transform=`scaleX(${Math.max(.02,(m-1020)/180)})`;}
 function run(){
  const from=shown,start=performance.now(),dur=reduced.matches?0:Math.min(900,240+Math.abs(target-from)*6);
  cancelAnimationFrame(raf);
  const tick=now=>{const p=dur?Math.min(1,(now-start)/dur):1,e=1-Math.pow(1-p,3);shown=from+(target-from)*e;paint(shown);if(p<1)raf=requestAnimationFrame(tick);};
  raf=requestAnimationFrame(tick);
 }
 function activate(i){
  if(i===current)return;current=i;
  steps.forEach((s,n)=>{s.classList.toggle('is-now',n===i);s.classList.toggle('is-past',n<i);});
  visual.dataset.step=String(i);clearTimeout(joinTimer);
  const squad=page.querySelector('.ae-squad-n');if(squad){squad.textContent=i===3?'10/10':'9/10';if(i===2)joinTimer=setTimeout(()=>squad.textContent='10/10',reduced.matches?0:1500);}
  target=toMin(steps[i].dataset.time);run();
 }
 if(steps.length){
  paint(shown);
  const pick=()=>{const mid=innerHeight*.58;let best=0;steps.forEach((s,n)=>{if(s.getBoundingClientRect().top<mid)best=n;});activate(best);};
  addEventListener('scroll',()=>requestAnimationFrame(pick),{passive:true});
  addEventListener('resize',pick);
  pick();
 }
})();
