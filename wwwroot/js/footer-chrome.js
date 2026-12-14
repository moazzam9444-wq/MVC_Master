import {makeTear,morphYs,sheetD,flapPoly,polyD} from './footer-tear.js';
const footer=document.querySelector('#kicks-site-footer'),box=footer?.querySelector('[data-footer-tear]');
if(box){
 const svg=box.querySelector('.tear-art'),home=box.querySelector('[data-ball-home]'),ball=home.querySelector('[data-footer-ball]'),image=ball.querySelector('img'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
 let tear=makeTear(12),ys=[...tear.ys],paperFrame=0,ballFrame=0,returnAnimation,drag=null,floating=false,x=0,y=0,vx=0,vy=0,angle=0,lastTap=0,lastTime=0,disposed=false;
 const size=()=>ball.offsetWidth||72;
 const bounds=()=>({w:document.documentElement.clientWidth,h:innerHeight});
 const clamp=(v,min,max)=>Math.max(min,Math.min(Math.max(min,max),v));
 function draw(){ball.style.transform='translate3d('+x+'px,'+y+'px,0)';image.style.transform='rotate('+angle+'deg)';}
 function stopBall(){cancelAnimationFrame(ballFrame);ballFrame=0;vx=vy=0;}
 function paint(values){ys=values;svg.querySelector('[data-rim]').setAttribute('d',sheetD(ys,1200,160));svg.querySelector('[data-sheet]').setAttribute('d',sheetD(ys,1200,160,tear.rim));svg.querySelectorAll('[data-flap]').forEach((p,i)=>p.setAttribute('d',polyD(flapPoly(ys,tear.flaps[i],1200,160,1))));}
 function paper(){if(reduced.matches){paint(tear.ys);return;}const start=performance.now(),from=[...ys];const tick=now=>{let t=Math.min(1,(now-start)/650);paint(morphYs(from,tear,t));if(t<1)paperFrame=requestAnimationFrame(tick);};paperFrame=requestAnimationFrame(tick);}
 function detach(){if(floating)return;const r=ball.getBoundingClientRect();x=r.left;y=r.top;document.body.append(ball);ball.classList.add('is-floating');floating=true;draw();}
 function dock(){home.append(ball);ball.classList.remove('is-floating','is-dragging');ball.style.removeProperty('transform');image.style.removeProperty('transform');floating=false;angle=0;drag=null;}
 function reset(){
   stopBall();drag=null;returnAnimation?.cancel();returnAnimation=null;
   if(!floating)return;
   const r=home.getBoundingClientRect(),{w,h}=bounds();
   if(reduced.matches||r.bottom<0||r.top>h||r.right<0||r.left>w){dock();return;}
   const toX=r.left+(r.width-size())/2,toY=r.top;
   const animation=ball.animate([{transform:'translate3d('+x+'px,'+y+'px,0)'},{transform:'translate3d('+toX+'px,'+toY+'px,0)'}],{duration:500,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
   returnAnimation=animation;
   animation.finished.then(()=>{if(returnAnimation===animation){dock();animation.cancel();returnAnimation=null;}}).catch(()=>{});
 }
 function fly(){
   if(reduced.matches)return;
   let last=performance.now();
   const tick=now=>{
     if(disposed||document.hidden||drag)return;
     const dt=Math.min(.025,(now-last)/1000);last=now;
     const {w,h}=bounds(),s=size(),floor=Math.max(0,h-s-4);
     vy+=1250*dt;vx*=Math.exp(-.28*dt);x+=vx*dt;y+=vy*dt;angle+=vx*dt/s*110;
     if(x<0){x=0;vx=Math.abs(vx)*.7;}
     if(x>w-s){x=Math.max(0,w-s);vx=-Math.abs(vx)*.7;}
     if(y<0){y=0;vy=Math.abs(vy)*.65;}
     if(y>floor){y=floor;vy=-Math.abs(vy)*.57;vx*=.84;if(Math.abs(vy)<38)vy=0;}
     draw();
     if(y>=floor-.5&&Math.abs(vx)<9&&Math.abs(vy)<9){ballFrame=0;return;}
     ballFrame=requestAnimationFrame(tick);
   };ballFrame=requestAnimationFrame(tick);
 }
 ball.addEventListener('pointerdown',e=>{
   if(e.button!==0||returnAnimation)return;
   e.preventDefault();stopBall();detach();
   drag={id:e.pointerId,ox:e.clientX-x,oy:e.clientY-y,sx:e.clientX,sy:e.clientY,px:e.clientX,py:e.clientY,time:performance.now(),moved:false};
   ball.setPointerCapture(e.pointerId);ball.classList.add('is-dragging');
 });
 ball.addEventListener('pointermove',e=>{
   if(!drag||e.pointerId!==drag.id)return;
   const now=performance.now(),dt=Math.max(.008,(now-drag.time)/1000),{w,h}=bounds(),s=size();
   drag.moved ||= Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>5;
   vx=vx*.3+clamp((e.clientX-drag.px)/dt,-2200,2200)*.7;
   vy=vy*.3+clamp((e.clientY-drag.py)/dt,-2200,2200)*.7;
   const next=clamp(e.clientX-drag.ox,0,w-s);angle+=(next-x)/s*100;
   x=next;y=clamp(e.clientY-drag.oy,0,h-s);
   drag.px=e.clientX;drag.py=e.clientY;drag.time=now;draw();
 });
 function release(e,cancel=false){
   if(!drag||e.pointerId!==drag.id)return;
   const moved=drag.moved,stale=performance.now()-drag.time>100;
   drag=null;ball.classList.remove('is-dragging');
   if(ball.hasPointerCapture(e.pointerId))ball.releasePointerCapture(e.pointerId);
   if(cancel||stale)vx=vy=0;
   const now=performance.now();
   if(!moved&&!cancel&&now-lastTap<330){lastTap=0;reset();return;}
   lastTap=moved?0:now;
   fly();
 }
 ball.addEventListener('pointerup',e=>release(e));
 ball.addEventListener('pointercancel',e=>release(e,true));
 ball.addEventListener('lostpointercapture',e=>{if(drag)release(e,true);});
 ball.addEventListener('dblclick',e=>{e.preventDefault();reset();});
 ball.addEventListener('keydown',e=>{
   if(['Enter',' ','Escape','Home'].includes(e.key)){e.preventDefault();reset();return;}
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();stopBall();detach();const {w,h}=bounds(),s=size();
   x=clamp(x+(e.key==='ArrowRight'?24:e.key==='ArrowLeft'?-24:0),0,w-s);
   y=clamp(y+(e.key==='ArrowDown'?24:e.key==='ArrowUp'?-24:0),0,h-s);draw();
 });
 function translate(){const ar=document.documentElement.lang.startsWith('ar');footer.querySelectorAll('[data-shell-en]').forEach(n=>{const t=ar?n.dataset.shellAr:n.dataset.shellEn;if(t&&n.textContent!==t)n.textContent=t;});const text=ar?'اسحب الكرة وارميها. اضغط مرتين أو Enter لإرجاعها.':'Drag and throw the ball. Double-click or press Enter to return it.';ball.setAttribute('aria-label',text);ball.title=text;}
 const locale=new MutationObserver(translate);locale.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){paper();observer.disconnect();}},{threshold:.2});
 paint(ys);translate();observer.observe(svg);
 footer.querySelector('[data-close-year]').textContent=new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Amman'}).format(new Date());
 footer.querySelector('[data-footer-top]').addEventListener('click',e=>{e.preventDefault();scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});});
 addEventListener('resize',()=>{if(!floating)return;stopBall();const {w,h}=bounds(),s=size();x=clamp(x,0,w-s);y=clamp(y,0,h-s);draw();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopBall();cancelAnimationFrame(paperFrame);paint(tear.ys);}});
 reduced.addEventListener('change',()=>{stopBall();if(reduced.matches){cancelAnimationFrame(paperFrame);paint(tear.ys);}});
 addEventListener('pagehide',e=>{stopBall();cancelAnimationFrame(paperFrame);returnAnimation?.cancel();dock();if(!e.persisted){disposed=true;locale.disconnect();observer.disconnect();}});
}
