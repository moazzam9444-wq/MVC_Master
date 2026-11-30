/* One motion owner for this homepage. Helpers are opt-in for subsequent phases. */
(() => {
 'use strict';
 if (!document.body.classList.contains('kx-home') || window.KicksHomeMotion) return;
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 let engine = window.gsap;
 if (engine && window.ScrollTrigger) engine.registerPlugin(ScrollTrigger);
 if (engine && window.SplitText) engine.registerPlugin(SplitText);
 let lenis, tick, started = false, scrollLoading;
 function loadScrollEngine(){
  if(window.gsap&&window.SplitText&&window.ScrollTrigger&&window.Lenis)return Promise.resolve();
  if(scrollLoading)return scrollLoading;
  const sources=[['gsap','/assets/floodlights/vendor/gsap.min.js'],['SplitText','/assets/floodlights/vendor/SplitText.min.js'],['ScrollTrigger','/assets/floodlights/vendor/ScrollTrigger.min.js'],['Lenis','/assets/floodlights/vendor/lenis.min.js']];
  scrollLoading=Promise.all(sources.map(([name,src])=>window[name]?Promise.resolve():new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src=src;script.fetchPriority='low';
   script.onload=resolve;script.onerror=()=>{script.remove();reject(Error('Scroll enhancement unavailable'));};document.body.append(script);
  })));
  return scrollLoading;
 }
 const splits = new Set(), animations = new Set();
 function track(animation) { if (animation) animations.add(animation); return animation; }
 function fadeUp(el) {
  if (!engine || reduced.matches || !el) return;
  return track(engine.from(el,{y:16,opacity:0,duration:.5,clearProps:'transform,opacity'}));
 }
 function revealLines(el) {
  if (!engine || reduced.matches || !el) return;
  if (!window.SplitText) return fadeUp(el);
  const split = SplitText.create(el,{type:'lines',mask:'lines',aria:'auto'});
  splits.add(split);
  return track(engine.from(split.lines,{yPercent:110,opacity:0,duration:.6,stagger:.08,
   onComplete:()=>{split.revert();splits.delete(split);}}));
 }
 async function start() {
  if(started||reduced.matches)return;
  try{await loadScrollEngine();}catch{return;}
  if(started||reduced.matches)return;
  engine=window.gsap;
  engine.registerPlugin(ScrollTrigger,SplitText);
  started = true;
  lenis = new Lenis({autoRaf:false,smoothWheel:true,anchors:true,
   prevent:node=>!!node.closest('[data-lenis-prevent], dialog, #mobile-menu')});
  lenis.on('scroll',ScrollTrigger.update);
  tick = time => lenis.raf(time * 1000);
  engine.ticker.add(tick);
  ScrollTrigger.refresh();
  document.dispatchEvent(new CustomEvent('kicks:scroll-motion-ready'));
 }
 function stop() {
  if (tick) engine.ticker.remove(tick);
  lenis?.destroy(); lenis = null; tick = null; started = false;
 }
 function settle() {
  stop();
  for (const animation of animations) animation.progress(1).kill();
  animations.clear();
  for (const split of splits) split.revert();
  splits.clear();
 }
 window.KicksHomeMotion = {
  reduced,start,stop,fadeUp,revealLines,
  staggerCards:container=>!reduced.matches && engine && container ? track(engine.from(container.children,{y:16,opacity:0,stagger:.08,duration:.45,clearProps:'all'})) : null,
  clipImage:el=>!reduced.matches && engine && el ? track(engine.from(el,{clipPath:'inset(0 0 100% 0)',scale:1.025,duration:.7,clearProps:'clipPath,transform'})) : null,
  countUp:el=>{
   if (!engine || reduced.matches || !el) return;
   const value=Number(el.textContent.replaceAll(',',''));
   if (!Number.isFinite(value)) return;
   const state={value:0},original=el.textContent;
   el.setAttribute('aria-label',original);
   return track(engine.to(state,{value,duration:.7,onUpdate:()=>el.textContent=Math.round(state.value).toLocaleString(),
    onComplete:()=>el.textContent=original}));
  }
 };
 reduced.addEventListener('change',()=>{if(reduced.matches)settle();else if(!document.body.classList.contains('home-intro-lock'))start();});
 addEventListener('pagehide',settle);
 addEventListener('pageshow',e=>{if(e.persisted)start();});
 document.addEventListener('kicks-navigation-change',e=>{if(e.detail.open)lenis?.stop();else lenis?.start();});
})();
