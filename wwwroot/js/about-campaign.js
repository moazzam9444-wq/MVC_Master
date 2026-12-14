/* About-page presentation only; existing services and assistant own their actions. */
(()=>{'use strict';const page=document.querySelector('.ab-main');if(!page)return;
 function localize(){const ar=document.documentElement.lang.startsWith('ar');page.querySelectorAll('[data-ab-en]').forEach(node=>{const text=ar?node.dataset.abAr:node.dataset.abEn;if(text&&node.textContent!==text)node.textContent=text});page.querySelectorAll('[data-ab-alt-en]').forEach(img=>img.alt=ar?img.dataset.abAltAr:img.dataset.abAltEn);const skip=document.querySelector('.ab-page>.skip-link');if(skip)skip.textContent=ar?skip.dataset.abAr:skip.dataset.abEn}
 localize();new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 page.querySelector('[data-about-assistant]')?.addEventListener('click',()=>{if(window.KicksAssistant?.open)window.KicksAssistant.open();else document.querySelector('.ka-launch')?.click()});

 const modes=page.querySelector('.story-modes');
 if(modes){
   const buttons=[...modes.querySelectorAll('button')];
   function select(button){
     for(const item of buttons){
       const active=item===button;
       item.setAttribute('aria-pressed',String(active));
       document.getElementById(item.getAttribute('aria-controls')).hidden=!active;
     }
   }
   buttons.forEach(button=>button.addEventListener('click',()=>select(button)));
   select(buttons[0]);
   modes.hidden=false;
 }

 // A short entrance and one-time scroll reveals. No scroll hijacking or animation loops.
 const reduced=matchMedia('(prefers-reduced-motion:reduce)'),active=new Set(),animations=new WeakMap();let observer;
 function reveal(node,delay=0){
  if(reduced.matches||!node.animate||node.contains(document.activeElement))return;
  const animation=node.animate([{opacity:.78,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:540,delay,easing:'cubic-bezier(.22,1,.36,1)'});
  active.add(animation);animations.set(node,animation);animation.finished.catch(()=>{}).finally(()=>{active.delete(animation);animations.delete(node)});
 }
 function start(){
  if(reduced.matches)return;
  page.querySelectorAll('[data-ab-enter]').forEach((node,index)=>reveal(node,index*90));
  if(!('IntersectionObserver'in window))return;
  observer=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;observer.unobserve(entry.target);reveal(entry.target)}},{threshold:.12});
  page.querySelectorAll('[data-ab-reveal]').forEach(node=>observer.observe(node));
 }
 const stop=()=>{observer?.disconnect();active.forEach(animation=>animation.cancel());active.clear()};
 reduced.addEventListener('change',event=>{stop();if(!event.matches)start()});
 page.addEventListener('focusin',event=>{const node=event.target.closest('[data-ab-enter],[data-ab-reveal]');if(node)animations.get(node)?.cancel()});
 addEventListener('pagehide',stop,{once:true});start();
})();
