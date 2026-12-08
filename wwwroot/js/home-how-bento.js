/* Bounded, meaningful illustrations. No loops or synthetic availability data. */
(()=>{'use strict';const section=document.querySelector('#how.how-bento'),engine=window.gsap,trigger=window.ScrollTrigger;if(!section||!engine||!trigger)return;
 engine.registerPlugin(trigger);engine.matchMedia().add('(prefers-reduced-motion:no-preference)',()=>{
  const cleanup=[];
  engine.from(section.querySelector('.how-heading'),{opacity:.3,y:16,duration:.7,ease:'power3.out',clearProps:'transform,opacity',scrollTrigger:{trigger:section,start:'top 87%',once:true}});
  section.querySelectorAll('.how-step').forEach(step=>{
   const timeline=engine.timeline({defaults:{ease:'power3.out'},scrollTrigger:{trigger:step,start:'top 88%',once:true}});
   timeline.from(step,{y:16,opacity:.35,duration:.7,clearProps:'transform,opacity'},0);
   if(step.matches('.how-book'))timeline.from(step.querySelector('.how-pitch-lines'),{opacity:.15,duration:.9,clearProps:'opacity'},.1).from(step.querySelector('.how-pin'),{y:-18,opacity:0,duration:.7,clearProps:'transform,opacity'},.25).from(step.querySelector('.how-calendar-check'),{scale:.5,opacity:0,transformOrigin:'center',duration:.5,clearProps:'transform,opacity'},.5);
   if(step.matches('.how-play'))timeline.from(step.querySelector('.how-football'),{x:-20,rotation:-12,transformOrigin:'center',duration:.9,clearProps:'transform'},.1);
   if(step.matches('.how-connect'))timeline.from(step.querySelectorAll('.how-link-line'),{strokeDashoffset:45,opacity:0,duration:.8,clearProps:'strokeDashoffset,opacity'},.1).from(step.querySelectorAll('.how-avatar'),{y:9,opacity:0,duration:.55,stagger:.1,clearProps:'transform,opacity'},.15);
   const finish=()=>timeline.progress(1);
   const accent=step.querySelector('.how-pin,.how-football,.how-avatar-main');
   const react=()=>{if(!accent||timeline.progress()<1)return;engine.fromTo(accent,{y:0},{keyframes:[{y:-4,duration:.18},{y:0,duration:.3}],ease:'power2.out',overwrite:true,clearProps:'transform'})};
   step.addEventListener('pointerenter',react,{passive:true});step.addEventListener('focusin',finish);
   cleanup.push(()=>{step.removeEventListener('pointerenter',react);step.removeEventListener('focusin',finish)});
  });return()=>cleanup.forEach(remove=>remove());
 });
})();
