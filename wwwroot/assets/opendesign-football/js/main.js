/* Homepage motion only. Content remains visible if enhancement is unavailable. */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map(), seen = new WeakSet();
  let observer;
  function settle() {
    observer?.disconnect();
    for (const animation of active.values()) animation.cancel();
    active.clear();
  }
  function reveal(element, delay = 0, hero = false, image = false) {
    if (reduced.matches || element.contains(document.activeElement)) return;
    try {
      const distance = innerWidth < 768 ? 10 : 22;
      const frames = image
        ? [{ opacity: .88, transform: 'scale(1.025)' }, { opacity: 1, transform: 'scale(1)' }]
        : [{ opacity: hero ? .72 : .86, transform: `translateY(${distance}px)` }, { opacity: 1, transform: 'translateY(0)' }];
      const animation = element.animate(frames, { duration: image ? 900 : hero ? 650 : 420, delay, easing: 'cubic-bezier(.22,1,.36,1)' });
      active.set(element, animation);
      animation.finished.catch(() => {}).finally(() => {
        if (active.get(element) === animation) active.delete(element);
      });
    } catch { /* The unanimated, readable state is the fallback. */ }
  }
  function scan() {
    if (!observer || reduced.matches) return;
    document.querySelectorAll('.people-media,.tour-media,.pitch-editorial').forEach(element => {
      if (seen.has(element)) return;
      seen.add(element); observer.observe(element);
    });
  }
  function start() {
    settle();
    document.body.dataset.homeMotion = reduced.matches ? 'reduced' : 'ready';
    if (reduced.matches) return;
    if (!Element.prototype.animate || !('IntersectionObserver' in window)) {
      document.body.dataset.homeMotion = 'fallback'; return;
    }
    try {
      observer = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          observer.unobserve(target); reveal(target, 0, false, target.matches('.people-media,.tour-media'));
        }
      }, { threshold: .08 });
      document.querySelectorAll('.hero-title .hero-line > span,.hero-row,.search').forEach((element, index) => reveal(element, index * 75, true));
      const heroImage = document.querySelector('.hero-media img');
      if (heroImage) reveal(heroImage, 0, true, true);
      scan();
    } catch { settle(); document.body.dataset.homeMotion = 'fallback'; }
  }
  document.addEventListener('kicks:home-rendered', scan);
  document.addEventListener('focusin', event => {
    for (const [element, animation] of active) if (element.contains(event.target)) animation.finish();
  });
  reduced.addEventListener('change', start);
  addEventListener('pagehide', settle);
  addEventListener('pageshow', event => { if (event.persisted) start(); });
  start();
})();
