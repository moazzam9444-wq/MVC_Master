(() => {
  'use strict';
  const root = document.documentElement;
  const page = document.body;
  const story = document.querySelector('.story');
  const video = document.getElementById('player');
  const film = document.querySelector('.film');
  const hero = document.querySelector('.hero-copy');
  const about = document.querySelector('.about-copy');
  const stats = document.querySelector('.live-stats');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motionButton = document.getElementById('motion');
  const languageButton = document.getElementById('language');
  const themeButton = document.getElementById('theme');
  const saveData = navigator.connection?.saveData === true;
  let manualReduced = saveData;
  let timeline;
  let context;
  let targetTime = 0;
  let seekFrame = 0;
  let progress = 0;
  let disposed = false;
  const text = {
    en: {
      skip:'Skip to about KICKS',fields:'Fields',games:'Open games',contact:'Contact',guestAbout:'About',about:'About KICKS',account:'My KICKS',eyebrow:'Your pitch. Your people.',preview:'/ Preview',
      hero1:'MAKE IT',hero2:'MATCHDAY.',description:'The pitch is waiting.\nFind your people. Bring your game.',find:'Find your pitch',
      community:'Football, together.',about1:'MORE FOOTBALL.',about2:'LESS ORGANISING.',story:"A pitch for your squad. A game when you're on your own. KICKS connects Jordan's football community, from the first booking to the next kick-off.",
      meet:'Meet KICKS',fieldsLabel:'Football fields',gamesLabel:'Open game listings',teamsLabel:'Teams',live:'From the KICKS community',scroll:'Scroll into the game',motion:'Reduce motion',enable:'Enable scroll motion',
      nextLabel:'Take it to the pitch.',next:'YOUR NEXT MATCH\nSTARTS WITH YOU.',join:'Find an open game',end:'End of Phase 01 preview',return:'Return to the current KICKS homepage',theme:'Light mode',dark:'Dark mode'
    },
    ar: {
      skip:'انتقل إلى نبذة KICKS',fields:'الملاعب',games:'مباريات مفتوحة',contact:'تواصل معنا',guestAbout:'عن كيكس',about:'عن KICKS',account:'حسابي',eyebrow:'ملعبك. ناسك. لعبتك.',preview:'/ معاينة',
      hero1:'خلّيها',hero2:'يوم مباراة.',description:'الملعب بستناك.\nلاقِ ناسك، والعب لعبتك.',find:'لاقِ ملعبك',
      community:'كرة القدم بتجمعنا.',about1:'لعب أكثر.',about2:'ترتيب أقل.',story:'ملعب لشلتك، ومباراة لما تكون لحالك. KICKS بتجمع مجتمع كرة القدم بالأردن، من أول حجز لصافرة البداية.',
      meet:'تعرّف على KICKS',fieldsLabel:'ملعب كرة قدم',gamesLabel:'مباراة بالقائمة',teamsLabel:'فريق',live:'من مجتمع KICKS',scroll:'انزل وادخل جو المباراة',motion:'تقليل الحركة',enable:'تفعيل حركة التمرير',
      nextLabel:'خدها عالملعب.',next:'مباراتك الجاية\nبتبدأ معك.',join:'لاقِ مباراة مفتوحة',end:'نهاية معاينة المرحلة الأولى',return:'العودة إلى صفحة KICKS الرئيسية الحالية',theme:'الوضع الفاتح',dark:'الوضع الداكن'
    }
  };
  const isStatic = () => reduced.matches || manualReduced || !window.gsap || !window.ScrollTrigger;
  const lang = () => root.lang === 'ar' ? 'ar' : 'en';
  function translate() {
    const dictionary = text[lang()];
    document.querySelectorAll('[data-copy]').forEach(element => {
      const value = dictionary[element.dataset.copy];
      if (!value) return;
      element.replaceChildren(...value.split('\n').flatMap((line, index) => index ? [document.createElement('br'),document.createTextNode(' ' + line)] : [document.createTextNode(line)]));
    });
    languageButton.textContent = lang() === 'ar' ? 'EN' : 'عربي';
    languageButton.setAttribute('aria-label',lang() === 'ar' ? 'Switch to English' : 'التبديل إلى العربية');
    motionButton.textContent = dictionary[isStatic() ? 'enable' : 'motion'];
    motionButton.setAttribute('aria-pressed',String(isStatic()));
    motionButton.disabled = reduced.matches;
    motionButton.title = reduced.matches ? (lang() === 'ar' ? 'تقليل الحركة مفعّل من إعدادات الجهاز' : 'Reduced motion is enabled in your device settings') : '';
    themeButton.setAttribute('aria-label',dictionary[root.dataset.theme === 'dark' ? 'theme' : 'dark']);
    themeButton.title = themeButton.getAttribute('aria-label');
  }
  try {
    root.dataset.theme = localStorage.getItem('kicks-theme') || 'dark';
    root.lang = localStorage.getItem('kicks-lang') === 'ar' ? 'ar' : 'en';
  } catch { /* Storage restrictions do not block the preview. */ }
  root.dir = lang() === 'ar' ? 'rtl' : 'ltr';

  // Composite the source frame onto a full-width surface, feathering only its
  // perimeter. Attribution patches are copied back directly from source pixels.
  const canvas = document.createElement('canvas');
  const display = canvas.getContext('2d');
  canvas.className = 'blended-film';
  film.append(canvas);
  const buffer = document.createElement('canvas');
  const pixels = buffer.getContext('2d');
  let framePending = false;

  function paintFilm() {
    if (video.readyState < 2 || isStatic()) return;
    const width = film.clientWidth, height = film.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1,2);
    if(canvas.width !== Math.round(width*ratio)) canvas.width = Math.round(width*ratio);
    if(canvas.height !== Math.round(height*ratio)) canvas.height = Math.round(height*ratio);
    if(buffer.width !== video.videoWidth) buffer.width = video.videoWidth;
    if(buffer.height !== video.videoHeight) buffer.height = video.videoHeight;
    const w = buffer.width, h = buffer.height;
    pixels.globalCompositeOperation = 'source-over';
    pixels.drawImage(video,0,0,w,h);
    pixels.globalCompositeOperation = 'destination-in';
    const horizontal = pixels.createLinearGradient(0,0,w,0);
    horizontal.addColorStop(0,'transparent');horizontal.addColorStop(.15,'black');
    horizontal.addColorStop(.85,'black');horizontal.addColorStop(1,'transparent');
    pixels.fillStyle = horizontal;pixels.fillRect(0,0,w,h);
    const vertical = pixels.createLinearGradient(0,0,0,h);
    vertical.addColorStop(0,'transparent');vertical.addColorStop(.10,'black');
    vertical.addColorStop(.90,'black');vertical.addColorStop(1,'transparent');
    pixels.fillStyle = vertical;pixels.fillRect(0,0,w,h);
    pixels.globalCompositeOperation = 'source-over';
    // Blend the marked corner regions into the surrounding hero surface.
    pixels.globalCompositeOperation = 'destination-out';
    function blendCorner(x,y,rx,ry) {
      pixels.save();
      pixels.translate(x,y);
      pixels.scale(rx,ry);
      const fade=pixels.createRadialGradient(0,0,.7,0,0,1.35);
      fade.addColorStop(0,'black');
      fade.addColorStop(1,'transparent');
      pixels.fillStyle=fade;
      pixels.fillRect(-1.4,-1.4,2.8,2.8);
      pixels.restore();
    }
    blendCorner(45,26,90,70);
    blendCorner(w-135,h-28,185,65);
    pixels.globalCompositeOperation = 'source-over';
    const composition = innerWidth > 600 ? Math.max(0,Math.min(1,(progress-.28)/.36)) : 0;
    const scale = Math.min(canvas.width/(w*.90),canvas.height/(h*.955))*(1-.08*composition);
    const dw = w*scale, dh = h*scale;
    display.imageSmoothingEnabled = true;
    display.imageSmoothingQuality = 'high';
    display.clearRect(0,0,canvas.width,canvas.height);
    display.drawImage(buffer,(canvas.width-dw)/2+canvas.width*.08*composition,(canvas.height-dh)/2,dw,dh);
    film.setAttribute('data-painted','');
  }
  function nextFrame() {
    if (!video.requestVideoFrameCallback || framePending || disposed) return;
    framePending = true;
    video.requestVideoFrameCallback(() => {framePending=false;paintFilm();nextFrame();});
  }
  video.addEventListener('loadeddata',() => {paintFilm();nextFrame();});
  video.addEventListener('seeked',paintFilm);
  new ResizeObserver(paintFilm).observe(film);
  // Serialize seeks. Only the newest scroll target is kept while the decoder is busy.
  function seek() {
    seekFrame = 0;
    if (disposed || isStatic() || video.readyState < 2 || video.seeking || !Number.isFinite(video.duration)) return;
    const time = Math.min(Math.max(targetTime,0),video.duration - .045);
    if (Math.abs(video.currentTime - time) > .025) video.currentTime = time;
  }
  function queueSeek() {
    if (!seekFrame) seekFrame = requestAnimationFrame(seek);
  }
  video.addEventListener('seeked',queueSeek);
  video.addEventListener('loadeddata',() => {
    film.setAttribute('data-ready','');
    targetTime = (timeline?.progress() || 0) * (video.duration - .045);
    queueSeek();
  });
  video.addEventListener('error',() => {
    film.removeAttribute('data-ready');
    // The full original poster remains visible; content and navigation still work.
  });

  // Each scene owns a normalized playhead. Later phases can append independent
  // timelines without registering global scroll handlers or changing the page routes.
  function buildScene() {
    context?.revert();
    timeline = null;
    page.classList.toggle('static',isStatic());
    hero.inert = false;
    about.inert = false;
    hero.removeAttribute('aria-hidden');
    about.removeAttribute('aria-hidden');
    if (seekFrame) cancelAnimationFrame(seekFrame);
    seekFrame = 0;
    if (isStatic()) {
      translate();
      return;
    }
    gsap.registerPlugin(ScrollTrigger);
    context = gsap.context(() => {
      gsap.set(about,{autoAlpha:0});
      gsap.set(about.querySelectorAll('.mask>span'),{yPercent:112});
      gsap.set(stats,{autoAlpha:0,y:22});
      about.inert = true;
      const clock = {time:0};
      timeline = gsap.timeline({
        defaults:{ease:'none'},
        scrollTrigger:{
          id:'kicks-phase01',trigger:story,start:'top top',end:'bottom bottom',scrub:.32,
          invalidateOnRefresh:true,
          onRefresh:self => {
            targetTime = self.progress * (Number.isFinite(video.duration) ? video.duration - .045 : 4.95);
            queueSeek();
          },
          onUpdate:self => {
            progress = self.progress;
            const showAbout = progress > .41;
            hero.inert = showAbout;
            about.inert = !showAbout;
            hero.setAttribute('aria-hidden',String(showAbout));
            about.setAttribute('aria-hidden',String(!showAbout));
          }
        }
      });
      timeline.to(clock,{time:1,duration:1,onUpdate:() => {
        targetTime = clock.time * (Number.isFinite(video.duration) ? video.duration - .045 : 4.95);
        queueSeek();
      }},0);
      timeline.to(hero.querySelectorAll('h1 .mask>span'),{yPercent:-115,stagger:.035,duration:.19,ease:'power2.in'},.2)
        .to('.scene-top',{autoAlpha:0,duration:.12},.28)
        .to(hero.querySelectorAll('.hero-description,.action'),{y:-30,autoAlpha:0,duration:.13,stagger:.025},.24)
        .to(hero,{autoAlpha:0,duration:.03},.43)
        .to(about,{autoAlpha:1,duration:.02},.43)
        .to(about.querySelectorAll('.mask>span'),{yPercent:0,duration:.21,stagger:.04,ease:'power3.out'},.44)
        .fromTo(about.querySelectorAll('.section-label,.about-description,.text-link'),{clipPath:'inset(0 0 100% 0)',y:16},{clipPath:'inset(-8px)',y:0,duration:.2,stagger:.025},.49)
        .to(stats,{autoAlpha:1,y:0,duration:.17,ease:'power2.out'},.69)
        .to('.progress span',{scaleX:1,duration:1},0);
    },story);
    if (!video.getAttribute('src')) {
      video.preload = 'auto';
      video.src = 'player-polished-1080.mp4';
      video.load();
    }
    translate();
    ScrollTrigger.refresh();
  }
  document.querySelectorAll('a[href="#about"]').forEach(link => link.addEventListener('click',event => {
    if (isStatic()) return;
    event.preventDefault();
    const scrollTrigger = timeline?.scrollTrigger;
    if (scrollTrigger) window.scrollTo({top:scrollTrigger.start + (scrollTrigger.end-scrollTrigger.start)*.84,behavior:'smooth'});
  }));
  motionButton.addEventListener('click',() => {
    manualReduced = !isStatic();
    buildScene();
    if (isStatic()) about.scrollIntoView({block:'start'});
  });
  reduced.addEventListener('change',buildScene);
  languageButton.addEventListener('click',() => {
    root.lang = lang() === 'ar' ? 'en' : 'ar';
    root.dir = lang() === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem('kicks-lang',root.lang); } catch {}
    translate();
    window.ScrollTrigger?.refresh();
  });
  themeButton.addEventListener('click',() => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('kicks-theme',root.dataset.theme); } catch {}
    translate();
  });
  async function loadStats() {
    const requests = [['/api/fields','field-count'],['/api/games?Mode=browse','game-count'],['/api/teams','team-count']];
    await Promise.allSettled(requests.map(async ([url,id]) => {
      const response = await fetch(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});
      if (!response.ok) return;
      const result = await response.json();
      if (Number.isSafeInteger(result.total) && result.total >= 0) document.getElementById(id).textContent = result.total.toLocaleString();
    }));
  }
  function opening() {
    const curtain = document.querySelector('.opening');
    if (reduced.matches || !window.gsap || scrollY > 80) { curtain.remove();return; }
    gsap.timeline({onComplete:() => curtain.remove()})
      .from('.opening-brand img',{clipPath:'inset(0 100% 0 0)',x:-12,duration:.65,ease:'power3.out'},0)
      .from('.opening-brand>span',{clipPath:'inset(100% 0 0 0)',y:22,letterSpacing:'.07em',duration:.8,ease:'power3.out'},.14)
      .to('.opening-line',{scaleX:1,duration:.6,ease:'power2.inOut'},.25)
      .to('.opening-brand',{clipPath:'inset(0 0 100% 0)',y:-14,duration:.4,ease:'power3.in'},1.02)
      .to('.opening-line',{scaleX:0,transformOrigin:'right',duration:.4,ease:'power2.in'},1.03)
      .to(curtain,{clipPath:'polygon(0 0,100% 0,100% 0,0 0)',duration:.72,ease:'power3.inOut'},1.12)
      .from(hero.querySelectorAll('.mask>span'),{yPercent:110,duration:.8,stagger:.09,ease:'power3.out'},1.4);
  }
  async function guestNavigation() {
    // Read the same server-rendered identity used by the public navbar.
    // The static preview never guesses identity from browser storage.
    try {
      const response = await fetch('/index.html',{credentials:'same-origin',cache:'no-store'});
      if (!response.ok) return;
      const documentState = new DOMParser().parseFromString(await response.text(),'text/html');
      const identity = documentState.getElementById('kicks-auth-state');
      if (!identity) return;
      const profile = JSON.parse(identity.textContent).profile;
      root.dataset.viewerRole = profile ? String(profile.role).toLowerCase() : 'guest';
      if (profile) return;
      const navigation = document.querySelector('.navigation nav');
      const links = [
        ['guestAbout','/Pages/About/about.html'],
        ['fields','/Pages/Fields/fields.html'],
        ['games','/Pages/OpenGames/open-games.html'],
        ['contact','/index.html#kicks-site-footer']
      ];
      navigation.replaceChildren(...links.map(([key,href]) => {
        const link = document.createElement('a');
        link.href = href;
        link.dataset.copy = key;
        return link;
      }));
      translate();
    } catch { /* Retain the existing navigation when identity is unavailable. */ }
  }
  guestNavigation();
  translate();
  buildScene();
  opening();
  loadStats();
  document.fonts.ready.then(() => window.ScrollTrigger?.refresh());
  window.addEventListener('pagehide',() => {
    disposed = true;
    if (seekFrame) cancelAnimationFrame(seekFrame);
    video.pause();
  });
  window.addEventListener('pageshow',() => { disposed = false;queueSeek(); });
})();












