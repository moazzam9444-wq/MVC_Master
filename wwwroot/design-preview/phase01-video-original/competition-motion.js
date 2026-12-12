/* Finite, interaction-led football choreography. Native vertical scrolling is untouched. */
(() => {
 'use strict';
 const section=document.querySelector('.competition');if(!section||!window.gsap)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),control=document.querySelector('#motion');
 const radius={teams:170,challenges:118,tournaments:98};
 const scenes=Array.from(section.querySelectorAll('.cp-scene')),core=section.querySelector('.cp-core');
 let chapterContext,introContext,exitContext,introTimeline,chapterTimeline,observer,exitObserver;
 let introSeen=false,exitSeen=false;
 const still=()=>reduced.matches||control?.getAttribute('aria-pressed')==='true';
 function trace(tl,paths,at,duration=.7) {
  Array.from(paths).forEach((path,i)=>{
   const length=path.getTotalLength();
   tl.fromTo(path,{strokeDasharray:length,strokeDashoffset:length},{strokeDashoffset:0,duration,ease:'power2.inOut',clearProps:'strokeDasharray,strokeDashoffset'},at+i*.035);
  });
 }
 function animateAct(key,previous,copy=true) {
  chapterContext?.revert();core.setAttribute('r',radius[key]);
  if(still())return;
  const incoming=section.querySelector('[data-scene="'+key+'"]');
  chapterContext=gsap.context(()=>{
   chapterTimeline=gsap.timeline({defaults:{ease:'power3.out'},onComplete:()=>{section.dataset.motion='settled';}});
   const tl=chapterTimeline;
   if(previous&&previous!==key) {
    const outgoing=section.querySelector('[data-scene="'+previous+'"]');
    tl.fromTo(outgoing,{visibility:'visible',opacity:1,x:0},{opacity:0,x:-16,duration:.24,clearProps:'opacity,visibility,transform'},0);
    tl.fromTo(incoming,{x:22,opacity:0},{x:0,opacity:1,duration:.65,clearProps:'transform,opacity'},.12);
    tl.fromTo(core,{attr:{r:radius[previous]}},{attr:{r:radius[key]},duration:.8,ease:'power3.inOut'},0);
   }
   if(copy) {
    const panel=section.querySelector('#cp-panel-'+key);
    tl.fromTo(panel.querySelector('h3 span'),{yPercent:110},{yPercent:0,duration:.68,clearProps:'transform'},.06)
      .fromTo(panel.querySelectorAll('.cp-description,.k-control'),{y:10,opacity:.3},{y:0,opacity:1,duration:.55,stagger:.06,clearProps:'transform,opacity'},.18);
   }
   if(key==='teams') {
    const kits=incoming.querySelectorAll('.cp-kit');
    tl.fromTo(kits,{x:(_,n)=>(400-Number(n.parentNode.dataset.x))*.4,y:(_,n)=>(250-Number(n.parentNode.dataset.y))*.35,scale:.78,opacity:.2,svgOrigin:'0 7'},
      {x:0,y:0,scale:1,opacity:1,duration:.85,stagger:.06,ease:'power3.out',clearProps:'transform,opacity'},.05);
    trace(tl,incoming.querySelectorAll('.cp-traces path'),.22,.8);
   } else if(key==='challenges') {
    tl.fromTo(incoming.querySelectorAll('.cp-kit'),{x:i=>i?55:-55},{x:0,duration:.82,stagger:.04,clearProps:'transform'},.08)
      .fromTo(incoming.querySelector('.cp-vs'),{clipPath:'inset(100% 0% 0% 0%)',y:18},{clipPath:'inset(0% 0% 0% 0%)',y:0,duration:.7,clearProps:'clipPath,transform'},.2);
    trace(tl,incoming.querySelectorAll('.cp-traces path,.cp-rival-rule'),.05,.75);
   } else {
    trace(tl,incoming.querySelectorAll('.cp-round-quarter path'),.04,.65);
    trace(tl,incoming.querySelectorAll('.cp-round-semi path'),.25,.65);
    trace(tl,incoming.querySelectorAll('.cp-round-final path'),.48,.55);
    tl.fromTo(incoming.querySelectorAll('.cp-round circle'),{scale:.35,opacity:.2,transformOrigin:'center'},{scale:1,opacity:1,duration:.48,stagger:.025,clearProps:'transform,opacity'},.1)
      .fromTo(incoming.querySelector('.cp-cup-motion'),{y:18,scale:.94,opacity:.3,svgOrigin:'0 0'},{y:0,scale:1,opacity:1,duration:.8,clearProps:'transform,opacity'},.38);
   }
   section.dataset.motion='playing';
  },section);
 }
 function wrapHeading() {
  const heading=section.querySelector('h2');
  const existing=Array.from(heading.querySelectorAll('.cp-head-line'));
  const lines=existing.length?existing.map(line=>line.textContent):heading.textContent.split('\n').filter(Boolean);
  heading.replaceChildren(...lines.map(text=>{
   const mask=document.createElement('span'),line=document.createElement('span');mask.className='cp-head-mask';line.className='cp-head-line';line.textContent=text;mask.append(line);return mask;
  }));
 }
 function build() {
  observer?.disconnect();exitObserver?.disconnect();introContext?.revert();chapterContext?.revert();exitContext?.revert();
  core.setAttribute('r',radius[section.dataset.act]);wrapHeading();
  section.dataset.motion=still()?'still':'settled';if(still())return;
  if(!introSeen) {
   introContext=gsap.context(()=>{
    introTimeline=gsap.timeline({paused:true,onStart:()=>{introSeen=true;}});
    trace(introTimeline,section.querySelectorAll('.cp-intake path'),0,.6);
    introTimeline.fromTo(section.querySelectorAll('.cp-head-line'),{yPercent:110},{yPercent:0,duration:.85,stagger:.1,ease:'power3.out',clearProps:'transform'},.08)
      .fromTo(section.querySelector('.cp-tabs'),{clipPath:'inset(0% 100% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)',duration:.72,ease:'power3.out',clearProps:'clipPath'},.16);
   },section);
   observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
     if(entry.isIntersecting) {
      observer.disconnect();introTimeline.play();animateAct(section.dataset.act,null,false);
     } else if(entry.boundingClientRect.bottom<0) {introSeen=true;introTimeline.progress(1);observer.disconnect();}
    });
   },{threshold:0,rootMargin:'0px 0px -8% 0px'});
   observer.observe(section);
  }
  if(!exitSeen) {
   exitContext=gsap.context(()=>{
    const tl=gsap.timeline({paused:true,onStart:()=>{exitSeen=true;}});
    trace(tl,section.querySelectorAll('.cp-exit path'),0,.85);
    exitObserver=new IntersectionObserver(entries=>{
     if(entries.some(e=>e.isIntersecting)){tl.play();exitObserver.disconnect();}
    },{threshold:.1});exitObserver.observe(section.querySelector('.cp-exit'));
   },section);
  }
 }
 section.addEventListener('competition:act',event=>{
  introTimeline?.progress(1);introSeen=true;observer?.disconnect();
  animateAct(event.detail.key,event.detail.previous);
 });
 section.addEventListener('competition:locale',build);
 section.addEventListener('focusin',event=>{
  introSeen=true;introTimeline?.progress(1);observer?.disconnect();
  if(!event.target.closest('.cp-tabs'))chapterTimeline?.progress(1);
 });
 let mode=still();
 const modeChanged=()=>{const next=still();if(next!==mode){mode=next;build();}};
 if(control)new MutationObserver(modeChanged).observe(control,{attributes:true,attributeFilter:['aria-pressed']});
 reduced.addEventListener('change',modeChanged);
 build();
})();
