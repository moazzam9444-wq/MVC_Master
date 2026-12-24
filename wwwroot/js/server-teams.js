'use strict';
(() => {
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)],
    esc = (v) =>
      String(v ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
      );
  const readOnly = window.KicksAuth?.current()?.role !== 'player';
  if (readOnly)
    document
      .querySelectorAll('[data-create],[data-tab="my"],[data-tab="requests"]')
      .forEach((el) => (el.hidden = true));
  const token = () => JSON.parse($('#kicks-auth-state').textContent).token;
  const icon = (n) => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
  let tab = 'discover',
    page = 1,
    listing = null,
    detail = null,
    editing = null,
    joining = null,
    generation = 0,
    toast;
  const notify = (message) => {
    clearTimeout(toast);
    $('#toast').hidden = false;
    $('#toast').textContent = message;
    toast = setTimeout(() => ($('#toast').hidden = true), 6000);
  };
  async function request(url, body) {
    if (readOnly && body) throw Error('This account has viewing access only.');
    const options = { credentials: 'same-origin', cache: 'no-store' };
    if (body) {
      body.set('__RequestVerificationToken', token());
      options.method = 'POST';
      options.body = body;
    }
    const r = await fetch(url, options);
    if (r.redirected) throw Error('Please sign in with an Active player account.');
    const data = (r.headers.get('content-type') || '').includes('json') ? await r.json() : {};
    if (!r.ok) throw Error(data.message || 'Unable to complete this action. Refresh and retry.');
    return data;
  }
  const body = (values) => {
    const fd = new FormData();
    for (const [key, value] of Object.entries(values)) fd.set(key, value);
    return fd;
  };
  function numberedPages(current, total, size, attribute) {
    return KicksPager.html({
      page: current,
      total,
      size,
      attribute,
      label: attribute === 'data-page' ? 'teams' : 'requests',
    });
  }
  const profileRoot = $('[data-club]');
  const teamUrl = (id) => '/teams/details?id=' + id;
  const crest = (t) =>
    `<div class="club-crest" aria-hidden="true">${t.logo ? `<img src="${esc(t.logo)}?crest=true" alt="">` : esc(t.initials)}</div>`;
  const capacity = (t, count) => `<div class="club-meter">
   <div>${icon('people')}<span>Squad</span><b dir="ltr">${count} / ${t.capacity}</b></div>
   <div class="club-seats" aria-hidden="true">${Array.from({ length: t.capacity }, (_, i) => (i < count ? '<i class="filled"></i>' : '<i></i>')).join('')}</div>
 </div>`;
  function status(t, count) {
    const open = t.open && count < t.capacity;
    const label = t.pendingApproval ? (document.documentElement.lang==='ar'?'بانتظار موافقة الإدارة':'Awaiting admin approval') : t.isCaptain
      ? 'Captain'
      : t.isMember
        ? 'Member'
        : t.requestStatus || (open ? 'Recruiting' : count >= t.capacity ? 'Full' : 'Closed');
    return `<span class="club-status ${label === 'Recruiting' ? 'available' : ''}">${esc(label)}</span>`;
  }
  function card(t) {
    return `<article class="club-card" data-team-id="${t.id}">
     <div class="club-stripe">${crest(t)}${status(t, t.count)}</div>
     <div class="club-info">
       <h2 dir="auto">${esc(t.name)}</h2>
       <div class="club-place">${icon('pin')}<span>${esc(t.city)}</span></div>
       <div class="club-spec"><span>${icon('ball')}${esc(t.format)}</span><span>${esc(t.level)}</span></div>
       <div class="club-time">${icon('clock')}<span dir="auto">${esc(t.schedule || 'Schedule to be confirmed')}</span></div>
       <div class="club-time">${icon('shield')}<span>Captain</span><bdi>${esc(t.captain)}</bdi></div>
       ${capacity(t, t.count)}
       <a class="club-link" href="${teamUrl(t.id)}" data-view="${t.id}">View team ${icon('arrow')}</a>
     </div>
   </article>`;
  }
  async function render() {
    const v = ++generation;
    $('#team-results').setAttribute('aria-labelledby', 'tab-' + tab);
    $('#team-results').setAttribute('aria-busy', 'true');
    $('#result-count').textContent = 'Loading teams…';
    $('#filters').hidden = tab !== 'discover';
    $$('[data-tab]').forEach((b) => {
      b.setAttribute('aria-selected', b.dataset.tab === tab);
      b.tabIndex = b.dataset.tab === tab ? 0 : -1;
    });
    try {
      const query = new URLSearchParams({
        Tab: tab,
        Page: page,
        Search: $('#search').value,
        City: $('#city').value,
        Level: $('#level').value,
        Format: $('#filters').elements.format.value,
        Recruiting: $('#recruiting').checked,
        Sort: $('#sort').value,
      });
      if (tab !== 'discover') {
        for (const key of ['Search', 'City', 'Level', 'Format', 'Recruiting']) query.delete(key);
      }
      $('#clear-filters').hidden =
        tab !== 'discover' ||
        ![...$('#filters').elements].some((e) =>
          e.type === 'checkbox' ? e.checked : e.value && (e.type !== 'radio' || e.checked),
        );
      const data = await request('/api/teams?' + query);
      if (v !== generation) return;
      listing = data;
      page = data.page;
      const current = Object.fromEntries(controls.map((name) => [name, $('#' + name).value]));
      history.replaceState(
        {
          ...history.state,
          clubDirectory: {
            ...current,
            format: $('#filters').elements.format.value,
            tab,
            page,
            recruiting: $('#recruiting').checked,
          },
        },
        '',
      );
      $$('[data-create]').forEach((b) => (b.hidden = readOnly || Boolean(data.myTeam)));
      $('#my-count').textContent = data.myTeam ? 1 : 0;
      $('#request-count').textContent = data.pendingRequests;
      $('#result-count').textContent = `${data.total} ${data.total === 1 ? 'team' : 'teams'} · Page ${data.page}`;
      $('#team-results').innerHTML =
        (data.items.length
          ? '<div class="club-grid">' + data.items.map(card).join('') + '</div>'
          : '<div class="club-empty"><h3>' +
            { discover: 'No teams found.', my: 'Your team journey starts here.', requests: 'No requests yet.' }[
              tab
            ] +
            '</h3><p>' +
            (readOnly
              ? 'No matching teams are available to view.'
              : 'Create a team or request to join an existing squad.') +
            '</p></div>') +
        `<nav class="sql-team-pages" aria-label="Team pages" data-kx-pager data-page="${page}" data-total="${data.total}" data-size="${data.pageSize || 12}" data-page-attribute="data-page" data-record-label="teams">${numberedPages(page, data.total, data.pageSize || 12, 'data-page')}</nav>`;
    } catch (e) {
      if (v === generation) $('#result-count').textContent = e.message;
    } finally {
      if (v === generation) $('#team-results').removeAttribute('aria-busy');
    }
  }
  function member(m, t) {
    const initials = m.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0])
      .join('');
    return `<li class="club-person">
     <span class="club-avatar" aria-hidden="true">${esc(initials)}</span>
     <div><strong dir="auto">${esc(m.name)}</strong><small>${esc(m.position || 'Player')}</small></div>
     ${m.role === 'Captain' ? `<span class="club-cap">${icon('shield')}Captain</span>` : ''}
     ${!readOnly && t.isCaptain && m.id !== t.captainId ? `<div class="club-actions"><button data-transfer="${m.id}">Make captain</button><button data-remove="${m.id}">Remove</button></div>` : ''}
   </li>`;
  }
  function historyPanel(t) {
    if (readOnly || (!t.isCaptain && !t.requestTotal && !t.requests.length)) return '';
    return `<section id="club-requests" class="club-panel"><h2>${t.isCaptain ? 'Membership requests' : 'Your request history'}</h2>
     ${
       t.requests
         .map(
           (r) => `<article class="club-request" data-request-id="${r.id}">
       <strong dir="auto">${esc(r.name)}</strong><span class="club-status">${esc(r.status)}</span>
       <p>${esc(r.position)} · ${esc(r.type)}</p><p dir="auto">${esc(r.message)}</p>
       ${r.status === 'Pending' ? `<div class="club-actions">${t.isCaptain ? `<button data-reject="${r.id}">Reject</button><button class="club-btn" data-accept="${r.id}">Accept</button>` : `<button data-cancel="${r.id}">Cancel request</button>`}</div>` : ''}
     </article>`,
         )
         .join('') || '<p>No requests to show.</p>'
     }
     <nav class="sql-team-pages" aria-label="Request pages" data-kx-pager data-page="${t.page}" data-total="${t.requestTotal}" data-size="20" data-page-attribute="data-request-page" data-record-label="requests">${numberedPages(t.page, t.requestTotal, 20, 'data-request-page')}</nav>
   </section>`;
  }
  function membership(t, count) {
    if (readOnly) return '<p>Viewing only. Team membership and captain actions remain with player accounts.</p>';
    if (t.pendingApproval) return '<strong>'+(document.documentElement.lang==='ar'?'رح يوصلك إشعار لما توافق الإدارة على فريقك.':'You’ll be notified when the admin approves your team.')+'</strong>';
    if (t.isCaptain) return `<button class="club-btn" data-edit>${icon('edit')}Edit team</button>`;
    if (t.isMember) return '<button data-leave>Leave team</button>';
    if (t.requests.some((r) => r.status === 'Pending' && r.type === 'join')) return '<p>Request pending</p>';
    if (listing?.myTeam) return '<p>Each player may belong to one team.</p>';
    if (t.open && count < t.capacity)
      return `<button class="club-btn" data-join>${icon('plus')}Request to join</button>`;
    return '<p>Recruitment closed</p>';
  }
  async function profile(id, requestPage = 1) {
    const v = ++generation;
    const [t, mine] = await Promise.all([
      request(`/api/teams/${id}?page=${requestPage}`),
      readOnly ? null : request('/api/teams?Tab=my&Page=1'),
    ]);
    if (v !== generation) return;
    detail = t;
    listing = mine;
    const count = t.members.length;
    document.title = t.name + ' | KICKS';
    $('#team-detail').innerHTML = `
     <div class="club-head">
       ${crest(t)}
       <div class="club-title">
         ${status(t, count)}
         <h1 dir="auto">${esc(t.name)}</h1>
         <div class="club-place">${icon('pin')}<span>${esc(t.city)}</span>${t.area ? `<span dir="auto">${esc(t.area)}</span>` : ''}</div>
       </div>
       <div class="club-actions">
         ${t.isMember && !t.isCaptain ? '' : membership(t, count)}
         ${!readOnly && (t.isCaptain || t.requestTotal) ? `<a href="#club-requests">${t.isCaptain ? 'Membership requests' : 'Your request history'} ${icon('arrow')}</a>` : ''}
       </div>
     </div>
     <p id="sql-team-error" class="error" role="alert"></p>
     <dl class="club-facts">${[
       ['shield', 'Captain', t.captain],
       ['ball', 'Match format', t.format],
       ['level', 'Playing level', t.level],
       ['calendar', 'Usual matchday', t.schedule || 'Schedule to be confirmed'],
     ]
       .map(
         ([symbol, label, value]) =>
           `<div><dt>${icon(symbol)}<span>${label}</span></dt><dd dir="auto">${esc(value)}</dd></div>`,
       )
       .join('')}</dl>
     <div class="club-columns">
       <aside class="club-panel club-side">
         <h2>${t.bio ? 'About the team' : 'Team overview'}</h2>
         ${t.bio ? `<p dir="auto">${esc(t.bio)}</p>` : ''}
         ${capacity(t, count)}
         ${t.positions?.length && t.open && count < t.capacity ? `<h3>Looking for</h3><div class="club-spec">${t.positions.map((p) => `<span>${esc(p)}</span>`).join('')}</div>` : ''}
         ${!readOnly && t.isMember && !t.isCaptain ? `<div class="club-actions">${membership(t, count)}</div>` : ''}
       </aside>
       <div class="club-content">
         <section class="club-panel club-roster"><h2>${icon('people')}Squad <small>${count}</small></h2>
           <ul>${t.members.map((m) => member(m, t)).join('')}</ul>
         </section>
         ${historyPanel(t)}
       </div>
     </div>`;
    $('#team-detail').removeAttribute('aria-busy');
  }
  function edit(t = null) {
    if (!t && listing?.myTeam) {
      notify('Each player may belong to one team.');
      return;
    }
    editing = t;
    const f = $('#team-form');
    f.reset();
    $('#form-error').textContent = '';
    $('#form-title').textContent = t ? 'Edit your team.' : 'Create your team.';
    if (t) {
      for (const name of [
        'name',
        'city',
        'area',
        'level',
        'format',
        'capacity',
        'schedule',
        'bio',
        'color',
        'initials',
      ])
        f.elements[name].value = t[name] ?? '';
      f.elements.open.checked = t.open;
      f.querySelectorAll('[name=positions]').forEach((c) => (c.checked = t.positions.includes(c.value)));
    }
    KicksDialogs.open($('#form-dialog'));
  }
  $('#join-form [name="message"]').addEventListener('input', (event) => {
    $('#join-message-count').textContent = event.target.value.length + ' / 300';
  });
  $('#team-form').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target,
      b = $('#save-team');
    b.disabled = true;
    $('#form-error').textContent = '';
    try {
      const fd = new FormData(f),
        logo = fd.get('logo');
      if (logo?.size > 1048576) throw Error('Choose a logo up to 1 MB.');
      fd.delete('logo');
      fd.set('Open', f.elements.open.checked ? 'true' : 'false');
      fd.delete('open');
      fd.set('Version', editing?.version || '');
      const saved = await request(editing ? `/teams/${editing.id}/edit` : '/teams', fd);
      const id = editing?.id || saved.id;
      $('#form-dialog').close();
      if (logo?.size) {
        try {
          const fresh = await request('/api/teams/' + id);
          const upload = body({ Version: fresh.version });
          upload.set('logo', logo);
          await request(`/teams/${id}/logo`, upload);
        } catch (error) {
          notify('Team saved. Logo upload failed: ' + error.message);
          if (profileRoot) await profile(id);
          else await render();
          return;
        }
      }
      if (!profileRoot) {
        location.assign(teamUrl(id));
        return;
      }
      await profile(id);
      notify('Team saved.');
    } catch (error) {
      $('#form-error').textContent = error.message;
    } finally {
      b.disabled = false;
    }
  };
  $('#join-form').onsubmit = async (e) => {
    e.preventDefault();
    const b = e.target.querySelector('[type=submit]');
    b.disabled = true;
    $('#join-error').textContent = '';
    try {
      await request(`/teams/${joining}/join`, new FormData(e.target));
      $('#join-dialog').close();
      await profile(joining);
      notify('Request saved. The captain will review it.');
    } catch (error) {
      $('#join-error').textContent = error.message;
    } finally {
      b.disabled = false;
    }
  };
  async function action(url, values) {
    await request(url, body(values));
    await profile(detail.id, detail.page);
  }
  function confirm(message, operation) {
    $('#confirm-message').textContent = message;
    $('#confirm-error').textContent = '';
    const b = $('#confirm-action');
    b.textContent = 'Confirm';
    b.onclick = async () => {
      b.disabled = true;
      try {
        await operation();
        $('#confirm-dialog').close();
      } catch (e) {
        $('#confirm-error').textContent = e.message;
      } finally {
        b.disabled = false;
      }
    };
    KicksDialogs.open($('#confirm-dialog'));
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (
        readOnly &&
        b.matches(
          '[data-create],[data-edit],[data-join],[data-accept],[data-reject],[data-cancel],[data-remove],[data-transfer],[data-leave]',
        )
      ) {
        notify('This account has viewing access only.');
        return;
      }
      if (b.dataset.close) {
        $('#' + b.dataset.close).close();
        return;
      }
      if (b.dataset.tab) {
        clearTimeout(timer);
        tab = b.dataset.tab;
        page = 1;
        await render();
        return;
      }
      if (b.dataset.page && !profileRoot) {
        page = Number(b.dataset.page);
        await render();
        $('#result-count').scrollIntoView({
          block: 'start',
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
        $('#team-results').focus({ preventScroll: true });
        return;
      }
      if (b.hasAttribute('data-create')) {
        edit();
        return;
      }
      if (b.hasAttribute('data-edit')) {
        edit(detail);
        return;
      }
      if (b.hasAttribute('data-join')) {
        joining = detail.id;
        $('#join-form').reset();
        $('#join-error').textContent = '';
        $('#join-team-name').textContent = detail.name;
        $('#join-team-mark').innerHTML = detail.logo
          ? `<img src="${esc(detail.logo)}?crest=true" alt="">`
          : esc(detail.initials);
        $('#join-description').textContent = 'Captain: ' + detail.captain;
        $('#join-message-count').textContent = '0 / 300';
        KicksDialogs.open($('#join-dialog'));
        return;
      }
      if (b.dataset.requestPage) {
        await profile(detail.id, Number(b.dataset.requestPage));
        return;
      }
      if (b.dataset.accept || b.dataset.reject) {
        b.disabled = true;
        const id = Number(b.dataset.accept || b.dataset.reject),
          r = detail.requests.find((r) => r.id === id);
        await action(`/teams/${detail.id}/requests/${id}/${b.dataset.accept ? 'accept' : 'reject'}`, {
          Version: r.version,
        });
        return;
      }
      if (b.dataset.cancel) {
        await action(`/teams/requests/${b.dataset.cancel}/cancel`, {});
        return;
      }
      if (b.dataset.remove)
        confirm('Remove this ordinary member? Membership history is retained.', () =>
          action(`/teams/${detail.id}/members/${b.dataset.remove}/remove`, { Version: detail.version }),
        );
      if (b.dataset.transfer)
        confirm('Transfer captaincy to this member? You will remain an ordinary member.', () =>
          action(`/teams/${detail.id}/transfer/${b.dataset.transfer}`, { Version: detail.version }),
        );
      if (b.hasAttribute('data-leave'))
        confirm('Leave this team? Past requests and match history remain.', () =>
          action(`/teams/${detail.id}/leave`, { Version: detail.version }),
        );
    } catch (error) {
      b.disabled = false;
      const area = $('#sql-team-error');
      if (area) area.textContent = error.message;
      else notify(error.message);
    }
  });
  if (profileRoot) {
    profile(Number(profileRoot.dataset.club)).catch((e) => {
      $('#team-detail').removeAttribute('aria-busy');
      $('#team-detail').setAttribute('role', 'alert');
      $('#team-detail').textContent = e.message;
    });
    return;
  }
  document.querySelector('[role=tablist]').addEventListener('keydown', (event) => {
    const tabs = $$('[data-tab]').filter((el) => !el.hidden),
      index = tabs.indexOf(event.target);
    if (index < 0) return;
    const offset = { ArrowRight: 1, ArrowLeft: -1 };
    let next;
    if (event.key in offset) next = (index + offset[event.key] + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  });
  // Back from a team restores this history entry's filters, tab and page.
  const controls = ['search', 'city', 'level', 'sort'];
  const prior = history.state?.clubDirectory;
  if (prior) {
    for (const name of controls) $('#' + name).value = prior[name];
    $('#filters').elements.format.value = prior.format || '';
    $('#recruiting').checked = prior.recruiting;
    if (!readOnly) tab = prior.tab;
    page = prior.page;
  }
  let timer;
  $('#filters').onsubmit = (e) => {
    e.preventDefault();
    page = 1;
    render();
  };
  $('#filters').oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      page = 1;
      render();
    }, 200);
  };
  $('#sort').onchange = () => {
    page = 1;
    render();
  };
  $('#clear-filters').onclick = () => {
    $('#filters').reset();
    page = 1;
    render();
  };
  render();
})();
