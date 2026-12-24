(() => {
  const bell = document.getElementById('kxBell');
  if (!bell) return;
  const box = document.getElementById('kxInbox');
  const history = document.getElementById('kxHistory');
  document.body.append(box);
  const ar = () => document.documentElement.lang.startsWith('ar') || document.documentElement.dir === 'rtl';
  const tr = (en, arabic) => ar() ? arabic : en;
  const icons = {
    booking:'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16m-12 5 3 3 5-5',
    team:'M15 20v-2a6 5 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q5 4 0 7m0 3q5 1 4 6',
    challenge:'M4 4l16 16M4 20 20 4M4 9V4h5m6 0h5v5M3 15l6 6m6 0 6-6',
    tournament:'M7 3h10v6a5 5 0 0 1-10 0zM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 2v6m-4 1h8',
    payment:'M3 5h18v14H3zM3 10h18M7 15h3',
    account:'M12 3a4 4 0 1 0 .01 0M4 21a8 7 0 0 1 16 0',
    game:'M12 2a10 10 0 1 0 .01 0M12 7l5 4-2 5H9l-2-5zM12 7V2m5 9 5-1M7 11l-5-1m7 6-3 4m9-4 3 4'
  };
  let count = 0, timer, page = 1, revision = 0;
  const versions = new WeakMap();
  function element(tag, text, cls) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function button(label, fn) {
    const b = element('button', label);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }
  function badge(n) {
    count = n;
    const pill = bell.querySelector('span');
    pill.dir = 'ltr';
    pill.hidden = !n;
    pill.textContent = n > 9 ? '9+' : String(n);
    bell.setAttribute('aria-label',tr('Notifications, '+n+' unread','الإشعارات، غير المقروءة '+n));
  }
  async function api(path, post = false) {
    const options = {cache:'no-store', redirect:'error'};
    if (post) {
      options.method = 'POST';
      options.headers = { RequestVerificationToken: JSON.parse(document.getElementById('kicks-auth-state').textContent).token };
    }
    const response = await fetch('/notifications'+path, options);
    if (!response.ok) throw Error();
    if (!post) return response.json();
  }
  async function poll() {
    const version = revision;
    try {
      const data = await api('/unread-count');
      if (version === revision) badge(data.unreadCount);
    } catch { /* Retry on the next visible interval. */ }
  }
  function visibility() {
    clearInterval(timer);
    if (!document.hidden) {
      poll();
      timer = setInterval(poll,30000);
    }
  }
  function relative(date) {
    const seconds = Math.max(0,(Date.now()-Date.parse(date))/1000);
    if (seconds < 60) return tr('Just now','الآن');
    const [unit,size] = seconds < 3600 ? ['minute',60] : seconds < 86400 ? ['hour',3600] : ['day',86400];
    return new Intl.RelativeTimeFormat(tr('en','ar-JO'),{style:ar()?'long':'short'}).format(-Math.floor(seconds/size),unit);
  }
  function close(restore = true) {
    if (!box.open) return;
    box.close();
    bell.setAttribute('aria-expanded','false');
    if (restore) bell.focus({preventScroll:true});
  }
  function position() {
    if (!box.open) return;
    const r = bell.getBoundingClientRect();
    if (!r.width || r.bottom <= 0 || r.top >= innerHeight) return close(false);
    const headerBottom = bell.closest('header')?.getBoundingClientRect().bottom;
    const edge = headerBottom && headerBottom - r.bottom < 32 ? Math.max(headerBottom,r.bottom) : r.bottom;
    const top = Math.max(10, Math.round(edge + 10));
    const left = ar() ? r.left : r.right - box.offsetWidth;
    box.style.top = top+'px';
    box.style.left = Math.max(10, Math.min(left, document.documentElement.clientWidth - box.offsetWidth - 10))+'px';
    box.style.setProperty('--kn-top',top+'px');
  }
  document.addEventListener('keydown',e=>{
    if (e.key === 'Escape' && box.open) close();
  });
  function dismissOutside(e) {
    if (box.open && !box.contains(e.target) && !bell.contains(e.target)) close(false);
  }
  document.addEventListener('pointerdown',dismissOutside);
  document.addEventListener('focusin',dismissOutside);
  window.addEventListener('resize',position);
  window.addEventListener('scroll',position,{passive:true});
  function error(host) {
    const msg = element('p',tr('Could not load notifications. Try again.','تعذّر تحميل الإشعارات. حاول مرة ثانية.'));
    msg.setAttribute('role','alert');
    host.replaceChildren(msg,button(tr('Retry','إعادة المحاولة'),()=>load(host)));
  }
  function row(item,host) {
    const link = element('a',null,'kn-row');
    link.href = item.link;
    const icon = element('span',null,'kn-icon');
    icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[item.type.split('.')[0]]+'"/></svg>';
    const body = element('span',item.text);
    const time = element('time',relative(item.createdAt));
    time.dateTime = item.createdAt;
    body.append(time);
    link.append(icon,body);
    if (host === box) link.onclick = close;
    if (!item.readAt) {
      link.classList.add('kn-new');
      link.setAttribute('aria-label',tr('Unread, ','غير مقروء، ')+item.text+' '+time.textContent);
      link.append(element('span',null,'kn-dot'));
      link.onclick = async e => {
        e.preventDefault();
        try {
          await api('/'+item.id+'/read',true);
          close();
          ++revision;
          badge(Math.max(0, count - 1));
          location.assign(link.href);
        } catch { error(host); }
      };
    }
    return link;
  }
  async function load(host) {
    const full = host === history;
    const version = ++revision;
    versions.set(host,version);
    const heading = element(full?'h1':'h2',tr('Notifications','الإشعارات'));
    heading.id = host.id+'Title';
    if (full) document.title = heading.textContent+' | KICKS';
    const top = element('div',null,'kn-top');
    top.append(heading);
    if(!full){
      const dismiss=button('×',close);
      dismiss.className='kn-close';
      dismiss.setAttribute('aria-label',tr('Close notifications','إغلاق الإشعارات'));
      top.append(dismiss);
    }
    host.replaceChildren(top);
    host.dir = tr('ltr','rtl');
    host.setAttribute('aria-busy','true');
    try {
      const data = await api('?take=10&page='+(full?page:1)+'&lang='+tr('en','ar'));
      if (version !== versions.get(host)) return;
      badge(data.unreadCount);
      const all = button(tr('Mark all as read','تحديد الكل كمقروء'),async () => {
        all.disabled = true;
        try {
          await api('/read-all',true);
          badge(0);
          refresh();
          host.focus({preventScroll:true});
        } catch { error(host); }
      });
      all.disabled = !data.unreadCount;
      if(full)top.append(all);else top.insertBefore(all,top.lastChild);
      const list = element('div',null,'kn-list');
      if (!data.items.length) list.append(element('p',tr("You're all caught up","ما في إشعارات جديدة")));
      for (const item of data.items) list.append(row(item,host));
      const foot = element('div',null,'kn-foot');
      if (full) {
        const go = delta => {page += delta;load(host);host.focus();window.scrollTo(0,0);};
        const prev = button(tr('Previous','السابق'),()=>go(-1));
        const next = button(tr('Next','التالي'),()=>go(1));
        prev.disabled = page === 1;
        next.disabled = !data.hasMore;
        foot.append(prev,element('span',String(page)),next);
      } else {
        const more = element('a',tr('View all notifications','عرض كل الإشعارات'));
        more.href = '/notifications/history';
        foot.append(more);
      }
      host.append(list,foot);
    } catch { if (version === versions.get(host)) error(host); }
    finally { if (version === versions.get(host)) host.removeAttribute('aria-busy'); }
  }
  function refresh() {
    badge(count);
    if (history) load(history);
    if (box.open) { load(box); position(); }
  }
  bell.onclick = () => {
    if (box.open) return close();
    bell.setAttribute('aria-expanded','true');
    load(box);
    box.show();
    position();
    box.querySelector('.kn-close').focus({preventScroll:true});
  };
  window.addEventListener('pageshow', e => { if (e.persisted) { close(); refresh(); visibility(); } });
  document.addEventListener('visibilitychange',visibility);
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang','dir']});
  refresh();
  visibility();
})();
