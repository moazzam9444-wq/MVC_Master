(() => {
  'use strict';
  const section=document.querySelector('.crafted-games'), root=document.documentElement;
  const host=section.querySelector('.cg-matches'), status=section.querySelector('.cg-status');
  const words={
    en:{title:'Get in the game.',intro:'Open games. New teammates. Your next kick-off.',all:'View all open games',zone:'Kick-off times in Amman',
      loading:'Loading upcoming matches…',empty:'No upcoming matches have places available right now.',
      error:'Matches could not be loaded. Try the Open Games directory.',join:'Join game',details:'Match details',per:'per player',
      open:'Open',min:'min',joined:'players joined',left:'places left',held:'temporarily held',
      Casual:'Casual',Competitive:'Competitive','All levels':'All levels'},
    ar:{title:'مكانك عالملعب.',intro:'مباريات مفتوحة. وناس جديدة تلعب معهم.',all:'عرض كل المباريات المفتوحة',zone:'أوقات البداية بتوقيت عمّان',
      loading:'جاري تحميل المباريات…',empty:'حالياً ما في مباريات قادمة فيها أماكن متاحة.',
      error:'تعذّر تحميل المباريات. جرّب دليل المباريات المفتوحة.',join:'انضم للمباراة',details:'تفاصيل المباراة',per:'للاعب',
      open:'مفتوحة',min:'دقيقة',joined:'لاعبين منضمّين',left:'أماكن متاحة',held:'محجوز مؤقتاً',
      Casual:'ودّي',Competitive:'تنافسي','All levels':'كل المستويات'}
  };
  let games=[],state='loading',busy=false,lastRead=0,lastRender='';
  const PLACE_AR={Amman:'عمّان',Irbid:'إربد',Zarqa:'الزرقاء',Aqaba:'العقبة',Salt:'السلط',Jerash:'جرش',Karak:'الكرك',Madaba:'مادبا',Mafraq:'المفرق',Ajloun:'عجلون',Balqa:'البلقاء',"Ma'an":'معان',Maan:'معان',Tafilah:'الطفيلة',Tafila:'الطفيلة','Residential district':'حي سكني','Town centre':'وسط البلد','University district':'منطقة الجامعة','City centre':'وسط المدينة','Sports city':'المدينة الرياضية'};const place=v=>document.documentElement.lang==='ar'&&PLACE_AR[v]||v;
  const ar=()=>root.lang==='ar', t=()=>words[ar()?'ar':'en'], locale=()=>ar()?'ar-JO-u-nu-latn':'en-GB';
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
  function formatArt(g) {
    const shape=node('div','cg-format-art');
    shape.setAttribute('role','img');
    shape.setAttribute('aria-label',g.format);
    const parts=g.format.split('v');
    if(parts.length===2&&parts.every(p=>Number.isInteger(Number(p))&&Number(p)>0)) {
      shape.append(node('strong','',parts[0]),node('span','cg-versus','v'),node('strong','',parts[1]));
    } else shape.append(node('strong','',g.format));
    shape.setAttribute('dir','ltr');
    return shape;
  }
  function places(g) {
    const drawing=svg('svg',{viewBox:'0 0 350 66','aria-hidden':'true',focusable:'false',class:'cg-people'});
    const gap=350/g.capacity;
    for(let i=0;i<g.capacity;i++) {
      const kind=i<g.count?'joined':i<g.count+g.heldCount?'held':'vacant';
      const person=svg('g',{class:kind,transform:'translate('+(gap*i+gap/2)+' 8)'});
      const glyph=svg('g',{class:'cg-player-glyph'});
      glyph.append(svg('path',{class:'cg-kit',d:'M-3 5-7 7.5-9 14-5.5 16-4.5 13v20h9V13l1 3L9 14 7 7.5 3 5Q0 10-3 5Z'}));
      glyph.append(kind==='joined'
        ?svg('path',{class:'cg-kit-detail',d:'M-2.5 27 2.5 17'})
        :svg('path',{class:'cg-kit-plus',d:'M-2.5 23h5M0 20.5v5'}));
      person.append(glyph);
      drawing.append(person);
    }
    drawing.append(svg('path',{class:'cg-slot-track',d:'M4 57H346'}));
    drawing.append(svg('path',{class:'cg-slot-filled',d:'M4 57H'+(4+342*g.count/g.capacity)}));
    return drawing;
  }
  function match(g) {
    const item=node('li','cg-match');item.dataset.game=g.id;
    const schedule=node('div','cg-schedule');
    const when=node('time','',new Intl.DateTimeFormat(locale(),{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Amman'}).format(new Date(g.startsAt)));
    when.dateTime=g.startsAt;
    schedule.append(when,node('span','cg-open',t().open));
    const moment=node('div','cg-moment');
    const format=node('div','cg-format');
    format.append(formatArt(g),node('span','cg-level',t()[g.level]||g.level||''));
    const time=node('div','cg-clock');
    time.append(node('bdi','',new Intl.DateTimeFormat(locale(),{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Amman'}).format(new Date(g.startsAt))),node('span','',number(g.durationMinutes)+' '+t().min));
    moment.append(format,time);
    const content=node('div','cg-content');
    const venue=node('h3','');venue.append(node('bdi','',field(g)));
    const city=node('p','cg-city');city.append(node('bdi','',place(g.city)));
    const title=node('p','cg-name');title.append(node('bdi','',g.title));
    const participation=node('div','cg-participation');
    const counts=node('p','cg-count');
    counts.append(node('strong','',number(g.count)+(ar()?' من ':' / ')+number(g.capacity)),node('span','',t().joined));
    const remaining=node('strong','cg-left',number(g.availablePlaces)+' '+t().left);
    participation.append(counts,remaining);
    const roster=node('div','cg-roster');
    roster.append(participation,places(g));
    if(g.heldCount)roster.append(node('small','cg-held',number(g.heldCount)+' '+t().held));
    const entry=node('div','cg-entry');
    const fee=node('p','cg-fee');
    fee.append(node('strong','',new Intl.NumberFormat(locale(),{style:'currency',currency:'JOD',minimumFractionDigits:0,maximumFractionDigits:3}).format(g.playerFee)),node('span','',t().per));
    const mayJoin=['guest','player'].includes(root.dataset.viewerRole)&&g.canJoin&&!g.canManage&&!g.joined&&!g.paymentPending;
    const action=node('a','k-control k-primary',mayJoin?t().join:t().details);
    action.href='/Pages/OpenGames/game-details.html?id='+g.id;
    action.setAttribute('aria-label',action.textContent+' — '+g.title);
    entry.append(fee,action);
    content.append(city,venue,title);
    item.append(schedule,content,moment,roster,entry);
    return item;
  }
  function render() {
    const signature=JSON.stringify([state,root.lang,root.dataset.viewerRole,games]);
    if(signature===lastRender)return;
    lastRender=signature;
    const focus=host.contains(document.activeElement)&&document.activeElement.getAttribute('href');
    section.querySelectorAll('[data-cg]').forEach(n=>n.textContent=t()[n.dataset.cg]);
    status.hidden=state==='ready';status.textContent=t()[state]||'';
    host.setAttribute('aria-busy',String(state==='loading'));
    host.replaceChildren(...games.map(match));
    section.dispatchEvent(new Event('matchesrendered'));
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
