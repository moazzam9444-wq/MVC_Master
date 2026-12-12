(() => {
  'use strict';
  const section=document.querySelector('.open-static');
  const root=document.documentElement;
  const list=section.querySelector('.os-games');
  const photo=section.querySelector('.os-photograph');
  const status=section.querySelector('.os-status');
  const dictionaries={
    en:{title:'Open games.',intro:'A place to play. People to play with.',all:'View all open games',
      loading:'Loading upcoming matches…',empty:'There are no upcoming matches with places available right now.',
      error:'Matches could not be loaded. Check the Open Games directory.',join:'Join game',view:'Match details',per:'per player',
      open:'Open',min:'min',joined:'players joined',left:'places left',held:'temporarily held',zone:'All kick-off times are in Amman time.',
      Casual:'Casual',Competitive:'Competitive','All levels':'All levels',venue:'Football pitch at'},
    ar:{title:'مباريات مفتوحة.',intro:'ملعب يجمعكم. وناس تلعب معهم.',all:'عرض كل المباريات المفتوحة',
      loading:'جاري تحميل المباريات…',empty:'حالياً ما في مباريات قادمة فيها أماكن متاحة.',
      error:'تعذّر تحميل المباريات. جرّب دليل المباريات المفتوحة.',join:'انضم للمباراة',view:'تفاصيل المباراة',per:'للاعب',
      open:'مفتوحة',min:'دقيقة',joined:'لاعبين منضمّين',left:'أماكن متاحة',held:'محجوز مؤقتاً',zone:'جميع الأوقات بتوقيت عمّان.',
      Casual:'ودّي',Competitive:'تنافسي','All levels':'كل المستويات',venue:'ملعب كرة قدم'}
  };
  let games=[],state='loading',busy=false,lastRead=0,lastRender='';
  const arabic=()=>root.lang==='ar';
  const text=()=>dictionaries[arabic()?'ar':'en'];
  const locale=()=>arabic()?'ar-JO':'en-GB';
  const number=n=>new Intl.NumberFormat(locale()).format(n);
  const date=value=>new Intl.DateTimeFormat(locale(),{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Amman'}).format(new Date(value));
  const clock=value=>new Intl.DateTimeFormat(locale(),{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Amman'}).format(new Date(value));
  function el(tag,cls,value) {
    const n=document.createElement(tag);n.className=cls;
    if(value!=null)n.textContent=value;
    return n;
  }
  function field(g) {
    const p=g.field.split('|').map(s=>s.trim());
    return p.length===2?p[arabic()?0:1]:g.field;
  }
  function match(g) {
    const item=el('li','os-match');item.dataset.game=g.id;
    const main=el('div','os-main');
    const schedule=el('div','os-schedule');
    const when=el('time','',date(g.startsAt));
    when.dateTime=g.startsAt;
    schedule.append(when,el('bdi','os-time',clock(g.startsAt)),el('span','os-open',text().open));
    const venue=el('h3','');
    venue.append(el('bdi','',field(g)));
    const location=el('p','os-location');
    location.append(el('bdi','',g.city),document.createTextNode(' · '),el('bdi','',g.format),
      document.createTextNode(' · '+number(g.durationMinutes)+' '+text().min+' · '+(text()[g.level]||g.level||'')));
    const title=el('p','os-match-name');
    title.append(el('bdi','',g.title));
    const capacity=el('p','os-participation');
    capacity.append(el('strong','',number(g.availablePlaces)+' '+text().left),
      el('span','',number(g.count)+' / '+number(g.capacity)+' '+text().joined));
    if(g.heldCount)capacity.append(el('span','',number(g.heldCount)+' '+text().held));
    main.append(schedule,venue,location,title,capacity);
    const entry=el('div','os-entry');
    const price=el('p','os-price');
    price.append(el('strong','',new Intl.NumberFormat(locale(),{style:'currency',currency:'JOD',minimumFractionDigits:0,maximumFractionDigits:3}).format(g.playerFee)),el('span','',text().per));
    const join=['guest','player'].includes(root.dataset.viewerRole)&&g.canJoin&&!g.canManage&&!g.joined&&!g.paymentPending;
    const action=el('a','k-control k-primary',join?text().join:text().view);
    action.href='/Pages/OpenGames/game-details.html?id='+g.id;
    action.setAttribute('aria-label',action.textContent+' — '+g.title);
    entry.append(price,action);
    item.append(main,entry);
    return item;
  }
  function render() {
    const signature=JSON.stringify([state,root.lang,root.dataset.viewerRole,games]);
    if(signature===lastRender)return;
    lastRender=signature;
    const focus=list.contains(document.activeElement)&&document.activeElement.getAttribute('href');
    section.querySelectorAll('[data-os]').forEach(n=>n.textContent=text()[n.dataset.os]);
    status.hidden=state==='ready';status.textContent=text()[state]||'';
    list.setAttribute('aria-busy',String(state==='loading'));
    list.replaceChildren(...games.map(match));
    photo.replaceChildren();
    if(games.length) {
      const g=games[1]||games[0];
      if(typeof g.image==='string'&&g.image.startsWith('/media/fields/')) {
        const img=el('img','');
        img.src=g.image;img.alt=text().venue+' '+field(g);
        img.width=1000;img.height=1300;img.loading='lazy';img.decoding='async';
        img.addEventListener('error',()=>photo.hidden=true,{once:true});
        const caption=el('figcaption','');
        caption.append(el('strong','',field(g)),el('span','',g.city));
        photo.append(img,caption);
      }
    }
    photo.hidden=!photo.children.length;
    if(focus)Array.from(list.querySelectorAll('a')).find(a=>a.getAttribute('href')===focus)?.focus({preventScroll:true});
  }
  function available(g) {
    return Number.isSafeInteger(g.id)&&g.id>0&&typeof g.title==='string'&&typeof g.field==='string'
      &&g.status==='Open'&&Date.parse(g.startsAt)>Date.now()&&Number.isFinite(g.playerFee)&&g.playerFee>0
      &&Number.isInteger(g.capacity)&&g.capacity>0&&Number.isInteger(g.count)&&g.count>=0
      &&Number.isInteger(g.heldCount)&&g.heldCount>=0&&Number.isInteger(g.availablePlaces)&&g.availablePlaces>0
      &&g.availablePlaces+g.heldCount+g.count===g.capacity;
  }
  async function load() {
    if(busy)return;busy=true;
    try {
      const result=[];let page=1;
      while(result.length<3) {
        const response=await fetch('/api/games?Mode=browse&PaidOnly=true&Page='+page,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000)});
        if(!response.ok)throw Error();
        const data=await response.json();
        for(const g of data.items)if(available(g)&&!result.some(x=>x.id===g.id)&&result.length<3)result.push(g);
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
