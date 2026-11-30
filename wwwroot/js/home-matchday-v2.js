/* The hero uses the homepage snapshot and makes no additional API requests. */
(() => {
  'use strict';
  const home = document.querySelector('.kx-matchday');
  if (!home) return;
  const panel = document.getElementById('homeNextGame');
  const content = document.getElementById('homeNextGameBody');
  let previous = '';

  function render() {
    const preview = window.KicksHomePreview;
    const snapshot = preview || window.KicksHomeHighlights;
    const games = (snapshot?.games || []).filter(game =>
      game.status === 'Open' && Date.parse(game.startsAt) > Date.now() &&
      Number(game.capacity) > Number(game.count)
    );
    games.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    const game = games[0];
    if (!game || !window.KicksHomeCards) {
      panel.hidden = true;
      content.replaceChildren();
      previous = '';
      return;
    }
    const signature = JSON.stringify([game.id, game.title, game.startsAt, game.count, game.capacity, !!preview]);
    if (signature === previous) return;
    previous = signature;
    content.innerHTML = window.KicksHomeCards.game(game, preview ? '/Pages/OpenGames/open-games.html' : undefined);
    panel.hidden = false;
  }

  document.addEventListener('kicks:home-rendered', render);
  document.addEventListener('kicks:home-preview-rendered', render);
  render();
})();
