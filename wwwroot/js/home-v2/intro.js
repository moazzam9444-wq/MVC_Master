/* One finite intro timeline; visible content is the default and every exit unlocks scrolling. */
(() => {
 'use strict';
 const body=document.body,config=window.KicksHomeConfig,motion=window.KicksHomeMotion;
 if(!body.classList.contains('kx-home')||!config||!motion)return;
 const hero=document.querySelector('.hero'),image=hero?.querySelector('.hero-media img'),nav=document.querySelector('#site-header');
 if(!hero||!image)return;
 const reduced=motion.reduced;
 if(config.enabled===false){
  body.dataset.homeMotion='ready';
  if(!motion.reduced.matches&&window.gsap)gsap.fromTo(hero.querySelector('.hero-foot'),{y:6},{y:0,duration:.6,ease:'power2.out',clearProps:'transform'});
  addEventListener('scroll',()=>motion.start(),{once:true,passive:true});
  dispatchEvent(new CustomEvent('kicks:home-intro-ended'));
  return;
 }

 let timeline,overlay,ring,skip,finished=false,safety,ambient,split;
 const marks=config.marks;
 const selectors='.hero-sub,.hero-actions,.hero-row .btn,.search,.hero-rail';
 const followers=[...new Set(hero.querySelectorAll(selectors))].filter(el=>!el.parentElement.closest('.hero-actions'));
 const title=hero.querySelector('#homeTitle');
 const desktop=matchMedia('(hover:hover) and (pointer:fine)');
 function pointer(e){
  if(reduced.matches||!finished||!desktop.matches)return;
  const box=hero.getBoundingClientRect(),x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
  gsap.to(hero,{ '--spot-x':x*100+'%','--spot-y':y*100+'%','--spot-opacity':1,duration:.35});
  gsap.to(hero.querySelector('.hero-media'),{x:(x-.5)*8,y:(y-.5)*8,duration:.8});
 }
 function ambientStart(){
  if(reduced.matches||!window.gsap)return;
  ambient=gsap.to(image,{scale:1.045,duration:config.ambientDuration,yoyo:true,repeat:-1,ease:'sine.inOut'});
  hero.addEventListener('pointermove',pointer);
  hero.addEventListener('pointerleave',()=>gsap.to(hero,{'--spot-opacity':0,duration:.4}));
 }
 function finish(){
  if(finished)return;finished=true;
  clearTimeout(safety);timeline?.kill();split?.revert();
  const restoreFocus=document.activeElement===skip;
  overlay?.remove();ring?.remove();skip?.remove();
  if(restoreFocus){title.setAttribute('tabindex','-1');title.focus({preventScroll:true});}
  body.classList.remove('home-intro-lock');
  if(window.gsap)gsap.set([image,nav,title,...followers,...hero.querySelectorAll('.hero-line>span')].filter(Boolean),{clearProps:'transform,opacity,visibility,clipPath'});
  title?.style.setProperty('--underline','1');
  body.dataset.homeMotion=reduced.matches?'reduced':'ready';
  motion.start();ambientStart();
  document.removeEventListener('keydown',escape);
  dispatchEvent(new CustomEvent('kicks:home-intro-ended'));
 }
 function escape(e){if(e.key==='Escape')finish();}
 function circleHole(radius) {
  const points=['0% 0%','100% 0%','100% 100%','0% 100%','0% 0%'];
  for(let i=0;i<=64;i++){
   const angle=i/64*Math.PI*2;
   points.push((50+Math.cos(angle)*radius)+'% '+(64+Math.sin(angle)*radius*innerWidth/innerHeight)+'%');
  }
  return 'polygon(evenodd,'+points.join(',')+')';
 }
 function start(){
  if(!window.gsap){finish();return;}
  if(reduced.matches){gsap.fromTo(hero,{opacity:.7},{opacity:1,duration:.3,clearProps:'opacity'});finish();return;}
  let returning=false;
  try{returning=config.rememberSession&&sessionStorage.getItem(config.sessionKey)==='1';sessionStorage.setItem(config.sessionKey,'1');}catch{}
  overlay=document.createElement('div');overlay.className='home-intro';overlay.setAttribute('aria-hidden','true');
  for(let i=0;i<3;i++){
   const panel=document.createElement('div');panel.className='intro-panel';
   const count=document.createElement('span');count.className='intro-counter';count.textContent='0'+(i+1)+' / 03';
   const word=document.createElement('p');word.className='intro-word';word.textContent=config.words[i]||'';
   panel.append(count,word);
   if(i===2)panel.insertAdjacentHTML('afterbegin','<svg class="intro-pitch" viewBox="0 0 800 500" fill="none" stroke="currentColor" stroke-width="2"><rect x="20" y="20" width="760" height="460"/><path d="M400 20v460M20 140h130v220H20m760-220H650v220h130"/><circle cx="400" cy="250" r="75"/></svg>');
   overlay.append(panel);
  }
  overlay.insertAdjacentHTML('beforeend','<div class="intro-trail"></div><div class="intro-ball"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2"><circle cx="32" cy="32" r="30"/><path d="m32 16 15 11-6 19H23l-6-19 15-11Zm0-14v14M4 23l13 4m-4 30 10-11m28 11-10-11m19-23-13 4"/></svg></div><div class="intro-progress"></div>');
  skip=document.createElement('button');skip.className='intro-skip';skip.textContent='Skip intro';skip.onclick=finish;
  ring=document.createElementNS('http://www.w3.org/2000/svg','svg');ring.setAttribute('class','intro-ring');ring.setAttribute('viewBox','0 0 100 100');ring.setAttribute('aria-hidden','true');ring.innerHTML='<circle cx="50" cy="50" r="49"/>';
  body.append(overlay,ring,skip);body.classList.add('home-intro-lock');overlay.classList.add('running');
  safety=setTimeout(finish,4600);document.addEventListener('keydown',escape);
  const panels=overlay.querySelectorAll('.intro-panel'),words=overlay.querySelectorAll('.intro-word'),ball=overlay.querySelector('.intro-ball'),trail=overlay.querySelector('.intro-trail'),progress=overlay.querySelector('.intro-progress');
  gsap.set(panels,{clipPath:'inset(0 100% 0 0)'});
  gsap.set([ball,trail,ring],{opacity:0});gsap.set(progress,{scaleX:0});
  let lines=hero.querySelectorAll('.hero-line>span');
  if(window.SplitText){split=SplitText.create(title,{type:'lines',mask:'lines',aria:'auto'});lines=split.lines;}
  function reveal(at,duration) {
   const hole={radius:0};
   timeline.to(hole,{radius:125,duration,ease:'power2.inOut',onUpdate:()=>overlay.style.clipPath=circleHole(hole.radius)},at);
   timeline.set([ball,trail],{opacity:0},at);
   timeline.fromTo(ring,{scale:0,opacity:1},{scale:Math.hypot(innerWidth,innerHeight)/40,opacity:0,duration,ease:'power2.inOut'},at);
   timeline.fromTo(image,{scale:1.15},{scale:1,duration,ease:'power2.out',immediateRender:false},at);
  }
  function entrance(at,quick){
   timeline.fromTo(lines,{yPercent:110,opacity:0},{yPercent:0,opacity:1,duration:quick?.25:.55,stagger:quick?.04:.1,ease:'power3.out'},at);
   timeline.fromTo(title,{'--underline':0},{'--underline':1,duration:quick?.2:.5},at+.1);
   timeline.fromTo(nav,{y:-35},{y:0,duration:quick?.3:.6,ease:'back.out(1.2)'},at+.1);
   timeline.fromTo(followers,{y:16,opacity:0},{y:0,opacity:1,duration:quick?.2:.4,stagger:quick?.02:.05},at+.15);
  }
  timeline=gsap.timeline({onComplete:finish});
  if(returning){
   timeline.to(panels[0],{clipPath:'inset(0 0% 0 0)',duration:.2},0);reveal(marks.quickReveal,.55);entrance(.25,true);
   timeline.to(progress,{scaleX:1,duration:config.quickDuration,ease:'none'},0);
  } else {
   marks.panels.forEach((at,i)=>{
    gsap.set(panels[i],{clipPath:i===1?'inset(100% 0 0 0)':i===2?'inset(0 0 0 100%)':'inset(0 100% 0 0)'});
    timeline.to(panels[i],{clipPath:'inset(0 0 0 0)',duration:config.panelDuration,ease:'expo.out'},at);
    timeline.fromTo(words[i],{scale:1.4,letterSpacing:10},{scale:1,letterSpacing:0,duration:.45,ease:'back.out(1.4)'},at+.08);
   });
   const pitch=overlay.querySelector('.intro-pitch');
   timeline.fromTo(pitch,{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:.6},1.3);
   timeline.set(progress,{backgroundColor:config.colors.lime},1.2);
   timeline.to(progress,{scaleX:1,duration:config.duration,ease:'none'},0);
   timeline.fromTo(ball,{x:-innerWidth*.6,rotation:-720,opacity:1},{x:0,rotation:0,opacity:1,duration:.8,ease:'power2.out'},marks.ball);
   timeline.fromTo(trail,{scaleX:0,opacity:1},{scaleX:1,opacity:1,duration:.8},marks.ball);
   timeline.to(ball,{y:-18,duration:.075,yoyo:true,repeat:1,ease:'power1.out'},marks.hop);
   reveal(marks.reveal,marks.revealDuration);entrance(marks.entrance,false);
   timeline.call(()=>{},null,config.duration);
   let frames=0,first;
   function sample(now){
    if(finished)return;
    if(first===undefined)first=now;
    if(++frames<config.fpsFrames)requestAnimationFrame(sample);
    else if((frames-1)*1000/(now-first)<config.minimumFPS){body.dataset.introQuality='quick';
     timeline.kill();
     gsap.set(panels,{clipPath:'inset(0 0 0 0)'});gsap.set([panels[1],panels[2]],{opacity:0});
     timeline=gsap.timeline({onComplete:finish});
     reveal(0,.55);entrance(0,true);
     timeline.to(progress,{scaleX:1,duration:config.quickDuration,ease:'none'},0);}
   }
   requestAnimationFrame(sample);
  }
 }
 // A runtime failure releases the page through the independent safety timer.
 async function begin(){
  if(!window.gsap&&!reduced.matches){
   try{await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/assets/floodlights/vendor/gsap.min.js';script.onload=resolve;script.onerror=reject;document.body.append(script);});}catch{finish();return;}
  }
  try{start();}catch{finish();}
 }
 begin();
 reduced.addEventListener('change',()=>{if(reduced.matches){finish();ambient?.kill();window.gsap?.set(image,{clearProps:'transform'});}});
 addEventListener('pagehide',()=>{finish();ambient?.kill();});
})();
