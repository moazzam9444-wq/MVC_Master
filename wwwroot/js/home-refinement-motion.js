/* Homepage motion and interactions only. Existing API renderers and shared navigation stay authoritative. */
(()=>{'use strict';const root=document.querySelector('body.hp-home');if(!root)return;
 if(!window.gsap)return;const engine=window.gsap;if(window.ScrollTrigger)engine.registerPlugin(ScrollTrigger);const media=engine.matchMedia();
 media.add('(prefers-reduced-motion:no-preference)',()=>{
  const seen=new WeakSet(),active=new Map();let frame=0;
  const selector='.hp-section-head,.section-head,.ed-teams-heading:not(.club-heading),.kickoff-card,.pitch-editorial,.game-row:not(.game-ticket),.team-profile-card:not(.club-card),.p82-challenge:not(.challenge-arena),.tour-copy,.home-competition-panel,.faq-intro,.faq-list';
  const observer=new IntersectionObserver(entries=>{for(const{target,isIntersecting}of entries){if(!isIntersecting||!target.isConnected)continue;observer.unobserve(target);if(target.contains(document.activeElement))continue;
   const photo=target.matches('.hp-about-photo'),siblings=[...target.parentElement.children],delay=target.matches('.pitch-editorial,.game-row,.team-profile-card')?(siblings.indexOf(target)%3)*.055:0;
   const tween=engine.from(target,{y:photo?12:18,opacity:.25,duration:photo?.85:.6,delay,ease:'power3.out',clearProps:'transform,opacity',onComplete:()=>active.delete(target)});active.set(target,tween);
  }},{threshold:.08});
  function scan(){frame=0;root.querySelectorAll(selector).forEach(node=>{if(!seen.has(node)){seen.add(node);observer.observe(node)}});}
  const changes=new MutationObserver(()=>{if(!frame)frame=requestAnimationFrame(scan)});changes.observe(root.querySelector('main'),{childList:true,subtree:true});scan();
  const focus=e=>{for(const[target,tween]of active)if(target.contains(e.target))tween.progress(1)};root.addEventListener('focusin',focus);
  const pointer=event=>{if(!matchMedia('(hover:hover) and (pointer:fine)').matches)return;const card=event.target.closest('#home-fields-grid .pitch-editorial');if(!card)return;const box=card.getBoundingClientRect();card.style.setProperty('--hp-x',(event.clientX-box.left)+'px');card.style.setProperty('--hp-y',(event.clientY-box.top)+'px');};root.addEventListener('pointermove',pointer,{passive:true});
  return()=>{observer.disconnect();changes.disconnect();root.removeEventListener('focusin',focus);root.removeEventListener('pointermove',pointer);if(frame)cancelAnimationFrame(frame);for(const[target,tween]of active){tween.kill();engine.set(target,{clearProps:'transform,opacity'})}};
 });
})();
