/* One Open Games motion owner: bounded scroll reveals, true capacity, compositor spotlight. */
(()=>{'use strict';const section=document.querySelector('#games.games-tickets'),grid=section?.querySelector('#home-open-games-grid'),engine=window.gsap;if(!grid||!engine)return;
 engine.matchMedia().add({motion:'(prefers-reduced-motion:no-preference)',fine:'(hover:hover) and (pointer:fine)'},context=>{
  if(!context.conditions.motion){section.dataset.ticketMotion='reduced';return()=>delete section.dataset.ticketMotion;}
  const cards=new Map();let scanFrame=0,pointerFrame=0,point=null;
  section.dataset.ticketMotion='active';
  function reveal(targets){context.add(()=>{
   const timeline=engine.timeline({defaults:{ease:'power3.out'},onComplete:()=>targets.forEach(card=>card.dataset.ticketReady='true')});
   timeline.from(targets,{y:22,opacity:.2,duration:.75,stagger:.11,clearProps:'transform,opacity'},0);
   targets.forEach((card,index)=>{const fill=card.querySelector('.game-meter-fill'),progress=card.querySelector('progress');if(fill&&progress)timeline.fromTo(fill,{scaleX:0},{scaleX:Math.min(1,progress.value/progress.max),duration:.95,ease:'power2.out'},.2+index*.11);timeline.from(card.querySelector('.game-action-arrow'),{x:-5,opacity:.35,duration:.5,clearProps:'transform,opacity'},.35+index*.11);cards.get(card).timeline=timeline;});
  });}
  const visible=new IntersectionObserver(entries=>{const batch=entries.filter(e=>e.isIntersecting&&e.target.isConnected).map(e=>e.target);batch.forEach(card=>visible.unobserve(card));if(batch.length)reveal(batch);},{threshold:.1});
  function move(){pointerFrame=0;if(!point)return;const{card,x,y}=point;if(!card.isConnected)return;const r=card.getBoundingClientRect(),state=cards.get(card);state?.x?.(x-r.left);state?.y?.(y-r.top);}
  function scan(){scanFrame=0;for(const[card,state]of cards)if(!card.isConnected){visible.unobserve(card);state.dispose();cards.delete(card);}
   grid.querySelectorAll('.game-ticket').forEach(card=>{if(cards.has(card))return;const state={dispose(){card.removeEventListener('pointermove',pointer);card.removeEventListener('focusin',finish);state.x?.tween.kill();state.y?.tween.kill();}};
    const pointer=event=>{point={card,x:event.clientX,y:event.clientY};if(!pointerFrame)pointerFrame=requestAnimationFrame(move)};
    const finish=()=>state.timeline?.progress(1);
    if(context.conditions.fine){const glow=card.querySelector('.game-ticket-glow');context.add(()=>{state.x=engine.quickTo(glow,'x',{duration:.4,ease:'power3.out'});state.y=engine.quickTo(glow,'y',{duration:.4,ease:'power3.out'});});card.addEventListener('pointermove',pointer,{passive:true});}
    card.addEventListener('focusin',finish);cards.set(card,state);visible.observe(card);
   });}
  const changes=new MutationObserver(()=>{if(!scanFrame)scanFrame=requestAnimationFrame(scan)});changes.observe(grid,{childList:true});scan();
  return()=>{visible.disconnect();changes.disconnect();if(scanFrame)cancelAnimationFrame(scanFrame);if(pointerFrame)cancelAnimationFrame(pointerFrame);for(const[card,state]of cards){state.dispose();delete card.dataset.ticketReady;}delete section.dataset.ticketMotion;};
 });
})();
