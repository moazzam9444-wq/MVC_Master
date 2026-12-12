(() => {
  'use strict';
  const section=document.querySelector('.match-center'), root=document.documentElement;
  const host=section.querySelector('.mc-matches'), status=section.querySelector('.mc-status');
  const words={
    en:{title:'Open games.',intro:'Find your match. Join the line-up.',all:'View all open games',zone:'Kick-off times in Amman',
      loading:'Loading upcoming matches…',empty:'No upcoming matches have places available right now.',
      error:'Matches could not be loaded. Try the Open Games directory.',join:'Join game',details:'Match details',per:'per player',
      open:'Open',min:'min',joined:'players joined',left:'places left',held:'temporarily held',
      Casual:'Casual',Competitive:'Competitive','All levels':'All levels'},
    ar:{title:'مباريات مفتوحة.',intro:'لاقِ مباراتك. وكمّل التشكيلة.',all:'عرض كل المباريات المفتوحة',zone:'أوقات البداية بتوقيت عمّان',
      loading:'جاري تحميل المباريات…',empty:'حالياً ما في مباريات قادمة فيها أماكن متاحة.',
      error:'تعذّر تحميل المباريات. جرّب دليل المباريات المفتوحة.',join:'انضم للمباراة',details:'تفاصيل المباراة',per:'للاعب',
      open:'مفتوحة',min:'دقيقة',joined:'لاعبين منضمّين',left:'أماكن متاحة',held:'محجوز مؤقتاً',
      Casual:'ودّي',Competitive:'تنافسي','All levels':'كل المستويات'}
  };
  let games=[],state='loading',busy=false,lastRead=0,lastRender='';
  const ar=()=>root.lang==='ar', t=()=>words[ar()?'ar':'en'], locale=()=>ar()?'ar-JO':'en-GB';
  const number=n=>new Intl.NumberFormat(locale()).format(n);
  function node(tag,cls,text) {
    const n=document.createElement(tag);n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  }
  function svg(tag,attributes) {
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attributes))n.setAttribute(key,value);
    return n;
  }
  function field(g) {
    const parts=g.field.split('|').map(s=>s.trim());
    return parts.length===2?parts[ar()?0:1]:g.field;
  }
  function pitch() {
    const drawing=svg('svg',{viewBox:'0 0 240 120','aria-hidden':'true',focusable:'false',class:'mc-pitch'});
    drawing.append(svg('path',{d:'M5 5h230v110H5z M120 5v110M5 32h32v56H5M235 32h-32v56h32'}),svg('circle',{cx:120,cy:60,r:23}),svg('circle',{cx:120,cy:60,r:2}));
    return drawing;
  }
  function places(g) {
    const strip=node('div','mc-place-strip');strip.setAttribute('aria-hidden','true');
    for(let i=0;i<g.capacity;i++)strip.append(node('span',i<g.count?'joined':i<g.count+g.heldCount?'held':'vacant'));
    return strip;
  }
  function match(g) {
    const item=node('li','mc-match');item.dataset.game=g.id;
    const schedule=node('div','mc-schedule');
    const when=node('time','',new Intl.DateTimeFormat(locale(),{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Amman'}).format(new Date(g.startsAt)));
    when.dateTime=g.startsAt;
    schedule.append(when,node('span','mc-open',t().open));
    const moment=node('div','mc-moment');
    const format=node('div','mc-format');
    format.append(node('bdi','',g.format),node('span','',t()[g.level]||g.level||''));
    const time=node('div','mc-clock');
    time.append(node('bdi','',new Intl.DateTimeFormat(locale(),{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Amman'}).format(new Date(g.startsAt))),node('span','',number(g.durationMinutes)+' '+t().min));
    moment.append(pitch(),format,time);
    const content=node('div','mc-content');
    const venue=node('h3','');venue.append(node('bdi','',field(g)));
    const city=node('p','mc-city');city.append(node('bdi','',g.city));
    const title=node('p','mc-name');title.append(node('bdi','',g.title));
    const participation=node('div','mc-participation');
    const counts=node('p','mc-count');
    counts.append(node('strong','',number(g.count)+' / '+number(g.capacity)),node('span','',t().joined));
    const remaining=node('strong','mc-left',number(g.availablePlaces)+' '+t().left);
    participation.append(counts,remaining);
    const roster=node('div','mc-roster');
    roster.append(participation,places(g));
    if(g.heldCount)roster.append(node('small','mc-held',number(g.heldCount)+' '+t().held));
    const entry=node('div','mc-entry');
    const fee=node('p','mc-fee');
    fee.append(node('strong','',new Intl.NumberFormat(locale(),{style:'currency',currency:'JOD',minimumFractionDigits:0,maximumFractionDigits:3}).format(g.playerFee)),node('span','',t().per));
    const mayJoin=['guest','player'].includes(root.dataset.viewerRole)&&g.canJoin&&!g.canManage&&!g.joined&&!g.paymentPending;
    const action=node('a','k-control k-primary',mayJoin?t().join:t().details);
    action.href='/Pages/OpenGames/game-details.html?id='+g.id;
    action.setAttribute('aria-label',action.textContent+' — '+g.title);
    entry.append(fee,action);
    content.append(city,venue,title,roster,entry);
    item.append(schedule,moment,content);
    return item;
  }
  function render() {
    const signature=JSON.stringify([state,root.lang,root.dataset.viewerRole,games]);
    if(signature===lastRender)return;
    lastRender=signature;
    const focus=host.contains(document.activeElement)&&document.activeElement.getAttribute('href');
    section.querySelectorAll('[data-mc]').forEach(n=>n.textContent=t()[n.dataset.mc]);
    status.hidden=state==='ready';status.textContent=t()[state]||'';
    host.setAttribute('aria-busy',String(state==='loading'));
    host.replaceChildren(...games.map(match));
    if(focus)Array.from(host.querySelectorAll('a')).find(a=>a.getAttribute('href')===focus)?.focus({preventScroll:true});
  }
  function valid(g) {
    return Number.isSafeInteger(g.id)&&g.id>0&&typeof g.title==='string'&&typeof g.field==='string'
      &&g.status==='Open'&&Date.parse(g.startsAt)>Date.now()&&Number.isFinite(g.playerFee)&&g.playerFee>0
      &&Number.isInteger(g.capacity)&&g.capacity>0&&Number.isInteger(g.count)&&g.count>=0
      &&Number.isInteger(g.heldCount)&&g.heldCount>=0&&Number.isInteger(g.availablePlaces)&&g.availablePlaces>0
      &&g.count+g.heldCount+g.availablePlaces===g.capacity;
  }
  async function load() {
    if(busy)return;busy=true;
    try {
      const result=[];let page=1;
      while(result.length<3) {
        const response=await fetch('/api/games?Mode=browse&PaidOnly=true&Page='+page,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000)});
        if(!response.ok)throw Error();
        const data=await response.json();
        for(const g of data.items)if(valid(g)&&!result.some(x=>x.id===g.id)&&result.length<3)result.push(g);
        if(!data.items.length||data.page!==page||page*data.pageSize>=data.total)break;
        page++;
      }
      games=result;state=games.length?'ready':'empty';
    }catch{games=[];state='error';}
    finally{busy=false;lastRead=Date.now();render();}
  }
  function refresh() {
    const bounds=section.getBoundingClientRect();
    if(!document.hidden&&bounds.top<innerHeight+300&&bounds.bottom>0&&Date.now()-lastRead>60000)load();
  }
  new MutationObserver(render).observe(root,{attributes:true,attributeFilter:['lang','data-viewer-role']});
  document.addEventListener('visibilitychange',refresh);
  setInterval(refresh,60000);
  render();load();
})();
