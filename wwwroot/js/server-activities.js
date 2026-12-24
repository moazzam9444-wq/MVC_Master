'use strict';
(()=>{
 const root=document.getElementById('sqlActivities');if(!root)return;
 const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),kind=root.dataset.kind,role=root.dataset.role;
 const readOnly=kind==='challenges'&&role!=='player';
 const token=()=>JSON.parse($('kicks-auth-state').textContent).token;
 const local=v=>new Date(v).toLocaleString('en-GB',{timeZone:'Asia/Amman',dateStyle:'medium',timeStyle:'short'});
 const body=o=>{const fd=new FormData();for(const[k,v]of Object.entries(o))if(v!==''&&v!==null&&v!==undefined)fd.set(k,v);return fd;};
 async function request(url,fd){if(readOnly&&fd)throw Error('This account has viewing access only.');if(fd)fd.set('__RequestVerificationToken',token());const r=await fetch(url,{cache:'no-store',credentials:'same-origin',...(fd?{method:'POST',body:fd}:{})});if(r.redirected)throw Error('Sign in with an Active '+(kind==='challenges'?'player':'player or owner')+' account.');const json=(r.headers.get('content-type')||'').includes('json')?await r.json():{};if(!r.ok)throw Error(json.message||'This action could not be completed. Refresh and retry.');return json;}
 let mode=new URLSearchParams(location.search).get('mode')||'browse',page=1,current=null,ownTeam=null,editing=null,quote=null,busy=false,generation=0,fieldPage=0;
 const endpoint=kind==='games'?'/api/games':'/api/challenges';
 const gamePage=!!root.closest('.match-page');
 const gameUrl=id=>'/open-games/details?id='+id+(mode==='browse'?'':'&mode='+encodeURIComponent(mode));
 const duelPage=!!$('duelBack'),boardPath='/challenges';
 const query=new URLSearchParams(location.search);
 const duelUrl=id=>'/challenges/details?'+new URLSearchParams({...Object.fromEntries(new URLSearchParams(location.search)),id});
 const icon=name=>`<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
 function face(name,badge){
   const initials=name?.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('');
   const image=badge?.startsWith('/media/teams/')?`<img alt="" src="${esc(badge)}?crest=true">`:'';
   return `<div class="duel-team"><span class="crest ${name?'':'vacant'}">${name?image||esc(initials):icon('plus')}</span><strong dir="auto">${esc(name||'Open spot')}</strong></div>`;
 }
 function matchup(x){
   return `<div class="versus">${face(x.host,x.hostBadge)}<b>VS</b>${face(x.target,x.targetBadge)}</div>`;
 }
 function schedule(x){
   const date=new Date(x.startsAt),zone={timeZone:'Asia/Amman'};
   return `<time datetime="${esc(x.startsAt)}">${date.toLocaleDateString('en-GB',{...zone,weekday:'short',day:'numeric',month:'short',year:'numeric'})} · ${date.toLocaleTimeString('en-GB',{...zone,hour:'2-digit',minute:'2-digit'})}</time>`;
 }
 function label(x){
   return `<div class="duel-line"><span class="duel-state ${x.openPosting?'seeking':''}">${esc(x.status)}</span><span>${esc(x.format)} · ${x.durationMinutes} min</span></div>`;
 }
 function duelCard(x){
   return `<article class="duel-ticket" data-activity-id="${x.id}">
     ${label(x)}${matchup(x)}
     <div class="duel-meta"><div>${icon('clock')}${schedule(x)}</div>
       <div>${icon('pin')}<span>${esc(x.field?x.field+' · '+x.city:x.city+' · Pitch to be agreed')}</span></div>
     </div>
     <a href="${esc(duelUrl(x.id))}" aria-label="View challenge · ${esc(x.host)}">View challenge ${icon('arrow')}</a>
   </article>`;
 }
 async function board(){
   const version=++generation,notice=$('actNotice');
   const params=new URLSearchParams({mode,page,search:$('actSearch').value.trim(),challengeFormat:$('duelFormat').value,challengeMinutes:$('duelTime').value,withPitch:String($('duelPitch').checked)});
   for(const [k,v] of [...params])if(!v||v==='false'||k==='mode'&&v==='browse'||k==='page'&&v==='1')params.delete(k);
   function persist(){
     const url=new URL(location.href);
     for(const key of ['mode','page','search','challengeFormat','challengeMinutes','withPitch'])url.searchParams.delete(key);
     for(const [k,v] of params)url.searchParams.set(k,v);
     history.replaceState(history.state,'',url);
   }
   root.querySelectorAll('[data-duel-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.duelMode===mode)));
   notice.textContent='Loading challenges…';
   try{
     const data=await request(endpoint+'?'+params);
     if(version!==generation)return;
     page=data.page;
     if(page>1)params.set('page',page);else params.delete('page');
     persist();
     ownTeam=data.ownTeam||null;
     $('actCreate').hidden=!ownTeam||readOnly;
     $('actCards').innerHTML=data.items.map(duelCard).join('')||'<div class="duel-empty"><strong>No challenges found</strong><p>Try another city, team or format.</p><button form="duelFilters" type="reset">Clear filters</button></div>';
     notice.textContent=`${data.total} ${data.total===1?'challenge':'challenges'} · Amman time`+(readOnly?' · Viewing only':!ownTeam?' · Only team captains can post or apply.':'');
     $('actPages').hidden=data.total<=(data.pageSize||12);
     KicksPager.mount($('actPages'),{page,total:data.total,size:data.pageSize||12,attribute:'data-act-page',label:'challenges'});
   }catch(e){if(version===generation){notice.textContent=e.message;$('actCards').replaceChildren();$('actPages').replaceChildren();}}
 }
 function startDuels(){
   const id=Number(query.get('id'));
   if(duelPage){
     query.delete('id');
     $('duelBack').search=query.toString();
     $('duelBack').hash='sqlActivities';
     if(Number.isSafeInteger(id)&&id>0)detail(id).catch(e=>$('actNotice').textContent=e.message);
     else location.replace(boardPath);
     return;
   }
   if(Number.isSafeInteger(id)&&id>0){location.replace(duelUrl(id));return;}
   const modes=[['browse','Challenge board'],...readOnly?[]:[['sent','My challenges'],['received','Applications & invitations']]];
   if(!modes.some(([key])=>key===mode))mode='browse';
   $('duelModes').innerHTML=modes.map(([key,title])=>`<button data-duel-mode="${key}">${title}</button>`).join('');
   page=Math.min(100000,Math.max(1,parseInt(query.get('page'),10)||1));
   $('actSearch').value=(query.get('search')||'').slice(0,120);
   $('duelPitch').checked=query.get('withPitch')==='true';
   for(const [element,key] of [['duelFormat','challengeFormat'],['duelTime','challengeMinutes']]){
     $(element).value=query.get(key)||'';
     if($(element).selectedIndex<0)$(element).selectedIndex=0;
   }
   const refresh=()=>{page=1;board();};
   $('duelModes').onclick=e=>{if(e.target.dataset.duelMode){mode=e.target.dataset.duelMode;refresh();}};
   $('duelFilters').onsubmit=e=>{e.preventDefault();refresh();};
   $('duelFilters').onchange=e=>{if(e.target.id!=='actSearch')refresh();};
   $('duelFilters').onreset=()=>requestAnimationFrame(refresh);
   $('actSearch').onsearch=()=>{if(!$('actSearch').value)refresh();};
   board();
 }
 if(kind==='games'&&!gamePage){
 const choices=kind==='games'?[['browse','Browse Open Games'],...(role==='owner'?[['mine','My Open Games']]:role==='player'?[['joined','My Joined Games / History']]:[])]:readOnly?[['browse','All challenges']]:[['browse','Challenge board'],['sent','My challenges'],['received','My applications / invitations']];if(!choices.some(c=>c[0]===mode))mode=choices[0][0];$('actMode').innerHTML=choices.map(c=>`<option value="${c[0]}">${c[1]}</option>`).join('');$('actMode').value=mode;
 }
 const playingPosition=()=>root.querySelector('input[name="match-role"]:checked')?.value||'Midfielder';
 function gamePayments(container,items){
  if(container.id!=='actDetailBody')return;
  function hostFor(control){
    const section=document.createElement('section');
    section.className='game-payment';
    section.setAttribute('aria-labelledby','actPaymentTitle');
    const host=document.createElement('div');
    section.append(host);
    const actions=control.closest('.act-actions');
    (actions||control).before(section);
    control.remove();
    if(actions&&!actions.children.length)actions.remove();
    return host;
  }
  for(const game of items.filter(x=>x.paymentPending&&x.paymentUrl)){for(const link of container.querySelectorAll('a[href]'))if(link.getAttribute('href')===game.paymentUrl){const host=hostFor(link);KicksPayments.existing(host,game.paymentUrl);}}
 }
 function challengePayments(container,challenge){
  if(challenge.paymentUrl){const link=[...container.querySelectorAll('a[href]')].find(a=>a.getAttribute('href')===challenge.paymentUrl);if(link){const host=document.createElement('div');link.replaceWith(host);KicksPayments.existing(host,challenge.paymentUrl);}}
  if(!challenge.isHost||!challenge.openPosting||!(challenge.quotedPrice>0))return;
  for(const button of container.querySelectorAll('[data-act-request][data-review-decision="accept"]')){const requestId=Number(button.dataset.actRequest),applicant=challenge.requests?.find(r=>r.id===requestId);if(!applicant)continue;const host=document.createElement('div');button.replaceWith(host);KicksPayments.inline(host,{key:'challenge:'+challenge.id+':'+requestId,amount:challenge.quotedPrice,summary:challenge.host+' vs '+applicant.team+' · Host team pays',create:async()=>{await request('/challenges/'+challenge.id+'/requests/'+requestId+'/accept',body({Version:challenge.version}));const updated=await request('/api/challenges/'+challenge.id);return{paymentUrl:updated.paymentUrl};}},async()=>{await list();await detail(challenge.id);});}
 }
 function buttons(x){
   if(kind==='games'){
     const url=gameUrl(x.id);
     return `<div class="act-actions"><a class="act-btn secondary" href="${url}">View details</a>${role==='player'&&x.canJoin&&!x.paymentPending?`<a class="act-btn" href="${url}#reserve">Join Game</a>`:''}${x.paymentPending?`<a class="act-btn" href="${url}#reserve">Continue payment</a>`:''}${x.joined&&!x.paymentPending?'<b>Joined</b>':''}</div>`;
   }
   return `<button class="act-btn secondary" data-act-view="${x.id}">View challenge</button>`;
 }
 function gameIcon(name){
   if(name!=='pitch')return `<i aria-hidden="true" class="bi bi-${name}"></i>`;
   return `<svg class="pitch-symbol" width="22" height="18" viewBox="0 0 26 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">
     <rect x="1" y="1" width="24" height="18" rx="2.5" fill="currentColor" fill-opacity=".07"/>
     <circle cx="13" cy="10" r="3.5"/><path d="M13 1v18M1 6h4v8H1M25 6h-4v8h4"/>
   </svg>`;
 }
 function card(x){

 const date=new Date(x.startsAt),valid=!Number.isNaN(date.getTime()),fmt=options=>valid?esc(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Amman',...options}).format(date)):'Time unavailable';
 const count=Number(x.count)||0,capacity=Number(x.capacity)||0,left=x.availablePlaces??Math.max(0,capacity-count),percent=capacity?Math.min(100,Math.max(0,count/capacity*100)):0;
 if(root.closest('.pickup')){
   const open=x.status==='Open'&&left>0;
   const icon=gameIcon;
   const places=String(x.field||'Venue unavailable').split('|').map(s=>s.trim());
   const venue=places.length===2&&/[\u0600-\u06ff]/.test(places[0])
     ? `<bdi class="venue-ar">${esc(places[0])}</bdi><bdi class="venue-en">${esc(places[1])}</bdi>`
     : esc(x.field||'Venue unavailable');
   return `<article class="act-card fixture" data-activity-id="${x.id}">
     <div class="fixture-photo">
       ${x.image?'<img src="'+esc(x.image)+'" alt="" loading="lazy">':''}
       <div class="fixture-date">${icon('calendar3')}<b>${fmt({weekday:'short',day:'numeric',month:'short'})}</b></div>
       <div class="kickoff"><strong dir="ltr">${fmt({hour:'2-digit',minute:'2-digit',hour12:false})}</strong>
         <span>Amman time</span>
       </div>
     </div>
     <div class="fixture-info">
       <div class="fixture-heading"><h3 dir="auto">${esc(x.title)}</h3>
         <span class="fixture-state ${open?'available':''}">${esc(x.status)}</span>
       </div>
       <div class="fixture-place">${icon('geo-alt')} ${venue}${x.city?' · '+esc(x.city):''}</div>
       <div class="fixture-tags">
         ${x.format?'<span>'+icon('pitch')+esc(x.format)+'</span>':''}
         <span>${icon('stopwatch')}${esc(x.durationMinutes)} min</span>
         ${x.level?'<span>'+icon('bar-chart-fill')+esc(x.level)+'</span>':''}
       </div>
       <div class="roster"><span>${icon('people-fill')}${count} / ${capacity} players</span>
         <b>${open?esc(left)+(left===1?' spot left':' spots left'):esc(x.status)}</b></div>
       <div class="lineup" aria-hidden="true">
         ${Array.from({length:Math.min(capacity,32)},(_,i)=>
           `<span class="${i<count?'filled':i<capacity-left?'held':''}"></span>`).join('')}
       </div>
     </div>
     <div class="fixture-bottom"><div class="fixture-price">${x.playerFee>0?Number(x.playerFee).toFixed(2)+' JOD <small>/ player</small>':'Free to join'}</div>${buttons(x)}</div>
   </article>`;
 }
 return `<article class="act-card game-match-card" data-activity-id="${x.id}"><header class="game-match-schedule"><div><span class="game-match-date">${fmt({weekday:'short',day:'numeric',month:'short'})}</span><strong>${fmt({hour:'2-digit',minute:'2-digit',hour12:false})}</strong><span class="game-match-zone">Amman time</span></div><span class="game-match-state ${x.status==='Open'?'is-open':''}">${esc(x.status)}</span></header><div class="game-match-body"><h3>${esc(x.title)}</h3><p class="game-match-venue"><i class="bi bi-geo-alt" aria-hidden="true"></i> ${esc(x.field||'Venue unavailable')}${x.city?' · '+esc(x.city):''}</p><div class="game-match-tags">${x.format?'<span>'+esc(x.format)+'</span>':''}<span>${esc(x.durationMinutes)} min</span>${x.level?'<span>'+esc(x.level)+'</span>':''}</div><p class="game-match-price">${x.playerFee>0?Number(x.playerFee).toFixed(2)+' JOD <small>/ player</small>':'Free to join'}</p><div class="game-match-capacity"><div><strong>${x.status==='Open'&&left>0?left+' spots left':esc(x.status)}</strong><span>${count} / ${capacity} players</span></div><div class="game-match-meter" role="img" aria-label="${count} of ${capacity} player places filled"><span style="width:${percent}%"></span></div></div>${buttons(x)}</div></article>`;
 }
 function spotlight(items){const box=$('heroSpotlight');if(!box)return;box.hidden=false;const x=items.find(x=>['Open','Full'].includes(x.status));box.innerHTML=x?`<div class="spotlight-photo"><img src="${esc(x.image)}" alt="${esc(x.field)}"><span class="spotlight-label">UP NEXT</span><span class="spotlight-type">${esc(x.format)}</span></div><div class="spotlight-body"><div class="spotlight-date">${esc(local(x.startsAt))}</div><h2>${esc(x.title)}</h2><p class="spotlight-location">${esc(x.field)} · ${esc(x.city)}</p><p>${x.count}/${x.capacity} players · ${x.durationMinutes} minutes · ${esc(x.status)}</p><div class="spotlight-bottom"><p>${x.playerFee>0?Number(x.playerFee).toFixed(2)+' JOD / player':'Free to join'}</p><a href="/open-games/details?id=${x.id}">View this game ↗</a></div></div>`:'<div class="spotlight-photo"><img src="/assets/images/field3.jpg" alt="Football pitch"></div><div class="spotlight-body"><h2>Your next game starts here.</h2><p>Browse upcoming games or create one on your field.</p></div>';}
 window.addEventListener('kicks-nearby-change',()=>{page=1;list();});
 async function list(){if(gamePage||duelPage)return;if(kind==='challenges')return board();const version=++generation;$('actNotice').textContent='Loading activities…';try{const url=endpoint+'?'+new URLSearchParams({Mode:mode,Page:page,Search:$('actSearch').value});const data=kind==='games'&&window.KicksNearbyCatalogue?await window.KicksNearbyCatalogue.load('games',url):await request(url);if(version!==generation)return;ownTeam=data.ownTeam||null;spotlight(data.items);$('actCreate').hidden=kind==='games'?role!=='owner':!ownTeam;document.querySelectorAll('[data-post]').forEach(b=>{b.hidden=kind==='challenges'&&!ownTeam;});$('actCards').innerHTML=data.items.map(x=>card(x).replace('</h3>','</h3>'+window.KicksNearbyCatalogue.badge(x.id))).join('')||'<p>No matching activities yet.</p>';$('actNotice').textContent=`${data.total} ${kind==='games'?(data.total===1?'open game':'open games'):(data.total===1?'challenge':'challenges')} · Page ${data.page}`+(readOnly?' · Viewing only':kind==='challenges'&&!ownTeam?' · Only a current team captain may send a challenge.':'');KicksPager.mount($('actPages'),{page:data.page,total:data.total,size:data.pageSize||12,attribute:'data-act-page',label:'activities'});}catch(e){$('actNotice').textContent=e.message;$('actCards').replaceChildren();}}
 function challengeMarkup(x){
  const applications=x.requests||[];
  const controls=`${x.paymentUrl?`<a class="act-btn" href="${esc(x.paymentUrl)}">Complete payment</a>`:''}${x.canRespond?'<button class="act-btn" data-act-decision="accept">Accept challenge</button><button class="act-btn secondary" data-act-decision="reject">Decline</button>':''}${x.canWithdraw?'<button class="act-btn secondary" data-act-decision="withdraw">Close challenge</button>':''}${x.canWithdrawApplication?'<button class="act-btn secondary" data-act-application-withdraw>Withdraw application</button>':''}`;
  const apply=x.canApply?'<section class="challenge-apply"><h3>Apply with your team</h3><label>A note to the host captain <span>(optional)</span><textarea id="actApplicationNote" rows="3" maxlength="300" dir="auto" placeholder="Introduce your squad or ask about the match."></textarea></label><button type="button" class="act-btn" data-act-apply>Send team application</button><p>The host captain chooses the opponent. Applying does not reserve a pitch or take payment.</p></section>':'';
  const requests=x.isHost?`<section class="challenge-applications"><h3>${x.openPosting?'Team applications':'Teams & responses'}</h3>${applications.length?applications.map(r=>`<article class="challenge-application"><div class="challenge-applicant"><span class="challenge-team-mark" aria-hidden="true">${esc(r.team.split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join(''))}</span><div><h4 dir="auto">${esc(r.team)}</h4><p>${esc(r.city)} · ${esc(r.format)} · ${r.players} players</p></div><span class="challenge-request-status">${esc(r.status)}</span></div>${r.note?`<p class="challenge-application-note" dir="auto">${esc(r.note)}</p>`:''}${x.openPosting&&r.status==='Pending'?`<div class="act-actions"><button class="act-btn" data-act-request="${r.id}" data-review-decision="accept">Choose this team</button><button class="act-btn secondary" data-act-request="${r.id}" data-review-decision="reject">Decline</button></div>`:''}</article>`).join(''):'<p>No teams have applied yet. Your open challenge can be found on the challenge board.</p>'}</section>`:'';
  const facts=[['Kick-off · Amman',schedule(x)],['Format',esc(x.format)+' · '+x.durationMinutes+' min'],['Location',esc([x.field,x.city].filter(Boolean).join(' · '))],['Pitch',x.reserved?'Reserved':x.field?'Proposed':'To be agreed']];
  if(x.quotedPrice!=null)facts.push(['Pitch total',Number(x.quotedPrice).toFixed(2)+' JOD']);
  if(x.reservation)facts.push(['Reservation #'+x.reservation.id,esc(x.reservation.status)]);
  const info=x.isHost?'Review applications and choose one opponent.':x.canApply?'The host captain chooses the opponent.':x.ownRequest?'Your captain can follow the response here.':'Only captains of teams with the same format can apply.';
  return `<div class="duel-sheet">
    <div><section class="duel-face">
     <h1 class="visually-hidden">${esc(x.host)} vs ${esc(x.target||'Open spot')}</h1>
     ${label(x)}${matchup(x)}
     ${x.note?`<blockquote dir="auto">${esc(x.note)}</blockquote>`:''}
    </section>${requests}</div>
    <aside class="duel-brief">
      <h2 data-record-layout="true">Match details</h2>
      <dl>${facts.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${x.openPosting?`<p>${info}</p>`:''}
      ${x.ownRequest?`<p>${x.openPosting?'Your application':'Your team response'} · <strong>${esc(x.ownRequest.status)}</strong></p>`:''}
      ${x.field&&x.isHost&&x.openPosting?'<p>Choosing a team rechecks the pitch and price. Complete payment to confirm.</p>':''}
      ${apply}<div class="act-actions">${controls}</div>
      <p id="actDetailError" role="alert"></p>
    </aside>
  </div>`;
 }
 function gamePageMarkup(x){
   const left=x.availablePlaces??Math.max(0,x.capacity-x.count);
   const fee=x.playerFee>0?Number(x.playerFee).toFixed(2)+' JOD':'Free';
   const fmt=(v,options)=>esc(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Amman',...options}).format(new Date(v)));
   const time=v=>fmt(v,{hour:'2-digit',minute:'2-digit',hour12:false});
   const arabic=document.documentElement.lang.startsWith('ar');
   const instructions=arabic?'انضم الآن بدون دفع. عند اكتمال العدد يصلك إشعار للدفع خلال 30 دقيقة، وإلا يُتاح مقعدك لغيرك. رسوم المباراة غير مستردّة.':'Join now and pay when the game fills up. You’ll have 30 minutes to pay before your spot reopens. Game fees are non-refundable.';
   const state=x.paymentPending?(arabic?'اكتمل العدد. ادفع قبل '+time(x.paymentDeadline)+' بتوقيت عمّان.':'The game filled up. Pay by '+time(x.paymentDeadline)+' Amman time.'):
     x.waitingForRoster?(arabic?'انضممت للمباراة. سنخبرك عند اكتمال العدد.':'You’re on the list. We’ll notify you when the game fills up.'):
     x.joined&&x.status!=='Cancelled'?(arabic?'مشاركتك مؤكدة.':'Your spot is confirmed.'):'';
   const canPlay=role==='player'&&x.canJoin&&!x.paymentPending;
   const positions=[['Goalkeeper',79],['Defender',63],['Midfielder',47],['Forward',21]];
   const fact=(icon,label,value)=>`<div><dt>${gameIcon(icon)}${label}</dt><dd>${value}</dd></div>`;
   return `<div class="match-overview">
     <div class="match-cover">
       <img src="${esc(x.image)}" alt="">
       <span class="match-status">${esc(x.status)}</span>
       <div><h1 dir="auto">${esc(x.title)}</h1>
       <a href="/fields/details?id=${x.fieldId}"><i class="bi bi-geo-alt"></i> <bdi>${esc(x.field)}</bdi> · ${esc(x.city)} <i class="bi bi-arrow-up-right"></i></a></div>
     </div>
     <section class="match-panel">
       <div class="match-date"><i class="bi bi-calendar3"></i><b>${fmt(x.startsAt,{weekday:'short',day:'numeric',month:'short'})}</b>
         <strong dir="ltr">${time(x.startsAt)} – ${time(x.endsAt)}</strong><span>Amman time</span></div>
       <dl class="fixture-specs">
         ${fact('pitch','Match format',esc(x.format||'Not specified'))}
         ${fact('stopwatch','Duration',esc(x.durationMinutes)+' min')}
         ${fact('bar-chart','Player level',esc(x.level||'All levels'))}
       </dl>
       <div class="match-roster"><b>${x.count} / ${x.capacity} players</b><span>${left} ${left===1?'spot':'spots'} left</span></div>
       <div class="match-meter" aria-hidden="true">${Array.from({length:x.capacity},(_,i)=>`<span class="${i<x.count?'taken':i<x.capacity-left?'held':''}"></span>`).join('')}</div>
     </section>
     <section class="match-rules"><h2 data-record-layout="true">How joining works</h2>
       <p>Direct joining: no owner approval. Leaving is allowed until one hour before start.</p>
       <p>${x.playerFee>0?instructions:'Free to join. No payment required.'}</p>
     </section>
     ${x.isOwner?'<section class="match-panel"><h2>Current joined players</h2>'+x.participants.map(p=>`<div class="act-participant">${esc(p.name)} · ${esc(p.position)} · ${esc(p.status)}</div>`).join('')+'</section>':''}
   </div>
   <aside id="reserve" class="match-panel match-reserve" tabindex="-1">
     <div class="match-fee">
       <h2 id="actPaymentTitle" data-record-layout="true">${canPlay||x.paymentPending?'Reserve your place':'Game details'}</h2>
       <div><strong>${fee}</strong><span>Per player</span></div>
     </div>
     ${state?'<p role="status">'+state+'</p>':x.participation==='Left'?'<p>You previously left this game.</p>':''}
     ${!canPlay&&!x.paymentPending&&!x.joined&&!x.canManage?'<p>'+esc(x.status)+'</p>':''}
     ${canPlay?`<fieldset class="role-picker">
       <legend>Your playing position</legend>
       <div class="pitch-positions">
       ${positions.map(([pos,y])=>`<label>
         <input type="radio" name="match-role" value="${pos}" ${pos==='Midfielder'?'checked':''}>
         <svg viewBox="0 0 74 98" aria-hidden="true" fill="none">
           <defs>
             <linearGradient id="turf-${pos}" x2=".25" y2="1">
               <stop stop-color="#55ad6a"/><stop offset="1" stop-color="#177149"/>
             </linearGradient>
             <linearGradient id="kit-${pos}" x2=".6" y2="1">
               <stop stop-color="#fff"/><stop offset=".55" stop-color="currentColor"/><stop offset="1" stop-color="currentColor"/>
             </linearGradient>
           </defs>
           <rect x="2" y="4" width="70" height="93" rx="8" fill="#104830"/>
           <rect x="2" y="1" width="70" height="93" rx="8" fill="url(#turf-${pos})"/>
           <path stroke="#fff" stroke-opacity=".095" stroke-width="10" d="M2 16H72M2 36H72M2 56H72M2 76H72"/>
           <g stroke="#fff" stroke-opacity=".8" stroke-width="1.25">
             <rect x="7" y="6" width="60" height="83" rx="1.5"/>
             <circle cx="37" cy="47.5" r="10"/>
             <path d="M7 47.5H67M18 6V21H56V6M28 6V12H46V6M30 21Q37 29 44 21M18 89V74H56V89M28 89V83H46V89M30 74Q37 66 44 74"/>
             <path d="M7 11Q12 11 12 6M62 6Q62 11 67 11M7 84Q12 84 12 89M62 89Q62 84 67 84"/>
           </g>
           <g transform="translate(37 ${y})">
             <ellipse cy="12" rx="13" ry="3" fill="#092c20" opacity=".45"/>
             <g class="role-pin" stroke="#102234" stroke-width="1.6" stroke-linejoin="round">
               <path fill="url(#kit-${pos})" d="M-5-11Q0-6 5-11L12-8 16 0 10 3 8 0V12H-8V0L-10 3-16 0-12-8Z"/>
               <path stroke-opacity=".45" d="M-14-3L-9 0M14-3L9 0M-7 9H7"/>
               <path d="M-4 6 0-4H3L-1 6Z" fill="#102234" stroke="none"/>
             </g>
           </g>
         </svg>
         <span>${pos}</span>
         <i class="bi bi-check-circle-fill" aria-hidden="true"></i>
       </label>`).join('')}
       </div>
     </fieldset>`:''}
     <div class="act-actions">
       ${x.paymentPending?`<a class="act-btn" href="${esc(x.paymentUrl)}">Complete payment</a>`:''}
       ${canPlay?`<button class="act-btn" data-act-join="${x.id}">Join Game</button>`:''}
       ${role==='anonymous'&&x.canJoin?'<a class="act-btn" href="/auth/login">Log in to join</a>':''}
       ${role==='player'&&x.canLeave?'<button class="act-btn secondary" data-act-leave>Leave Game</button>':''}
       ${x.canManage?'<button class="act-btn secondary" data-act-edit>Edit details</button><button class="act-btn secondary" data-act-cancel>Cancel Game</button>':''}
     </div>
     <p id="actDetailError" role="alert"></p>
   </aside>`;
 }
 async function detail(id){
   if(kind==='games'&&!gamePage){location.assign(gameUrl(id));return;}
   if(kind==='challenges'&&!duelPage){location.assign(duelUrl(id));return;}
   renderDetail(await request(endpoint+'/'+id));
 }
 function renderDetail(x){
   current=x;
   const container=$('actDetailBody');
   container.innerHTML=gamePage?gamePageMarkup(x):challengeMarkup(x);
   if(x.payment)(container.querySelector('.duel-brief')||container).insertAdjacentHTML('beforeend',`<p>${esc(x.payment.status)}${x.payment.financialReview?' · Manual financial review required.':''}</p>`);
   if(gamePage){
     $('actNotice').textContent='';
     gamePayments(container,[x]);
     if(location.hash==='#reserve')$('reserve').focus();
     return;
   }
   $('actNotice').textContent='';
   challengePayments(container,x);
 }

 function times(){const duration=Number($('activityDuration').value);$('activityHour').innerHTML=Array.from({length:11-duration/60},(_,n)=>`<option value="${13+n}">${13+n}:00–${13+n+duration/60}:00</option>`).join('');}
 async function fields(){const data=await request('/api/activity-fields?page='+(++fieldPage));$('activityField').insertAdjacentHTML('beforeend',data.items.map(f=>`<option value="${f.id}">${esc(f.name)} · ${esc(f.format)} · ${Number(f.hourlyPrice).toFixed(2)} JOD/hour</option>`).join(''));$('actMoreFields').hidden=fieldPage*20>=data.total;}
 async function editor(edit=false){editing=edit?current:null;quote=null;fieldPage=0;$('actFormError').textContent='';$('actEditorTitle').textContent=editing?'Edit Open Game':kind==='games'?'Create Open Game':'Publish a challenge';const x=editing;
  $('actForm').innerHTML=`<div class="act-fields">${editing?'<p class="wide">Field, start and duration are fixed to preserve participant history. Cancel and recreate to change the schedule.</p>':`<label class="wide">${kind==='games'?'Your field':'Pitch'}<select name="FieldId" id="activityField" required><option value="">${kind==='games'?'Select your field':'Select a pitch'}</option></select></label><button class="act-btn secondary wide" type="button" id="actMoreFields">More fields</button><label>Date (Amman)<input type="date" name="Date" required></label><label>Duration<select name="DurationMinutes" id="activityDuration"><option value="60">1 Hour</option><option value="120">2 Hours</option></select></label><label>Start / end<select name="Hour" id="activityHour"></select></label>`}${kind==='games'?`<label class="wide">Game title<input name="Title" maxlength="120" value="${esc(x?.title||'')}" ${editing?'required':''}></label><label>Maximum players<input name="Capacity" type="number" min="2" max="30" value="${x?.capacity||10}" required></label><label>Player skill level<select name="Level" required><option value="" disabled ${editing?'':'selected'}>Select player level</option>${['All levels','Beginner','Casual','Intermediate','Advanced','Competitive'].concat(editing&&x?.level&&!['All levels','Beginner','Casual','Intermediate','Advanced','Competitive'].includes(x.level)?[x.level]:[]).map(level=>`<option value="${esc(level)}" ${editing&&x?.level===level?'selected':''}>${esc(level)}</option>`).join('')}</select></label>${editing?`<p class="wide">Player price: ${Number(x?.playerFee||3).toFixed(2)} JOD. The published price stays fixed.</p>`:'<label>Price per player (JOD)<input name="PlayerFee" type="number" min="0.50" max="99999" step="0.01" value="3" required><small>Minimum 0.50 JOD. Players pay online to confirm their place.</small></label>'}`:'<label class="wide">Message<textarea name="Note" maxlength="300"></textarea></label><p class="wide">Publish your challenge and let teams apply. Choose an opponent from the applications. If you select a pitch, its availability is checked again and your captain completes payment. Posting alone does not reserve a pitch.</p>'}</div><div class="act-actions"><button class="act-btn" id="actSave">${editing?'Save details':kind==='games'?'Review session':'Publish challenge'}</button></div>`;
  if(!editing){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));$('actForm').elements.Date.min=`${parts.year}-${parts.month}-${parts.day}`;times();$('activityDuration').onchange=times;await fields();$('actMoreFields').onclick=()=>fields().catch(e=>$('actFormError').textContent=e.message);}$('actEditor').showModal();
 }
 function confirm(text,operation){$('actConfirmText').textContent=text;$('actConfirmError').textContent='';$('actConfirmButton').onclick=async()=>{if(busy)return;busy=true;$('actConfirmButton').disabled=true;try{await operation();$('actConfirm').close();}catch(e){$('actConfirmError').textContent=e.message;}finally{busy=false;$('actConfirmButton').disabled=false;}};$('actConfirm').showModal();}
 $('actForm').onsubmit=async event=>{event.preventDefault();if(busy)return;busy=true;$('actSave').disabled=true;$('actFormError').textContent='';try{const fd=new FormData(event.target);if(editing){fd.set('Version',editing.version);await request('/games/'+editing.id+'/edit',fd);$('actEditor').close();await list();await detail(editing.id);}else if(kind==='games'){quote=await request('/games/quote',fd);confirm(`${local(quote.startsAt)}–${local(quote.endsAt)} · ${quote.durationMinutes} minutes · ${quote.capacity} players. This reserves your field interval. ${quote.playerFee>0?Number(quote.playerFee).toFixed(2)+' JOD per player · players have 30 minutes to pay when all seats are taken.':'Free to join.'}`,async()=>{const result=await request('/games',body({Token:quote.token}));$('actEditor').close();await list();await detail(result.id);});}else{const result=await request('/challenges',fd);$('actEditor').close();await list();await detail(result.id);}}catch(e){$('actFormError').textContent=e.message;}finally{busy=false;$('actSave').disabled=false;}};
 document.addEventListener('click',async event=>{const b=event.target.closest('button');if(!b)return;try{if(b.dataset.actClose){$(b.dataset.actClose).close();return;}if(b.id==='actCreate'||b.hasAttribute('data-post')){await editor();return;}if(b.dataset.actPage){page=Number(b.dataset.actPage);await list();if(kind==='challenges')root.scrollIntoView();return;}if(b.dataset.actView){await detail(Number(b.dataset.actView));return;}if(b.dataset.actJoin){if(busy)return;busy=true;b.disabled=true;try{const game=await request('/api/games/'+b.dataset.actJoin),position=playingPosition();if(game.paymentPending||!game.canJoin){await detail(game.id);return;}await request('/games/'+game.id+'/join',body({Position:position}));await list();await detail(game.id);}finally{busy=false;b.disabled=false;}return;}if(b.hasAttribute('data-act-edit')){await editor(true);return;}if(b.hasAttribute('data-act-leave'))confirm('Leave this game? At least one hour must remain before start. Game fees are non-refundable.',async()=>{await request('/games/'+current.id+'/leave',body({}));await list();await detail(current.id);});if(b.hasAttribute('data-act-cancel'))confirm('Cancel this upcoming game and release the field interval? Participation history remains. Game fees are non-refundable.',async()=>{await request('/games/'+current.id+'/cancel',body({Version:current.version}));await list();await detail(current.id);});if(b.hasAttribute('data-act-apply')){if(busy)return;busy=true;b.disabled=true;try{await request('/challenges/'+current.id+'/apply',body({Note:$('actApplicationNote')?.value||''}));await list();await detail(current.id);}finally{busy=false;b.disabled=false;}return;}if(b.hasAttribute('data-act-application-withdraw')){confirm('Withdraw your team application?',async()=>{await request('/challenges/'+current.id+'/application/withdraw',body({}));await list();await detail(current.id);});return;}if(b.dataset.actRequest){const requestId=Number(b.dataset.actRequest),decision=b.dataset.reviewDecision;const applicant=current.requests?.find(r=>r.id===requestId);if(!applicant)return;if(decision==='accept'&&current.isHost&&current.quotedPrice>0){await detail(current.id);return;}confirm((decision==='accept'?'Choose ':'Decline ')+applicant.team+'?',async()=>{await request('/challenges/'+current.id+'/requests/'+requestId+'/'+decision,body({Version:current.version}));await list();await detail(current.id);});return;}if(b.dataset.actDecision)confirm(b.dataset.actDecision==='accept'?'Accept this challenge? A priced pitch is held until the host captain completes payment.':'Confirm '+b.dataset.actDecision+' of this pending proposal?',async()=>{await request('/challenges/'+current.id+'/'+b.dataset.actDecision,body({Version:current.version}));await list();await detail(current.id);});}catch(e){if((gamePage||duelPage)&&$('actDetailError'))$('actDetailError').textContent=e.message;else $('actNotice').textContent=e.message;}});
 if(kind==='challenges'){startDuels();return;}
 if(gamePage){
   if(mode==='mine'||mode==='joined')document.querySelector('.match-back').search='?mode='+mode;
   const id=Number(new URLSearchParams(location.search).get('id'));
   if(Number.isSafeInteger(id)&&id>0)detail(id).catch(e=>$('actNotice').textContent=e.message);
   else location.replace('/open-games');
   return;
 }
 if(root.closest('.pickup')){
   const bar=document.createElement('div');
   bar.className='games-results';
   $('actNotice').before(bar);
   bar.append($('actNotice'));
   bar.insertAdjacentHTML('beforeend',`<div class="games-view" role="group" aria-label="Results layout">
     <button type="button" aria-label="List view" aria-pressed="true" data-layout="list"><i class="bi bi-list-ul" aria-hidden="true"></i></button>
     <button type="button" aria-label="Grid view" aria-pressed="false" data-layout="grid"><i class="bi bi-grid" aria-hidden="true"></i></button>
   </div>`);
   const views=bar.querySelectorAll('[data-layout]');
   for(const view of views)view.addEventListener('click',()=>{
     $('actCards').classList.toggle('games-grid',view.dataset.layout==='grid');
     views.forEach(btn=>btn.setAttribute('aria-pressed',String(btn===view)));
   });
 }
 // Update an already open reservation without interrupting checkout or a position choice.
 if(gamePage && role==='player'){
   let refreshing=false;
   const checkSeat=async()=>{
     const before=current;
     if(document.hidden||busy||refreshing||!before||(!before.waitingForRoster&&!before.paymentPending))return;
     refreshing=true;
     try{
       const next=await request(endpoint+'/'+before.id);
       if(current===before&&!busy&&(before.waitingForRoster!==next.waitingForRoster||before.paymentPending!==next.paymentPending||before.paymentUrl!==next.paymentUrl||before.status!==next.status))
         renderDetail(next);
     }catch{ /* Keep the current view and retry on the next visible tick. */ }
     finally{refreshing=false;}
   };
   document.addEventListener('visibilitychange',checkSeat);
   setInterval(checkSeat,15000);
 }
 $('actFilters').onsubmit=e=>{e.preventDefault();mode=$('actMode').value;page=1;list();};$('actMode').onchange=()=>{mode=$('actMode').value;page=1;list();};
 list().then(()=>{const id=Number(new URLSearchParams(location.search).get('id'));if(kind==='games'&&id>0)detail(id).catch(e=>$('actNotice').textContent=e.message);else if(kind==='games'&&role==='owner'&&new URLSearchParams(location.search).get('create')==='1')editor().catch(e=>$('actNotice').textContent=e.message);});
})();
