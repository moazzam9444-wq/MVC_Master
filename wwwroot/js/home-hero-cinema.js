/* Preserve the KICKS campaign composition; one coordinated, bounded motion owner. */
(()=>{'use strict';
const hero=document.querySelector('.kx-cinema'),gsap=window.gsap;if(!hero)return;
if(!gsap)return;
// Shader-inspired pitch mist: broad, feathered light, no stroked paths or particles.
function createFlow(canvas){
 const ctx=canvas.getContext('2d',{alpha:true}),state={phase:0,strength:.85,pointer:0};let w=0,h=0;
 function resize(){const box=canvas.getBoundingClientRect();w=canvas.width=Math.min(900,Math.round(box.width*.6));h=canvas.height=Math.min(600,Math.round(box.height*.6));}
 function draw(){if(!ctx||!w||!h)return;ctx.clearRect(0,0,w,h);const mobile=hero.clientWidth<=700,center=h*(mobile?.52:.78),phase=state.phase;
  ctx.globalCompositeOperation='lighter';
  // Reflected pitch light joins the feathered mist bands.
  ctx.save();ctx.translate(w*.43,center);ctx.scale(1,h/w*.38);
  const wash=ctx.createRadialGradient(0,0,0,0,0,w*.6);
  wash.addColorStop(0,'rgba(182,255,72,'+state.strength*.1+')');wash.addColorStop(1,'rgba(182,255,72,0)');
  ctx.fillStyle=wash;ctx.fillRect(-w*.6,-w*.6,w*1.2,w*1.2);ctx.restore();
  ctx.filter='blur('+Math.max(3,h*.014)+'px)';
  for(let band=0;band<4;band++){
   const thick=h*(.023+band*.01),base=center+(band-1.5)*h*.018;
   const gradient=ctx.createLinearGradient(0,base-h*.13,0,base+h*.16);
   gradient.addColorStop(0,'rgba(182,255,72,0)');gradient.addColorStop(.5,'rgba(145,215,62,'+(.08-band*.012)*state.strength+')');gradient.addColorStop(1,'rgba(182,255,72,0)');
   const y=(x,edge)=>base+Math.sin(x/w*5-phase+band*.7)*h*.036+Math.sin(x/w*9+phase*.45+band)*h*.012+edge*thick+state.pointer*h*.006;
   ctx.fillStyle=gradient;ctx.beginPath();for(let x=-20;x<=w+20;x+=12)ctx.lineTo(x,y(x,-1));for(let x=w+20;x>=-20;x-=12)ctx.lineTo(x,y(x,1));ctx.closePath();ctx.fill();
  }
  ctx.filter='none';ctx.globalCompositeOperation='source-over';
 }
 resize();return{state,draw,resize};
}
const media=gsap.matchMedia();
media.add({motion:'(prefers-reduced-motion: no-preference)',fine:'(hover:hover) and (pointer:fine)'},context=>{
 if(!context.conditions.motion){hero.dataset.cinemaReady='static';return()=>delete hero.dataset.cinemaReady;}
 const find=q=>hero.querySelector(q),ball=find('.kx-cinema-ball');
 let entered=false,inView=true,frame=0,last=0,phase=0,paints=0,disposed=false;
 hero.dataset.cinemaMotion='active';
 const opening=gsap.timeline({id:'kicks-cinema-entrance',defaults:{ease:'power3.out'},onComplete(){entered=true;hero.dataset.cinemaReady='true';sync();}});
 opening.addLabel('stadium',0)
 .from(find('.kx-cinema-stadium img'),{scale:1.045,opacity:.5,duration:1.55},'stadium')
 .from(find('.kx-cinema-light'),{opacity:0,duration:1.8,ease:'sine.out'},'stadium')
 .from(find('.kx-cinema-word--back'),{clipPath:'inset(100% 0 0 0)',y:28,duration:.95,clearProps:'clipPath,transform'},.05)
 .from(find('.kx-cinema-eyebrow'),{opacity:.4,y:8,duration:.65},.1)
 .from(find('.kx-cinema-player'),{opacity:0,x:20,y:10,scale:1.02,duration:1.1},.12)
 .from(find('.kx-cinema-player-shadow'),{opacity:0,scaleX:.8,duration:1},.2)
 .from(ball,{x:()=>-Math.min(85,hero.clientWidth*.12),y:88,scale:.84,rotation:-6,opacity:.35,duration:1.3,ease:'power3.out'},.16)
 .from(find('.kx-cinema-word--front'),{clipPath:'inset(100% 0 0 0)',y:30,duration:.95,clearProps:'clipPath,transform'},.33)
 .from(find('.kx-cinema-energy'),{opacity:0,duration:1.2},.12)
 .from(find('.kx-cinema-copy'),{y:8,opacity:.7,duration:.65},.55)
 .from(hero.querySelectorAll('.kx-cinema-actions .btn'),{y:8,opacity:.8,duration:.5,stagger:.06,clearProps:'transform,opacity'},.65)
 .from(hero.querySelectorAll('#homeCities,.kx-cinema-discover,.kx-cinema-note'),{opacity:.6,y:5,duration:.5,stagger:.04},.75);
 const canvas=document.createElement('canvas');canvas.className='kx-cinema-flow';canvas.setAttribute('aria-hidden','true');find('.kx-cinema-stage').insertBefore(canvas,find('.kx-cinema-player'));
 opening.from(canvas,{opacity:0,duration:1.35,ease:'sine.out'},.35);
 const flow=createFlow(canvas);flow.state.strength=.95;const supported=!!canvas.getContext('2d');
 function resize(){flow.resize();flow.draw();}
 function paint(now){frame=0;if(disposed||!inView||document.hidden||!entered)return;
  if(now-last>=1000/24){phase+=Math.min((now-last)/1000,.06)*.4;last=now;flow.state.phase=phase;flow.draw();paints++;}frame=requestAnimationFrame(paint);
 }
 function sync(){if(disposed)return;const active=inView&&!document.hidden;
  if(!entered)opening.paused(!active);
  if(active&&entered&&supported&&!frame){last=performance.now();frame=requestAnimationFrame(paint);}
  if(!active&&frame){cancelAnimationFrame(frame);frame=0;}hero.dataset.cinemaAmbient=active&&entered&&supported?'running':'paused';
 }
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(hero);resize();
 const observer=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(!inView&&!entered)opening.progress(1);sync();},{threshold:0});observer.observe(hero);
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;opening.pause();}
 const finish=()=>{if(!entered)opening.progress(1);};hero.addEventListener('focusin',finish);
 document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',stop);window.addEventListener('pageshow',sync);
 const listeners=[];function listen(node,name,handler){node.addEventListener(name,handler,{passive:true});listeners.push(()=>node.removeEventListener(name,handler));}
 if(context.conditions.fine){
  const moves=[[find('.kx-cinema-player img'),6,4],[find('.kx-cinema-stadium img'),-4,-3],[find('.kx-cinema-light'),10,6],[find('.kx-cinema-word--back'),-6,-3],[find('.kx-cinema-word--front'),3,2]].map(([node,x,y])=>({x:gsap.quickTo(node,'x',{duration:.85,ease:'power2.out'}),y:gsap.quickTo(node,'y',{duration:.85,ease:'power2.out'}),dx:x,dy:y}));
  listen(hero,'pointermove',event=>{if(!entered||!inView)return;const box=hero.getBoundingClientRect(),x=(event.clientX-box.left)/box.width-.5,y=(event.clientY-box.top)/box.height-.5;flow.state.pointer=x;moves.forEach(m=>{m.x(x*m.dx);m.y(y*m.dy);});});
  listen(hero,'pointerleave',()=>{flow.state.pointer=0;moves.forEach(m=>{m.x(0);m.y(0);});});
  hero.querySelectorAll('.kx-cinema-actions .btn').forEach(button=>{listen(button,'pointermove',event=>{const r=button.getBoundingClientRect();button.style.setProperty('--spot-x',(event.clientX-r.left)+'px');button.style.setProperty('--spot-y',(event.clientY-r.top)+'px');});listeners.push(()=>{button.style.removeProperty('--spot-x');button.style.removeProperty('--spot-y');});});
 }
 window.KicksCinema={get paints(){return paints;},get active(){return !!frame;},get entered(){return entered;}};
 return()=>{disposed=true;stop();observer.disconnect();resizeObserver.disconnect();canvas.remove();listeners.forEach(remove=>remove());hero.removeEventListener('focusin',finish);document.removeEventListener('visibilitychange',sync);window.removeEventListener('pagehide',stop);window.removeEventListener('pageshow',sync);delete hero.dataset.cinemaMotion;delete hero.dataset.cinemaReady;delete hero.dataset.cinemaAmbient;delete window.KicksCinema;};
});
})();
