/* Four finite visual handoffs. Native scrolling and every business action stay independent. */
(() => {
  'use strict';
  const page=document.querySelector('.p01'),how=page?.querySelector('.how');
  const grounds=page?.querySelector('.grounds'),games=page?.querySelector('.crafted-games');
  if(!how||!grounds||!games||!window.gsap||!window.IntersectionObserver)return;
  const preference=matchMedia('(prefers-reduced-motion: reduce)'),motion=page.querySelector('#motion');
  const seen=new Set(),layers=new Set(),records=new Map();
  let context,observer,focusAbort,frame=0,groundFrame=0,sweepFrame=0;
  const still=()=>preference.matches||motion?.getAttribute('aria-pressed')==='true';
  const ns='http://www.w3.org/2000/svg';
  function node(tag,attributes={}) {
    const n=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attributes))n.setAttribute(k,v);
    return n;
  }
  function layer(parent,kind,tag='div') {
    const n=document.createElement(tag);n.className='flow-layer flow-'+kind;
    n.setAttribute('aria-hidden','true');n.dataset.flowKind=kind;
    layers.add(n);parent.append(n);return n;
  }
  function trace(tl,paths,position,duration=.65) {
    Array.from(paths).forEach((path,index)=>{
      const length=path.getTotalLength();
      tl.fromTo(path,{strokeDasharray:length,strokeDashoffset:length},
        {strokeDashoffset:0,duration,ease:'power2.inOut'},position+index*.025);
    });
  }
  function register(key,trigger,tl,art,eventOnly=false,focusTarget=trigger) {
    const record={key,trigger,tl,art};records.set(key,record);
    const finish=()=>{seen.add(key);tl.progress(1);observer?.unobserve(trigger);art.dataset.flowState='done';};
    record.finish=finish;
    focusTarget.addEventListener('focusin',finish,{signal:focusAbort.signal,once:true});
    if(!eventOnly)observer.observe(trigger);
    // Deep links and fast jumps must never leave a mask waiting above the viewport.
    if(trigger.getBoundingClientRect().bottom<0)finish();
  }
  function play(record) {
    if(!record||seen.has(record.key))return;
    seen.add(record.key);record.art.dataset.flowState='running';record.tl.play();
  }
  function makeGround() {
    const photo=grounds.querySelector('.ground-photos');
    const previous=records.get('ground');
    if(previous?.trigger===photo)return;
    if(previous) {
      observer?.unobserve(previous.trigger);previous.tl.kill();previous.art.remove();
      layers.delete(previous.art);records.delete('ground');
    }
    if(photo&&!seen.has('ground')) {
      const art=layer(photo,'blueprint');art.dataset.flowState='pending';
      const drawing=node('svg',{viewBox:'0 0 360 240',preserveAspectRatio:'xMidYMid meet'});
      drawing.append(node('rect',{x:14,y:14,width:332,height:212,rx:2}),
        node('path',{d:'M180 14v212M14 66h54v108H14m332-108h-54v108h54M14 91h22v58H14m332-58h-22v58h22'}),
        node('circle',{cx:180,cy:120,r:38,class:'flow-centre'}));
      art.append(drawing);
      const tl=gsap.timeline({paused:true,onComplete:()=>{art.style.visibility='hidden';art.dataset.flowState='done';}});
      trace(tl,drawing.children,0,.55);
      tl.to(art,{clipPath:'inset(0% 0% 0% 100%)',duration:.8,ease:'power3.inOut'},.3);
      register('ground',photo,tl,art,false,grounds);
    }
  }
  function sweepSkipped() {
    if(sweepFrame||still())return;
    const masks=[records.get('opening'),records.get('ground')].filter(r=>r&&!seen.has(r.key));
    if(!masks.length)return;
    sweepFrame=requestAnimationFrame(()=>{
      sweepFrame=0;
      masks.forEach(record=>{
        if(records.get(record.key)===record&&record.trigger.getBoundingClientRect().bottom<=0)record.finish();
      });
    });
  }
  function build() {
    frame=0;observer?.disconnect();focusAbort?.abort();context?.revert();
    layers.forEach(n=>n.remove());layers.clear();records.clear();
    focusAbort=new AbortController();
    page.classList.add('flow-enabled');page.dataset.flowMotion=still()?'still':'on';
    if(still())return;
    observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        const record=Array.from(records.values()).find(r=>r.trigger===entry.target);
        if(entry.isIntersecting)play(record);
        else if(entry.boundingClientRect.bottom<0)record?.finish();
      });
    },{threshold:0,rootMargin:'0px 0px -10% 0px'});
    context=gsap.context(()=>{
      if(!seen.has('opening')) {
        const gate=layer(how,'gate');gate.dataset.flowState='pending';
        const left=document.createElement('i'),right=document.createElement('i');
        left.className=right.className='flow-wing';gate.append(left,right);
        const tl=gsap.timeline({paused:true,onComplete:()=>{gate.style.visibility='hidden';gate.dataset.flowState='done';}});
        tl.to(left,{xPercent:-104,duration:1.05,ease:'power3.inOut'},0)
          .to(right,{xPercent:104,duration:1.05,ease:'power3.inOut'},.04);
        register('opening',how,tl,gate);
      }
      makeGround();
      if(!seen.has('match')) {
        const art=layer(games,'midfield');art.dataset.flowState='pending';
        const drawing=node('svg',{viewBox:'0 0 1440 44',preserveAspectRatio:'none'});
        drawing.append(node('path',{d:'M0 22H1440'}),node('path',{d:'M720 0v44'}),node('circle',{cx:720,cy:22,r:17}),node('path',{d:'M0 22H360',class:'flow-pass'}));
        art.append(drawing);
        const tl=gsap.timeline({paused:true,onComplete:()=>{art.dataset.flowState='done';}});
        trace(tl,drawing.children,0,.65);
        register('match',games.querySelector('.cg-heading'),tl,art,true);
      }
      if(!seen.has('exit')) {
        const art=layer(games,'formation');art.dataset.flowState='pending';
        const drawing=node('svg',{viewBox:'0 0 330 38',preserveAspectRatio:'xMinYMid meet'});
        drawing.append(node('path',{d:'M5 5H55L95 19M5 19H95M5 33H55L95 19H325'}),
          node('path',{d:'M95 19H325',class:'flow-forward'}));
        [5,19,33].forEach(y=>drawing.append(node('circle',{cx:5,cy:y,r:2.5})));
        art.append(drawing);
        const tl=gsap.timeline({paused:true,onComplete:()=>{art.dataset.flowState='done';}});
        trace(tl,drawing.children,0,.8);
        register('exit',games.querySelector('.cg-zone'),tl,art,true,games.querySelector('.cg-zone'));
      }
    },page);
  }
  function queue() {if(!frame)frame=requestAnimationFrame(build);}
  let motionState=still();
  function motionChanged() {
    const next=still();
    if(next!==motionState) {motionState=next;queue();}
  }
  games.addEventListener('kicks:games-enter',()=>play(records.get('match')));
  games.addEventListener('kicks:games-exit',()=>play(records.get('exit')));
  const content=grounds.querySelector('#grounds-content');
  if(content)new MutationObserver(()=>{
    if(groundFrame)return;
    groundFrame=requestAnimationFrame(()=>{
      groundFrame=0;
      if(context&&!still())context.add(makeGround);
    });
  }).observe(content,{childList:true});
  if(motion)new MutationObserver(motionChanged).observe(motion,{attributes:true,attributeFilter:['aria-pressed']});
  preference.addEventListener('change',motionChanged);
  // Only two pending covering masks require a coalesced native-scroll check.
  // Once resolved, this listener schedules no further frames.
  document.addEventListener('scroll',sweepSkipped,{passive:true});
  build();
})();
