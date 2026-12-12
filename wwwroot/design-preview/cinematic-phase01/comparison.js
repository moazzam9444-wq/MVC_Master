(() => {
  const before = document.getElementById('before');
  const after = document.getElementById('after');
  const time = document.getElementById('time');
  const output = document.getElementById('timeLabel');
  const play = document.getElementById('play');
  const detail = document.getElementById('detail');
  function position() {
    const target = Number(time.value);
    for (const video of [before,after]) if (video.readyState >= 1) video.currentTime = Math.min(target,video.duration-.05);
    output.textContent = target.toFixed(2) + ' s';
  }
  time.addEventListener('input',() => {
    before.pause();after.pause();play.textContent = 'Play both';position();
  });
  before.addEventListener('loadedmetadata',position);
  after.addEventListener('loadedmetadata',position);
  play.addEventListener('click',async () => {
    if (!after.paused) { before.pause();after.pause();play.textContent='Play both';return; }
    if (after.ended) { time.value=0;position(); }
    try {
      await Promise.all([before.play(),after.play()]);
      play.textContent='Pause both';
    } catch { before.pause();after.pause();play.textContent='Play both'; }
  });
  after.addEventListener('timeupdate',() => {
    if (after.paused) return;
    if (Math.abs(before.currentTime-after.currentTime)>.12) before.currentTime=after.currentTime;
    time.value=after.currentTime;output.textContent=after.currentTime.toFixed(2)+' s';
  });
  after.addEventListener('ended',() => { before.pause();play.textContent='Play both'; });
  detail.addEventListener('click',() => {
    const active=document.querySelector('.comparison').classList.toggle('detail');
    detail.setAttribute('aria-pressed',String(active));
    detail.textContent=active?'Full frame':'Detail view';
  });
})();
