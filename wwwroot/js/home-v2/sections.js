/* Homepage records consume the existing response snapshots. */
(() => {
 'use strict';
 if(!document.body.classList.contains('kx-home'))return;
 window.KicksHomePhaseB=true;
 const motion=window.KicksHomeMotion,reduced=motion?.reduced||matchMedia('(prefers-reduced-motion:reduce)'),fmt=window.KicksHomeFormat;
 const fields=document.getElementById('home-fields-grid'),games=document.getElementById('home-open-games-grid'),stats=document.querySelector('.home-stats'),live=document.querySelector('.home-live'),chips=[...document.querySelectorAll('[data-home-filter]')];
 const esc=value=>KicksStore.escape(String(value??''));
 const bidi=value=>'<span dir="auto">'+esc(value)+'</span>';
 let filter='all',latest,teamTotal=window.KicksHomeTeamTotal,fieldKey,gameKey;
 const fieldImage=f=>window.KicksAuth.fieldImage(f).replace(/assets\/images\/field([1-4])\.jpg$/,'assets/images/field$1-home.webp');
 function loading(host,label){host.innerHTML='<p class="home-skeleton-label" role="status">'+label+'</p>'+Array.from({length:host===fields?4:3},()=>'<div class="home-skeleton" aria-hidden="true"></div>').join('');}
 function empty(host,copy){host.innerHTML='<p class="home-inline-state">'+copy+'</p>';}
 function error(host,label){host.innerHTML='<div class="home-inline-state" role="status"><p>'+label+' are temporarily unavailable.</p><button type="button" class="home-retry home-secondary">Retry</button></div>';host.querySelector('button').onclick=()=>document.dispatchEvent(new CustomEvent('kicks:home-retry'));}
 function matches(f){const words=String(f.format||f.type||'').toLowerCase(),amenities=String(f.amenities||'').toLowerCase();return filter==='all'||(filter==='floodlit'?/floodlight|floodlit/.test(amenities):filter==='indoor'?/indoor/.test(words+' '+amenities):words.includes(filter));}
 function fieldCard(f,i,images){
  const src=fieldImage(f),unique=!images.has(src);images.add(src);
  const facilities=String(f.amenities||'').split(',').map(a=>a.trim()).filter(Boolean).slice(0,3);
  const format=f.format||f.type||'';
  return '<a class="home-pitch-card '+(i===0?'home-pitch-feature':'')+'" href="Pages/Fields/field-details.html?id='+encodeURIComponent(f.id)+'"><div class="home-pitch-image">'+(unique?'<img src="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 16 9\'%3E%3C/svg%3E" data-home-src="'+esc(src)+'" width="1200" height="842" loading="lazy" alt="Football pitch at '+esc(f.name)+'">':'<svg class="home-pitch-diagram" viewBox="0 0 200 120" fill="none" aria-hidden="true"><path d="M10 10h180v100H10zM100 10v100M10 38h30v44H10m180-44h-30v44h30"/><circle cx="100" cy="60" r="22"/></svg>')+'<span dir="auto">'+esc(format)+'</span></div><div class="home-pitch-copy"><p dir="auto">'+esc([f.city,f.area].filter(Boolean).join(' / '))+'</p><h3 dir="auto">'+esc(f.name)+'</h3><ul class="home-amenities">'+facilities.map(a=>'<li dir="auto">'+esc(a)+'</li>').join('')+'</ul><div><p>From <strong>'+esc(fmt.money(f.price))+'</strong> / hour</p><span class="home-pitch-cta">View pitch →</span></div></div></a>';
 }
 function gameCard(g,primary){
  const capacity=Math.max(1,Number(g.capacity)||1),count=Math.max(0,Number(g.count)||0),open=g.status==='Open'&&count<capacity,full=count>=capacity||g.status==='Full';
  return '<a class="home-game-card" href="Pages/OpenGames/game-details.html?id='+encodeURIComponent(g.id)+'"><p class="home-game-date">'+esc(fmt.gameTime(g.startsAt))+'</p><div class="home-game-identity"><h3 dir="auto">'+esc(g.title)+'</h3><p>'+bidi(g.field)+' · '+bidi(g.format)+' · '+bidi(g.level||'')+'</p></div><div class="home-places"><p>'+count+' / '+capacity+' players</p><progress value="'+Math.min(count,capacity)+'" max="'+capacity+'" aria-label="Player places">'+count+' / '+capacity+'</progress></div><span class="home-game-join '+(primary&&open?'':'home-secondary')+'">'+(full?'<span class="home-full-badge">Full</span> ':'')+(open?'Join game':'View game')+' <span aria-hidden="true">→</span></span></a>';
 }
 let statsKey='';
 function renderStats(data){
  if(!data.filtered&&!data.fieldsLoading&&!data.fieldsError&&Number.isFinite(data.fieldsTotal))stats.dataset.fields=data.fieldsTotal;
  if(!data.gamesLoading&&!data.gamesError&&Number.isFinite(data.gamesTotal))stats.dataset.games=data.gamesTotal;
  const values=[['Fields',Number(stats.dataset.fields)],['Open games',Number(stats.dataset.games)],['Teams',teamTotal]].filter(([,v])=>Number.isFinite(v));
  const valid=values.length&&values.every(([,v])=>v>=(window.KicksHomeConfig?.statsMinimum??10));stats.hidden=!valid;
  const key=JSON.stringify(values);if(key===statsKey)return;statsKey=key;stats.replaceChildren();
  if(valid)values.forEach(([label,value])=>{const box=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value.toLocaleString('en-GB');box.append(dt,dd);stats.append(box);});
 }
 function renderLive(data){
  const tonight=data.games.filter(g=>g.status==='Open'&&g.count<g.capacity&&Date.parse(g.startsAt)>Date.now()&&fmt.day(g.startsAt)===fmt.day(Date.now())&&Number(fmt.clock(g.startsAt).slice(0,2))>=18);
  live.hidden=!tonight.length;
  live.querySelector('.home-live-track').innerHTML=tonight.map(g=>'<a href="Pages/OpenGames/game-details.html?id='+encodeURIComponent(g.id)+'">'+esc(fmt.clock(g.startsAt))+' · '+bidi(g.field)+' · '+g.count+'/'+g.capacity+' · Join <span aria-hidden="true">→</span></a>').join('');
 }
 function render(data){
  if(!data)return;latest=data;renderStats(data);renderLive(data);
  fields.setAttribute('aria-busy',String(data.fieldsLoading));games.setAttribute('aria-busy',String(data.gamesLoading));
  const nextFields=JSON.stringify([data.fields,data.fieldsLoading,data.fieldsError,filter]);
  if(nextFields!==fieldKey){fieldKey=nextFields;
   if(data.fieldsLoading)loading(fields,'Finding pitches…');else if(data.fieldsError)error(fields,'Pitches');else{const images=new Set(),items=data.fields.filter(matches).slice(0,4);fields.innerHTML=items.map((f,i)=>fieldCard(f,i,images)).join('');if(!items.length)empty(fields,filter==='all'?'Published pitches will appear here.':'No pitches match this format or facility.');document.querySelector('.home-filter-status').textContent=filter==='all'?'':items.length+' featured pitches in this selection';}
  }
  const nextGames=JSON.stringify([data.games,data.gamesLoading,data.gamesError]);
  if(nextGames!==gameKey){gameKey=nextGames;
   if(data.gamesLoading)loading(games,'Finding your next game…');else if(data.gamesError)error(games,'Games');else{const items=data.games.filter(g=>Date.parse(g.startsAt)>Date.now()).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt)).slice(0,3);const first=items.find(g=>g.status==='Open'&&g.count<g.capacity);games.innerHTML=items.map(g=>gameCard(g,g===first)).join('');if(!items.length)empty(games,'No upcoming games yet. Check back for your next kick-off.');}
  }
  window.KicksHomeImages?.observe(fields.querySelectorAll('img[data-home-src]'));
  observeCards();
 }
 chips.forEach(chip=>chip.addEventListener('click',()=>{filter=chip.dataset.homeFilter;chips.forEach(c=>c.setAttribute('aria-pressed',String(c===chip)));render(latest);}));
 document.addEventListener('kicks:home-rendered',e=>render(e.detail||window.KicksHomeHighlights));
 document.addEventListener('kicks:home-teams',e=>{teamTotal=e.detail.total;if(latest)renderStats(latest);});
 const seen=new Set(),observers=[];
 function revealOnce(element,key,callback){
  if(!element||seen.has(key)||!('IntersectionObserver'in window))return;
  seen.add(key);
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)){observer.disconnect();if(!reduced.matches)callback();}
  },{threshold:.12});
  observer.observe(element);observers.push(observer);
 }
 function observeCards(){
  for(const host of [fields,games]){
   const cards=[...host.querySelectorAll('a.home-pitch-card,a.home-game-card')];
   cards.forEach((card,i)=>revealOnce(card,card.href,()=>{
    const tween=motion?.fadeUp(card);if(tween)tween.delay(Math.min(i*.08,.24));
    const image=card.querySelector('.home-pitch-image');
    if(image)motion?.clipImage(image);
   }));
  }
 }
 let effects;
 function setupMotion(){
  effects?.revert();effects=null;
  if(!window.gsap||!window.ScrollTrigger||reduced.matches)return;
  effects=gsap.matchMedia();
  effects.add('(min-width:900px)',()=>{
   const path=document.querySelector('.home-how-line path');
   if(path&&getComputedStyle(path.ownerSVGElement).display!=='none')gsap.fromTo(path,{strokeDashoffset:1},{strokeDashoffset:0,ease:'none',scrollTrigger:{trigger:'#how',start:'top 65%',end:'bottom 70%',scrub:true}});
   document.querySelectorAll('#how .kickoff-image img,#games .people-media img').forEach(image=>gsap.fromTo(image,{yPercent:-6},{yPercent:6,ease:'none',scrollTrigger:{trigger:image.parentElement,start:'top bottom',end:'bottom top',scrub:true}}));
  });
 }
 for(const section of document.querySelectorAll('#fields,#how,#games')){
  revealOnce(section.querySelector('h2'),section.id+'-title',()=>motion?.revealLines(section.querySelector('h2')));
  const copy=section.querySelector('.section-copy');revealOnce(copy,section.id+'-copy',()=>motion?.fadeUp(copy));
 }
 document.querySelectorAll('#how .kickoff-card').forEach((card,i)=>revealOnce(card,'step-'+i,()=>{if(innerWidth<900)motion?.fadeUp(card);}));
 const pointer=matchMedia('(hover:hover) and (pointer:fine)');
 for(const button of document.querySelectorAll('.hero-actions .btn,#homeSearch .search-submit')){
  button.addEventListener('pointermove',e=>{
   if(!pointer.matches||reduced.matches||!window.gsap)return;
   const box=button.getBoundingClientRect();
   gsap.to(button,{x:Math.max(-5,Math.min(5,(e.clientX-box.left-box.width/2)*.08)),y:Math.max(-5,Math.min(5,(e.clientY-box.top-box.height/2)*.08)),duration:.25});
  });
  button.addEventListener('pointerleave',()=>{if(window.gsap)gsap.to(button,{x:0,y:0,duration:.3});});
 }
 document.addEventListener('kicks:home-intro-ended',setupMotion,{once:true});
 document.addEventListener('kicks:scroll-motion-ready',setupMotion);
 if(!document.body.classList.contains('home-intro-lock'))setupMotion();
 reduced.addEventListener('change',setupMotion);
 addEventListener('pagehide',()=>{effects?.revert();observers.forEach(o=>o.disconnect());});
 render(window.KicksHomeHighlights);
})();
