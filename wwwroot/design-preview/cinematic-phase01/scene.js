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
  const canvas = document.getElementById('player-layer');
  const playerContext = canvas.getContext('2d', {alpha:true});
  const baseCanvas = document.getElementById('film-frame');
  const baseContext = baseCanvas.getContext('2d', {alpha:false});
  let frameCallback = null;
  const mobile = matchMedia('(max-width:600px)');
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
  const inspect = new URLSearchParams(location.search).has('inspect');
  const text = {
    en: {
      skip:'Skip to about KICKS',fields:'Fields',games:'Open games',about:'About KICKS',account:'My KICKS ↗',impact:'PLAY.',handoff:'THE GAME\nGOES ON.',eyebrow:'Your pitch. Your people.',preview:'/ Preview',
      hero1:'IT’S',hero2:'MATCHDAY.',description:'The pitch is waiting.\nFind your people. Bring your game.',find:'Find your pitch',
      community:'Football, together.',about1:'MORE FOOTBALL.',about2:'LESS ORGANISING.',story:"A pitch for your squad. A game when you're on your own. KICKS connects Jordan's football community, from the first booking to the next kick-off.",
      meet:'Meet KICKS',fieldsLabel:'Football fields',gamesLabel:'Open game listings',teamsLabel:'Teams',live:'From the KICKS community',scroll:'Scroll into the game',motion:'Reduce motion',enable:'Enable scroll motion',
      nextLabel:'Take it to the pitch.',next:'YOUR NEXT MATCH\nSTARTS WITH YOU.',join:'Find an open game',end:'End of Phase 01 preview',return:'Return to the current KICKS homepage',theme:'Light mode',dark:'Dark mode'
    },
    ar: {
      skip:'انتقل إلى نبذة KICKS',fields:'الملاعب',games:'مباريات مفتوحة',about:'عن KICKS',account:'حسابي ↖',impact:'العب.',handoff:'واللعب\nمكمّل.',eyebrow:'ملعبك. ناسك. لعبتك.',preview:'/ معاينة',
      hero1:'اليوم',hero2:'يوم مباراة.',description:'الملعب بستناك.\nلاقِ ناسك، والعب لعبتك.',find:'لاقِ ملعبك',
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

  function filmProgress(value) {
    const beats = [[0,0],[.45,.33],[.65,.55],[.85,.83],[1,1]];
    for (let i=1;i<beats.length;i++) {
      const [end,filmEnd]=beats[i];
      const [start,filmStart]=beats[i-1];
      if(value<=end)return filmStart+(filmEnd-filmStart)*(value-start)/(end-start);
    }
    return 1;
  }
  function paintPlayer() {
    if (!baseContext || !playerContext || isStatic() || video.readyState<2) return;
    baseContext.drawImage(video,0,0,baseCanvas.width,baseCanvas.height);
    playerContext.drawImage(baseCanvas,0,0,canvas.width,canvas.height);
    film.setAttribute('data-canvas','');
  }
  // Both compositing layers share the same decoded pixels, avoiding a one-frame
  // double silhouette while the native video compositor commits a seek.
  function requestFrame() {
    if(!video.requestVideoFrameCallback || frameCallback !== null || isStatic() || disposed)return;
    frameCallback=video.requestVideoFrameCallback(()=>{
      frameCallback=null;paintPlayer();requestFrame();
    });
  }
  // Serialize seeks. Only the newest scroll target is kept while the decoder is busy.
  function seek() {
    seekFrame = 0;
    if (disposed || isStatic() || video.readyState < 2 || video.seeking || !Number.isFinite(video.duration)) return;
    const time = Math.min(Math.max(targetTime,0),video.duration - .045);
    if (Math.abs(video.currentTime-time)>.025) {
      if(inspect)performance.mark('kicks-seek-start');
      video.currentTime=time;
    }
  }
  function queueSeek() {
    if (!seekFrame) seekFrame = requestAnimationFrame(seek);
  }
  video.addEventListener('seeked',() => {
    if(inspect&&performance.getEntriesByName('kicks-seek-start').length){
      performance.measure('kicks-seek-latency','kicks-seek-start');
      performance.clearMarks('kicks-seek-start');
      if(performance.getEntriesByName('kicks-seek-latency').length>200)performance.clearMeasures('kicks-seek-latency');
    }
    if(video.requestVideoFrameCallback)requestFrame();else paintPlayer();
    queueSeek();
    const readout=document.getElementById('scene-review-time');
    if(readout)readout.textContent=video.currentTime.toFixed(2)+' s';
  });
  video.addEventListener('loadedmetadata',() => {
    canvas.width=video.videoWidth;
    canvas.height=video.videoHeight;
    baseCanvas.width=video.videoWidth;
    baseCanvas.height=video.videoHeight;
  });
  video.addEventListener('loadeddata',() => {
    film.setAttribute('data-ready','');
    targetTime = filmProgress(timeline?.progress() || 0) * (video.duration - .045);
    paintPlayer();
    queueSeek();
  });
  video.addEventListener('error',() => {
    film.removeAttribute('data-ready');
    film.removeAttribute('data-canvas');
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
      if(frameCallback !== null)video.cancelVideoFrameCallback?.(frameCallback);
      frameCallback=null;
      translate();
      return;
    }
    gsap.registerPlugin(ScrollTrigger);
    context = gsap.context(() => {
      gsap.set(about,{autoAlpha:0});
      gsap.set(about.querySelectorAll('.mask>span'),{yPercent:30,clipPath:'inset(0 0 100% 0)'});
      gsap.set('.impact-type',{clipPath:'inset(0 100% 0 0)',transformOrigin:'left center'});
      gsap.set('.handoff-surface',{clipPath:'polygon(0 100%,100% 100%,100% 100%,0 100%)'});
      gsap.set('.handoff-copy',{yPercent:40});
      gsap.set(stats.querySelectorAll('strong'),{yPercent:110});
      gsap.set(stats,{autoAlpha:0});
      about.inert = true;
      const clock = {time:0};
      timeline = gsap.timeline({
        defaults:{ease:'none'},
        scrollTrigger:{
          id:'kicks-phase01',trigger:story,start:'top top',end:'bottom bottom',scrub:.32,
          invalidateOnRefresh:true,
          onRefresh:self => {
            targetTime = filmProgress(self.progress) * (Number.isFinite(video.duration) ? video.duration - .045 : 4.95);
            queueSeek();
          },
          onUpdate:self => {
            progress = self.progress;
            const showAbout = progress > .65;
            document.querySelector('.scene').toggleAttribute('data-handoff',progress>.88);
            hero.inert = showAbout;
            about.inert = !showAbout;
            hero.setAttribute('aria-hidden',String(showAbout));
            about.setAttribute('aria-hidden',String(!showAbout));
          }
        }
      });
      const updateFilm = () => {
        targetTime = clock.time * (Number.isFinite(video.duration) ? video.duration-.045 : 4.95);
        queueSeek();
      };
      timeline.to(clock,{time:.33,duration:.45,onUpdate:updateFilm},0)
        .to(clock,{time:.55,duration:.2,onUpdate:updateFilm},.45)
        .to(clock,{time:.83,duration:.2,onUpdate:updateFilm},.65)
        .to(clock,{time:1,duration:.15,onUpdate:updateFilm},.85);
      const back = hero.querySelector('h1>.mask:first-child>span');
      const front = hero.querySelector('h1>.mask:last-child>span');
      timeline
        .to(back,{scale:.86,xPercent:-7,yPercent:-35,duration:.25,transformOrigin:'left center'},.2)
        .to(front,{scale:1.09,xPercent:-8,rotation:-3,duration:.25,transformOrigin:'left center'},.2)
        .to('.scene-top',{yPercent:-65,clipPath:'inset(0 0 100% 0)',duration:.18},.25)
        .to(hero.querySelectorAll('.hero-description,.action'),{clipPath:'inset(0 0 100% 0)',y:12,duration:.14,stagger:.02},.31)
        .to(front,{scale:1.6,xPercent:-180,yPercent:-30,clipPath:'inset(0 0 0 100%)',rotation:-7,duration:.085,ease:'power2.in'},.45)
        .to(back,{clipPath:'inset(0 0 100% 0)',yPercent:-65,duration:.15},.46)
        .to('.impact-type',{clipPath:'inset(0 0% 0 0)',duration:.055},.535)
        .to('.impact-type',{scale:.4,xPercent:35,yPercent:-80,duration:.13,ease:'power2.inOut'},.6)
        .to('.impact-type',{clipPath:'inset(0 0 100% 0)',duration:.04},.73)
        .to(about,{autoAlpha:1,duration:.001},.65)
        .to(about.querySelectorAll('.mask>span'),{yPercent:0,clipPath:'inset(0 0 0% 0)',duration:.14,stagger:.035,ease:'power2.out'},.65)
        .fromTo(about.querySelectorAll('.section-label,.about-description,.text-link'),{clipPath:'inset(0 100% 0 0)',x:-12},{clipPath:'inset(0 0% 0 0)',x:0,duration:.09,stagger:.02},.69)
        .to(stats,{autoAlpha:1,duration:.001},.75)
        .to(stats.querySelectorAll('strong'),{yPercent:0,duration:.06,stagger:.015,ease:'power2.out'},.755)
        .to('.handoff-surface',{clipPath:'polygon(0 0%,100% -18%,100% 100%,0 100%)',duration:.15},.85)
        .to('.handoff-copy',{yPercent:0,duration:.1,ease:'power2.out'},.9)
        .to('.progress span',{scaleX:1,duration:1},0);
      if (mobile.matches) {
        timeline.to('.film,.player-foreground',{y:()=>innerHeight*.31,duration:.19},.62);
      }
    },story);
    const desiredSource=mobile.matches ? 'media/player-enhanced-mobile.mp4' : 'media/player-enhanced-1080.mp4';
    if (video.getAttribute('src') !== desiredSource) {
      film.removeAttribute('data-ready');
      film.removeAttribute('data-canvas');
      video.preload = 'auto';
      video.src = desiredSource;
      video.load();
    }
    translate();
    paintPlayer();
    requestFrame();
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
  mobile.addEventListener('change',buildScene);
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
  // Cursor response stays on the action itself; the standard cursor remains usable.
  document.querySelectorAll('.action').forEach(action => {
    action.addEventListener('pointermove',event => {
      if (isStatic() || event.pointerType !== 'mouse') return;
      const bounds = action.getBoundingClientRect();
      action.style.translate = `${(event.clientX-bounds.left-bounds.width/2)*.06}px ${(event.clientY-bounds.top-bounds.height/2)*.08}px`;
    });
    action.addEventListener('pointerleave',() => { action.style.translate = ''; });
    action.addEventListener('blur',() => { action.style.translate = ''; });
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
      .from('.opening-brand',{y:24,clipPath:'inset(100% 0 0 0)',duration:.55,ease:'power3.out'})
      .to('.opening-line',{scaleX:1,duration:.38},.2)
      .to('.opening-brand',{y:-25,clipPath:'inset(0 0 100% 0)',duration:.35,ease:'power2.in'},.7)
      .to(curtain,{clipPath:'inset(0 0 100% 0)',duration:.65,ease:'power3.inOut'},.85)
      .fromTo(hero.querySelector('h1>.mask:first-child'),{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0% 0)',duration:.8,ease:'power3.out'},1.0)
      .fromTo(hero.querySelector('h1>.mask:last-child'),{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:.7,ease:'power3.out'},1.1);
  }
  if(inspect){
    const review=document.createElement('aside');
    review.setAttribute('aria-label','Scene review checkpoints');
    review.style.cssText='position:fixed;z-index:40;right:12px;top:100px;display:grid;gap:5px;padding:8px;background:#07111fe8;border:1px solid #ffffff50;font:11px Arial;color:white';
    for(const [position,label] of [[0,'Hero'],[.32,'Prepare'],[.6,'Strike'],[.78,'About'],[.93,'Handoff'],[1,'End']]){
      const button=document.createElement('button');button.textContent=label;button.type='button';
      button.style.cssText='padding:7px 12px;border:1px solid #ffffff30;background:#142438;color:white';
      button.addEventListener('click',()=>{
        const st=timeline?.scrollTrigger;
        if(st)window.scrollTo({top:st.start+(st.end-st.start)*position,behavior:'instant'});
      });review.append(button);
    }
    const readout=document.createElement('output');readout.id='scene-review-time';review.append(readout);page.append(review);
  }
  translate();
  buildScene();
  opening();
  loadStats();
  document.fonts.ready.then(() => window.ScrollTrigger?.refresh());
  window.addEventListener('pagehide',() => {
    disposed = true;
    if (seekFrame) cancelAnimationFrame(seekFrame);
    video.pause();
    if(frameCallback !== null)video.cancelVideoFrameCallback?.(frameCallback);
    frameCallback=null;
  });
  window.addEventListener('pageshow',() => { disposed = false;queueSeek();requestFrame(); });
})();
