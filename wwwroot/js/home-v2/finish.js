
/* Final homepage sections. Data is consumed from the existing presentation snapshots. */
(() => {
 'use strict';
 if(!document.body.classList.contains('kx-home'))return;

 // Load the unchanged optional assistant modules when the visitor opens the assistant.
 // The existing SQL search implementation and its requests stay in discovery.js.
 const assistant=document.createElement('button');
 assistant.type='button';assistant.className='kicks-assistant-launcher';
 assistant.innerHTML='<span aria-hidden="true">&#10022;</span><span class="home-assistant-label">KICKS Assistant</span>';assistant.setAttribute('aria-label','Open KICKS Assistant');
 assistant.setAttribute('aria-haspopup','dialog');
 document.body.append(assistant);
 let heroVisible=true;
 let collisionFrame;
 function launcherState(){
  for(const button of document.querySelectorAll('.kicks-assistant-launcher')){
   button.hidden=heroVisible;
   if(heroVisible){button.classList.remove('home-assistant-muted');continue;}
   const r=button.getBoundingClientRect();
   const points=[[r.left+5,r.top+5],[r.right-5,r.top+5],[r.left+5,r.bottom-5],[r.right-5,r.bottom-5],[(r.left+r.right)/2,(r.top+r.bottom)/2]];
   const blocked=points.some(([x,y])=>document.elementsFromPoint(x,y).some(el=>!button.contains(el)&&el!==button&&el.closest('a,button,input,select,textarea,summary')));
   button.classList.toggle('home-assistant-muted',blocked);
  }
 }
 function scheduleCollision(){if(collisionFrame)return;collisionFrame=requestAnimationFrame(()=>{collisionFrame=null;launcherState();});}
 addEventListener('scroll',scheduleCollision,{passive:true});addEventListener('resize',scheduleCollision);
 const layoutObserver='ResizeObserver'in window?new ResizeObserver(scheduleCollision):null;
 layoutObserver?.observe(document.querySelector('main'));

 const heroObserver=new IntersectionObserver(entries=>{heroVisible=entries[0].intersectionRatio>=.35;launcherState();},{threshold:[0,.35]});
 heroObserver.observe(document.querySelector('.hero'));launcherState();

 let assistantLoading=false;
 const assistantSources=['/js/jordan-places.js?v=1','/js/place-resolver.js?v=1','/js/discovery.js?v=audit-20261102-1','/js/discovery-ui.js?v=audit-20261102-1'];
 const loadedAssistantSources=new Set();
 assistant.addEventListener('click',async()=>{
  if(assistantLoading)return;
  assistantLoading=true;assistant.disabled=true;assistant.innerHTML='<span aria-hidden="true">…</span><span class="home-assistant-label">Loading assistant…</span>';assistant.setAttribute('aria-label','Loading KICKS Assistant');
  try{
   for(const src of assistantSources){
    if(loadedAssistantSources.has(src))continue;
    await new Promise((resolve,reject)=>{
     const script=document.createElement('script');script.src=src;
     script.onload=()=>{loadedAssistantSources.add(src);resolve();};
     script.onerror=()=>{script.remove();reject(Error('Assistant module unavailable'));};
     document.body.append(script);
    });
   }
   const ready=[...document.querySelectorAll('.kicks-assistant-launcher')].find(el=>el!==assistant);
   if(!ready)throw Error('Assistant unavailable');
   ready.innerHTML='<span aria-hidden="true">&#10022;</span><span class="home-assistant-label">KICKS Assistant</span>';assistant.remove();launcherState();ready.focus();ready.click();
  }catch{
   assistant.innerHTML='<span aria-hidden="true">↻</span><span class="home-assistant-label">Retry KICKS Assistant</span>';assistant.setAttribute('aria-label','Retry KICKS Assistant');assistant.disabled=false;assistantLoading=false;
  }
 });

 for(const host of document.querySelectorAll('[data-home-socials]')){
  const entries=Object.entries(window.KicksHomeConfig?.SOCIAL||{}).filter(([,url])=>/^https:\/\//.test(url));host.hidden=!entries.length;
  for(const [name,url]of entries){const a=document.createElement('a');a.href=url;a.textContent=name+' ↗';a.target='_blank';a.rel='noopener noreferrer';host.append(a);}
 }
 const motion=window.KicksHomeMotion,reduced=motion?.reduced||matchMedia('(prefers-reduced-motion:reduce)');
 const fine=matchMedia('(hover:hover) and (pointer:fine) and (min-width:900px)');
 const ownerLink=document.querySelector('.home-owner-cta');
 if(window.KicksAuth?.current()?.role==='owner'){
  ownerLink.href='Pages/Dashboard/owner.html#fields';
  document.querySelector('.home-owner-note').textContent='Open your fields workspace to add a pitch.';
 }
 const teams=document.getElementById('home-team-showcase'),illustration=document.querySelector('.home-team-illustration');
 function teamState(){
  const cards=[...teams.querySelectorAll('.ed-club')],real=cards.length>=2;
  teams.hidden=!real;illustration.hidden=real;
  const versus=document.querySelector('.home-versus');versus.hidden=!real;
  if(real)versus.querySelectorAll('span').forEach((side,i)=>{side.textContent=cards[i].querySelector('h3').textContent;side.dir='auto';});
 }
 teamState();
 const teamObserver=new MutationObserver(teamState);
 teamObserver.observe(teams,{childList:true,subtree:true});
 const cups=document.getElementById('home-tournaments-grid'),media=cups.closest('.tour-media');
 const esc=value=>KicksStore.escape(String(value??''));
 function tournaments(data){
  if(!data?.tournaments)return;
  const empty=document.querySelector('.home-tournament-empty');
  const items=data.tournaments.filter(t=>Date.parse(t.startsAt)>Date.now()&&!['Completed','Cancelled','Archived'].includes(t.status)).slice(0,3);
  media.hidden=!items.length||data.tournamentsLoading||data.tournamentsError;
  empty.hidden=!!items.length&&!data.tournamentsError||data.tournamentsLoading;
  if(data.tournamentsError){empty.innerHTML='Tournaments are temporarily unavailable. <button class="home-retry" type="button">Retry</button>';empty.querySelector('button').onclick=()=>document.dispatchEvent(new CustomEvent('kicks:home-retry'));}
  else empty.textContent='No upcoming tournaments yet. Get your team ready for the next one.';
  if(!items.length){cups.replaceChildren();return;}
  cups.innerHTML=items.map(t=>'<a class="fl-cup-row home-tournament-card" href="Pages/Tournaments/tournament-details.html?id='+encodeURIComponent(t.id)+'"><div><p>'+esc(window.KicksHomeFormat.date(t.startsAt))+' / <span dir="auto">'+esc(t.city)+'</span></p><strong dir="auto">'+esc(t.name)+'</strong><p>'+esc(t.count)+' / '+esc(t.capacity)+' teams · '+esc(window.KicksHomeFormat.money(t.entryFee))+' / team</p><span>View tournament →</span></div></a>').join('');
 }
 document.addEventListener('kicks:home-rendered',e=>tournaments(e.detail||window.KicksHomeHighlights));
 tournaments(window.KicksHomeHighlights);

 const faqTweens=new Map();
 for(const button of document.querySelectorAll('.home-faq-item button')){
  const answer=document.getElementById(button.getAttribute('aria-controls'));
  button.addEventListener('click',()=>{
   const opening=button.getAttribute('aria-expanded')!=='true';
   const previous=answer.hidden?0:answer.getBoundingClientRect().height;
   faqTweens.get(answer)?.kill();
   button.setAttribute('aria-expanded',String(opening));
   if(!window.gsap||reduced.matches){answer.hidden=!opening;answer.style.removeProperty('height');return;}
   answer.hidden=false;
   const animation=gsap.fromTo(answer,{height:previous,opacity:opening?.6:1},{height:opening?answer.scrollHeight:0,opacity:opening?1:0,duration:.28,ease:'power2.out',onComplete:()=>{
    answer.hidden=!opening;gsap.set(answer,{clearProps:'height,opacity'});faqTweens.delete(answer);
   }});
   faqTweens.set(answer,animation);
  });
 }

 const seen=new WeakSet(),observers=[];
 function reveal(el,callback){
  if(!el||seen.has(el)||!('IntersectionObserver'in window))return;
  seen.add(el);
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)){
    observer.disconnect();
    if(!reduced.matches)callback();
   }
  },{threshold:.15});
  observer.observe(el);observers.push(observer);
 }
 for(const section of document.querySelectorAll('.home-owners,.ed-teams,#tournaments,#faq,.closing')){
  reveal(section.querySelector('h2'),()=>motion?.revealLines(section.querySelector('h2')));
 }
 reveal(document.querySelector('.home-device'),()=>motion?.clipImage(document.querySelector('.home-device')));
 function draw(svg){
  if(!window.gsap)return;
  for(const path of svg.querySelectorAll('path,circle')){
   const length=path.getTotalLength();
   gsap.fromTo(path,{strokeDasharray:length,strokeDashoffset:length},{strokeDashoffset:0,duration:.8,ease:'power2.out',clearProps:'strokeDasharray,strokeDashoffset'});
  }
 }
 for(const svg of document.querySelectorAll('[data-bracket],.home-closing-pitch'))reveal(svg,()=>draw(svg));

 const device=document.querySelector('.home-device');
 device.addEventListener('pointermove',e=>{
  if(!fine.matches||reduced.matches||!window.gsap)return;
  const box=device.getBoundingClientRect();
  gsap.to(device,{rotateY:(e.clientX-box.left-box.width/2)/box.width*6,rotateX:-(e.clientY-box.top-box.height/2)/box.height*6,duration:.35,ease:'power2.out'});
 });
 device.addEventListener('pointerleave',()=>{if(window.gsap)gsap.to(device,{rotateX:0,rotateY:0,duration:.35});});

 reduced.addEventListener('change',()=>{

  if(reduced.matches){
   faqTweens.forEach((tween,answer)=>{tween.progress(1).kill();});faqTweens.clear();
   if(window.gsap)gsap.set(device,{clearProps:'transform'});
  }
 });
 addEventListener('pagehide',()=>{heroObserver.disconnect();layoutObserver?.disconnect();teamObserver.disconnect();observers.forEach(o=>o.disconnect());});
})();
