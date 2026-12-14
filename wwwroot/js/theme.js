/* Apply the existing saved preference synchronously before paint. */
(() => {
  'use strict';
  if(window.KicksTheme)return; // Multiple legacy asset bundles share one controller.
  const system=matchMedia('(prefers-color-scheme: dark)');
  let choice,toggle,applied,transition,reveal,requested,revision=0;
  try{choice=localStorage.getItem('kicks-theme');}catch{}
  if(!['light','dark'].includes(choice))choice=null;
  const theme=()=>choice||(system.matches?'dark':'light');
  function apply(){
    const value=theme(),changed=applied!==value;
    if(document.documentElement.dataset.theme!==value)document.documentElement.dataset.theme=value;
    document.documentElement.style.colorScheme=value;
    if(document.documentElement.dataset.bsTheme!==value)document.documentElement.dataset.bsTheme=value;
    applied=value;
    if(toggle){const ar=document.documentElement.lang.startsWith('ar');toggle.setAttribute('aria-label',ar?'الوضع الداكن':'Dark mode');toggle.title=ar?(value==='dark'?'التبديل إلى الوضع الفاتح':'التبديل إلى الوضع الداكن'):(value==='dark'?'Switch to light mode':'Switch to dark mode');toggle.setAttribute('aria-checked',String(value==='dark'));toggle.querySelector('.theme-label').textContent=ar?(value==='dark'?'داكن':'فاتح'):(value==='dark'?'Dark':'Light');}
    if(changed)dispatchEvent(new CustomEvent('kicks-theme-change',{detail:{theme:value}}));
  }
  function stop(){reveal?.cancel();transition?.skipTransition();reveal=transition=undefined;document.documentElement.removeAttribute?.('data-theme-transition');}
  function commit(value){choice=['light','dark'].includes(value)?value:null;try{if(choice)localStorage.setItem('kicks-theme',choice);else localStorage.removeItem('kicks-theme');}catch{}apply();}
  function set(value){revision++;stop();requested=null;commit(value);}
  // Cache the three contours. The browser interpolates matching quadratic curves.
  let ink;
  function inkShape(progress){
    const shape=[],tau=Math.PI*2;
    const polar=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];
    function loop(points){
      const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
      shape.push(['M',...mid(points.at(-1),points[0])]);
      points.forEach((p,i)=>shape.push(['Q',...p,...mid(p,points[(i+1)%points.length])]));
      shape.push(['Z']);
    }
    const rim=[],drops=[];
    for(let i=0;i<72;i++){
      const a=tau*i/72,phase=a*7+progress*2;
      const r=progress*(1+.042*Math.sin(5*a+progress)+.031*Math.sin(11*a-progress)+.019*Math.cos(23*a+phase));
      rim.push(polar(a,r));
      if(i%5!==1 && i%9!==3)continue;
      // Each rounded lobe leads a small group of droplets, then overtakes them.
      const reach=progress*(.05+.09*Math.cos(phase)**2);
      rim.push(polar(a+.012,r),polar(a+.032,r+reach),polar(a+.054,r+reach*.75),polar(a+.074,r));
      for(let j=0;j<1+i%2;j++){
        const angle=a+.036+j*.031;
        const size=progress===.5 ? .003+.004*Math.sin(i*3+j)**2 : 0;
        const d=progress===0?0:.59+.048*Math.cos(phase)**2+j*.046;
        drops.push([polar(angle,d-size*1.8),polar(angle-size,d),polar(angle,d+size*1.8),polar(angle+size,d)]);
      }
    }
    loop(rim);
    drops.forEach(loop);
    return shape;
  }
  function inkFrames(x,y,radius){
    ink??=[0,.5,1].map(inkShape);
    return ink.map(shape=>{
      let path='';
      for(const [command,...coords] of shape){
        path+=command+coords.map((v,i)=>((i%2?y:x)+v*radius).toFixed(1)).join(' ');
      }
      return 'path("'+path+'")';
    });
  }
  async function toggleFrom(button=toggle){
    if(transition){set(requested==='dark'?'light':'dark');return;}
    const next=theme()==='dark'?'light':'dark',id=++revision;
    stop();requested=next;
    const root=document.documentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)');
    if(!button||button.isConnected===false||document.visibilityState==='hidden'||reduced.matches||typeof document.startViewTransition!=='function'||typeof root.animate!=='function'||!button.getBoundingClientRect){commit(next);requested=null;return;}
    const {left,top,width,height}=button.getBoundingClientRect(),x=left+width/2,y=top+height/2;
    // Allow for the deepest indent in the rim, including the rounded joins.
    const radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
    const frames=inkFrames(x,y,radius*1.13);
    root.setAttribute('data-theme-transition','');
    let current;const reduce=()=>{if(reduced.matches&&id===revision)stop();};
    reduced.addEventListener?.('change',reduce);
    try{
      current=document.startViewTransition(()=>{if(id===revision)commit(next);});transition=current;
      void current.finished.catch(()=>{});await current.ready;
      if(id!==revision)return;
      if(reduced.matches||button.isConnected===false){current.skipTransition();return;}
      // Leave the viewport snapshot at its native dimensions, even on long pages.
      reveal=root.animate({clipPath:frames},{duration:1150,easing:'cubic-bezier(.32,.38,.35,1)',pseudoElement:'::view-transition-new(root)'});
      await reveal.finished;await current.finished;
    }catch{current?.skipTransition();if(id===revision)commit(next);}
    finally{reduced.removeEventListener?.('change',reduce);if(id===revision){stop();requested=null;}}
  }
  apply();window.KicksTheme={set,get:theme,toggleFrom};
  addEventListener('pagehide',()=>{revision++;stop();requested=null;});
  function mount(){
    if(document.querySelector('#theme, #themeBtn'))return;
    const target=document.querySelector('[data-theme-control]')||document.querySelector('#mainNavbar, .dash-top, .auth-top');
    if(!target)return; // Approved campaign/auth controls use the same API.
    toggle=document.createElement('button');toggle.type='button';toggle.className='theme-toggle ku-theme';toggle.setAttribute('role','switch');
    toggle.innerHTML='<span class="ku-theme-track" aria-hidden="true"><svg class="ku-icon ku-theme-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg><svg class="ku-icon ku-theme-moon" viewBox="0 0 24 24"><path d="M20 15.4A8.4 8.4 0 0 1 8.6 4a8.4 8.4 0 1 0 11.4 11.4Z"/></svg><span class="ku-theme-thumb"></span></span><span class="theme-label ku-visually-hidden"></span>';
    toggle.addEventListener('click',()=>toggleFrom(toggle));
    target.append(toggle);apply();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  new MutationObserver(apply).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  system.addEventListener('change',()=>{if(!choice)apply();});
  addEventListener('storage',e=>{if(e.key!=='kicks-theme'&&e.key!==null)return;revision++;stop();requested=null;choice=['light','dark'].includes(e.newValue)?e.newValue:null;apply();});
})();
