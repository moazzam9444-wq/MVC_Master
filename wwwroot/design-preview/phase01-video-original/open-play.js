(() => {
  'use strict';
  const root = document.documentElement;
  const section = document.querySelector('#open-games');
  const host = section.querySelector('.play-content');
  const status = section.querySelector('.play-status');
  const requested = new URLSearchParams(location.search).get('match');
  const concept = ['lineup','chapters'].includes(requested) ? requested : 'huddle';
  section.dataset.concept = concept;
  const dictionaries = {
    en: { label:'Open games', title:'The game needs you.', intro:'Find a match. Take your place.', all:'View all open games',
      places:'places available', in:'joined', held:'temporarily held', vacant:'Available', filled:'Joined',
      join:'Join game', view:'Match details', per:'per player', zone:'Amman time', min:'min',
      choose:'Choose your match', loading:'Finding your next game…', empty:'No upcoming matches have places available right now.',
      error:'Matches could not be loaded. Check the Open Games directory.', open:'Open', exit:'Football brings us together.',
      Casual:'Casual', Competitive:'Competitive', 'All levels':'All levels' },
    ar: { label:'مباريات مفتوحة', title:'اللعبة ناقصها إنت.', intro:'لاقِ مباراة. واحجز مكانك.', all:'عرض كل المباريات المفتوحة',
      places:'أماكن متاحة', in:'منضمّين', held:'محجوز مؤقتاً', vacant:'متاح', filled:'منضم',
      join:'انضم للمباراة', view:'تفاصيل المباراة', per:'للاعب', zone:'بتوقيت عمّان', min:'دقيقة',
      choose:'اختار مباراتك', loading:'جاري تحميل المباريات…', empty:'حالياً ما في مباريات قادمة فيها أماكن متاحة.',
      error:'تعذّر تحميل المباريات. تقدر تراجع دليل المباريات المفتوحة.', open:'مفتوحة', exit:'كرة القدم بتجمعنا.',
      Casual:'ودّي', Competitive:'تنافسي', 'All levels':'كل المستويات' }
  };
  let games = [], selected = 0, state = 'loading', busy = false, inView = false, lastRead = 0, previous = '';
  const ar = () => root.lang === 'ar';
  const copy = () => dictionaries[ar() ? 'ar' : 'en'];
  const locale = () => ar() ? 'ar-JO' : 'en-GB';
  const number = n => new Intl.NumberFormat(locale()).format(n);
  const date = value => new Intl.DateTimeFormat(locale(), {day:'numeric',month:'short',weekday:'short',timeZone:'Asia/Amman'}).format(new Date(value));
  const time = value => new Intl.DateTimeFormat(locale(), {hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Amman'}).format(new Date(value));
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function translatedName(value) {
    const parts = value.split('|').map(s => s.trim());
    return parts.length === 2 ? parts[ar() ? 0 : 1] : value;
  }
  function svg(tag, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
    return node;
  }
  function participation(game) {
    const figure = el('figure','play-participation');
    const drawing = svg('svg',{viewBox:'0 0 360 360','aria-hidden':'true',focusable:'false'});
    // Place markers represent counts only, never names, team allocation, or playing positions.
    for (let i = 0; i < game.capacity; i++) {
      const angle = (i / game.capacity) * Math.PI * 2 - Math.PI / 2;
      const kind = i < game.count ? 'joined' : i < game.count + game.heldCount ? 'held' : 'vacant';
      const dot = svg('circle',{cx:180 + Math.cos(angle)*148,cy:180+Math.sin(angle)*148,r:Math.min(11,280/game.capacity),class:'play-place '+kind});
      dot.style.setProperty('--place-delay',Math.min(i,20)*22+'ms');
      drawing.append(dot);
    }
    const tally = el('div','play-tally');
    tally.append(el('strong','',number(game.availablePlaces)),el('span','',copy().places));
    const caption = el('figcaption','play-count');
    caption.append(el('bdi','',number(game.count)+' / '+number(game.capacity)),document.createTextNode(' '+copy().in));
    figure.append(drawing,tally,caption);
    if (game.heldCount) figure.append(el('small','',number(game.heldCount)+' '+copy().held));
    return figure;
  }
  function article(game) {
    const t = copy(), node = el('article','play-match');
    node.dataset.gameId = game.id;
    const schedule = el('div','play-schedule');
    const when = el('time','play-when',date(game.startsAt));
    when.dateTime = game.startsAt;
    schedule.append(when,el('span','play-open',t.open));
    const body = el('div','play-identity');
    const title = el('h3','');
    title.append(el('bdi','',game.title));
    const location = el('p','play-location');
    location.append(el('bdi','',translatedName(game.field)),document.createTextNode(' · '),el('bdi','',game.city));
    const facts = el('div','play-facts');
    const clock = el('p','play-clock',time(game.startsAt));
    clock.append(el('span','',t.zone));
    const format = el('p','play-format');
    format.append(el('bdi','',game.format),document.createTextNode(' · '+number(game.durationMinutes)+' '+t.min));
    if (game.level) format.append(el('span','',t[game.level] || game.level));
    facts.append(clock,format);
    body.append(title,location,facts);
    const entry = el('div','play-entry');
    const price = el('p','play-fee');
    price.append(el('strong','',new Intl.NumberFormat(locale(),{style:'currency',currency:'JOD',minimumFractionDigits:0,maximumFractionDigits:3}).format(game.playerFee)),el('span','',t.per));
    const canJoin = ['player','guest'].includes(root.dataset.viewerRole) && game.canJoin && !game.joined && !game.canManage && !game.paymentPending;
    const link = el('a','k-control k-primary',canJoin?t.join:t.view);
    link.href = '/Pages/OpenGames/game-details.html?id='+game.id;
    link.setAttribute('aria-label',link.textContent+' — '+game.title);
    entry.append(price,link);
    node.append(schedule,participation(game),body,entry);
    return node;
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target);
    }
  },{threshold:.12});
  function render() {
    const signature = JSON.stringify([root.lang,root.dataset.viewerRole,state,games]);
    if (signature === previous) return;
    previous = signature;
    const focusId = host.contains(document.activeElement) && document.activeElement.dataset.matchIndex;
    const focusHref = host.contains(document.activeElement) && document.activeElement.getAttribute('href');
    section.querySelectorAll('[data-play]').forEach(n => n.textContent=copy()[n.dataset.play]);
    status.hidden = state === 'ready';
    status.textContent = copy()[state] || '';
    host.setAttribute('aria-busy',String(state==='loading'));
    observer.disconnect();
    host.replaceChildren();
    if (!games.length) return;
    selected = Math.min(selected,games.length-1);
    if (concept !== 'huddle') {
      for (const game of games) {
        const node = article(game);
        host.append(node);
        observer.observe(node);
      }
      return;
    }
    const choices = el('div','play-choices');
    choices.setAttribute('role','radiogroup');
    choices.setAttribute('aria-label',copy().choose);
    const stage = el('div','play-stage');
    stage.setAttribute('aria-live','polite');
    stage.setAttribute('aria-atomic','true');
    const buttons = games.map((game,i) => {
      const button = el('button','play-choice');
      button.type='button';
      button.setAttribute('role','radio');
      button.dataset.matchIndex=i;
      button.append(el('bdi','',game.city),el('span','',date(game.startsAt)));
      function select(index, focus) {
        selected=index;
        buttons.forEach((b,n)=>{b.setAttribute('aria-checked',String(n===index)); b.tabIndex=n===index?0:-1;});
        stage.replaceChildren(article(games[index]));
        observer.observe(stage.firstElementChild);
        if (focus) buttons[index].focus();
      }
      button.addEventListener('click',()=>select(i,false));
      button.addEventListener('keydown',event=>{
        let next;
        if (['ArrowRight','ArrowDown'].includes(event.key)) next=(i+1)%games.length;
        if (['ArrowLeft','ArrowUp'].includes(event.key)) next=(i+games.length-1)%games.length;
        if (event.key==='Home') next=0;
        if (event.key==='End') next=games.length-1;
        if (next!==undefined) {event.preventDefault();select(next,true);}
      });
      return button;
    });
    buttons.forEach((b,i)=>{b.setAttribute('aria-checked',String(i===selected));b.tabIndex=i===selected?0:-1;});
    choices.append(...buttons);
    stage.append(article(games[selected]));
    host.append(choices,stage);
    observer.observe(stage.firstElementChild);
    if (focusId!==false && focusId!==undefined) buttons[Number(focusId)]?.focus({preventScroll:true});
    if (focusHref) Array.from(host.querySelectorAll('a')).find(a=>a.getAttribute('href')===focusHref)?.focus({preventScroll:true});
  }
  function available(g) {
    return Number.isSafeInteger(g.id) && g.id>0 && typeof g.title==='string' && typeof g.field==='string'
      && g.status==='Open' && Date.parse(g.startsAt)>Date.now() && Number.isFinite(g.playerFee) && g.playerFee>0
      && Number.isInteger(g.capacity) && g.capacity>0 && Number.isInteger(g.count) && g.count>=0
      && Number.isInteger(g.heldCount) && g.heldCount>=0 && Number.isInteger(g.availablePlaces) && g.availablePlaces>0
      && g.availablePlaces+g.count+g.heldCount===g.capacity;
  }
  async function load() {
    if (busy) return;
    busy=true;
    const selectedId=games[selected]?.id;
    try {
      const result=[];
      let page=1;
      while(result.length<3) {
        const response=await fetch('/api/games?Mode=browse&PaidOnly=true&Page='+page,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000)});
        if(!response.ok) throw Error();
        const data=await response.json();
        for(const game of data.items) if(available(game)&&!result.some(g=>g.id===game.id)&&result.length<3) result.push(game);
        if(!data.items.length||data.page!==page||page*data.pageSize>=data.total) break;
        page++;
      }
      games=result;
      selected=Math.max(0,games.findIndex(g=>g.id===selectedId));
      state=games.length?'ready':'empty';
    } catch {games=[];state='error';}
    finally {busy=false;lastRead=Date.now();render();}
  }
  function refresh() { if(inView&&!document.hidden&&Date.now()-lastRead>60000)load(); }
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;refresh();},{rootMargin:'500px'}).observe(section);
  new MutationObserver(render).observe(root,{attributes:true,attributeFilter:['lang','data-viewer-role']});
  document.addEventListener('visibilitychange',refresh);
  setInterval(refresh,60000);
  render();
})();
