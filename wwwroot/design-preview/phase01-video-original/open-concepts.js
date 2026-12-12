(() => {
  'use strict';
  const root = document.documentElement;
  const section = document.querySelector('.og-study');
  const host = section.querySelector('.og-content');
  const status = section.querySelector('.og-status');
  const design = section.dataset.design;
  const dictionaries = {
    en: {
      label:'Open games', titleA:'Meet you at kick-off.', titleB:'Make the line-up.', titleC:'Where are we playing?',
      introA:'A new match. A new set of teammates.', introB:'Choose a match. See who’s in. Take your place.', introC:'Pick your city. Find your game.',
      all:'View all open games', loading:'Finding upcoming matches…', error:'Matches could not be loaded. Try the Open Games directory.',
      empty:'There are no upcoming matches with places available right now.', join:'Join game', view:'Match details', per:'per player',
      available:'available places', joined:'joined', held:'temporarily held', filled:'Joined', vacant:'Available', zone:'Amman time',
      min:'min', open:'Open', choose:'Choose a match', places:'Player places', exit:'Find your people. Keep playing.',
      Casual:'Casual', Competitive:'Competitive', 'All levels':'All levels', play:'Play in'
    },
    ar: {
      label:'مباريات مفتوحة', titleA:'بنشوفك عالملعب.', titleB:'كمّل التشكيلة.', titleC:'وين بدنا نلعب؟',
      introA:'مباراة جديدة. وناس جديدة تلعب معهم.', introB:'اختار المباراة، شوف الأماكن المتاحة، وانضم.', introC:'اختار مدينتك. ولاقِ مباراتك.',
      all:'عرض كل المباريات المفتوحة', loading:'جاري تحميل المباريات…', error:'تعذّر تحميل المباريات. جرّب دليل المباريات المفتوحة.',
      empty:'حالياً ما في مباريات قادمة فيها أماكن متاحة.', join:'انضم للمباراة', view:'تفاصيل المباراة', per:'للاعب',
      available:'أماكن متاحة', joined:'منضمّين', held:'محجوز مؤقتاً', filled:'منضم', vacant:'متاح', zone:'بتوقيت عمّان',
      min:'دقيقة', open:'مفتوحة', choose:'اختار مباراة', places:'أماكن اللاعبين', exit:'لاقِ ناسك. وخلّي اللعب يكمّل.',
      Casual:'ودّي', Competitive:'تنافسي', 'All levels':'كل المستويات', play:'نلعب في'
    }
  };
  let games = [], selectedId = null, state = 'loading', busy = false, lastRead = 0, stamp = '';
  const ar = () => root.lang==='ar';
  const copy = () => dictionaries[ar()?'ar':'en'];
  const locale = () => ar()?'ar-JO':'en-GB';
  const num = value => new Intl.NumberFormat(locale()).format(value);
  const date = value => new Intl.DateTimeFormat(locale(),{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Amman'}).format(new Date(value));
  const clock = value => new Intl.DateTimeFormat(locale(),{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Amman'}).format(new Date(value));
  const currency = value => new Intl.NumberFormat(locale(),{style:'currency',currency:'JOD',maximumFractionDigits:3,minimumFractionDigits:0}).format(value);
  function el(tag,cls,text) {
    const n=document.createElement(tag);
    n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  }
  function field(game) {
    const parts=game.field.split('|').map(v=>v.trim());
    return parts.length===2?parts[ar()?0:1]:game.field;
  }
  function name(game,tag='h3') {
    const n=el(tag,'og-name');
    n.append(el('bdi','',game.title));
    return n;
  }
  function location(game) {
    const p=el('p','og-location');
    p.append(el('bdi','',field(game)),document.createTextNode(' · '),el('bdi','',game.city));
    return p;
  }
  function when(game) {
    const n=el('time','og-date',date(game.startsAt));
    n.dateTime=game.startsAt;
    return n;
  }
  function open() { return el('span','og-open',copy().open); }
  function facts(game) {
    const line=el('div','og-facts');
    const time=el('p','og-clock',clock(game.startsAt));
    time.append(el('small','',copy().zone));
    const meta=el('p','og-meta');
    meta.append(el('bdi','',game.format),document.createTextNode(' · '+num(game.durationMinutes)+' '+copy().min));
    if(game.level)meta.append(el('span','',copy()[game.level]||game.level));
    line.append(time,meta);
    return line;
  }
  function entry(game) {
    const line=el('div','og-entry');
    const fee=el('p','og-fee');
    fee.append(el('strong','',currency(game.playerFee)),el('span','',copy().per));
    const join=['player','guest'].includes(root.dataset.viewerRole)&&game.canJoin&&!game.joined&&!game.canManage&&!game.paymentPending;
    const action=el('a','k-control k-primary',join?copy().join:copy().view);
    action.href='/Pages/OpenGames/game-details.html?id='+game.id;
    action.setAttribute('aria-label',action.textContent+' — '+game.title);
    line.append(fee,action);
    return line;
  }
  function counts(game) {
    const line=el('p','og-counts');
    line.append(el('strong','',num(game.availablePlaces)+' '+copy().available),
      el('span','',num(game.count)+' / '+num(game.capacity)+' '+copy().joined));
    if(game.heldCount)line.append(el('small','',num(game.heldCount)+' '+copy().held));
    return line;
  }
  function segments(game) {
    const rail=el('div','og-segments');
    rail.setAttribute('aria-hidden','true');
    for(let i=0;i<game.capacity;i++) {
      const kind=i<game.count?'filled':i<game.count+game.heldCount?'held':'vacant';
      const part=el('i',kind);part.style.setProperty('--i',i);
      rail.append(part);
    }
    return rail;
  }
  function editorial() {
    const shell=el('div','og-journal');
    games.forEach((game,i)=>{
      const details=el('details','og-spread');
      details.dataset.game=game.id;
      details.open=game.id===selectedId;
      const summary=el('summary','');
      const city=el('span','og-city');
      city.append(el('bdi','',game.city));
      const schedule=el('span','og-summary-date');
      schedule.append(when(game),el('strong','',clock(game.startsAt)));
      const toggle=el('span','og-expand'); toggle.setAttribute('aria-hidden','true');
      summary.append(city,schedule,toggle);
      const content=el('div','og-spread-body');
      const identity=el('div','og-copy');
      identity.append(open(),name(game),location(game),facts(game));
      const participation=el('div','og-participation');
      participation.append(counts(game),segments(game),entry(game));
      content.append(identity,participation);
      details.append(summary,content);
      details.addEventListener('toggle',()=>{
        if(!details.open)return;
        selectedId=game.id;
        for(const other of shell.children)if(other!==details)other.open=false;
      });
      shell.append(details);
    });
    return shell;
  }
  function shirt(kind,i) {
    const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
    s.setAttribute('viewBox','0 0 60 64');s.setAttribute('aria-hidden','true');
    s.classList.add('og-shirt',kind);s.style.setProperty('--i',i);
    const p=document.createElementNS(s.namespaceURI,'path');
    p.setAttribute('d','m19 5 5 4h12l5-4 14 9-7 13-7-4v35H19V23l-7 4-7-13Z');
    s.append(p);
    return s;
  }
  function board(game) {
    const node=el('article','og-board');
    node.dataset.game=game.id;
    const head=el('div','og-board-head');
    head.append(when(game),open());
    const format=el('div','og-board-format');
    format.append(el('bdi','',game.format),el('span','',num(game.durationMinutes)+' '+copy().min));
    const identity=el('div','og-copy');
    const timing=facts(game);
    timing.querySelector('.og-meta').textContent=copy()[game.level]||game.level||'';
    identity.append(name(game),location(game),timing);
    const roster=el('div','og-roster');
    const rosterHead=el('div','og-roster-head');
    rosterHead.append(el('p','',copy().places),counts(game));
    const shirts=el('div','og-shirts');
    shirts.setAttribute('aria-hidden','true');
    for(let i=0;i<game.capacity;i++)shirts.append(shirt(i<game.count?'filled':i<game.count+game.heldCount?'held':'vacant',i));
    const legend=el('p','og-legend');
    legend.append(el('span','',copy().filled),el('span','',copy().vacant));
    if(game.heldCount)legend.append(el('span','held',copy().held));
    roster.append(rosterHead,shirts,legend);
    node.append(head,format,identity,roster,entry(game));
    return node;
  }
  function typeStage(game) {
    const node=el('article','og-type-stage');
    node.dataset.game=game.id;
    const timing=el('div','og-type-timing');
    timing.append(when(game),el('strong','og-type-clock',clock(game.startsAt)),el('p','og-zone',copy().zone));
    const copyBlock=el('div','og-type-copy');
    copyBlock.append(open(),name(game),location(game),el('p','og-type-meta',game.format+' · '+num(game.durationMinutes)+' '+copy().min+' · '+(copy()[game.level]||game.level||'')),counts(game),entry(game));
    node.append(timing,copyBlock);
    return node;
  }
  function chooser(makeStage) {
    const shell=el('div','og-chooser');
    const controls=el('div','og-switch');
    controls.setAttribute('role','radiogroup');
    controls.setAttribute('aria-label',copy().choose);
    const stage=el('div','og-active');
    stage.setAttribute('aria-live','polite');stage.setAttribute('aria-atomic','true');
    function select(i,focus) {
      selectedId=games[i].id;
      buttons.forEach((b,n)=>{b.setAttribute('aria-checked',String(n===i));b.tabIndex=n===i?0:-1;});
      stage.replaceChildren(makeStage(games[i]));
      if(focus)buttons[i].focus();
    }
    const buttons=games.map((game,i)=>{
      const b=el('button','og-switch-item');
      b.type='button';b.setAttribute('role','radio');
      b.dataset.game=game.id;
      b.append(el('bdi','',game.city));
      if(design==='b')b.append(el('span','',date(game.startsAt)));
      b.addEventListener('click',()=>select(i,false));
      b.addEventListener('keydown',event=>{
        let next;
        if(['ArrowRight','ArrowDown'].includes(event.key))next=(i+1)%games.length;
        if(['ArrowLeft','ArrowUp'].includes(event.key))next=(i+games.length-1)%games.length;
        if(event.key==='Home')next=0;
        if(event.key==='End')next=games.length-1;
        if(next!==undefined){event.preventDefault();select(next,true);}
      });
      return b;
    });
    controls.append(...buttons);
    select(Math.max(0,games.findIndex(g=>g.id===selectedId)),false);
    shell.append(controls,stage);
    return shell;
  }
  function render() {
    const signature=JSON.stringify([root.lang,root.dataset.viewerRole,state,games]);
    if(signature===stamp)return;
    stamp=signature;
    const focusHref=host.contains(document.activeElement)&&document.activeElement.getAttribute('href');
    section.querySelectorAll('[data-og]').forEach(n=>n.textContent=copy()[n.dataset.og]);
    status.hidden=state==='ready';
    status.textContent=copy()[state]||'';
    host.setAttribute('aria-busy',String(state==='loading'));
    host.replaceChildren();
    if(games.length) {
      if(!games.some(g=>g.id===selectedId))selectedId=games[0].id;
      host.append(design==='a'?editorial():chooser(design==='b'?board:typeStage));
    }
    if(focusHref)Array.from(host.querySelectorAll('a')).find(a=>a.getAttribute('href')===focusHref)?.focus({preventScroll:true});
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
    const rect=section.getBoundingClientRect();
    if(!document.hidden&&rect.top<innerHeight+300&&rect.bottom>0&&Date.now()-lastRead>60000)load();
  }
  new MutationObserver(render).observe(root,{attributes:true,attributeFilter:['lang','data-viewer-role']});
  document.addEventListener('visibilitychange',refresh);
  setInterval(refresh,60000);
  render();load();
})();
