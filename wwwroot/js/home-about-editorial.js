/* About Us only: a single editorial reveal, with readable static fallbacks. */
(()=>{'use strict';
 const section=document.querySelector('#home-about.home-about-editorial'),engine=window.gsap,trigger=window.ScrollTrigger;
 if(!section||!engine||!trigger)return;
 engine.registerPlugin(trigger);
 engine.matchMedia().add('(prefers-reduced-motion:no-preference)',()=>{
  const photo=section.querySelector('.hp-about-photo'),image=photo.querySelector('img'),heading=section.querySelector('.home-about-heading');
  const reveal=engine.timeline({scrollTrigger:{id:'kicks-about-heading',trigger:heading,start:'top 88%',once:true},defaults:{ease:'power3.out'}})
   .from(section.querySelector('.home-about-label'),{opacity:0,y:8,duration:.5})
   .from(section.querySelectorAll('.about-title-line>span'),{yPercent:105,duration:.9,stagger:.1,clearProps:'transform'},.08)
   .from(section.querySelector('.home-about-intro'),{opacity:0,y:12,duration:.7,clearProps:'transform,opacity'},.35);
  const photograph=engine.fromTo(photo,{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0% 0)',duration:1.15,ease:'power3.inOut',clearProps:'clipPath',scrollTrigger:{id:'kicks-about-photo',trigger:photo,start:'top 90%',once:true}});
  const spotlight=engine.from(section.querySelector('.home-about-spotlight'),{opacity:0,y:18,duration:.75,ease:'power3.out',clearProps:'opacity,transform',scrollTrigger:{id:'kicks-about-spotlight',trigger:section.querySelector('.home-about-spotlight'),start:'top 92%',once:true}});
  const story=engine.from(section.querySelectorAll('.home-about-copy>*'),{opacity:0,y:12,duration:.65,stagger:.08,ease:'power3.out',clearProps:'opacity,transform',scrollTrigger:{id:'kicks-about-story',trigger:section.querySelector('.home-about-copy'),start:'top 92%',once:true}});
  const focus=()=>{reveal.progress(1);photograph.progress(1);spotlight.progress(1);story.progress(1)};section.addEventListener('focusin',focus);
  // A bounded image drift keeps the spread alive without moving its typography.
  const drift=engine.fromTo(image,{yPercent:-.4,scale:1.015},{yPercent:.4,scale:1.015,ease:'none',scrollTrigger:{id:'kicks-about-drift',trigger:photo,start:'top bottom',end:'bottom top',scrub:.7}});
  return()=>{section.removeEventListener('focusin',focus);drift.kill();};
 });
})();
