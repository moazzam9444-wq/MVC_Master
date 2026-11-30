/* One motion owner for the homepage, with native scrolling as the fallback. */
(() => {
  'use strict';
  const home = document.querySelector('.kx-home-polish');
  if (!home || !window.gsap) return;
  const engine = window.gsap;
  if (window.ScrollTrigger) engine.registerPlugin(window.ScrollTrigger);
  const media = engine.matchMedia();

  media.add('(prefers-reduced-motion: reduce)', () => {
    home.dataset.homeMotion = 'reduced';
  });

  media.add({ motion: '(prefers-reduced-motion: no-preference)', desktop: '(min-width: 768px)' }, context => {
    if (!context.conditions.motion) return;
    home.dataset.homeMotion = 'ready';
    // The cinematic hero and About transition have their own scoped motion owner.
    if (window.ScrollTrigger) {
      const connector = home.querySelector('.steps-connector span');
      engine.from(connector, {
        scaleX: innerWidth >= 768 ? 0 : 1,
        scaleY: innerWidth < 768 ? 0 : 1,
        duration: 1.1,
        ease: 'power2.out',
        scrollTrigger: { trigger: home.querySelector('#how'), start: 'top 82%', end: 'bottom 55%', scrub: .6 }
      });
      engine.from(home.querySelector('.cup-mark'), {
        y: 14,
        rotation: -7,
        autoAlpha: 0,
        duration: .8,
        ease: 'power3.out',
        clearProps: 'transform,opacity,visibility',
        scrollTrigger: { trigger: home.querySelector('#tournaments'), start: 'top 78%', once: true }
      });
      engine.from(home.querySelectorAll('.competition-bracket > *'), {
        scaleX: 0, transformOrigin: 'left center', duration: .8, stagger: .12,
        ease: 'power2.out', clearProps: 'transform',
        scrollTrigger: { trigger: home.querySelector('#tournaments'), start: 'top 72%', once: true }
      });
      engine.from(home.querySelectorAll('#how .step-art'), {
        scale: .75, rotation: -12, duration: .7, stagger: .14,
        ease: 'back.out(1.3)', clearProps: 'transform',
        scrollTrigger: { trigger: home.querySelector('#how'), start: 'top 75%', once: true }
      });
    }

    let smooth, tick;
    if (window.Lenis && matchMedia('(pointer: fine)').matches) {
      smooth = new window.Lenis({ lerp: .1, smoothWheel: true, syncTouch: false, anchors: { offset: -100, duration: 1.1 } });
      tick = time => smooth.raf(time * 1000);
      engine.ticker.add(tick);
      if (window.ScrollTrigger) smooth.on('scroll', window.ScrollTrigger.update);
    }

    const seen = new WeakSet();
    const active = new Map();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const target = entry.target;
        observer.unobserve(target);
        const siblings = [...target.parentElement.children];
        const delay = target.matches('.pitch-editorial,.game-row,.ed-club,.kickoff-card,details')
          ? (siblings.indexOf(target) % 3) * .09 : 0;
        const animation = engine.timeline({ delay, defaults: { ease: 'power3.out' }, onComplete: () => active.delete(target) });
        const heading = target.matches('h2');
        animation.from(target, {
          y: innerWidth < 768 ? 18 : 32, autoAlpha: 0, duration: heading ? .85 : .7,
          ...(heading ? { clipPath: 'inset(0 0 100% 0)' } : {}),
          clearProps: 'transform,opacity,visibility,clipPath'
        }, 0);
        const photo = target.querySelector('.venue-media img');
        if (photo) animation.from(photo, { scale: 1.12, duration: 1.2, clearProps: 'transform' }, 0);
        const badge = target.querySelector('.ed-club-shield');
        if (badge) animation.from(badge, { scale: .85, rotation: -8, duration: .7, clearProps: 'transform' }, .12);
        const progress = target.querySelector('progress');
        if (progress) animation.from(progress, { scaleX: 0, transformOrigin: 'left center', duration: .9, clearProps: 'transform,transformOrigin' }, .2);
        const shields = target.querySelectorAll('.challenge-shield');
        if (shields.length) animation.from(shields, { x: i => i ? 18 : -18, scale: .8, duration: .8, clearProps: 'transform' }, .1);
        active.set(target, animation);
      }
    }, { threshold: .08, rootMargin: '0px 0px -5% 0px' });

    function scan() {
      const targets = home.querySelectorAll('main > section:not(.kx-cinema):not(.home-about) h2,main > section:not(.kx-cinema):not(.home-about) .section-copy,.pitch-editorial,.game-row,.ed-club,.kickoff-card,.p82-challenge,.fl-cup-row,.faq-list details');
      for (const target of targets) {
        if (seen.has(target) || target.closest('.kx-cinema,.home-about')) continue;
        seen.add(target);
        observer.observe(target);
      }
    }
    function finishFocused(event) {
      for (const [target, animation] of active) {
        if (target.contains(event.target)) animation.progress(1);
      }
    }
    const changes = new MutationObserver(scan);
    changes.observe(home.querySelector('main'), { childList: true, subtree: true });
    document.addEventListener('focusin', finishFocused);
    scan();

    return () => {
      observer.disconnect();
      changes.disconnect();
      document.removeEventListener('focusin', finishFocused);
      for (const [target, animation] of active) {
        animation.kill();
        engine.set([target,...target.querySelectorAll('.venue-media img,.ed-club-shield,progress,.challenge-shield')], { clearProps: 'transform,opacity,visibility,clipPath,transformOrigin' });
      }
      if (tick) engine.ticker.remove(tick);
      smooth?.destroy();
    };
  });
})();
