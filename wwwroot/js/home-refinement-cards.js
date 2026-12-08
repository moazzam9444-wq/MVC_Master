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
    const date = validDate ? start.toLocaleDateString('en-GB', { ...zone, day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const hour = validDate ? start.toLocaleTimeString('en-GB', { ...zone, hour: '2-digit', minute: '2-digit' }) : '';
    const capacity = Number(game.capacity), count = Number(game.count);
    const knownCapacity = game.count != null && Number.isFinite(count) && count >= 0 && Number.isFinite(capacity) && capacity > 0;
    const full = game.status === 'Full' || (knownCapacity && count >= capacity);
    const spots = knownCapacity ? (game.availablePlaces ?? Math.max(0, capacity - count)) : null;
    const availability = full ? 'Full' : spots === null ? 'View availability' : `${spots} spots left`;
    const glyph = path => '<svg class="game-fact-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
    const pin = glyph('<path d="M16 8c0 4-6 9-6 9S4 12 4 8a6 6 0 1 1 12 0Z"/><circle cx="10" cy="8" r="2"/>');
    const pitch = glyph('<rect x="2" y="3" width="16" height="14" rx="1"/><path d="M10 3v14M2 7h3v6H2m16-6h-3v6h3"/><circle cx="10" cy="10" r="3"/>');
    const clock = glyph('<circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/>');
    const level = glyph('<path d="M4 15v-3m6 3V8m6 7V4"/>');
    const chips = [[game.format,pitch],[game.level,level],[game.durationMinutes ? `${game.durationMinutes} min` : '',clock]].filter(([value])=>value);
    const href = previewHref || `Pages/OpenGames/game-details.html?id=${encodeURIComponent(game.id)}`;
    const progress = knownCapacity ? `<div class="game-capacity" style="--game-fill:${Math.min(count,capacity)/capacity};--game-slots:${Math.min(40,Math.ceil(capacity))}"><div class="game-capacity-label"><span dir="auto">${esc(availability)}</span><small>${esc(count)} / ${esc(capacity)} players</small></div><progress value="${Math.min(count,capacity)}" max="${capacity}" aria-label="${esc(count)} of ${esc(capacity)} players joined"></progress><span class="game-meter-track" aria-hidden="true"><span class="game-meter-fill"></span></span></div>` : `<div class="game-capacity"><span dir="auto">${esc(availability)}</span></div>`;
    const entry = game.noPayment === true ? '<strong>Free</strong><small>No payment required</small>' : Number(game.playerFee)>0 ? `<strong>${esc(Number(game.playerFee).toFixed(2))} JOD</strong><small>Per player · test payment</small>` : '<strong>View price</strong><small>See match details</small>';
    return `<a class="game-row fl-game-row game-ticket" data-game-full="${full}" href="${esc(href)}"><span class="game-ticket-glow" aria-hidden="true"></span>
      <div class="game-date">${validDate ? `<span class="game-day"><span class="game-weekday">${esc(weekday)}</span><span class="game-calendar-date">${esc(date)}</span></span><span class="game-start"><span>Kick-off</span><strong>${esc(hour)}</strong></span>` : '<span class="game-day">View match time</span>'}</div>
      <div class="game-info"><h3 dir="auto">${esc(game.title)}</h3><p class="game-venue" dir="auto">${pin}<span>${esc([game.field,game.city].filter(Boolean).join(' · '))}</span></p><div class="game-details-row"><div class="game-specs">${chips.map(([chip,icon])=>`<span>${icon}<bdi>${esc(chip)}</bdi></span>`).join('')}</div><div class="game-entry">${entry}</div></div></div>
      <div class="game-footer">${progress}<span class="game-action">${!full && knownCapacity && game.status === 'Open' ? 'Join game' : 'View game'}<span class="game-action-arrow" aria-hidden="true">↗</span></span></div>
    </a>`;
  }

  function tournament(cup, previewHref) {
    const start = typeof cup.startsAt === 'string' && cup.startsAt.trim() ? new Date(cup.startsAt) : new Date(NaN);
    const date = Number.isFinite(start.getTime()) ? start.toLocaleDateString('en-GB', { ...zone, day: 'numeric', month: 'short', year: 'numeric' }) : 'Date to be confirmed';
    const knownCount = typeof cup.count === 'number' && Number.isInteger(cup.count) && cup.count >= 0;
    const knownCapacity = typeof cup.capacity === 'number' && Number.isInteger(cup.capacity) && cup.capacity > 0;
    const full = knownCount && knownCapacity && cup.count >= cup.capacity;
    const registration = cup.status === 'Registration Open' && !full;
    const facts = [];
    if (knownCount) facts.push(['Teams', `${cup.count}${knownCapacity ? ' / '+cup.capacity : ''}`]);
    if (cup.format) facts.push(['Format', cup.format]);
    if (typeof cup.entryFee === 'number' && Number.isFinite(cup.entryFee) && cup.entryFee >= 0) facts.push(['Entry / team', cup.entryFee === 0 ? 'Free' : `${cup.entryFee.toFixed(2)} JOD`]);
    const href = previewHref || `Pages/Tournaments/tournament-details.html?id=${encodeURIComponent(cup.id)}`;
    const photo = /^\/media\//.test(cup.image || '') ? `<img src="${esc(cup.image)}" alt="${esc(cup.field || 'Football venue for '+cup.name)}" width="600" height="400" loading="lazy" decoding="async">` : '';
    return `<article class="glory-tournament" data-glory-tournament="${esc(cup.id)}"><a class="glory-venue" href="${esc(href)}" aria-label="View ${esc(cup.name)}">${photo}<span class="glory-city" dir="auto">${esc(cup.city || 'View venue')}</span></a><div class="glory-tournament-copy"><div class="glory-tournament-meta"><span class="glory-registration${registration?' is-open':''}">${esc(cup.status || 'View details')}</span><time${Number.isFinite(start.getTime())?` datetime="${esc(cup.startsAt)}"`:''}>${esc(date)}</time></div><h4 dir="auto"><a href="${esc(href)}">${esc(cup.name)}</a></h4>${cup.field ? `<p class="glory-field" dir="auto">${esc(cup.field)}</p>` : ''}<dl class="glory-entry-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd><bdi>${esc(value)}</bdi></dd></div>`).join('')}</dl></div><div class="glory-entry-actions"><a class="glory-entry-link" href="${esc(href)}"><span>${registration?'View registration':'View tournament'}</span><span aria-hidden="true">↗</span></a><button type="button" class="glory-preview-draw" data-glory-select="${esc(cup.id)}" aria-pressed="false" aria-label="Show tournament path for ${esc(cup.name)}">Show tournament path <span aria-hidden="true">↑</span></button></div></article>`;
  }

  function gloryMatch(match, stage, illustrative = false) {
    if (illustrative) return `<span class="glory-match-label">${esc(stage)}</span><span class="glory-draw-pending">Draw pending</span><span class="glory-empty-slots" aria-hidden="true"><i></i><i></i></span>`;
    const slots = Array.isArray(match?.slots) ? match.slots.slice(0,2) : [];
    const scores = [match?.homeScore,match?.awayScore];
    const scored = scores.every(n=>typeof n==='number' && Number.isInteger(n) && n>=0);
    return `<span class="glory-match-label">${esc(stage)}</span>${[0,1].map(i=>`<span class="glory-draw-team"><span dir="auto">${esc(slots[i]?.team || (match?.isBye && !slots[i]?.sourceMatchId?'Bye':'Awaiting winner'))}</span>${scored?`<b>${esc(scores[i])}</b>`:''}</span>`).join('')}${match?.homePenalties != null && match?.awayPenalties != null ? `<small class="glory-penalties">Penalties ${esc(match.homePenalties)}–${esc(match.awayPenalties)}</small>` : ''}`;
  }

  function team(team, previewHref) {
    const safeLogo = /^\/(?!\/)/.test(team.logo || '') || /^data:image\/(png|jpeg|webp);base64,/.test(team.logo || '');
    const badge = safeLogo
      ? `<img src="${esc(team.logo)}" width="160" height="176" loading="lazy" decoding="async" alt="">`
      : esc(team.initials || String(team.name || '').slice(0, 2));
    const href = previewHref || `Pages/Teams/teams.html?team=${encodeURIComponent(team.id)}`;
    const players = typeof team.count === 'number' && Number.isFinite(team.count) && team.count >= 0 ? `<div class="team-roster-count"><dt>Players</dt><dd>${esc(team.count)}</dd></div>` : '';
    const pin='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
    return `<article class="ed-club team-profile-card club-card">
      <span class="club-spotlight" aria-hidden="true"></span>
      <div class="club-card-top">${team.city ? `<span class="club-city">${pin}<bdi>${esc(team.city)}</bdi></span>` : '<span></span>'}${typeof team.open === 'boolean' ? `<span class="club-recruitment${team.open?' is-open':''}">${team.open?'Recruiting':'Roster closed'}</span>` : ''}</div>
      <div class="club-crest-stage" aria-hidden="true"><span class="club-monogram">${esc(team.initials || '')}</span><span class="club-crest-orbit"></span><span class="ed-club-shield${safeLogo?' has-logo':''}">${badge}</span></div>
      <div class="team-profile-name"><h3 dir="auto">${esc(team.name)}</h3></div>
      <dl class="team-profile-facts">${players}${team.format ? `<div><dt>Format</dt><dd><bdi>${esc(team.format)}</bdi></dd></div>` : ''}${team.level ? `<div><dt>Level</dt><dd dir="auto">${esc(team.level)}</dd></div>` : ''}</dl>
      ${team.schedule ? `<p class="club-schedule"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="6" width="16" height="15" rx="3"/><path d="M8 3v6m8-6v6M4 12h16"/></svg><bdi>${esc(team.schedule)}</bdi></p>` : ''}
      <a class="team-profile-link" href="${esc(href)}"><span>View team</span><span class="club-link-arrow" aria-hidden="true">${arrow}</span></a>
    </article>`;
  }

  window.KicksHomeCards = { game, tournament, team, gloryMatch };
})();
