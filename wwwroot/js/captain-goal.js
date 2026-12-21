// Only a fresh, server-confirmed receipt renders this decoration.
(() => {
  const goal = document.querySelector('[data-captain-goal]');
  if (!goal || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const key = 'kicks:captain:' + goal.dataset.captainGoal;
  const art = new Image();
  art.src = '/assets/images/kicks-captain.png';
  function play() {
    if (document.hidden) {
      document.addEventListener('visibilitychange', play, {once:true});
      return;
    }
    try {
      if (localStorage.getItem(key)) return;
      const now = Date.now();
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith('kicks:captain:') && now - Number(localStorage.getItem(k)) > 86400000)
          localStorage.removeItem(k);
      }
      localStorage.setItem(key, String(now));
    } catch {
      if (performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return;
    }
    goal.hidden = false;
    for (let i = 0; i < 16; i++) {
      const piece = document.createElement('i');
      goal.append(piece);
      const x = (i % 2 ? 1 : -1) * (34 + (i * 31 % 65));
      const h = 48 + (i * 47 % 118);
      piece.animate([
        {transform:'translate(0,0)', opacity:0},
        {transform:'translate('+x+'px,-'+h+'px) rotate(240deg)', opacity:1,offset:.42},
        {transform:'translate('+x*1.4+'px,12px) rotate(490deg)', opacity:0}
      ], {duration:810+i*17, delay:930, easing:'ease-out'});
    }
    setTimeout(()=>goal.remove(), 3200);
    addEventListener('pagehide',()=>goal.remove(),{once:true});
  }
  art.decode().then(play,()=>goal.remove());
})();
