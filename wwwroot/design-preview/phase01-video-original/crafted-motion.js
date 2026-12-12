/* A short, native-scroll entrance score. No layout pinning or scroll control. */
(() => {
  'use strict';
  const section=document.querySelector('.crafted-games');
  if(!section)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=document.querySelector('#motion');
  const seen=new Set();
  let context,observer,focusAbort,headingSeen=false,exitSeen=false;
  const still=()=>reduced.matches||motion?.getAttribute('aria-pressed')==='true'||!window.gsap;
  function build() {
    observer?.disconnect();
    focusAbort?.abort();
    focusAbort=new AbortController();
    context?.revert();
    section.classList.toggle('cg-still',still());
    if(still())return;
    const heading=section.querySelector('h2');
    if(!heading.querySelector('.cg-title-line')) {
      const line=document.createElement('span');line.className='cg-title-line';line.textContent=heading.textContent;
      heading.replaceChildren(line);
    }
    const sequences=new Map();
    context=gsap.context(()=>{
      if(!headingSeen) {
        const intro=gsap.timeline({paused:true,onStart:()=>section.dispatchEvent(new Event('kicks:games-enter')),onComplete:()=>{headingSeen=true;}});
        intro.fromTo('.cg-handoff path',{strokeDasharray:190,strokeDashoffset:190},{strokeDashoffset:0,duration:.7,ease:'power2.inOut'},0)
          .fromTo('.cg-title-line',{yPercent:112},{yPercent:0,duration:.85,ease:'power3.out',clearProps:'transform'},.06)
          .fromTo('.cg-heading p',{y:12,opacity:0},{y:0,opacity:1,duration:.55,clearProps:'transform,opacity'},.3)
          .fromTo('.cg-heading a',{y:8,opacity:0},{y:0,opacity:1,duration:.5,clearProps:'transform,opacity'},.36);
        sequences.set(section.querySelector('.cg-heading'),intro);
      }
      if(!exitSeen) {
        const exit=section.querySelector('.cg-zone');
        const outro=gsap.timeline({paused:true,onStart:()=>section.dispatchEvent(new Event('kicks:games-exit')),onComplete:()=>{exitSeen=true;}});
        outro.fromTo(exit,{'--exit-scale':0},{'--exit-scale':1,duration:.8,ease:'power3.inOut',clearProps:'--exit-scale'});
        sequences.set(exit,outro);
      }
      section.querySelectorAll('.cg-match').forEach((card,index)=>{
        if(seen.has(card.dataset.game))return;
        const q=selector=>card.querySelectorAll(selector);
        const tl=gsap.timeline({paused:true,onComplete:()=>{seen.add(card.dataset.game);}});
        tl.fromTo(card,{y:30,scale:.985,clipPath:'inset(0% 0% 12% 0% round 22px)'},
          {y:0,scale:1,clipPath:'inset(0% 0% 0% 0% round 22px)',duration:.85,ease:'power3.out',clearProps:'transform,clipPath'},0)
          .fromTo(q('h3 bdi'),{yPercent:112},{yPercent:0,duration:.7,ease:'power3.out',clearProps:'transform'},.12)
          .fromTo(q('.cg-format-art strong'),{yPercent:32,opacity:0},{yPercent:0,opacity:1,duration:.7,stagger:.08,ease:'power3.out',clearProps:'transform,opacity'},.12)
          .fromTo(q('.cg-schedule,.cg-city,.cg-name'),{opacity:0},{opacity:1,duration:.45,stagger:.04,clearProps:'opacity'},.18)
          .fromTo(q('.cg-clock,.cg-level'),{y:8,opacity:0},{y:0,opacity:1,duration:.5,clearProps:'transform,opacity'},.28)
          .fromTo(q('.cg-player-glyph'),{y:10,scaleY:.7,opacity:0,svgOrigin:'0 32'},
            {y:0,scaleY:1,opacity:1,duration:.45,stagger:{amount:.32},ease:'power2.out',clearProps:'transform,opacity'},.32)
          .fromTo(q('.cg-slot-filled'),{scaleX:0,transformOrigin:'0% 50%'},{scaleX:1,duration:.75,ease:'power3.inOut',clearProps:'transform'},.32)
          .fromTo(q('.cg-participation,.cg-entry'),{y:8,opacity:0},{y:0,opacity:1,duration:.5,stagger:.06,clearProps:'transform,opacity'},.4);
        // A small cascade, never a delay tied to scrolling distance.
        tl.delay(index*.07);
        sequences.set(card,tl);
      });
    },section);
    observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting) {
          sequences.get(entry.target)?.play();
          observer.unobserve(entry.target);
        }
      });
    },{threshold:.08,rootMargin:'0px 0px -4% 0px'});
    sequences.forEach((timeline,target)=>{
      observer.observe(target);
      // Keyboard users should never focus a concealed action.
      target.addEventListener('focusin',()=>timeline.progress(1),{once:true,signal:focusAbort.signal});
    });
  }
  section.addEventListener('matchesrendered',build);
  if(motion)new MutationObserver(build).observe(motion,{attributes:true,attributeFilter:['aria-pressed']});
  reduced.addEventListener('change',build);
  build();
})();
