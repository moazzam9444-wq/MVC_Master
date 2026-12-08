/* Opt-in section seams. Static blend always works; only light drifts with scroll. */
(()=>{'use strict';const seams=document.querySelectorAll('[data-section-transition]'),engine=window.gsap,trigger=window.ScrollTrigger;if(!seams.length||!engine||!trigger)return;
 engine.registerPlugin(trigger);engine.matchMedia().add('(prefers-reduced-motion:no-preference)',()=>{
  const observers=[];let frame=0;const tweens=[];
  seams.forEach(seam=>{const light=seam.querySelector('.kx-transition-atmosphere'),section=seam.closest('section');if(!light)return;const tween=engine.fromTo(light,{y:8,opacity:.65},{y:-8,opacity:1,ease:'none',scrollTrigger:{trigger:section,start:'top bottom',end:'top 20%',scrub:.7}});tweens.push(tween);const resize=new ResizeObserver(()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;tweens.forEach(t=>t.scrollTrigger?.refresh())})});resize.observe(section);if(section.previousElementSibling)resize.observe(section.previousElementSibling);observers.push(resize);});
  return()=>{observers.forEach(observer=>observer.disconnect());if(frame)cancelAnimationFrame(frame);};
 });
})();
