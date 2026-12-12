(() => {
  'use strict';
  const section = document.querySelector('#open-games');
  const list = section.querySelector('.programme-fixtures');
  const status = section.querySelector('.programme-status');
  const root = document.documentElement;
  const words = {
    en: {
      title: 'Open games.', zone: 'Kick-off times in Amman', directory: 'View all open games',
      loading: 'Finding upcoming matches…', empty: 'No upcoming matches with open places right now.',
      error: 'The match list is unavailable. You can still check the game directory.',
      open: 'Open', player: 'per player', places: 'Places left', joined: 'Players in',
      hold: 'temporarily held', join: 'Join game', details: 'Match details', min: 'min', filled:'Joined', vacant:'Available', exit:'Good games. Better together.'
    },
    ar: {
      title: 'مباريات مفتوحة.', zone: 'أوقات البداية بتوقيت عمّان', directory: 'عرض كل المباريات المفتوحة',
      loading: 'جاري تحميل المباريات…', empty: 'حالياً ما في مباريات قادمة فيها أماكن متاحة.',
      error: 'تعذّر تحميل المباريات. بتقدر تراجع دليل المباريات المفتوحة.',
      open: 'مفتوحة', player: 'للاعب', places: 'أماكن متاحة', joined: 'لاعبين منضمّين',
      hold: 'محجوز مؤقتاً', join: 'انضم للمباراة', details: 'تفاصيل المباراة', min: 'دقيقة', filled:'منضم', vacant:'متاح', exit:'اللعب أحلى مع بعض.'
    }
  };
  const directory = '/Pages/OpenGames/game-details.html?id=';
  const svgNS = 'http://www.w3.org/2000/svg';
  let matches = [], state = 'loading', loading = false, lastRead = 0;
  let onScreen = false, rendered = '';
  const entrances = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in-play');
      entrances.unobserve(entry.target);
    }
  }, { threshold: .1 });

  function element(tag, className, value) {
    const node = document.createElement(tag);
    node.className = className;
    if (value != null) node.textContent = value;
    return node;
  }

  function svgNode(tag, attributes) {
    const node = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  // A place map visualises capacity, never a player's identity or tactical position.
  function placeMap(game) {
    const svg = svgNode('svg', { viewBox: '0 0 220 112', 'aria-hidden': 'true', focusable: 'false' });
    svg.append(svgNode('rect',{x:0,y:0,width:220,height:112,rx:6,class:'pitch-surface'}), svgNode('path', { class:'pitch-lines', d:'M5 5h210v102H5z M110 5v102 M5 25h36v62H5 M215 25h-36v62h36 M5 40h17v32H5 M215 40h-17v32h17' }),
               svgNode('circle', { class:'pitch-lines', cx:110, cy:56, r:15 }));
    const rows = game.capacity > 16 ? 4 : 2;
    const columns = Math.ceil(game.capacity / rows);
    for (let i = 0; i < game.capacity; i++) {
      const row = Math.floor(i / columns);
      const size = Math.min(columns, game.capacity - row * columns);
      const cx = 30 + (i % columns + .5) * 160 / size;
      const cy = 13 + (row + .5) * 86 / rows;
      const kind = i < game.count ? 'joined' : i < game.count + game.heldCount ? 'held' : 'vacant';
      const slot = svgNode('circle', {cx, cy, r:Math.min(6.3, 55 / columns), class:'place ' + kind});
      slot.style.setProperty('--delay', Math.min(i,20)*16+'ms');
      svg.append(slot);
    }
    return svg;
  }

  function fixture(game, lead, ar, t, fmt) {
    const row = element('li', 'fixture' + (lead ? ' fixture-lead' : ''));
    const when = element('time', 'fixture-time');
    when.dateTime = game.startsAt;
    const start = new Date(game.startsAt);
    when.append(element('span', 'fixture-date', fmt.date.format(start)), element('strong', 'fixture-clock', fmt.time.format(start)));
    const format = element('span', 'fixture-format');
    const code = element('bdi', '', game.format);
    code.dir = 'ltr';
    format.append(code, document.createTextNode(' · ' + fmt.number.format(game.durationMinutes) + ' ' + t.min));
    const stamp = element('div','fixture-stamp');
    stamp.append(when, format);

    const identity = element('div', 'fixture-identity');
    const name = element('h3', '');
    name.append(element('bdi','',game.title));
    const names = game.field.split('|').map(value => value.trim());
    const venue = element('p', 'fixture-venue');
    venue.append(element('bdi', '', names.length === 2 ? names[ar ? 0 : 1] : game.field),
                 document.createTextNode(' · '), element('bdi', '', game.city));
    identity.append(element('span','fixture-open',t.open), name, venue);

    const roster = element('div','fixture-roster');
    const counter = element('p','fixture-counter');
    const count = element('bdi','',fmt.number.format(game.count) + ' / ' + fmt.number.format(game.capacity));
    count.dir='ltr';
    counter.append(count, document.createTextNode(' ' + t.joined));
    const remaining = element('strong','fixture-spots',t.places + ' · ' + fmt.number.format(game.availablePlaces));
    roster.append(placeMap(game), counter, remaining);
    if (lead) {
      const legend=element('p','place-legend',t.filled);
      legend.append(element('span',''),document.createTextNode(t.vacant));
      roster.append(legend);
    }
    if (game.heldCount) roster.append(element('small','',fmt.number.format(game.heldCount)+' '+t.hold));

    const entry = element('div','fixture-entry');
    const fee = element('p','fixture-fee');
    fee.append(element('strong','',fmt.currency.format(game.playerFee)), element('span','',t.player));
    const showJoin = ['player','guest'].includes(root.dataset.viewerRole);
    const label = showJoin && game.canJoin && !game.canManage && !game.paymentPending && !game.joined ? t.join : t.details;
    const action = element('a','k-control ' + (lead ? 'k-primary' : 'k-secondary'),label);
    action.href = directory + game.id;
    action.setAttribute('aria-label',label + ' — ' + game.title);
    entry.append(fee,action);
    row.append(stamp,identity,roster,entry);
    return row;
  }

  function render() {
    const signature = JSON.stringify([state, root.lang, root.dataset.viewerRole, matches]);
    if (signature === rendered) return;
    rendered = signature;
    const ar = root.lang === 'ar', locale = ar ? 'ar-JO' : 'en-GB', t = words[ar ? 'ar' : 'en'];
    const fmt = {
      date: new Intl.DateTimeFormat(locale,{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Amman'}),
      time: new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Amman'}),
      number: new Intl.NumberFormat(locale),
      currency: new Intl.NumberFormat(locale,{style:'currency',currency:'JOD',currencyDisplay:ar?'symbol':'code',minimumFractionDigits:0,maximumFractionDigits:3})
    };
    section.querySelectorAll('[data-programme]').forEach(n => n.textContent = t[n.dataset.programme]);
    status.hidden = state === 'ready';
    if (!status.hidden) status.textContent = t[state];
    const focused = list.contains(document.activeElement) && document.activeElement.getAttribute('href');
    entrances.disconnect();
    list.replaceChildren(...matches.map((game,i)=>fixture(game,i===0,ar,t,fmt)));
    list.setAttribute('aria-busy',String(state === 'loading'));
    for (const row of list.children) entrances.observe(row);
    if (focused) Array.from(list.querySelectorAll('a')).find(a=>a.getAttribute('href')===focused)?.focus({preventScroll:true});
  }

  function available(g) {
    return Number.isSafeInteger(g.id) && g.id > 0 && g.status === 'Open' && Date.parse(g.startsAt) > Date.now()
      && (g.canJoin || g.joined || g.paymentPending) && Number.isInteger(g.availablePlaces) && g.availablePlaces > 0
      && Number.isInteger(g.count) && g.count >= 0 && Number.isInteger(g.heldCount) && g.heldCount >= 0
      && g.count + g.heldCount + g.availablePlaces === g.capacity
      && Number.isFinite(g.playerFee) && g.playerFee > 0 && typeof g.field === 'string';
  }

  async function load() {
    if (loading) return;
    loading = true;
    try {
      const result = [];
      let page = 1;
      while (result.length < 3) {
        const response = await fetch('/api/games?Mode=browse&PaidOnly=true&Page='+page, {
          credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000)
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        for (const game of data.items) {
          if (available(game) && !result.some(other=>other.id===game.id)) result.push(game);
          if (result.length === 3) break;
        }
        if (!data.items.length || data.page !== page || page * data.pageSize >= data.total) break;
        page++;
      }
      matches = result;
      state = matches.length ? 'ready' : 'empty';
    } catch {
      matches = []; state = 'error';
    } finally {
      lastRead = Date.now(); loading = false; render();
    }
  }

  const refresh = () => {
    if (onScreen && !document.hidden && Date.now()-lastRead >= 60000) load();
  };
  new IntersectionObserver(([entry]) => { onScreen=entry.isIntersecting; refresh(); },{rootMargin:'400px'}).observe(section);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  setInterval(refresh,60000);
  new MutationObserver(render).observe(root,{attributes:true,attributeFilter:['lang','data-viewer-role']});
  render();
})();
