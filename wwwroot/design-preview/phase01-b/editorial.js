(() => {
  'use strict';
  const root = document.documentElement;
  const story = document.querySelector('#story');
  const stage = document.querySelector('.stage');
  const hero = document.querySelector('.hero');
  const about = document.querySelector('.about');
  const portrait = document.querySelector('.portrait');
  const nav = document.querySelector('.main-nav');
  const language = document.querySelector('#language');
  const theme = document.querySelector('#theme');
  const turn = document.querySelector('.turn');
  const steps = [...document.querySelectorAll('.folio nav a')];
  const chapters = [hero, about].map(panel => ({
    lines:[...panel.querySelectorAll('.cut > *')],
    details:[...panel.querySelectorAll('.kicker,.deck,.actions,.stats,.read')]
  }));
  const motion = matchMedia('(prefers-reduced-motion:no-preference) and (min-height:650px), (prefers-reduced-motion:no-preference) and (min-width:761px) and (min-height:550px)');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  const english = Object.fromEntries([...document.querySelectorAll('[data-t]')].map(el => [el.dataset.t,el.textContent]));
  const arabic = {skip:'انتقل إلى نبذة عن كيكس',fields:'الملاعب',open:'المباريات المفتوحة',about:'عن كيكس',account:'حسابي',kicker:'ملعبك. ناسك.',first:'اليوم',second:'يوم مباراة.',lead:'الملعب بستناك. لاقِ ناسك والعب لعبتك.',find:'لاقِ ملعبك',together:'كرة القدم بتجمعنا.',more:'لعب أكثر.',less:'ترتيب أقل.',story:'ملعب لشلتك، ومباراة لما تكون لحالك. كيكس بتجمع مجتمع كرة القدم بالأردن، من أول حجز لصافرة البداية.',teams:'الفرق',meet:'تعرّف على كيكس',match:'يوم المباراة',scroll:'انزل واكتشف'};
  const menu = document.createElement('button');
  menu.className = 'mobile-nav';
  menu.type = 'button';
  menu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>';
  nav.id = 'navigation-links';
  menu.setAttribute('aria-controls',nav.id);
  nav.before(menu);
  function menuOpen(open) {
    nav.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
  }
  menuOpen(false);
  menu.onclick = () => menuOpen(!nav.classList.contains('open'));
  document.addEventListener('pointerdown',event => {
    if (!menu.contains(event.target) && !nav.contains(event.target)) menuOpen(false);
  });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {menuOpen(false);menu.focus();}
  });

  function preference(key,fallback) {
    try {return sessionStorage.getItem('phase-b-'+key) || localStorage.getItem('kicks-'+key) || fallback;}
    catch {return fallback;}
  }
  function remember(key,value) {
    try {sessionStorage.setItem('phase-b-'+key,value);} catch { /* Private browsing. */ }
  }
  root.lang = preference('lang','en') === 'ar' ? 'ar' : 'en';
  root.dataset.theme = preference('theme','dark') === 'light' ? 'light' : 'dark';
  let activeAbout = false;
  function controls() {
    const ar = root.lang === 'ar';
    root.dir = ar ? 'rtl' : 'ltr';
    const words = ar ? arabic : english;
    document.querySelectorAll('[data-t]').forEach(el => {el.textContent = words[el.dataset.t];});
    language.textContent = ar ? 'EN' : 'عربي';
    language.setAttribute('aria-label',ar ? 'English' : 'العربية');
    theme.setAttribute('aria-label',root.dataset.theme === 'dark' ? (ar ? 'الوضع الفاتح' : 'Light mode') : (ar ? 'الوضع الداكن' : 'Dark mode'));
    menu.setAttribute('aria-label',ar ? 'قائمة التنقل' : 'Navigation menu');
    turnLabel();
  }
  function turnLabel() {
    const ar = root.lang === 'ar';
    turn.href = activeAbout ? '#matchday' : '#about';
    turn.firstElementChild.textContent = activeAbout ? (ar ? 'العودة للبداية' : 'Back to matchday') : (ar ? arabic.scroll : english.scroll);
    turn.lastElementChild.textContent = activeAbout ? '↑' : '↓';
    turn.setAttribute('aria-label',turn.firstElementChild.textContent);
  }
  language.onclick = () => {root.lang = root.lang === 'ar' ? 'en' : 'ar';remember('lang',root.lang);controls();};
  theme.onclick = () => {root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';remember('theme',root.dataset.theme);controls();};
  controls();

  const clamp = n => Math.max(0,Math.min(1,n));
  function beat(value,start,end) {
    const t = clamp((value-start)/(end-start));
    return t*t*(3-2*t);
  }
  let travel = 1;
  let scheduled = false;
  function markChapter(next) {
    if (activeAbout !== next) {
      if (motion.matches && (next ? hero : about).contains(document.activeElement)) steps[next ? 1 : 0].focus({preventScroll:true});
      activeAbout = next;
      steps.forEach((step,i) => i === Number(next) ? step.setAttribute('aria-current','step') : step.removeAttribute('aria-current'));
      turnLabel();
    }
    hero.inert = motion.matches && next;
    about.inert = motion.matches && !next;
  }
  function paint() {
    scheduled = false;
    if (!motion.matches) {markChapter(about.getBoundingClientRect().top < innerHeight*.65);return;}
    const p = clamp(scrollY/travel);
    markChapter(p >= .5);
    stage.style.setProperty('--progress',(.07+.93*p).toFixed(3));
    const shift = beat(p,.05,.95);
    portrait.style.transform = 'translate3d('+(-4.6*shift)+'vw,'+(.5*shift)+'vh,0) scale('+(1-.035*shift)+')';
    chapters.forEach(({lines,details},i) => {
      lines.forEach((line,j) => {
        const t = i ? 1-beat(p,.51+j*.035,.76+j*.035) : beat(p,.20+j*.035,.47+j*.025);
        line.style.transform = 'translateY('+(t*(i ? 116 : -116))+'%)';
      });
      details.forEach((el,j) => {
        const visible = i ? beat(p,.54+.025*j,.77+.025*j) : 1-beat(p,.16+.018*j,.41+.018*j);
        el.style.opacity = visible;
        el.style.transform = 'translateY('+((1-visible)*(i ? 14 : -12))+'px)';
      });
    });
  }
  function queue() {if (!scheduled) {scheduled = true;requestAnimationFrame(paint);}}
  function measureCopy() {
    const panels = [hero,about];
    const bottom = Math.max(...panels.map(panel => panel.firstElementChild.offsetHeight + parseFloat(getComputedStyle(panel).paddingTop)));
    stage.style.setProperty('--copy-space',Math.ceil(bottom + 18)+'px');
  }
  const copySize = new ResizeObserver(measureCopy);
  [hero,about].forEach(panel => copySize.observe(panel.firstElementChild));
  function resize() {
    root.classList.toggle('motion',motion.matches);
    measureCopy();
    travel = Math.max(1,story.offsetHeight-stage.offsetHeight);
    if (!motion.matches) {
      chapters.forEach(({lines,details}) => [...lines,...details].forEach(el => {el.style.removeProperty('transform');el.style.removeProperty('opacity');}));
      portrait.style.removeProperty('transform');
      portrait.firstElementChild.style.removeProperty('translate');
    }
    paint();
  }
  function navigate(hash,smooth) {
    if (!motion.matches) {document.querySelector(hash).scrollIntoView();return;}
    scrollTo({top:hash === '#about' ? travel : 0,behavior:smooth ? 'smooth' : 'instant'});
  }
  document.addEventListener('click',event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !motion.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    menuOpen(false);
    const hash = link.getAttribute('href');
    if (location.hash !== hash) history.pushState(null,'',hash);
    navigate(hash,true);
  });
  window.addEventListener('popstate',() => navigate(location.hash === '#about' ? '#about' : '#matchday',false));
  window.addEventListener('resize',resize);
  window.addEventListener('scroll',queue,{passive:true});
  motion.addEventListener('change',resize);
  let pointerFrame = 0;
  let offsetX = 0, offsetY = 0;
  function setPointer(x,y) {
    offsetX=x;offsetY=y;
    if (!pointerFrame) pointerFrame = requestAnimationFrame(() => {
      pointerFrame=0;
      portrait.firstElementChild.style.translate = offsetX+'px '+offsetY+'px';
    });
  }
  stage.addEventListener('pointermove',event => {
    if (event.pointerType === 'mouse' && fine.matches && motion.matches) setPointer((event.clientX/innerWidth-.5)*7,(event.clientY/innerHeight-.5)*5);
  },{passive:true});
  stage.addEventListener('pointerleave',() => setPointer(0,0));
  resize();
  if (location.hash === '#about') navigate('#about',false);
  const urls = {fields:'/api/fields',games:'/api/games?Mode=browse',teams:'/api/teams'};
  Object.entries(urls).forEach(async ([key,url]) => {
    try {
      const response = await fetch(url,{credentials:'same-origin',cache:'no-store'});
      if (!response.ok) return;
      const {total} = await response.json();
      if (Number.isSafeInteger(total) && total >= 0) document.querySelector('[data-total="'+key+'"]').textContent = String(total);
    } catch { /* Keep the unavailable value if the directory is offline. */ }
  });
})();

