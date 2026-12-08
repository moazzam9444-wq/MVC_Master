/* Read-only tournament presentation, using the existing catalogue and detail endpoint. */
(()=>{'use strict';
 const section=document.querySelector('#tournaments.glory-section');if(!section)return;
 const list=section.querySelector('#home-tournaments-grid'),bracket=section.querySelector('.glory-bracket'),scroller=section.querySelector('.glory-bracket-scroll'),arena=section.querySelector('.glory-arena'),title=section.querySelector('#glory-draw-title'),notice=section.querySelector('#glory-draw-status'),champion=section.querySelector('.glory-champion-name');
 const engine=window.gsap,reduced=matchMedia('(prefers-reduced-motion:reduce)'),cache=new Map();let items=[],selected=null,signature='',request=null,generation=0,scanFrame=0,visible=false,lineTween,centered=false,narrow=false;const activeCards=new Map(),seenCards=new WeakSet();
 const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value};
 function draw(detail,reason){
  const matches=Array.isArray(detail?.matches)?detail.matches.filter(m=>Number.isInteger(m.roundNumber)&&m.roundNumber>0):[];
  const actual=matches.length>0;arena.hidden=!actual;section.classList.toggle('has-published-draw',actual);let rounds=3;
  if(actual){const sizes=new Map();matches.forEach(m=>sizes.set(m.roundNumber,(sizes.get(m.roundNumber)||0)+1));rounds=Math.max(...[...sizes].map(([round,count])=>round+Math.ceil(Math.log2(count))))}
  bracket.dataset.drawMode=actual?'published':'illustrative';bracket.dataset.rounds=String(Math.min(3,rounds));
  const order=(a,b)=>(a.matchNumber??a.id??0)-(b.matchNumber??b.id??0),quarter=matches.filter(m=>m.roundNumber===rounds-2).sort(order),semi=matches.filter(m=>m.roundNumber===rounds-1).sort(order),final=matches.filter(m=>m.roundNumber===rounds).sort(order);
  const nodes={q0:[quarter[0],'Quarter-final'],q1:[quarter[1],'Quarter-final'],q2:[quarter[2],'Quarter-final'],q3:[quarter[3],'Quarter-final'],s0:[semi[0],'Semi-final'],s1:[semi[1],'Semi-final'],f0:[final[0],'Final']};
  for(const [key,[match,label]] of Object.entries(nodes)){const node=section.querySelector(`[data-glory-match="${key}"]`);node.innerHTML=window.KicksHomeCards.gloryMatch(match,label,!actual||!match);if(actual&&!match)node.querySelector('.glory-draw-pending').textContent='Fixture not published'}
  const winner=typeof detail?.champion?.team==='string'?detail.champion.team:'';champion.hidden=!winner;setText(champion,winner);bracket.classList.toggle('has-champion',!!winner);
  setText(notice,actual?(rounds>3?'Published fixtures · final three rounds':'Published tournament fixtures'):(reason||'The draw is not published yet. Explore the tournament details below.'));
  if(visible)animateLines();
 }
 function pressed(){list.querySelectorAll('[data-glory-tournament]').forEach(row=>{const chosen=String(row.dataset.gloryTournament)===String(selected);row.classList.toggle('is-selected',chosen);row.querySelector('[data-glory-select]')?.setAttribute('aria-pressed',String(chosen))})}
 async function choose(id){
  const cup=items.find(t=>String(t.id)===String(id));if(!cup)return;selected=cup.id;pressed();setText(title,cup.name||'Tournament path');
  const key=`${cup.id}:${cup.status}:${cup.count}:${cup.capacity}`,saved=cache.get(key);
  if(key===signature&&(request||saved&&Date.now()-saved.at<60000))return;
  signature=key;const turn=++generation;request?.abort();request=null;
  if(saved&&Date.now()-saved.at<60000){draw(saved.detail);return}
  draw(null,'Checking the tournament draw…');request=new AbortController();
  try{const response=await fetch('/api/tournaments/'+encodeURIComponent(cup.id),{credentials:'same-origin',cache:'no-store',signal:request.signal});if(!response.ok||response.redirected)throw Error();const detail=await response.json();if(turn!==generation)return;cache.set(key,{at:Date.now(),detail});draw(detail)}catch(error){if(turn===generation&&error.name!=='AbortError')draw(null,'The draw is temporarily unavailable. View tournament details.')}finally{if(turn===generation)request=null}
 }
 function sync(data=window.KicksHomeHighlights){if(!data)return;items=Array.isArray(data.tournaments)?data.tournaments.filter(t=>t.status!=='Completed').slice(0,3):[];if(items.length){if(!items.some(t=>String(t.id)===String(selected)))signature='';choose(items.some(t=>String(t.id)===String(selected))?selected:items[0].id)}else if(!data.tournamentsLoading){selected=null;signature='';generation++;request?.abort();request=null;setText(title,'From the first whistle to the final.');draw(null,data.tournamentsError?'Tournament information is temporarily unavailable.':'Explore upcoming tournaments below.');pressed()}scan()}
 list.addEventListener('click',event=>{const button=event.target.closest('[data-glory-select]');if(!button)return;choose(button.dataset.glorySelect);section.querySelector('.glory-draw-heading').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'})});
 document.addEventListener('kicks:home-rendered',event=>sync(event.detail));
 function animateLines(){if(!engine||reduced.matches)return;lineTween?.kill();const q=section.querySelectorAll('.glory-connection-quarter path'),s=section.querySelectorAll('.glory-connection-semi path'),f=section.querySelector('.glory-connection-final');lineTween=engine.timeline({defaults:{ease:'power2.out'}}).fromTo(q,{strokeDashoffset:1},{strokeDashoffset:0,duration:.65,stagger:.09},0).fromTo(s,{strokeDashoffset:1},{strokeDashoffset:0,duration:.75,stagger:.1},.65).fromTo(f,{strokeDashoffset:1},{strokeDashoffset:0,duration:.4},1.3)}
 const cardObserver=new IntersectionObserver(entries=>{for(const {target,isIntersecting} of entries){if(!isIntersecting||!target.isConnected)continue;cardObserver.unobserve(target);if(!engine||reduced.matches||target.contains(document.activeElement))continue;const tween=engine.from(target,{y:16,opacity:.4,duration:.65,ease:'power3.out',clearProps:'transform,opacity',onComplete:()=>activeCards.delete(target)});activeCards.set(target,tween)}},{threshold:.08});
 function scan(){scanFrame=0;pressed();for(const [node,tween] of activeCards)if(!node.isConnected){tween.kill();activeCards.delete(node)}list.querySelectorAll('.glory-tournament').forEach(row=>{if(!seenCards.has(row)){seenCards.add(row);cardObserver.observe(row)}})}
 new MutationObserver(()=>{if(!scanFrame)scanFrame=requestAnimationFrame(scan)}).observe(list,{childList:true});
 list.addEventListener('focusin',e=>{const row=e.target.closest('.glory-tournament');activeCards.get(row)?.progress(1)});
 function center(){const isNarrow=scroller.clientWidth<1040;if(!centered||isNarrow!==narrow){scroller.scrollLeft=(scroller.scrollWidth-scroller.clientWidth)/2;centered=true;narrow=isNarrow}}
 new ResizeObserver(center).observe(scroller);draw(null);sync();
 if(!engine)return;if(window.ScrollTrigger)engine.registerPlugin(ScrollTrigger);
 const media=engine.matchMedia();media.add('(prefers-reduced-motion:no-preference)',()=>{
  let intro,refreshFrame=0,alive=true;const scrollTweens=[];
  const observer=new IntersectionObserver(entries=>{if(!entries.some(e=>e.isIntersecting))return;observer.disconnect();visible=true;intro=engine.timeline({defaults:{ease:'power3.out'}}).from(section.querySelectorAll('.glory-intro>div'),{y:22,opacity:.3,duration:.8,stagger:.12,clearProps:'transform,opacity'},0).from(section.querySelectorAll('.glory-match'),{y:10,opacity:.3,duration:.6,stagger:.06,clearProps:'transform,opacity'},.1).from(section.querySelector('.glory-trophy'),{y:26,scale:.93,rotation:-2,opacity:.3,duration:1.2,ease:'power3.out',clearProps:'transform,opacity'},.65);animateLines()},{threshold:.08});observer.observe(arena);
  const refresh=()=>{if(alive&&!refreshFrame)refreshFrame=requestAnimationFrame(()=>{refreshFrame=0;scrollTweens.forEach(t=>t.scrollTrigger?.refresh())})};
  if(window.ScrollTrigger)scrollTweens.push(engine.fromTo(section.querySelector('.glory-trophy-stage'),{y:8},{y:-8,ease:'none',scrollTrigger:{trigger:arena,start:'top bottom',end:'bottom top',scrub:.9}}),engine.fromTo(section.querySelector('.glory-atmosphere'),{x:-18,opacity:.6},{x:18,opacity:1,ease:'none',scrollTrigger:{trigger:arena,start:'top bottom',end:'bottom top',scrub:1}}));
  const geometry=new ResizeObserver(refresh);geometry.observe(section);const prior=document.querySelector('#teams');if(prior)geometry.observe(prior);const photo=section.querySelector('.glory-trophy');photo.addEventListener('load',refresh);document.fonts?.ready.then(refresh);
  const light=section.querySelector('.glory-pointer-light'),xTo=engine.quickTo(light,'x',{duration:.5,ease:'power3.out'}),yTo=engine.quickTo(light,'y',{duration:.5,ease:'power3.out'}),pointer=e=>{if(!matchMedia('(hover:hover) and (pointer:fine)').matches)return;const box=arena.getBoundingClientRect();xTo(e.clientX-box.left);yTo(e.clientY-box.top)};arena.addEventListener('pointermove',pointer,{passive:true});
  const focus=()=>intro?.progress(1);section.addEventListener('focusin',focus);
  return()=>{alive=false;observer.disconnect();geometry.disconnect();photo.removeEventListener('load',refresh);arena.removeEventListener('pointermove',pointer);section.removeEventListener('focusin',focus);if(refreshFrame)cancelAnimationFrame(refreshFrame);intro?.kill();lineTween?.kill();section.querySelectorAll('.glory-connections path').forEach(p=>p.style.removeProperty('stroke-dashoffset'))};
 });
 reduced.addEventListener('change',()=>{if(reduced.matches){for(const tween of activeCards.values())tween.progress(1)}});
})();
