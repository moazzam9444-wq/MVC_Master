/* Localized closing copy and finite, non-blocking brand choreography. */
(() => {
 'use strict';
 const close=document.querySelector('.campaign-close'),footer=document.querySelector('.campaign-footer');if(!close||!footer)return;
 const root=document.documentElement,preference=matchMedia('(prefers-reduced-motion: reduce)'),motion=document.querySelector('#motion');
 const seen=new Set(),running=new Set();let observer,disposed=false;
 const text={
  en:{prelude:'Football. Connected.',place:'Made for the game. In Jordan.',line1:'THIS IS',line2:'YOUR GAME.',invitation:'Your people. Your next kick-off. Find a pitch for your squad or a game to make your own.',pitch:'Find your pitch',game:'Join an open game',signoff:'Book. Play. Connect.',brand_copy:'Keep the game going.',contact_action:'Talk to KICKS',play:'Play',compete:'Compete',fields:'Fields',open_games:'Open games',teams:'Teams',challenges:'Challenges',tournaments:'Tournaments',about:'About KICKS',contact:'Contact',login:'Log in',register:'Create account',credits:'Photo credits',top:'Back to top',footer:'KICKS footer',home:'KICKS home'},
  ar:{prelude:'كرة القدم بتجمعنا.',place:'للعبة اللي بنحبها. بالأردن.',line1:'هاي لعبتك.',line2:'خلّيها تحسب.',invitation:'ناسك. ومباراتك الجايّة. لاقِ ملعب لشلتك، أو مباراة تنضم إلها وتلعب لعبتك.',pitch:'لاقِ ملعبك',game:'انضم لمباراة مفتوحة',signoff:'احجز. العب. تواصل.',brand_copy:'خلّي اللعب مكمّل.',contact_action:'احكي مع كيكس',play:'العب',compete:'نافس',fields:'الملاعب',open_games:'المباريات المفتوحة',teams:'الفرق',challenges:'التحديات',tournaments:'البطولات',about:'عن كيكس',contact:'تواصل معنا',login:'تسجيل الدخول',register:'إنشاء حساب',credits:'حقوق الصور',top:'إلى الأعلى',footer:'روابط كيكس',home:'الرئيسية — كيكس'}
 };
 const still=()=>preference.matches||motion?.getAttribute('aria-pressed')==='true';
 function cancel(){running.forEach(animation=>animation.cancel());running.clear();}
 function animate(target,frames,options){if(still()||!target?.animate)return;const animation=target.animate(frames,options);running.add(animation);animation.finished.then(()=>running.delete(animation),()=>running.delete(animation));}
 function translate(){
  cancel();const words=text[root.lang==='ar'?'ar':'en'];
  for(const container of [close,footer])container.querySelectorAll('[data-close]').forEach(node=>{node.textContent=words[node.dataset.close]||'';});
  close.querySelector('h2').setAttribute('aria-label',words.line1+' '+words.line2);
  footer.setAttribute('aria-label',words.footer);footer.querySelectorAll('[data-close-nav]').forEach(nav=>nav.setAttribute('aria-label',words[nav.dataset.closeNav]));
  footer.querySelectorAll('.close-small-brand,.close-wordmark').forEach(link=>link.setAttribute('aria-label',words.home));
 }
 function state(){for(const container of [close,footer])container.dataset.still=String(still());if(still())cancel();}
 function enter(key){
  if(disposed||seen.has(key))return;seen.add(key);if(still())return;
  const easing='cubic-bezier(.16,1,.3,1)';
  if(key==='statement'){
   // A short diagonal handoff gives way to two masked lines; essential actions stay still.
   animate(close.querySelector('.close-seam i'),[{clipPath:'polygon(0 0,100% 0,100% 100%,0 100%)'},{clipPath:'polygon(0 0,100% 0,100% 12%,0 100%)'}],{duration:850,easing});
   close.querySelectorAll('.close-title-line').forEach((line,index)=>animate(line,[{transform:'translateY(110%)'},{transform:'translateY(0)'}],{duration:900,delay:90+index*110,easing}));
  }else{
   // Individual brand letters settle into one word, contained inside the signature area.
   footer.querySelectorAll('.close-brand-word>span').forEach((letter,index)=>animate(letter,[{transform:'translateY(110%)'},{transform:'translateY(0)'}],{duration:950,delay:index*55,easing}));
   animate(footer.querySelector('.close-brand-slash'),[{clipPath:'polygon(66% 100%,100% 100%,34% 100%,0 100%)'},{clipPath:'polygon(66% 0,100% 0,34% 100%,0 100%)'}],{duration:820,delay:60,easing});
  }
 }
 if(window.IntersectionObserver){observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(!entry.isIntersecting)return;observer.unobserve(entry.target);enter(entry.target===close?'statement':'signature');});},{threshold:.12});observer.observe(close);observer.observe(footer.querySelector('.close-wordmark'));}
 const languageObserver=new MutationObserver(translate);languageObserver.observe(root,{attributes:true,attributeFilter:['lang']});
 const motionObserver=new MutationObserver(state);if(motion)motionObserver.observe(motion,{attributes:true,attributeFilter:['aria-pressed']});
 preference.addEventListener('change',state);
 close.addEventListener('focusin',()=>{seen.add('statement');cancel();});footer.addEventListener('focusin',()=>{seen.add('signature');cancel();});
 footer.querySelector('[data-close-year]').textContent=new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Amman'}).format(new Date());
 window.addEventListener('pagehide',event=>{cancel();if(event.persisted)return;disposed=true;observer?.disconnect();languageObserver.disconnect();motionObserver.disconnect();preference.removeEventListener('change',state);});
 translate();state();
})();
