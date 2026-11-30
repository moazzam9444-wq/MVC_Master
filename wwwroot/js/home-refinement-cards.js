/* Shared presentation for live homepage data and the temporary local preview. */
(() => {
  'use strict';
  const esc = value => window.KicksStore.escape(String(value ?? ''));
  const arrow = '<span aria-hidden="true">→</span>';
  const zone = { timeZone: 'Asia/Amman' };

  function game(game, previewHref) {
    const start = new Date(game.startsAt);
    const validDate = Number.isFinite(start.getTime());
    const weekday = validDate ? start.toLocaleDateString('en-GB', { ...zone, weekday: 'long' }) : '';
    const date = validDate ? start.toLocaleDateString('en-GB', { ...zone, day: 'numeric', month: 'short' }) : '';
    const hour = validDate ? start.toLocaleTimeString('en-GB', { ...zone, hour: '2-digit', minute: '2-digit' }) : '';
    const capacity = Number(game.capacity);
    const count = Number(game.count);
    const knownCapacity = game.count != null && Number.isFinite(count) && count >= 0 && Number.isFinite(capacity) && capacity > 0;
    const full = game.status === 'Full' || (knownCapacity && count >= capacity);
    const spots = knownCapacity ? Math.max(0, capacity - count) : null;
    const availability = full ? 'Full' : spots === null ? 'View availability' : `${spots} spots left`;
    const chips = [game.format, game.level, game.durationMinutes ? `${game.durationMinutes} min` : ''].filter(Boolean);
    const href = previewHref || `Pages/OpenGames/game-details.html?id=${encodeURIComponent(game.id)}`;
    const progress = knownCapacity ? `<div class="game-capacity"><div class="game-capacity-label"><span>${esc(availability)}</span><small>${esc(count)} / ${esc(capacity)} players</small></div><progress value="${Math.min(count, capacity)}" max="${capacity}" aria-label="${esc(count)} of ${esc(capacity)} players joined"></progress></div>` : `<div class="game-capacity"><span>${esc(availability)}</span></div>`;
    return `<a class="game-row fl-game-row" data-game-full="${full}" href="${esc(href)}">
      ${validDate ? `<div class="game-date"><span class="game-day"><span class="game-weekday">${esc(weekday)}</span><span class="game-calendar-date">${esc(date)}</span></span><span class="game-start"><span>Kick-off</span><strong>${esc(hour)}</strong></span></div>` : ''}
      <div class="game-info"><h3>${esc(game.title)}</h3><p class="game-venue">${esc([game.field, game.city].filter(Boolean).join(' · '))}</p><div class="game-specs">${chips.map(chip => `<span>${esc(chip)}</span>`).join('')}</div></div>
      <div class="game-footer">${progress}<span class="game-action">View game ${arrow}</span></div>
    </a>`;
  }

  function tournament(cup, previewHref) {
    const start = new Date(cup.startsAt);
    const date = Number.isFinite(start.getTime()) ? start.toLocaleDateString('en-GB', { ...zone, weekday: 'short', day: 'numeric', month: 'long' }) : '';
    const facts = [];
    if (cup.count != null && cup.capacity != null) facts.push(['Teams', `${cup.count} / ${cup.capacity}`]);
    if (cup.format) facts.push(['Format', cup.format]);
    if (cup.entryFee != null && Number.isFinite(Number(cup.entryFee))) facts.push(['Entry fee', Number(cup.entryFee) === 0 ? 'Free' : `${Number(cup.entryFee).toFixed(2)} JD / team`]);
    const href = previewHref || `Pages/Tournaments/tournament-details.html?id=${encodeURIComponent(cup.id)}`;
    return `<a class="fl-cup-row" href="${esc(href)}"><div class="tournament-meta">${date ? `<span>${esc(date)}</span>` : ''}${cup.city ? `<span>${esc(cup.city)}</span>` : ''}</div>
      <strong>${esc(cup.name)}</strong><dl class="tournament-facts">${facts.map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      <span class="home-cup-action">View tournament ${arrow}</span></a>`;
  }

  function team(team, previewHref) {
    const safeLogo = /^\/(?!\/)/.test(team.logo || '') || /^data:image\/(png|jpeg|webp);base64,/.test(team.logo || '');
    const badge = safeLogo
      ? `<img src="${esc(team.logo)}" width="64" height="72" loading="lazy" alt="">`
      : esc(team.initials || String(team.name || '').slice(0, 2));
    const href = previewHref || `Pages/Teams/teams.html?team=${encodeURIComponent(team.id)}`;
    const players = typeof team.count === 'number' ? `<span class="team-roster-count"><strong>${esc(team.count)}</strong> ${team.count === 1 ? 'player' : 'players'}</span>` : '';
    return `<article class="ed-club team-profile-card">
      <div class="team-profile"><span class="ed-club-shield" aria-hidden="true">${badge}</span><div class="team-profile-name"><h3 dir="auto">${esc(team.name)}</h3>${team.city ? `<p dir="auto">${esc(team.city)}</p>` : ''}</div></div>
      <div class="team-profile-facts">${players}${team.format ? `<span class="ed-club-format">${esc(team.format)}</span>` : ''}</div>
      <a class="team-profile-link" href="${esc(href)}">View team ${arrow}</a>
    </article>`;
  }

  window.KicksHomeCards = { game, tournament, team };
})();
