/* Temporary local-only card preview. It never writes to APIs or storage. */
(() => {
  'use strict';
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
  const root = document.querySelector('.kx-home-polish');
  if (!root) return;

  const arrow = '<span aria-hidden="true">→</span>';
  const fields = [
    { name: 'Demo · Abdoun Football Ground', area: 'Abdoun', format: '5v5', price: 25 },
    { name: 'Demo · Khalda Night Pitch', area: 'Khalda', format: '7v7', price: 35 },
    { name: 'Demo · Amman Community Pitch', area: 'Sports City', format: '6v6', price: 30 }
  ];
  const games = [
    { title: 'Demo · Evening kick-off', startsAt: '2026-11-26T19:00:00+03:00', field: 'Abdoun Football Ground', city: 'Amman', format: '5v5', level: 'All levels', durationMinutes: 60, capacity: 10, count: 7, status: 'Open' },
    { title: 'Demo · Friday football', startsAt: '2026-11-27T18:00:00+03:00', field: 'Khalda Night Pitch', city: 'Amman', format: '7v7', level: 'All levels', durationMinutes: 60, capacity: 14, count: 9, status: 'Open' },
    { title: 'Demo · Weekend match', startsAt: '2026-11-28T20:00:00+03:00', field: 'Amman Community Pitch', city: 'Amman', format: '6v6', level: 'All levels', durationMinutes: 60, capacity: 12, count: 10, status: 'Open' }
  ];
  const teams = [
    { name: 'Demo · Amman United', initials: 'AU', format: '5v5', players: 8 },
    { name: 'Demo · City Rovers', initials: 'CR', format: '7v7', players: 12 },
    { name: 'Demo · Night Owls', initials: 'NO', format: '6v6', players: 10 }
  ];

  function render() {
    window.KicksHomePreview = { games };
    document.getElementById('home-fields-grid').innerHTML = fields.map(field => `
      <a class="venue fl-field-card pitch-editorial" href="/Pages/Fields/fields.html">
        <div class="venue-media"><img src="/assets/home-refinement/kicks-evening-pitch.webp" alt="Illustrative AI-generated football pitch" width="1672" height="941" loading="lazy"><span class="venue-tag">${field.format}</span></div>
        <div class="pitch-copy"><div class="pitch-identity"><p class="venue-meta">Amman / ${field.area}</p><h3>${field.name}</h3></div>
        <div class="pitch-foot"><p class="venue-price"><strong>${field.price} JD</strong><span>/ hour</span></p><span class="venue-link">View pitch ${arrow}</span></div></div>
      </a>`).join('');
    document.getElementById('home-open-games-grid').innerHTML = games.map(game => window.KicksHomeCards.game(game, '/Pages/OpenGames/open-games.html')).join('');
    document.getElementById('home-team-showcase').innerHTML = teams.map(team => window.KicksHomeCards.team({...team, city: 'Amman', count: team.players}, '/Pages/Teams/teams.html')).join('');
    document.getElementById('home-tournaments-grid').innerHTML = window.KicksHomeCards.tournament({name: 'Demo · KICKS Community Cup', city: 'Amman', startsAt: '2026-11-28T17:00:00+03:00', format: '7v7', count: 4, capacity: 8, entryFee: 0}, '/Pages/Tournaments/tournaments.html');
    for (const id of ['home-fields-grid', 'home-open-games-grid', 'home-team-showcase']) {
      document.getElementById(id).setAttribute('aria-busy', 'false');
    }
    document.dispatchEvent(new CustomEvent('kicks:home-preview-rendered'));
  }

  const notice = document.createElement('aside');
  notice.className = 'home-preview-notice';
  notice.setAttribute('aria-label', 'Preview information');
  notice.innerHTML = '<span>معاينة مؤقتة</span><p>الأسماء والأسعار والمباريات المعروضة بيانات تجريبية لمراجعة التصميم.</p>';
  root.querySelector('main').prepend(notice);
  render();
  document.addEventListener('kicks:home-rendered', render);
  document.addEventListener('kicks:home-teams', render);
  document.addEventListener('DOMContentLoaded', render, { once: true });
})();
