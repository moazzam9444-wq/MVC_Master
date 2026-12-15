(() => {
  'use strict';
  const page = document.querySelector('#world').dataset.page;
  const root = document.querySelector('#wf-root');
  const live = document.querySelector('#wf-live');
  const query = new URLSearchParams(location.search);
  const ar = () => document.documentElement.lang.startsWith('ar');
  const t = (en, arabic) => ar() ? arabic : en;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const zone = 'Asia/Amman';
  const dayKey = value => new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(value);
  const today = () => dayKey(new Date());
  const shift = (d,i) => new Date(Date.parse(d) + i * 86400000).toISOString().slice(0,10);
  const fmt = (date,opts) => new Intl.DateTimeFormat(t('en-GB','ar-JO-u-nu-latn'),{timeZone:zone,...opts}).format(new Date(date));
  const time = d => fmt(d,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const short = d => fmt(d,{day:'numeric',month:'short'});
  const dayName = d => d === today() ? t('Today','اليوم') : d === shift(today(),-1) ? t('Yesterday','مبارح') :
    d === shift(today(),1) ? t('Tomorrow','بكرة') : fmt(d,{weekday:'short'});
  const source = '/Pages/World/';
  const booking = '/Pages/Fields/fields.html';
  const codes = ['PL','PD','SA','BL1','FL1','CL','EC','WC','DED','PPL','ELC','BSA'];
  let date = query.get('date');
  if (!Array.from({length:15},(_,i)=>shift(today(),i-7)).includes(date)) date = today();
  let comp = codes.includes(query.get('comp')) ? query.get('comp') : '';
  let tables = query.get('tab') === 'tables';
  let leagues = [], version = 0, timer, lastToday = today();
  const id = Number([...query].find(([key])=>key.toLowerCase()==='id')?.[1]);
  const arrow = '<span class="wf-arrow" aria-hidden="true">›</span>';
  const skeleton = '<div class="wf-card wf-loading" aria-hidden="true">'+ '<i></i>'.repeat(5)+'</div>';
  const button = (action,text,value='',cls='') => `<button type="button" class="${cls}" data-${action}="${esc(value)}">${text}</button>`;
  const retry = () => button('retry',t('Try again','حاول مرة ثانية'),'','wf-primary');
  const leagueName = code => leagues.find(l=>l.code===code)?.name || code;
  const get = async path => {
    try {
      const response = await fetch('/api/world/'+path,{credentials:'omit'});
      if (response.ok) return await response.json();
    } catch { /* Show the retry control below. */ }
    return {state:'error'};
  };
  function crest(team) {
    const name = team.name || '—';
    const initials = name.split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase();
    return `<span class="wf-crest"><span aria-hidden="true">${esc(initials)}</span>${team.crest ?
      `<img src="${esc(team.crest)}" alt="${esc(name)}" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`;
  }
  root.addEventListener('error',e=>{if(e.target.matches('img'))e.target.remove();},true);
  const club = team => `<span class="wf-club">${crest(team)}<bdi>${esc(team.name)}</bdi></span>`;
  const teamLink = team => team.id > 0 ? `<a class="wf-team" href="${source}team.html?id=${team.id}">${club(team)}</a>` : club(team);
  function cta(title=t('Watching with friends?','بتحضروا المباراة مع بعض؟')) {
    return `<section class="wf-cta"><h2>${title}</h2><p>${t('Book a pitch near you','احجز ملعب قريب منك')}</p>
      <a class="wf-primary" href="${booking}">${t('Book a pitch','احجز ملعب')}${arrow}</a></section>`;
  }
  function notice(feed) {
    if (feed.state === 'stale') {
      const minutes = Math.max(1,Math.floor((Date.now()-Date.parse(feed.updated))/60000));
      return `<p class="wf-stale">${t('Updated '+minutes+' min ago','آخر تحديث قبل '+minutes+' دقيقة')}</p>`;
    }
    if (feed.state === 'offline') return `<section class="wf-card wf-state">
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="32" cy="32" r="27"/><ellipse cx="32" cy="32" rx="13" ry="27"/><path d="M5 32h54M10 16Q32 26 54 16M10 48Q32 38 54 48"/></svg>
      <h2>${t("World football isn't connected yet",'كرة العالم مش متصلة لسه')}</h2>
      <p>${t('Fixtures, results and tables will appear here once connected.','بعد الاتصال، بتلاقي هون مواعيد المباريات والنتائج والترتيب.')}</p>
      <a class="wf-primary" href="${booking}">${t('Book a pitch','احجز ملعب')}${arrow}</a></section>`;
    return feed.data ? '' : `<div class="wf-card wf-state"><p>${t('Could not load the data. Try again in a minute.','تعذّر تحميل البيانات. جرّب بعد دقيقة.')}</p>${retry()}</div>`;
  }
  function status(s,long=false) {
    if (s==='IN_PLAY') return `<span class="wf-now">${t('Live','مباشر')}</span>`;
    return ({FINISHED:t(long?'Full time':'FT','انتهت'),PAUSED:t(long?'Half time':'HT','استراحة'),
      POSTPONED:t('Postponed','تأجلت'),SUSPENDED:t('Suspended','توقفت'),CANCELLED:t('Cancelled','ألغيت'),
      AWARDED:t('Awarded','محسومة')})[s] || (long?t('Scheduled','مجدولة'):'');
  }
  const hasScore = s => s?.home != null && s?.away != null;
  const score = s => hasScore(s) ? `<span class="wf-pair"><bdi>${s.home}</bdi> – <bdi>${s.away}</bdi></span>` : t('vs','ضد');
  const round = m => m.matchday ? t('Matchday ','الجولة ')+m.matchday : '';
  const icon = paths => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const clockIcon = icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
  const searchIcon = icon('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>');
  let term = '';
  function row(m, withDate=false) {
    const s = m.score, played = hasScore(s), final = played && m.status === 'FINISHED';
    const side = (name,won) => `<span class="wf-side ${won?'wf-winner':''}">${club(m[name])}<strong>${played?s[name]:'–'}</strong></span>`;
    const scheduled = !played && !status(m.status);
    const kickoff = `<time datetime="${esc(m.kickoff)}" dir="ltr">${time(m.kickoff)}</time>`;
    const result = scheduled ? kickoff : score(s);
    return `<a class="wf-row ${scheduled?'wf-scheduled':''}" href="${source}match.html?id=${m.id}">
      <span class="wf-when">${withDate?short(m.kickoff):''}${kickoff}${status(m.status)}</span>
      ${side('home',final && s.home>s.away)}<span class="wf-score ${played?'':'wf-vs'}">${result}</span>
      ${side('away',final && s.away>s.home)}${arrow}</a>`;
  }
  function groups(data) {
    if (!data.matches.length) return `<div class="wf-card wf-state">
      ${clockIcon}<h2>${t('No matches on this day','ما في مباريات بهاليوم')}</h2>
      <p>${esc(comp?leagueName(comp):t('All competitions','كل البطولات'))} · ${short(date)}</p>
      ${data.next.length?`<div class="wf-next">${data.next.map((d,i)=>button('day',(i?'':t('Next matches · ','أقرب مباريات · '))+dayName(d)+' '+short(d),d,i?'':'wf-first')).join('')}</div>`:''}
      ${comp?button('comp',t('Show all competitions','عرض كل البطولات'),'','wf-reset'):date!==today()?button('day',t('Back to today','العودة لليوم'),today(),'wf-reset'):''}</div>`;
    return `<div class="wf-tools"><label>${searchIcon}<input type="search" aria-label="${t('Find a team','ابحث عن فريق')}" placeholder="${t('Find a team','ابحث عن فريق')}" value="${esc(term)}"></label>
      <span role="status" id="wf-count"></span></div><div id="wf-results"></div>`;
  }
  let currentMatches = [];
  function filterMatches(){
    const host=root.querySelector('#wf-results');
    if(!host)return;
    const key=term.trim().toLowerCase();
    const matches=currentMatches.filter(m=>[m.home.name,m.away.name].some(n=>n.toLowerCase().includes(key)));
    root.querySelector('#wf-count').textContent=t(matches.length===1?'1 match':matches.length+' matches','المباريات ('+matches.length+')');
    if(!matches.length){
      host.innerHTML=`<div class="wf-card wf-state"><h2>${t('No team found','ما لقينا الفريق')}</h2>
        ${button('clear',t('Clear search','مسح البحث'),'','wf-primary')}</div>`;
      return;
    }
    const groups = new Map();
    for (const m of matches) {
      const key = m.competition.code;
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(m);
    }
    host.innerHTML=[...groups].map(([code,list],i)=>{
      const first=list[0];
      return `<section class="wf-card">
        ${button('table',club(first.competition)+'<small>'+round(first)+'</small><span class="wf-view">'+t('Table','الترتيب')+'</span>'+arrow,code,'wf-league')}
        ${list.map(m=>row(m)).join('')}</section>`+
        (i===Math.min(1,groups.size-1)?`<a class="wf-primary wf-tonight" href="${booking}">${t('Book a pitch tonight','احجز ملعب الليلة')}${arrow}</a>`:'');
    }).join('');
  }
  const form = value => (value?.match(/[WDL]/g) || []).slice(0,5).map(x=>
    `<span class="wf-pill wf-${x}">${t(x,{W:'ف',D:'ت',L:'خ'}[x])}</span>`).join('') || '—';
  function standings(data,mini=false) {
    const code=comp||'PL';
    const places = {PL:[4,3],PD:[4,3],SA:[4,3],BL1:[4,2],FL1:[3,2],DED:[2,2],PPL:[2,2],BSA:[0,4],ELC:[0,3]}[code];
    const sections = mini ? data.slice(0,1) : data;
    if (!sections.some(g=>g.rows.length)) return `<p class="wf-card wf-state">${t('No standings available','الترتيب غير متوفر')}</p>`;
    const headers = ['#',t('Team','الفريق'),t('P','لعب'),t('GD','فرق'),t('Pts','نقاط')];
    const titles = ['','',t('Played','لعب'),t('Goal difference','فرق الأهداف'),t('Points','نقاط')];
    const details = t('W / D / L','ف / ت / خ');
    const recent = t('Form','آخر 5');
    return sections.map(({group,rows})=>{
      const groupName = data.length>1 && group && group!=='Matchday' ? group : '';
      const line = (r,i) => {
        const zone = places && rows.length>=16 ? (i<places[0]?'wf-top':i>=rows.length-places[1]?'wf-bottom':'') : '';
        const record = `<bdi dir="ltr">${r.won} / ${r.draw} / ${r.lost}</bdi>`;
        const summary = `<span>${r.position}</span>${mini?teamLink(r.team):club(r.team)}<span>${r.played}</span><bdi>${r.gd>0?'+':''}${r.gd}</bdi><b>${r.points}</b>`;
        if(mini) return `<div class="wf-rank">${summary}</div>`;
        return `<div class="wf-standing ${zone}"><button class="wf-rank wf-expand" data-expand aria-expanded="false">${summary}</button>
          <div class="wf-rank wf-wide"><span>${r.position}</span>${teamLink(r.team)}<span>${r.played}</span>${record}<bdi>${r.gd>0?'+':''}${r.gd}</bdi><b>${r.points}</b><span>${form(r.form)}</span></div>
          <div class="wf-extra" hidden>${details} ${record} <span>${recent} ${form(r.form)}</span>${teamLink(r.team)}</div></div>`;
      };
      return `<section class="wf-card wf-standings ${mini?'wf-mini':''}">
        ${!mini || groupName?`<h2>${esc(groupName||leagueName(code))}</h2>`:''}
        <div class="wf-rank wf-labels">${headers.map((h,i)=>`<span title="${titles[i]}">${h}</span>`+(!mini&&i===2?`<span class="wf-wide">${details}</span>`:'')).join('')}${mini?'':'<span class="wf-wide">'+recent+'</span>'}</div>
        ${rows.slice(0,mini?6:rows.length).map(line).join('')}</section>`;
    }).join('');
  }
  function section(title,children) {
    return children ? `<section class="wf-card wf-section"><h2>${esc(title)}</h2>${children}</section>` : '';
  }
  const fixtures = (title,rows) => section(title,rows.map(m=>row(m,true)).join(''));
  function matchPage(data) {
    const {match:m,goals,half,venue,referee}=data.detail;
    const day=dayKey(new Date(m.kickoff));
    const scheduled = !hasScore(m.score) && !status(m.status);
    const results = t('Last five','آخر خمس نتائج');
    return `<a class="wf-back" href="${source}world.html?date=${day}">${arrow}${t('Matches','المباريات')} · ${short(day)}</a>
      <section class="wf-card wf-board">
        ${button('table',esc(m.competition.name)+' · '+round(m)+arrow,m.competition.code,'wf-caption')}
        <div class="wf-duel">${teamLink(m.home)}<div><h1>${scheduled?`<time dir="ltr">${time(m.kickoff)}</time>`:score(m.score)}</h1>${status(m.status,true)}
        ${hasScore(half)?`<small>${t('Half time','استراحة')} ${score(half)}</small>`:''}</div>${teamLink(m.away)}</div>
        <p>${short(day)} · ${scheduled?'':time(m.kickoff)+' '}${t('Amman time','بتوقيت عمّان')}${venue?' · '+esc(venue):''}${referee?' · '+t('Referee ','الحكم ')+esc(referee):''}</p>
      </section>
      ${section(t('Goals','الأهداف'),goals.map(g=>`<div class="wf-info"><bdi>${g.minute??''}${g.added?'+'+g.added:''}′</bdi><bdi>${esc(g.scorer)}</bdi><bdi>${esc(g.side)}</bdi></div>`).join(''))}
      ${fixtures(m.home.name+' · '+results,data.homeResults)}${fixtures(m.away.name+' · '+results,data.awayResults)}
      ${cta(t('Watch it together','احضروا المباراة مع بعض'))}`;
  }
  function teamPage(data) {
    const p=data.profile;
    const colors = (p.colors||'').split(/[,/]/).map(c=>c.trim().replace(/\s/g,'')).filter(c=>/^[a-z]+$/i.test(c) && CSS.supports('color',c)).slice(0,2);
    const positions=new Map();
    for(const player of p.squad){
      const key=player.position||t('Squad','اللاعبون');
      if(!positions.has(key)) positions.set(key,[]);
      positions.get(key).push(player.name);
    }
    return `<a class="wf-back" href="${source}world.html">${arrow}${t('World football','كرة العالم')}</a>
      <section class="wf-card wf-board">${crest(p.team)}<h1>${esc(p.team.name)}</h1>
      <p>${[p.country,p.founded?t('Founded ','تأسس ')+p.founded:'',p.venue].filter(Boolean).map(esc).join(' · ')}</p>
      ${colors.map(c=>`<span class="wf-swatch" title="${c}" style="background:${c}"></span>`).join('')}</section>
      ${fixtures(t('Next fixtures','المباريات القادمة'),data.next)}${fixtures(t('Last five results','آخر خمس نتائج'),data.results)}
      ${[...positions].map(([key,names])=>section(key,names.map(n=>'<p class="wf-info">'+esc(n)+'</p>').join(''))).join('')}`;
  }
  const heading = () => `<div class="wf-heading"><h1>${t('World football','كرة العالم')}</h1>
    <span>${clockIcon}${t('Amman time · Scores may be delayed','بتوقيت عمّان · قد تتأخر النتائج')}</span>
    ${date===today()?'':button('day',t('Back to today','العودة لليوم'),today(),'wf-today')}</div>`;
  function controls() {
    const offset=Math.round((Date.parse(date)-Date.parse(today()))/86400000);
    const start=Math.max(-7,Math.min(1,offset-3));
    const step = n => `<button class="wf-step" data-day="${shift(date,n)}" aria-label="${n<0?t('Previous day','اليوم السابق'):t('Next day','اليوم التالي')}" ${Math.abs(offset+n)>7?'disabled':''}>${arrow}</button>`;
    const days = Array.from({length:15},(_,i)=>{
      const d=shift(today(),i-7);
      return `<button data-day="${d}" aria-pressed="${d===date}" class="${i-7<start||i-7>=start+7?'wf-overflow':''}">${dayName(d)} <small>${short(d)}</small></button>`;
    }).join('');
    const calendar = t('Choose date','اختر التاريخ');
    return `<div class="wf-filters"><div class="wf-date">${step(-1)}<div class="wf-scroll">${days}</div>${step(1)}
      <label class="wf-calendar"><svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" stroke-width="1.8" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6m10-6v6M3 11h18m-13 4h3m2 0h3"/></svg>
      <input aria-label="${calendar}" type="date" min="${shift(today(),-7)}" max="${shift(today(),7)}" value="${date}"></label></div>
      <nav class="wf-card wf-comps" aria-label="${t('Competitions','البطولات')}"><h2>${t('Competitions','البطولات')}</h2>
        ${[...(tables?[]:[{code:'',name:t('All','الكل')}]),...leagues].map(c=>`<button data-comp="${c.code}" aria-pressed="${c.code===(tables?comp||'PL':comp)}">${c.code?crest(c):'<span class="wf-all" aria-hidden="true">⊞</span>'}<bdi>${esc(c.name)}</bdi></button>`).join('')}</nav></div>`;
  }
  function layout() {
    const code=comp||'PL';
    return heading()+`<div class="wf-grid ${tables?'wf-tables':''}">${controls()}<div class="wf-main">
      <div class="wf-tabs" role="tablist" aria-label="${t('World football','كرة العالم')}">
      ${[t('Matches','المباريات'),t('Tables','الترتيب')].map((s,i)=>`<button id="wf-tab${i}" role="tab" data-tab="${i}" aria-controls="wf-panel" aria-selected="${i===+tables}" tabindex="${i===+tables?0:-1}">${s}</button>`).join('')}</div>
      <div id="wf-panel" role="tabpanel" aria-labelledby="wf-tab${+tables}">${skeleton}</div></div>
      <aside class="wf-aside"><div class="wf-card wf-summary"><div class="wf-select"><h2>${t('Table','الترتيب')}</h2>
      <select aria-label="${t('Competition','البطولة')}">${[...new Set([code,...leagues.map(c=>c.code)])].map(c=>`<option value="${c}">${esc(leagueName(c))}</option>`).join('')}</select></div>
      <div id="wf-mini">${skeleton}</div>${button('table',t('Full table','الترتيب الكامل')+arrow,code,'wf-full')}</div>${cta()}</aside></div>`;
  }
  function fill(feed,host,render) {
    host.innerHTML=notice(feed)+(feed.data?render(feed.data):'');
  }
  function align() {
    for(const rail of root.querySelectorAll('.wf-scroll,.wf-comps')){
      if(rail.scrollWidth<=rail.clientWidth) continue;
      const rect=rail.getBoundingClientRect(), selected=rail.querySelector('[aria-pressed=true]')?.getBoundingClientRect();
      if(selected) rail.scrollLeft+=selected.left+selected.width/2-rect.left-rect.width/2;
    }
  }
  async function render(focus='',refresh=false) {
    const seq=++version;
    const name=t('World football','كرة العالم');
    document.title=name+' | KICKS';
    root.setAttribute('aria-busy','true');
    if(!refresh && (page!=='world' || !root.querySelector('.wf-grid'))) root.innerHTML=heading()+skeleton;
    if(page!=='world'){
      const match=page==='match';
      const result=await get((match?'matches/':'teams/')+id);
      if(version!==seq)return;
      root.innerHTML='<div class="wf-detail">'+notice(result)+(result.data?(match?matchPage(result.data):teamPage(result.data)):'')+'</div>';
    }else{
      const code=comp||'PL';
      const table=tables || !matchMedia('(max-width:699px)').matches ? get('standings/'+code) : null;
      const main=tables?table:get('matches?date='+date+(comp?'&comp='+comp:''));
      const competitions=leagues.length?null:await get('competitions');
      if(seq!==version)return;
      if(competitions?.state==='offline'){
        root.innerHTML=heading()+notice(competitions);
        root.setAttribute('aria-busy','false');
        return;
      }
      if(competitions?.data) leagues=competitions.data;
      if(!refresh || !root.querySelector('.wf-grid')){
        root.innerHTML=layout();
        align();
        document.fonts.ready.then(align);
        if(focus) root.querySelector(focus)?.focus({preventScroll:true});
      }
      const show = async (request,selector,fn)=>{
        const response=await request;
        if(version!==seq)return;
        const host=root.querySelector(selector);
        if(refresh && host.contains(document.activeElement))return;
        fill(response,host,fn);
        if(fn===groups && response.data){
          currentMatches=response.data.matches;
          filterMatches();
        }
      };
      await Promise.all([show(main,'#wf-panel',tables?d=>standings(d):groups),!tables && table && show(table,'#wf-mini',d=>standings(d,true))]);
      if(seq!==version)return;
      live.textContent=dayName(date)+' '+short(date)+' '+leagueName(comp);
    }
    root.setAttribute('aria-busy','false');
  }
  function update(focus) {
    term='';
    const url=source+'world.html?date='+date+(comp?'&comp='+comp:'')+(tables?'&tab=tables':'');
    if(page!=='world') return location.assign(url);
    history.replaceState(null,'',url);
    render(focus);
    poll();
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    if('clear' in d){
      const input=root.querySelector('input[type=search]');
      term=input.value='';
      filterMatches();
      input.focus();
    }else if('expand' in d){
      const extra=b.parentElement.querySelector('.wf-extra');
      extra.hidden=!extra.hidden;
      b.setAttribute('aria-expanded',String(!extra.hidden));
    }else if('day' in d){date=d.day;tables=false;update('.wf-scroll [data-day="'+date+'"]');}
    else if('comp' in d){comp=d.comp;update('[data-comp="'+comp+'"]');}
    else if('table' in d || 'tab' in d){
      if(d.table)comp=d.table;
      tables=d.tab!=='0';update('[aria-selected=true]');
      root.querySelector('.wf-tabs')?.scrollIntoView({block:'nearest'});
    }else if('retry' in d)render();
  });
  root.addEventListener('input',e=>{
    if(e.target.matches('input[type=search]')){
      term=e.target.value;
      filterMatches();
    }
  });
  root.addEventListener('change',e=>{
    if(e.target.matches('select')){comp=e.target.value;update('select');}
    if(e.target.matches('input[type=date]')&&e.target.value&&e.target.validity.valid){date=e.target.value;tables=false;update('input[type=date]');}
  });
  root.addEventListener('keydown',e=>{
    if(e.target.matches('[role=tab]') && ['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      e.preventDefault();
      tables=e.key==='End'||(e.key!=='Home'&&!tables);
      update('[aria-selected=true]');
    }
  });
  function poll(){
    clearInterval(timer);
    if(page==='world' && !document.hidden && !tables && date===today()){
      timer=setInterval(()=>{
        if(document.hidden)return;
        if(today()!==lastToday){date=lastToday=today();update();return;}
        render('',true);
      },60000);
    }
  }
  matchMedia('(max-width:699px)').addEventListener('change',e=>{
    if(!e.matches && page==='world' && !tables)render();
  });
  window.addEventListener('resize',align);
  document.addEventListener('visibilitychange',poll);
  new MutationObserver(()=>render()).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
  poll();
})();
