'use strict';
(()=>{
 const root=document.getElementById('sqlTournaments');if(!root)return;
 const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),role=root.dataset.role,isDetail=root.dataset.detail==='true',id=Number(new URLSearchParams(location.search).get('id'));
 const local=v=>v?new Date(v).toLocaleString('en-GB',{timeZone:'Asia/Amman',dateStyle:'medium',timeStyle:'short'}):'Not scheduled';
 const token=()=>JSON.parse($('kicks-auth-state').textContent).token,fd=o=>{const f=new FormData();for(const[k,v]of Object.entries(o))if(v!==null&&v!==undefined&&v!=='')f.set(k,v);return f;};
 async function request(url,data){if(data)data.set('__RequestVerificationToken',token());const r=await fetch(url,{credentials:'same-origin',cache:'no-store',...(data?{method:'POST',body:data}:{})});if(r.redirected)throw Error('Sign in with an Active account to continue.');const json=(r.headers.get('content-type')||'').includes('json')?await r.json():{};if(!r.ok)throw Error(json.message||'This action could not be completed. Refresh and retry.');return json;}
 let current=null,editing=false,matchAction=null,currentMatch=null,busy=false,page=1,generation=0,fieldPage=0;
 const params=new URLSearchParams(location.search);
 let mode=params.get('mode')||'browse';
 const choices=[['browse','All tournaments'],...(role==='owner'?[['mine','My tournaments']]:role==='player'?[['registered','My team & history']]:[])];
 if(!choices.some(x=>x[0]===mode))mode='browse';
 $('tuMode').innerHTML=choices.map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('');
 $('tuMode').value=mode;
 $('tuCreate').hidden=role!=='owner';
 $('tuListing').hidden=isDetail;
 if(isDetail){
   params.delete('id');
   $('cupBack').search=params.toString();
   $('cupBack').hash='sqlTournaments';
 }else{
   page=Math.max(1,Math.min(100000,parseInt(params.get('page'),10)||1));
   $('tuSearch').value=(params.get('search')||'').slice(0,120);
   for(const [key,control] of [['stage','cupStage'],['format','cupSize'],['fee','cupCost']]){
     $(control).value=params.get(key)||'';
     if($(control).selectedIndex<0)$(control).selectedIndex=0;
     $(control).onchange=()=>{page=1;list()};
   }
   $('cupModes').innerHTML=choices.map(([key,label])=>`<button data-cup-mode="${key}">${label}</button>`).join('');
   $('cupModes').onclick=e=>{
     if(!e.target.dataset.cupMode)return;
     $('tuMode').value=e.target.dataset.cupMode;
     $('tuMode').dispatchEvent(new Event('change',{bubbles:true}));
   };
 }
 const fee=t=>Number(t.entryFee)>0?Number(t.entryFee).toFixed(2)+' JOD':'Free';
 const capacity=t=>`<div class="season-count"><span>Teams registered</span><b>${t.count} / ${t.capacity}</b></div><progress max="${t.capacity}" value="${t.count}" aria-label="Teams registered"></progress>`;
 const status=t=>`<span class="season-state ${t.status==='Registration Open'?'accepting':''}">${esc(t.status)}</span>`;
 function card(t){
   const link='tournament-details.html?'+esc(new URLSearchParams({id:t.id,...Object.fromEntries(params)}));
   return `<article class="season-item" data-tournament-id="${t.id}">
     <div class="season-cover"><img loading="lazy" alt="" src="${esc(t.image)}">${status(t)}<span>${esc(t.format)}</span></div>
     <div class="season-summary">
       <h3 dir="auto">${esc(t.name)}</h3>
       ${window.KicksNearbyCatalogue?.badge(t.id)||''}
       <p><i class="bi bi-geo-alt"></i><bdi>${esc(t.field)}</bdi> · ${esc(t.city)}</p>
       <p><i class="bi bi-calendar3"></i>${esc(local(t.startsAt))}</p>
       ${capacity(t)}
       <div class="season-price"><div><small>Entry / team</small><strong>${fee(t)}</strong></div>
       <a href="${link}" aria-label="Explore ${esc(t.name)}">${['Completed','In Progress','Scheduled'].includes(t.status)?'View bracket':'View details'} <i class="bi bi-arrow-up-right"></i></a></div>
     </div></article>`;
 }
 window.addEventListener('kicks-nearby-change',()=>{if(!isDetail){page=1;list();}});
 async function list(){
   const g=++generation;
   $('tuNotice').textContent='Loading tournaments…';
   root.querySelectorAll('[data-cup-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cupMode===mode)));
   const filters={Mode:mode,Page:page,Search:$('tuSearch').value.trim(),Stage:$('cupStage').value,Format:$('cupSize').value,Fee:$('cupCost').value};
   try{
     const url='/api/tournaments?'+new URLSearchParams(filters);
     const data=window.KicksNearbyCatalogue?await window.KicksNearbyCatalogue.load('tournaments',url):await request(url);
     if(g!==generation)return;
     page=filters.Page=data.page;
     for(const [name,value] of Object.entries(filters)){
       const key=name.toLowerCase();
       if(!value||key==='page'&&value===1||key==='mode'&&value==='browse')params.delete(key);
       else params.set(key,value);
     }
     params.delete('id');
     history.replaceState(history.state,'',location.pathname+(params.size?'?'+params:'')+location.hash);
     $('tuCards').innerHTML=data.items.map(card).join('')||'<div class="season-empty"><h3>No matching tournaments</h3><p>Try another city or clear your filters.</p><button class="tu-btn" id="cupClear">Clear filters</button></div>';
     if($('cupClear'))$('cupClear').onclick=()=>{for(const key of ['tuSearch','cupStage','cupCost','cupSize'])$(key).value='';$('tuMode').value='browse';$('tuMode').dispatchEvent(new Event('change',{bubbles:true}));};
     $('tuNotice').textContent=`${data.total} ${data.total===1?'tournament':'tournaments'} · Amman time`;
     $('tuPages').hidden=data.total<=(data.pageSize||12);
     KicksPager.mount($('tuPages'),{page,total:data.total,size:data.pageSize||12,attribute:'data-tu-page',label:'tournaments'});
   }catch(e){if(g===generation){$('tuNotice').textContent=e.message;$('tuCards').replaceChildren();$('tuPages').replaceChildren();}}
 }
 function crest(entry){
   return entry?.badge?.startsWith('/media/teams/')?`<img class="season-badge" loading="lazy" src="${esc(entry.badge)}?crest=true" alt="">`:'<i class="bi bi-shield" aria-hidden="true"></i>';
 }
 function fixture(m){
   return `<article class="tree-game" data-match-id="${m.id}">
     <header><span>Match ${m.matchNumber}</span><span>${m.isBye?'Automatic bye':esc(m.status||'History')}</span></header>
     ${m.slots.map((s,i)=>{
       const source=current.matches.find(x=>x.id===s.sourceMatchId);
       const name=s.team||(source?'Winner of match '+source.matchNumber:m.isBye?'BYE':'To be decided');
       const win=s.registrationId!=null&&s.registrationId===m.winnerRegistrationId;
       const target=source?.canResult&&m.status==='Draft'?` data-advance-from="${source.id}" role="button" tabindex="0" aria-label="Advance winner of match ${source.matchNumber} here"`:'';
       const content=`${crest(current.entries.find(e=>e.id===s.registrationId))}<bdi>${esc(name)}</bdi><b>${(i?m.awayScore:m.homeScore)??(win?'✓':'–')}</b>`;
       return m.canResult?`<button type="button" class="tree-slot tree-pick" draggable="true" data-advance-match="${m.id}" data-advance-team="${s.registrationId}" aria-pressed="false" aria-label="Select ${esc(name)} as winner">${content}</button>`:`<div class="tree-slot ${win?'advancing':''}"${target}>${content}</div>`;
     }).join('')}
     ${m.homePenalties!=null?`<small>Penalties · ${m.homePenalties} – ${m.awayPenalties}</small>`:''}
     ${m.isBye?'':`<small>${m.startsAt?esc(local(m.startsAt))+' – '+esc(new Date(m.endsAt).toLocaleTimeString('en-GB',{timeZone:'Asia/Amman',hour:'2-digit',minute:'2-digit'})):'Unscheduled · No reservation'}</small>`}
     ${m.status==='Scheduled'?'<small>Field booked</small>':m.status==='Cancelled'?'<small>Reserved time released</small>':''}
     <div class="tu-actions">${m.canSchedule?`<button class="tu-btn" data-tu-schedule="${m.id}">${m.startsAt?'Reschedule':'Schedule match'}</button>`:''}${m.canCancel?`<button class="tu-btn secondary" data-tu-cancel-match="${m.id}">Cancel match</button>`:''}</div></article>`;
 }
 let treeObserver,visibility,selectedAdvance=null;
 function connectTree(){
   treeObserver?.disconnect();
   visibility?.disconnect();
   selectedAdvance=null;
   const tree=$('cupTree');
   if(!tree)return;
   const svg=tree.querySelector('svg');
   const boxes=new Map([...tree.querySelectorAll('[data-match-id]')].map(node=>[Number(node.dataset.matchId),node]));
   function draw(){
     const origin=tree.getBoundingClientRect();
     const rects=new Map([...boxes].map(([id,node])=>[id,node.getBoundingClientRect()]));
     if(!origin.width)return;
     const paths=[];
     for(const match of current.matches){
       const end=rects.get(match.id);
       for(const slot of match.slots){
         const start=rects.get(slot.sourceMatchId);
         if(!start||!end)continue;
         const x=start.right-origin.left,y=start.top+start.height/2-origin.top;
         const u=end.left-origin.left,v=end.top+end.height/2-origin.top;
         paths.push(`<path d="M${x} ${y}H${(x+u)/2}V${v}H${u}" pathLength="1" class="${slot.registrationId?'qualified':''}" style="--round:${match.roundNumber-2}"/>`);
       }
     }
     const final=current.matches.find(m=>m.roundNumber===Math.max(...current.matches.map(m=>m.roundNumber)));
     const finalBox=final&&rects.get(final.id),champion=tree.querySelector('.tree-champion .tree-game')?.getBoundingClientRect();
     if(finalBox&&champion){
       const x=finalBox.right-origin.left,y=finalBox.top+finalBox.height/2-origin.top,u=champion.left-origin.left,v=champion.top+champion.height/2-origin.top;
       paths.push(`<path d="M${x} ${y}H${(x+u)/2}V${v}H${u}" class="${current.champion?'qualified':''}"/>`);
     }
     const markup=paths.join('');
     if(svg.dataset.layout!==markup){svg.innerHTML=markup;svg.dataset.layout=markup;}
   }
   treeObserver=new ResizeObserver(draw);
   treeObserver.observe(tree);
   boxes.forEach(node=>treeObserver.observe(node));
   draw();
   const viewport=tree.parentElement;
   if('IntersectionObserver' in window){
     visibility=new IntersectionObserver(entries=>{
       if(entries.some(e=>e.isIntersecting)){
         tree.classList.add('in-view');
         visibility.disconnect();
       }
     });
     visibility.observe(viewport);
   } else tree.classList.add('in-view');
   const controls=$('roundNav');
   connectAdvancement(tree);
   controls.onclick=event=>{
     const button=event.target.closest('[data-round]');
     if(!button)return;
     const round=$(button.dataset.round);
     const game=round.querySelector('.tree-game');
     const behavior=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
     (game||round).scrollIntoView({block:'center',inline:'center',behavior});
     controls.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
     round.focus({preventScroll:true});
   };
 }
 function connectAdvancement(tree){
   function select(button){
     const match=Number(button.dataset.advanceMatch),team=Number(button.dataset.advanceTeam);
     selectedAdvance={match,team};
     tree.querySelectorAll('[data-advance-team]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
     tree.querySelectorAll('[data-advance-from]').forEach(target=>target.classList.toggle('drop-ready',Number(target.dataset.advanceFrom)===match));
     $('tuNotice').textContent='Drop or click the highlighted next-round place to save the winner.';
   }
   async function save(target){
     if(busy||!selectedAdvance||Number(target.dataset.advanceFrom)!==selectedAdvance.match)return;
     const selection=selectedAdvance,match=current.matches.find(m=>m.id===selection.match);
     if(!match?.canResult||!match.slots.some(s=>s.registrationId===selection.team))return;
     busy=true;tree.setAttribute('aria-busy','true');
     try{await request('/tournaments/'+id+'/matches/'+match.id+'/advance',fd({Version:match.version,WinnerRegistrationId:selection.team}));await details();$('tuNotice').textContent='Winner saved and advanced.';}
     catch(error){$('tuNotice').textContent=error.message;}
     finally{busy=false;tree.removeAttribute('aria-busy');}
   }
   tree.addEventListener('click',e=>{const pick=e.target.closest('[data-advance-team]'),target=e.target.closest('[data-advance-from]');if(pick)select(pick);else if(target)save(target);});
   tree.addEventListener('keydown',e=>{const target=e.target.closest('[data-advance-from]');if(target&&(e.key==='Enter'||e.key===' ')){e.preventDefault();save(target);}});
   tree.addEventListener('dragstart',e=>{const pick=e.target.closest('[data-advance-team]');if(!pick||busy){e.preventDefault();return;}select(pick);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',pick.dataset.advanceTeam);});
   tree.addEventListener('dragover',e=>{const target=e.target.closest('[data-advance-from]');if(target&&selectedAdvance?.match===Number(target.dataset.advanceFrom)&&!busy){e.preventDefault();e.dataTransfer.dropEffect='move';}});
   tree.addEventListener('drop',e=>{const target=e.target.closest('[data-advance-from]');if(target){e.preventDefault();save(target);}});
 }
 function bracket(t,rounds){
   const title=r=>r===rounds.length?'Final':r===rounds.length-1?'Semifinals':r===rounds.length-2?'Quarterfinals':'Round of '+2**(rounds.length-r+1);
   if(!t.matches.length)return `<div class="season-wait"><i class="bi bi-diagram-3"></i><div><h3>${t.legacy||t.status==='Cancelled'?'No fixtures':'Waiting for the draw'}</h3><p>Matchups appear once the organizer locks the draw. No match time is reserved.</p></div></div>`;
   return `<nav id="roundNav" aria-label="Jump to round">${rounds.map(r=>`<button data-round="round${r}">${title(r)}</button>`).join('')}</nav>
    <div class="tree-window" tabindex="0" role="region" aria-label="Tournament bracket" dir="ltr">
      <div id="cupTree">
        <svg aria-hidden="true"></svg>
        ${rounds.map(r=>`<section class="tree-column" tabindex="-1" id="round${r}"><h3>${title(r)}</h3><div>${t.matches.filter(m=>m.roundNumber===r).map(fixture).join('')}</div></section>`).join('')}
        <section class="tree-column tree-champion"><h3>Champion</h3><div><div class="tree-game"><div class="tree-slot advancing" ${t.matches.find(m=>m.roundNumber===rounds.length)?.canResult?'data-advance-from="'+t.matches.find(m=>m.roundNumber===rounds.length).id+'" role="button" tabindex="0" aria-label="Choose tournament champion"':''}><i class="bi bi-trophy" aria-hidden="true"></i><bdi>${esc(t.champion?.team||'Drop the final winner here')}</bdi></div></div></div></section>
      </div>
    </div>`;
 }
 async function details(){current=await request('/api/tournaments/'+id);const t=current;$('tuDetail').hidden=false;$('tuNotice').textContent='';const maxRound=Math.max(1,...t.matches.map(m=>m.roundNumber));const rounds=Array.from({length:maxRound},(_,i)=>i+1);const registered=t.entries.filter(e=>e.status==='Registered');
  $('tuDetail').innerHTML=`
   <div class="season-head">
    <section class="season-about">
     <div class="season-photo"><img src="${esc(t.image)}" alt="${esc(t.field)}">${status(t)}</div>
     <div class="season-copy"><h1 dir="auto">${esc(t.name)}</h1>
     <a href="../Fields/field-details.html?id=${t.fieldId}"><i class="bi bi-geo-alt"></i> <bdi>${esc(t.field)}</bdi> · ${esc(t.city)}</a>
     <p>Organized by <bdi>${esc(t.organizer)}</bdi></p>
     ${t.description?`<p dir="auto">${esc(t.description)}</p>`:''}
     ${t.prize?`<p><i class="bi bi-trophy"></i> <bdi>${esc(t.prize)}</bdi></p>`:''}</div>
    </section>
    <aside class="season-entry">
      <h2>Tournament info</h2>
      <dl>
       <div><dt>Format</dt><dd>${esc(t.format)} · ${esc(t.system)}${t.matchDurationMinutes?' · '+t.matchDurationMinutes+' min':''}</dd></div>
       <div><dt>Match dates · Amman</dt><dd>${esc(local(t.startsAt))} – ${esc(local(t.endsAt))}</dd></div>
       <div><dt>Registration window</dt><dd>${esc(local(t.registrationOpensAt))} – ${esc(local(t.registrationClosesAt))}</dd></div>
       <div><dt>Entry / team</dt><dd>${fee(t)}${t.entryFee>0?' · '+esc(t.payment):''}</dd></div>
      </dl>
      ${capacity(t)}
      ${t.heldCount?'<p>'+t.heldCount+' places on hold</p>':''}
      ${role==='player'&&!t.canRegister&&!t.ownRegistration&&t.status==='Registration Open'?`<p>Registration is for team captains with a ${esc(t.format)} squad.${t.entryFee>0?' Paid entry needs at least 30 minutes before registration closes.':''}</p>`:''}
      ${t.ownPayment?`<p class="tu-payment-state">Sandbox payment: ${esc(t.ownPayment.status)} · ${t.ownPayment.isSimulated?Number(t.ownPayment.amountJod).toFixed(2)+" JOD · Local simulation":(t.ownPayment.amountUsdCents/100).toFixed(2)+" USD"}${t.ownPayment.financialReview?" · Manual financial review required; no automatic refund.":""}</p>`:""}${t.ownRegistration?'<p class="tu-own-entry">Your team: '+esc(t.ownRegistration.status)+(t.ownRegistration.status==='Registered'&&t.entryFee>0?(t.cliqDemoEnabled?' — Demo payment':' — paid online'):'')+'</p>':''}<div class="tu-actions">${t.paymentUrl?(t.paymentUrl.startsWith('/payments/cliq/')?`<a class="tu-btn" href="${esc(t.paymentUrl)}">Review payment</a>`:'<div id="tuPaymentSelection"></div>'):""}${t.canRegister?(t.entryFee>0?'<div id="tuPaymentSelection"></div>':'<button class="tu-btn" data-tu-register>Register Team</button>'):''}${t.canWithdraw?'<button class="tu-btn secondary" data-tu-withdraw>Withdraw Team</button>':''}${role==='anonymous'?'<a href="../Auth/login.html">Log in as your team captain</a>':''}${t.canManage?'<button class="tu-btn secondary" data-tu-edit>Edit Tournament</button><button class="tu-btn secondary" data-tu-cancel>Cancel Tournament</button>':''}</div>
    </aside>
   </div>
   ${t.legacy?'<p>Legacy tournament history is read-only.</p>':''}
   ${t.champion?`<section class="season-champ" id="tuChampion"><img alt="" src="/assets/home-premium/glory-trophy.png"><div>Champion<strong dir="auto">${esc(t.champion.team)}</strong></div></section>`:''}
   <section class="season-block">
    <h2>Registered teams · ${t.count} / ${t.capacity}</h2>
    <p>${t.entryFee>0?'Payment holds a place for 30 minutes. Complete the demo payment to confirm entry.':'Free entry confirms immediately.'}</p>
    <div class="season-roster">${registered.map(e=>`<div data-registration-id="${e.id}">${crest(e)}<div><strong dir="auto">${esc(e.team)}</strong><small>${e.rosterCount} players</small></div></div>`).join('')||'<p>No teams registered yet.</p>'}</div>
   </section>
   <section class="season-block" id="tuBracketSection">
     <h2>Knockout bracket</h2>
     <p>Shuffle teams to create the bracket. After a scheduled match ends, drag its winner to the highlighted next-round place. On mobile or keyboard, select the team, then its destination. Winners are saved immediately and cannot be changed.</p>
     ${bracket(t,rounds)}
     ${t.canGenerate?'<div class="tu-actions tree-draw-actions"><button class="tu-btn" data-tu-draw><i class="bi bi-shuffle" aria-hidden="true"></i> Shuffle teams & show bracket</button></div>':''}
   </section>`;

  connectTree();
  const paymentHost=$('tuPaymentSelection');if(paymentHost){if(t.paymentUrl)KicksPayments.existing(paymentHost,t.paymentUrl);else KicksPayments.inline(paymentHost,{key:'tournament:'+id,amount:t.entryFee,summary:t.name+' · Team entry',create:()=>request('/tournaments/'+id+'/register',fd({}))},async()=>{await details();});}
 }
 function ammanInput(date){const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(p=>[p.type,p.value]));return`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;}
 async function fields(){const data=await request('/api/activity-fields?page='+(++fieldPage));$('tuField').insertAdjacentHTML('beforeend',data.items.map(f=>`<option value="${f.id}">${esc(f.name)} · ${esc(f.format)}</option>`).join(''));$('tuMoreFields').hidden=fieldPage*20>=data.total;}
 async function editor(edit=false){editing=edit;fieldPage=0;$('tuFormError').textContent='';const t=edit?current:null,locked=t?.coreLocked,start=t?.startsAt?.slice(0,16)||ammanInput(new Date(Date.now()+3*86400000)).slice(0,10)+'T13:00',end=t?.endsAt?.slice(0,16)||ammanInput(new Date(Date.now()+6*86400000)).slice(0,10)+'T23:00';
  $('tuEditorTitle').textContent=edit?'Edit Tournament':'Create Tournament';$('tuForm').innerHTML=`<div class="tu-fields"><label class="wide">Tournament name<input name="Name" maxlength="120" required value="${esc(t?.name||'')}"></label><label class="wide">Description<textarea name="Description" maxlength="2000">${esc(t?.description||'')}</textarea></label><label class="wide">Your field<select name="FieldId" id="tuField" ${edit?'disabled':'required'}>${edit?`<option value="${t.fieldId}">${esc(t.field)}</option>`:'<option value="">Choose your field</option>'}</select></label>${!edit?'<button type="button" class="tu-btn secondary wide" id="tuMoreFields">More fields</button>':''}<label>Registration opens (Amman)<input type="datetime-local" name="RegistrationOpensLocal" required value="${t?.registrationOpensAt?.slice(0,16)||ammanInput(new Date(Date.now()-60000))}" ${locked?'disabled':''}></label><label>Registration closes (Amman)<input type="datetime-local" name="RegistrationClosesLocal" required value="${t?.registrationClosesAt?.slice(0,16)||start.slice(0,10)+'T12:00'}" ${locked?'disabled':''}></label><label>Event starts (Amman)<input type="datetime-local" step="3600" name="StartsLocal" required value="${start}" ${locked?'disabled':''}></label><label>Event ends (Amman)<input type="datetime-local" step="3600" name="EndsLocal" required value="${end}" ${locked?'disabled':''}></label><label>Maximum teams<input name="Capacity" type="number" min="2" max="64" required value="${t?.capacity||8}" ${locked?'disabled':''}></label><label>Match duration<select name="MatchDurationMinutes" ${locked?'disabled':''}><option value="60" ${t?.matchDurationMinutes===60?'selected':''}>1 Hour</option><option value="120" ${t?.matchDurationMinutes===120?'selected':''}>2 Hours</option></select></label><label>Registration fee (JOD)<input name="EntryFee" type="number" min="0" max="9999999999.99" step="0.01" required value="${t?.entryFee||0}" ${locked?'disabled':''}></label><label>Format<select name="System" ${locked?'disabled':''}><option>Single elimination</option></select></label><label>Prize description<input name="Prize" maxlength="200" value="${esc(t?.prize||'')}"></label><label>Level<input name="Level" maxlength="40" value="${esc(t?.level||'All levels')}"></label><p class="wide">2–64 teams; automatic byes where needed. Registration locks at the deadline or when a full draw is finalized. Paid team entry is paid online; free entry is confirmed straight away. Field and match settings become fixed after the first entry.</p></div><div class="tu-actions"><button class="tu-btn" id="tuSave">${edit?'Save Tournament':'Review Tournament'}</button></div>`;
  if(!edit){await fields();$('tuMoreFields').onclick=()=>fields().catch(e=>$('tuFormError').textContent=e.message);}$('tuEditor').showModal();
 }
 function confirm(text,action){$('tuConfirmText').textContent=text;$('tuConfirmError').textContent='';$('tuConfirmButton').onclick=async()=>{if(busy)return;busy=true;$('tuConfirmButton').disabled=true;try{await action();$('tuConfirm').close();}catch(e){$('tuConfirmError').textContent=e.message;}finally{busy=false;$('tuConfirmButton').disabled=false;}};$('tuConfirm').showModal();}
 $('tuForm').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('tuSave').disabled=true;try{const data=new FormData(e.target);if(editing){data.set('FieldId',current.fieldId);if(current.coreLocked)for(const[k,v]of Object.entries({RegistrationOpensLocal:current.registrationOpensAt.slice(0,16),RegistrationClosesLocal:current.registrationClosesAt.slice(0,16),StartsLocal:current.startsAt.slice(0,16),EndsLocal:current.endsAt.slice(0,16),Capacity:current.capacity,MatchDurationMinutes:current.matchDurationMinutes,EntryFee:current.entryFee,System:current.system}))data.set(k,v);data.set('Version',current.version);await request('/tournaments/'+id+'/edit',data);$('tuEditor').close();await details();}else{const q=await request('/tournaments/quote',data);confirm(`${local(q.startsAt)}–${local(q.endsAt)} · ${q.capacity} teams · ${q.matchDurationMinutes} min/match · ${Number(q.entryFee).toFixed(2)} JOD/team, paid online. Only scheduled matches reserve the field.`,async()=>{const result=await request('/tournaments',fd({Token:q.token}));location.assign('/Pages/Tournaments/tournament-details.html?id='+result.id);});}}catch(err){$('tuFormError').textContent=err.message;}finally{busy=false;$('tuSave').disabled=false;}};
 function matchEditor(match,action){const base=ammanInput(new Date(Date.now()+3600000));let defaultDay=[base.slice(0,10),current.startsAt.slice(0,10)].sort().at(-1),defaultHour=defaultDay===base.slice(0,10)?Math.max(13,Number(base.slice(11,13))):13;if(defaultHour+current.matchDurationMinutes/60>23){defaultDay=ammanInput(new Date(Date.parse(defaultDay+'T12:00:00+03:00')+86400000)).slice(0,10);defaultHour=13;}currentMatch=match;matchAction=action;$('tuMatchError').textContent='';$('tuMatchTitle').textContent=action==='schedule'?'Schedule match':'Finalize match result';$('tuMatchForm').innerHTML=action==='schedule'?`<p>${esc(current.field)} · ${current.matchDurationMinutes} minutes · 13:00–23:00 Amman</p><div class="tu-fields"><label>Date<input name="Date" type="date" value="${match.startsAt?.slice(0,10)||defaultDay}" required></label><label>Start / end<select name="Hour">${Array.from({length:11-current.matchDurationMinutes/60},(_,i)=>`<option value="${13+i}" ${13+i===defaultHour?'selected':''}>${13+i}:00–${13+i+current.matchDurationMinutes/60}:00</option>`).join('')}</select></label></div><p>Only a committed schedule reserves the field. Conflicts are checked again on confirmation.</p><button class="tu-btn" id="tuMatchSave">Confirm schedule</button>`:`<p>Finalization advances the winner and locks this result. Enter regulation/extra-time goals; for a tie, enter both shootout scores separately.</p><div class="tu-fields"><label>${esc(match.slots[0].team)} — goals<input name="HomeScore" type="number" min="0" max="99" required></label><label>${esc(match.slots[1].team)} — goals<input name="AwayScore" type="number" min="0" max="99" required></label><label>Home shootout (ties only)<input name="HomePenalties" type="number" min="0" max="99"></label><label>Away shootout (ties only)<input name="AwayPenalties" type="number" min="0" max="99"></label></div><div class="tu-actions"><button class="tu-btn" id="tuMatchSave">Finalize result</button></div>`;$('tuMatchEditor').showModal();}
 $('tuMatchForm').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('tuMatchSave').disabled=true;try{const data=new FormData(e.target);data.set('Version',currentMatch.version);if(matchAction==='schedule')data.set('DurationMinutes',current.matchDurationMinutes);await request(`/tournaments/${id}/matches/${currentMatch.id}/${matchAction}`,data);$('tuMatchEditor').close();await details();}catch(err){$('tuMatchError').textContent=err.message;}finally{busy=false;$('tuMatchSave').disabled=false;}};
 document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{if(b.dataset.tuClose){$(b.dataset.tuClose).close();return;}if(b.id==='tuCreate'){await editor();return;}if(b.dataset.tuPage){page=Number(b.dataset.tuPage);await list();root.scrollIntoView();return;}if(b.hasAttribute('data-tu-edit')){await editor(true);return;}if(b.hasAttribute('data-tu-register')){if(busy)return;busy=true;b.disabled=true;try{if(current.entryFee>0)return;const result=await request('/tournaments/'+id+'/register',fd({}));await details();if(result&&!result.paymentUrl)$('tuNotice').textContent='Your team entry is registered.';}finally{busy=false;b.disabled=false;}return;}for(const[action,selector,text]of [['withdraw','data-tu-withdraw','Withdraw your team and release its place? If your team already paid, the admin refunds the entry.'],['cancel','data-tu-cancel','Cancel remaining tournament activity? Completed history stays. Teams that already paid are refunded by the admin.'],['draw','data-tu-draw','Shuffle teams and lock the draw? Teams can no longer withdraw; draft matches do not reserve the field.']])if(b.hasAttribute(selector)){confirm(text,async()=>{await request('/tournaments/'+id+'/'+action,fd({Version:current.version}));await details();if(action==='draw')$('tuBracketSection').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});return;}if(b.dataset.tuSchedule||b.dataset.tuResult){const mid=Number(b.dataset.tuSchedule||b.dataset.tuResult);matchEditor(current.matches.find(m=>m.id===mid),b.dataset.tuSchedule?'schedule':'result');return;}if(b.dataset.tuCancelMatch){const mid=Number(b.dataset.tuCancelMatch),m=current.matches.find(m=>m.id===mid);confirm('Cancel this unplayed fixture and release its reserved field time?',async()=>{await request(`/tournaments/${id}/matches/${mid}/cancel`,fd({Version:m.version}));await details();});}}catch(err){$('tuNotice').textContent=err.message;}});
 $('tuFilters').onsubmit=e=>{e.preventDefault();page=1;list();};$('tuMode').onchange=()=>{mode=$('tuMode').value;page=1;list();};if(isDetail){if(id>0)details().catch(e=>$('tuNotice').textContent=e.message);else $('tuNotice').textContent='Choose a tournament from the directory.';}else list();
})();
