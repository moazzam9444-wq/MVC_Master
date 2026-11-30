/* KICKS campaign choreography. One hero, one entrance and the existing page scroller. */
(() => {
  'use strict';
  const hero = document.querySelector('.kx-cinema');
  if (!hero || !window.gsap) return;
  const gsap = window.gsap;
  const about = document.getElementById('home-about');
  if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);
  const media = gsap.matchMedia();
  let disposed = false;

  const streams = [
    [[.03,.80],[.15,.66],[.25,.68],[.40,.80],[.56,.86],[.77,.72],[1,.57]],
    [[.07,.92],[.20,.73],[.29,.79],[.46,.88],[.69,.84],[.96,.64]],
    [[.04,.81],[.17,.65],[.26,.69],[.36,.78],[.53,.81],[.78,.65],[1,.56]]
  ];
  function point(points, u) {
    const n=points.length-1, f=u*n, i=Math.min(n-1,Math.floor(f)), t=f-i;
    const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(n,i+2)];
    return [0,1].map(k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t));
  }
  function createFlow(canvas) {
    const ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx) return {state:{phase:0,strength:0,origin:1},draw(){},resize(){}};
    const buffer=document.createElement('canvas'), glow=buffer.getContext('2d');
    const plate=null;
    const state={phase:0,strength:.75,origin:1};
    let width=0,height=0,mobile=false;
    const map=(x,y)=>[x*width,(mobile?.51+(y-.65)*.65:y)*height];
    function resize(){
      const box=canvas.getBoundingClientRect(); width=box.width;height=box.height;mobile=width<=700;
      const ratio=Math.min(devicePixelRatio||1,1.25);
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      buffer.width=Math.ceil(width/3);buffer.height=Math.ceil(height/3);
    }
    function draw(){
      if(!width||!height) return;
      ctx.clearRect(0,0,width,height);glow.clearRect(0,0,buffer.width,buffer.height);
      glow.save();glow.scale(buffer.width/width,buffer.height/height);
      ctx.globalCompositeOperation='lighter';glow.globalCompositeOperation='lighter';
      const phase=state.phase;
      if(plate?.complete&&plate.naturalWidth){
        const y=map(0,.53)[1], bandHeight=height*(mobile?.28:.42);
        ctx.globalAlpha=.82*state.strength;
        ctx.drawImage(plate,Math.sin(phase)*width*.004,y+Math.sin(phase)*height*.003,width,bandHeight);
        ctx.globalAlpha=1;
      }
      const count=mobile?21:33, samples=64;
      for(let j=0;j<count;j++){
        const curve=streams[j%3],spread=(j/count-.5)*.034;
        const coords=[];
        for(let k=0;k<=samples;k++){
          const u=k/samples, p=point(curve,u);
          p[0]+=(state.origin-1)*.055*Math.exp(-u*5);
          p[1]+=spread+Math.sin(u*13-phase+(j%7)*.3)*.007*Math.sin(Math.PI*u);
          p[1]+=Math.sin(u*6+phase+j*.22)*.005;
          coords.push(map(p[0],p[1]));
        }
        // Low-resolution light scattering is composited once, instead of blurring dozens of full-size layers.
        glow.beginPath();coords.forEach((p,k)=>k?glow.lineTo(...p):glow.moveTo(...p));
        glow.strokeStyle=`rgba(150,235,55,${.035*state.strength})`;
        glow.lineWidth=9+(j%4)*2;glow.lineCap='round';glow.stroke();
        for(let k=0;k<samples;k+=4){
          const u=k/samples;
          const pulse=.16+.84*Math.pow(.5+.5*Math.sin(u*11-phase+(j%9)*.55),4);
          const fade=Math.pow(Math.sin(Math.PI*(.02+.96*u)),.7);
          ctx.beginPath();ctx.moveTo(...coords[k]);
          for(let m=k+1;m<=Math.min(samples,k+4);m++)ctx.lineTo(...coords[m]);
          ctx.strokeStyle=`rgba(182,255,72,${pulse*fade*(.12+(j%5)*.025)*state.strength})`;
          ctx.lineWidth=.45+(j%3)*.28;ctx.stroke();
        }
      }
      glow.restore();
      ctx.globalAlpha=.9;ctx.drawImage(buffer,0,0,width,height);ctx.globalAlpha=1;
      // Photographic lime bounce on the turf rather than a floating circular aura.
      const wash=ctx.createRadialGradient(width*.4,height*(mobile?.64:.86),0,width*.4,height*(mobile?.64:.86),width*.42);
      wash.addColorStop(0,`rgba(150,235,55,${.075*state.strength})`);wash.addColorStop(1,'rgba(150,235,55,0)');
      ctx.fillStyle=wash;ctx.fillRect(0,height*(mobile?.54:.72),width,height*.28);
      ctx.globalCompositeOperation='source-over';
    }
    resize();return {state,draw,resize};
  }

  async function start() {
    await Promise.allSettled([document.fonts.ready,
      ...Array.from(hero.querySelectorAll('img'), image => image.decode())]);
    if (disposed) return;
    const playEntrance = document.documentElement.classList.contains('kx-cinema-loading');
    document.documentElement.classList.remove('kx-cinema-loading');
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const $ = gsap.utils.selector(hero);
      const back = $('.kx-cinema-word--back');
      const front = $('.kx-cinema-word--front');
      const player = $('.kx-cinema-player');
      const ball = $('.kx-cinema-ball');
      const energy = $('.kx-cinema-energy');
      const light = $('.kx-cinema-light');
      const air = $('.kx-cinema-atmosphere');
      const trails = $('.kx-cinema-trails');
      const paths = $('.kx-cinema-trails path');
      const face = $('.kx-cinema-ball-face');
      const smear = $('.kx-cinema-ball-smear');
      const travel = gsap.utils.clamp(120, 380, hero.clientWidth * .25);
      let inView = true, entered = false;

      const stage=hero.querySelector('.kx-cinema-stage');
      const canvas=document.createElement('canvas');canvas.className='restored-organic-flow';canvas.setAttribute('aria-hidden','true');stage.insertBefore(canvas,hero.querySelector('.kx-cinema-player'));
      const flow=createFlow(canvas);flow.state.strength=.5;flow.draw();
      let lastPaint=0;
      const paint=time=>{if(!entered||!inView||document.hidden)return;if(innerWidth<701&&time-lastPaint<1/30)return;lastPaint=time;flow.draw();};
      gsap.ticker.add(paint);
      const resizeFlow=()=>{flow.resize();flow.draw();};window.addEventListener('resize',resizeFlow,{passive:true});
      const ambient=gsap.timeline({id:'kicks-cinema-ambient',paused:true,repeat:-1}).to(flow.state,{phase:Math.PI*2,duration:12,ease:'none'});
      function syncAmbient() {
        if (entered && inView && !document.hidden) ambient.play();
        else ambient.pause();
      }
      const observer = new IntersectionObserver(entries => {
        inView = entries[0].isIntersecting;
        syncAmbient();
      }, { threshold: 0 });
      observer.observe(hero);

      for (const path of paths) {
        const length = path.getTotalLength();
        gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
      }
      gsap.set(ball, { x: travel, y: -75, scale: .24, autoAlpha: 0, transformOrigin: '50% 50%' });
      gsap.set(face, { rotation: 65 });
      gsap.set([back,front,player,ball,energy], { willChange: 'transform,opacity' });
      hero.dataset.cinemaMotion = 'active';

      const opening = gsap.timeline({ id: 'kicks-cinema-entrance',
        defaults: { ease: 'power3.out' },
        onComplete: () => {
          entered = true;
          hero.dataset.cinemaReady = 'true';
          gsap.set([back,front,player,ball,energy], { clearProps: 'willChange' });
          syncAmbient();
        }
      });
      // Reference: focus pull -> kick/contact -> ball advances with light wake -> lime type -> CTA hold.
      opening
        .from($('.kx-cinema-stadium img'), { scale: 1.13, duration: 2.3, ease: 'power2.out' }, 0)
        .from($('.kx-cinema-stage'), { scale: 1.025, y: 6, duration: 2.1, ease: 'power2.out' }, 0)
        .from(back, { y: 22, scale: 1.025, autoAlpha: 0, duration: .9 }, 0)
        .from(back, { filter: 'blur(4px)', duration: .6, clearProps: 'filter' }, 0)
        .from($('.kx-cinema-eyebrow'), { x: -16, autoAlpha: 0, duration: .65 }, .08)
        .from(player, { xPercent: 8, yPercent: -4, rotation: -2, scale: 1.04, autoAlpha: 0, duration: 1.15, ease: 'power2.out' }, .1)
        .from(light, { opacity: 0, duration: 1.2 }, .08)
        .from($('.kx-cinema-player-shadow'), { scaleX: .65, opacity: 0, duration: 1.15 }, .2)
        .to(ball, { autoAlpha: 1, duration: .16 }, .16)
        .to(ball, { x: travel * .70, y: -26, scale: .46, duration: .28, ease: 'power2.in' }, .2)
        .to(ball, { x: 10, y: 10, scale: 1.05, duration: .64, ease: 'power3.out' }, .48)
        .to(ball, { x: 0, y: 0, scale: 1, duration: .5, ease: 'sine.out' }, 1.12)
        .to(face, { rotation: -155, duration: 1.42, ease: 'power2.out' }, .2)
        .to(smear, { opacity: .23, x: 24, scaleX: 1.55, duration: .14 }, .35)
        .to(smear, { opacity: 0, x: 6, scaleX: 1.1, duration: .4 }, .7)
        .fromTo(energy, { x: 80, y: -4, scaleX: .72, opacity: 0 },
          { x: 0, y: 0, scaleX: 1, opacity: .60, duration: 1.25, ease: 'expo.out' }, .22)
        .to(energy, { opacity: .38, duration: .9 }, 1.45)
        .to(trails, { opacity: .32, duration: .15 }, .3)
        .to(paths, { strokeDashoffset: 0, duration: .85, stagger: .04, ease: 'power2.inOut' }, .3)
        .to(trails, { opacity: 0, duration: .45 }, 1.2)
        .from($('.kx-cinema-motes i'), { x: 25, y: 16, autoAlpha: 0, duration: .8, stagger: .018, ease: 'power2.out' }, .28)
        .from(front, { yPercent: 34, scale: .97, autoAlpha: 0, duration: .85, ease: 'power3.out' }, .55)
        .from($('.kx-cinema-bottom,.kx-cinema-discover,.kx-cinema-note'),
          { y: 16, autoAlpha: 0, duration: .65, stagger: .08 }, 1.06);

      let aboutReveal;
      if (window.ScrollTrigger) {
        gsap.timeline({ id: 'kicks-cinema-depth', scrollTrigger: {
          trigger: hero, start: 'top top', end: 'bottom top', scrub: .8, invalidateOnRefresh: true
        } })
          .to($('.kx-cinema-stadium'), { yPercent: 10, ease: 'none' }, 0)
          .to($('.kx-cinema-player img'), { yPercent: -8, rotation: -1.5, ease: 'none' }, 0)
          .to($('.kx-cinema-ball-depth'), { yPercent: -24, ease: 'none' }, 0)
          .to($('.kx-cinema-energy img'), { yPercent: 12, ease: 'none' }, 0);
        if (about) aboutReveal = gsap.from(about.querySelectorAll('.home-about-inner > div'), {
          y: 32, autoAlpha: 0, duration: 1, stagger: .14, ease: 'power3.out',
          clearProps: 'transform,opacity,visibility',
          scrollTrigger: { trigger: about, start: 'top 88%', once: true }
        });
      }
      const onFocus = () => { opening.progress(1); };
      const onAboutFocus = () => { aboutReveal?.progress(1); };
      const onVisibility = () => {
        if (document.hidden && !entered) opening.progress(1);
        syncAmbient();
      };
      hero.addEventListener('focusin', onFocus);
      about?.addEventListener('focusin', onAboutFocus);
      document.addEventListener('visibilitychange', onVisibility);
      if (!playEntrance) opening.progress(1);
      return () => {
        observer.disconnect();
        gsap.ticker.remove(paint);window.removeEventListener('resize',resizeFlow);canvas.remove();
        hero.removeEventListener('focusin', onFocus);
        about?.removeEventListener('focusin', onAboutFocus);
        document.removeEventListener('visibilitychange', onVisibility);
        delete hero.dataset.cinemaMotion;
        delete hero.dataset.cinemaReady;
      };
    });
  }
  start();
  window.addEventListener('pagehide', () => { disposed = true; media.revert(); });
  window.addEventListener('pageshow', event => { if (event.persisted) { disposed = false; start(); } });
})();
