// دليل الملف: لوحات الأدوار: تحديد الأقسام، عرض الجداول، نماذج التعديل، ثم البروفايل. schemas تصف حقول كل نموذج.
(() => {
  "use strict";
  const role = document.body.dataset.dashboard;
  const account = KicksAuth.requireRole(role);
  if (!account) return;
  document.body.classList.remove("account-loading");
  const store = KicksStore,
    escapeHtml = store.escape,
    getElement = (id) => document.getElementById(id),
    currentUserId = account.id;
  // أسماء الأقسام التي تظهر في القائمة الجانبية.
  const labels = {
    "ai-tools": "AI Tools",
    overview: "Overview",
    fields: "Fields",
    bookings: "Bookings",
    games: "Open games",
    tournaments: "Tournaments",
    users: "Users",
    memberships: role === "player" ? "My games" : "Match players",
    registrations: role === "player" ? "My tournaments" : "Team registrations",
    profile: "My profile",
    settings: "Site settings",
    revenue: "Payment review",
    feedback: "Feedback",
    messages: "Messages",
    teams: "My team", challenges: "Challenges",
  };
  const viewsByRole = {
    player: [
      "overview",
      "bookings",
      "memberships",
      "registrations",
      "teams", "challenges",
      "messages",
      "profile",
    ],
    owner: ["overview", "fields", "bookings", "games", "tournaments", "ai-tools", "messages", "profile"],
    admin: [
      "overview",
      "fields",
      "bookings",
      "games",
      "tournaments",
      "users",
      "revenue",
      "feedback",
      "messages",
      "profile",
      "settings",
    ],
  };
  const views = viewsByRole[role];
  // أيقونة ثابتة لكل قسم بدل رموز تتغير حسب ترتيب القائمة.
  const sidebarIcons = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    fields: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/><circle cx="12" cy="12" r="3"/>',
    bookings: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/>',
    games: '<circle cx="12" cy="12" r="9"/><path d="m9 8 7 4-7 4z"/>',
    tournaments: '<path d="M8 3h8v6a4 4 0 0 1-8 0V3Zm0 2H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 1v6m-4 2h8"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2m1-16a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    settings: '<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="3"/><circle cx="16" cy="17" r="3"/>',
  };
  sidebarIcons["ai-tools"] = '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/><path d="M20 2v4m-2-2h4"/>';
  sidebarIcons.teams = sidebarIcons.users;
  sidebarIcons.challenges = sidebarIcons.games;
  if(role==='owner')labels.games='Games & players';
  sidebarIcons.messages = '<rect x="3" y="4" width="18" height="14" rx="3"/><path d="m4 6 8 6 8-6M7 18v3l4-3"/>';
  sidebarIcons.memberships = sidebarIcons.games;
  sidebarIcons.registrations = sidebarIcons.tournaments;
  sidebarIcons.revenue = '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-6 5h3"/>';
  sidebarIcons.feedback = '<path d="M21 11a8 8 0 0 1-8 8H8l-5 3V11a9 9 0 0 1 18 0Z"/><path d="M8 10h8m-8 4h5"/>';
  let view = "overview",
    editing = null,
    profileEditing = false,
    confirmTask = null,
    timer;
  const getCurrentUser = () =>
    KicksAuth.current();
  const getOwnedFieldIds = () =>
    store
      .list("fields", { includeArchived: true })
      .filter((x) => x.ownerId === currentUserId)
      .map((x) => x.id);
  const getRecord = (kind, id) => {
    if(kind === 'fields'){const booking=window.KicksBookings?.summary.items.find(b=>b.fieldId===id);if(booking)return {id,name:booking.fieldName,city:booking.city,area:booking.area};}
    if(kind==='games')return getVisibleRecords('games').find(g=>g.id===id);
    if(kind==='tournaments')return getVisibleRecords('tournaments').find(t=>t.id===id);
    return store.find(kind,id);
  };
  function getVisibleRecords(kind) {
    if(kind==='tournaments')return (window.KicksTournamentSummary?.items||[]).map(t=>({...t,date:t.startsAt.slice(0,10),time:t.startsAt.slice(11,16),_sqlActive:true}));
    if(kind==='registrations')return getVisibleRecords('tournaments').map(t=>({tournamentId:t.id,status:'Registered'}));
    if(kind==='games')return (window.KicksActivitySummary?.items||[]).map(g=>({...g,date:g.startsAt.slice(0,10),time:g.startsAt.slice(11,16),_sqlActive:true}));
    if(kind==='memberships')return getVisibleRecords('games').map(g=>({gameId:g.id,status:'Joined'}));
    if(kind === "bookings")return role==='admin'?[]:(window.KicksBookings?.summary.items||[]).map(b=>({...b,date:b.startsAt.slice(0,10),time:b.startsAt.slice(11,16)}));
    if(kind==="fields" && role==="owner")return KicksServerFields.summary.items.filter(f=>!f.isArchived);
    if (kind === "users") return []; // SQL accounts are displayed by the protected review partial.
    let rows = store.list(kind).map(record => ({ ...record, ...(store.activityStatus(kind, record) ? { status: store.activityStatus(kind, record) } : {}) }));
    if (role === "admin") return rows;
    if (role === "player")
      return rows.filter((x) => x.userId === currentUserId || (kind==='registrations' && ['Registered','Completed'].includes(x.status) && (x.roster?.some(m=>m.userId===currentUserId) || (!x.roster && store.list('teams').find(t=>t.id===x.teamId)?.members.some(m=>m.userId===currentUserId)))) || (kind==='bookings' && x.captainIds?.includes(currentUserId)));
    if (kind === "fields")
      return rows.filter((x) => x.ownerId === currentUserId);
    if (kind === "memberships")
      return rows.filter((x) =>
        getVisibleRecords("games").some((g) => g.id === x.gameId),
      );
    if (kind === "registrations")
      return rows.filter((x) =>
        getVisibleRecords("tournaments").some((t) => t.id === x.tournamentId),
      );
    return rows.filter((x) => getOwnedFieldIds().includes(x.fieldId));
  }
  function showToast(msg) {
    getElement("dashToast").textContent = msg;
    getElement("dashToast").hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => (getElement("dashToast").hidden = true), 4000);
    getElement("storageWarning").hidden = store.persistent();
  }
  const createButton = (text, attrs = "", secondary = false) =>
    `<button class="dash-btn ${secondary ? "secondary" : ""}" ${attrs}>${text}</button>`;
  function renderDashboard() {
    if (!KicksAuth.requireRole(role)) return;
    window.KicksPanelFocus?.begin(location.hash || '#overview');
    const [section, query=''] = location.hash.slice(1).split('?');
    const panelOptions = new URLSearchParams(query);
    view = section || "overview";
    if(role!=='player'&&view==='memberships')view='games';
    if(role!=='player'&&view==='registrations')view='tournaments';
    if(view==='meetings'){view='messages';history.replaceState(null,'',location.pathname+location.search+'#messages');}
    if (!views.includes(view)) { view = "overview"; history.replaceState(null, '', location.pathname + location.search + '#overview'); }
    if (view !== "profile") profileEditing = false;
    const u = getCurrentUser();
    { const label = getElement("roleLabel"), roleAr = {player: "اللاعب", owner: "صاحب الملعب", admin: "المسؤول"}[role] || role; label.dataset.uiEn = role + " workspace"; label.dataset.uiAr = "مساحة " + roleAr; label.textContent = document.documentElement.lang.startsWith("ar") ? label.dataset.uiAr : label.dataset.uiEn; }
    getElement("accountName").textContent = u.name;
    getElement("accountRole").textContent =
      role === "owner" ? "Field owner" : role;
    const uiRole = role === 'owner' ? ['Field owner','صاحب ملعب'] : role === 'admin' ? ['Administrator','مدير النظام'] : ['Player account','حساب لاعب'];
    getElement('accountRole').dataset.uiEn = uiRole[0];
    getElement('accountRole').dataset.uiAr = uiRole[1];
    getElement('accountRole').textContent = document.documentElement.lang.startsWith('ar') ? uiRole[1] : uiRole[0];
    getElement("avatarLetters").innerHTML='<img src="'+escapeHtml(u.avatar||KicksAvatar.url(u.name))+'" data-avatar-name="'+escapeHtml(u.name)+'" alt="">';
    getElement("viewTitle").textContent = labels[view];
    // نبني روابط السايدبار بالتسلسل حتى تبقى سهلة القراءة.
    let navigation = '';
    for (const section of views) {
      let active = '';
      if (view === section) active = 'aria-current="page"';
      const group = {overview: 'Workspace', messages: 'Account', users: 'Administration'}[section];
      if (group) navigation += '<span class="workspace-nav-group">'+group+'</span>';
      navigation += '<a title="'+labels[section]+'" aria-label="'+labels[section]+'" href="#'+section+'" '+active+'><span class="sidebar-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+sidebarIcons[section]+'</svg></span><span class="sidebar-link-label">'+labels[section]+'</span></a>';
    }
    getElement('dashNav').innerHTML = navigation;
    const sidebarProfile = getElement('sidebarProfile');
    if (sidebarProfile) {
      const photo = '<img src="'+escapeHtml(u.avatar||KicksAvatar.url(u.name))+'" data-avatar-name="'+escapeHtml(u.name)+'" alt="">';
      sidebarProfile.innerHTML = photo + '<span class="ku-identity"><strong dir="auto">'+escapeHtml(u.name)+'</strong><small data-ui-en="'+uiRole[0]+'" data-ui-ar="'+uiRole[1]+'">'+(document.documentElement.lang.startsWith('ar')?uiRole[1]:uiRole[0])+'</small></span><svg class="ku-icon ku-chevron" aria-hidden="true"><use href="/assets/icons/kicks-ui.svg#chevron"></use></svg>';
    }
    getElement("storageWarning").hidden = store.persistent();
    if (["games","memberships","tournaments","registrations","teams","challenges"].includes(view)) {
      renderCompetitionDesk(view);
      return;
    }
    if(view === "ai-tools" && role === "owner"){KicksPitchPlanner.render();return;}
    if(view === "bookings" && ['player','owner'].includes(role)){KicksBookings.render();return;}
    if(view === "bookings" && role === "admin"){KicksWorkspace.ledger('bookings');return;}
    if (view === "fields" && role === "owner") { KicksServerFields.render(); return; }
    if(view === "fields" && role === "admin"){KicksWorkspace.ledger('fields');return;}
    if (view === "overview") {
      // نعرض الملخص مباشرة، دون دالة وسيطة تستخدم مرة واحدة.
      KicksDashboardOverview.render({
        role: role,
        user: getCurrentUser(),
        views: views,
        labels: labels,
        getRecords: getVisibleRecords,
        getRecord: getRecord,
      });
    } else if(view==='settings'&&role==='admin'){KicksWorkspace.settings();return;
    } else if(view==='feedback'&&role==='admin'){KicksWorkspace.ledger('feedback');return;
    } else if (view === "users" && role === "admin") {
      KicksWorkspace.accounts(1,panelOptions.get('status')||'all');
    } else if (view === "messages") KicksDashboardMessages.render();
    else if (view === "feedback") renderFeedback();
    else if (view === "revenue") renderRevenue(1,panelOptions.get('review')==='true');
    else if (view === "profile" || view === "settings")
      renderProfileOrSettings();
    else renderTable(view);
    decorateDashboardTables();
    if(["profile","settings"].includes(view))window.KicksPanelFocus?.complete();
  }
  // No banner above the sections: each section's own card heading (title, details, main action) is the page header,
  // and the sidebar already links between sections, so a second title and its navigation buttons only repeated them.

  // Sidebar destinations keep the role workspace mounted. Full workflows have explicit links.
  function renderCompetitionDesk(section) {
    const kind = ({memberships: "games", registrations: "tournaments"})[section] || section;
    const isTeam = kind === "teams";
    const isChallenge = kind === "challenges";
    const directory = {
      games: "/Pages/OpenGames/open-games.html", tournaments: "/Pages/Tournaments/tournaments.html",
      teams: "/Pages/Teams/teams.html", challenges: "/Pages/Challenges/challenges.html"
    }[kind];
    const modes = isTeam ? [["my","My team"],["requests","My requests"],["discover","All teams"]]
      : isChallenge ? [["browse","Challenge board"],["sent","My challenges"],["received","My applications / invitations"]]
      : [...(role === "owner" ? [["mine","Organised by me"]] : role === "player"
          ? [[kind === "games" ? "joined" : "registered","My entries"]] : []), ["browse","Browse all"]];
    const panel = document.createElement("section");
    panel.className = "dash-panel competition-desk";panel.dataset.kind=kind;
    const action = {games:"Open game directory", tournaments:"Open tournament directory", teams:"Manage teams", challenges:"Manage challenges"}[kind];
    const listTitle = {games:"Game schedule",tournaments:"Tournament calendar",teams:"Team directory",challenges:"Challenge history"}[kind];
    // When the section has a create action, it is the one button; the public directory becomes a quiet link beside it.
    const creates = kind === "games" && role === "owner";
    panel.innerHTML = '<header class="competition-head"><h2>'+listTitle+'</h2><div class="workspace-actions">'+(creates ? '<a class="dash-btn" href="'+directory+'?create=1">Create Open Game</a>' : '')+'<a class="'+(creates ? 'kx-link-quiet' : 'dash-btn secondary')+'" data-directory>'+action+'</a></div></header>'
      + '<form class="competition-tools"><label>Show<select name="mode"></select></label><label>Search<input type="search" name="search" maxlength="100" placeholder="Search '+kind+'"></label><button class="dash-btn">Search</button></form>'
      + '<p role="status" class="competition-result"></p><div class="competition-rows"></div><nav class="competition-pages" aria-label="Result pages"></nav>';
    const host = getElement("dashboardView");
    const restore = window.KicksPanelFocus?.capture(host);
    host.replaceChildren(panel);
    const form = panel.querySelector("form"), rows = panel.querySelector(".competition-rows");
    const status = panel.querySelector('[role="status"]'), pages = panel.querySelector("nav");
    status.dir = 'auto';
    for (const [value,label] of modes) form.elements.mode.add(new Option(label,value));
    let version = 0, appliedSearch = "";
    const date = new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Amman",dateStyle:"medium",timeStyle:"short"});
    function row(item) {
      const detail = document.createElement("details");if(kind==="games")detail.className="competition-match";
      const summary = document.createElement("summary");
      const title = document.createElement("strong"), meta = document.createElement("span"), badge = document.createElement("span");
      title.textContent = isChallenge ? item.host+(item.target?" vs "+item.target:" · Open challenge") : item.title || item.name;title.dir="auto";
      meta.className = 'competition-meta';
      const parts = isTeam ? [item.city,item.area,item.format] : [item.field,date.format(new Date(item.startsAt))+" Amman"];
      parts.forEach((part,index) => {
        if (!part) return;
        if (meta.childNodes.length) { const separator = document.createElement('span'); separator.textContent = '·'; separator.setAttribute('aria-hidden','true'); meta.append(separator); }
        const fragment = document.createElement(!isTeam && index === 1 ? 'time' : 'bdi');
        fragment.textContent = part; fragment.dir = !isTeam && index === 1 ? 'ltr' : 'auto';
        if (fragment.tagName === 'TIME') fragment.dateTime = item.startsAt;
        meta.append(fragment);
      });
      badge.className = "kx-status";
      badge.textContent = isTeam ? (item.isCaptain ? "Captain" : item.isMember ? "Member" : item.open ? "Recruiting" : "Closed") : item.status;
      badge.dataset.status = badge.textContent;
      summary.append(title,meta,badge);
      const info = document.createElement("p");
      info.dir = 'auto';
      info.textContent = isTeam ? item.count+" / "+item.capacity+" players · Captain: "+item.captain
        : isChallenge ? item.durationMinutes+" minutes · "+(item.reserved ? "Reserved" : "No field reservation")
        : item.count+" / "+item.capacity+(kind === "games" ? " players · "+item.durationMinutes+" minutes" : " teams · "+item.entryFee+" JOD per team");
      const link = document.createElement("a");
      link.href = isTeam ? directory+"?team="+item.id : isChallenge ? directory+"?mode="+form.elements.mode.value
        : kind === "games" ? "/Pages/OpenGames/game-details.html?id="+item.id : "/Pages/Tournaments/tournament-details.html?id="+item.id;
      link.textContent = isChallenge ? "Manage challenges" : "View details";link.dataset.uiEn = link.textContent;link.dataset.uiAr = isChallenge ? "إدارة التحديات" : "عرض التفاصيل";if(kind==="games"){link.className="dash-btn secondary competition-match-link";info.className="competition-match-info";}
      detail.append(summary,info);
      if (Array.isArray(item.participants) && item.participants.length) {
        const roster = document.createElement("ul");
        roster.setAttribute("aria-label","Joined players");roster.className="competition-roster";
        for (const player of item.participants) {
          const entry = document.createElement("li");
          const mark=document.createElement("span"),body=document.createElement("div"),name=document.createElement("strong"),position=document.createElement("span");mark.className="competition-player-mark";mark.setAttribute("aria-hidden","true");mark.textContent=String(player.name||"").trim().split(/\s+/).slice(0,2).map(part=>Array.from(part.replace(/^ال(?=\S{2,})/,""))[0]).join("");name.textContent=player.name;name.dir="auto";position.textContent=player.position;body.append(name,position);entry.append(mark,body);
          roster.append(entry);
        }
        detail.append(roster);
      }
      detail.append(link);
      return detail;
    }
    // Games and tournaments, for every role: one row per item in a table (instead of folding cards) — name and venue, a
    // match-day tile, how full it is, status, and an eye button. The row and the button open the details sheet in place
    // (workspace.js routes *-details.html?id= links to its sheets, which list the joined players / registered teams).
    const asTable = kind === "games" || kind === "tournaments";
    const AR_MONTHS = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
    const AR_DAYS = {Sun:"الأحد",Mon:"الاثنين",Tue:"الثلاثاء",Wed:"الأربعاء",Thu:"الخميس",Fri:"الجمعة",Sat:"السبت"};
    const ammanParts = new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Amman",day:"2-digit",month:"numeric",year:"numeric",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
    const MONTHS_EN = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
    const ui = (en, ar) => '<span data-ui-en="'+esc(en)+'" data-ui-ar="'+esc(ar)+'">'+esc(en)+'</span>';
    function whenTile(iso) {
      const p = Object.fromEntries(ammanParts.formatToParts(new Date(iso)).map(x => [x.type, x.value]));
      const month = MONTHS_EN[Number(p.month) - 1], monthAr = AR_MONTHS[Number(p.month) - 1];
      return '<span class="kx-when" data-when="'+p.day+' '+month+' '+p.year+' · '+p.hour+':'+p.minute+'" data-when-iso="'+esc(iso)+'">'
        + '<span class="kx-when-tile" aria-hidden="true"><b>'+p.day+'</b>'+ui(month, monthAr)+'</span>'
        + '<span class="kx-when-text"><span class="kx-when-time" dir="ltr">'+p.hour+':'+p.minute+'</span>'
        + '<span class="kx-when-day"><span class="kx-sr-only">'+p.day+' '+ui(month, monthAr)+' </span>'+ui(p.weekday+', '+p.year, (AR_DAYS[p.weekday]||p.weekday)+'، '+p.year)+'</span></span></span>';
    }
    const EYE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    // Venue names stored as "عربي | English" show the half that matches the page language.
    const venue = name => { const [ar, en] = String(name || "").split("|").map(s => s.trim()); return ar && en ? ui(en, ar) : esc(name || ""); };
    function table(items) {
      const games = kind === "games";
      const wrap = document.createElement("div");
      wrap.className = "table-wrap kx-competition-wrap";
      wrap.innerHTML = '<table class="dashboard-table phase8-table kx-competition-table" data-no-pagination><thead><tr>'
        + '<th scope="col">'+(games ? "Game" : "Tournament")+'</th><th scope="col">'+(games ? "Kick-off" : "Starts")+'</th>'
        + '<th scope="col">'+(games ? "Players" : "Teams")+'</th><th scope="col">Status</th><th scope="col"><span class="kx-sr-only">Actions</span></th></tr></thead><tbody></tbody></table>';
      const body = wrap.querySelector("tbody");
      for (const item of items) {
        const href = games ? "/Pages/OpenGames/game-details.html?id="+item.id : "/Pages/Tournaments/tournament-details.html?id="+item.id;
        const count = Number(item.count) || 0, capacity = Number(item.capacity) || 0;
        const fill = capacity ? Math.min(100, Math.round(count / capacity * 100)) : 0;
        const extra = games ? ui(item.durationMinutes+" min", item.durationMinutes+" دقيقة")
          : (Number(item.entryFee) ? ui(item.entryFee+" JOD per team", item.entryFee+" JOD للفريق") : ui("Free entry", "مشاركة مجانية"));
        const tr = document.createElement("tr");
        tr.innerHTML = '<td data-label="'+(games ? "Game" : "Tournament")+'"><a class="kx-sheet-link kx-comp-name" href="'+href+'" dir="auto">'+esc(item.title || item.name)+'</a>'
          + '<small class="kx-comp-venue" title="'+esc(item.field || "")+'"><bdi dir="auto">'+venue(item.field)+'</bdi></small></td>'
          + '<td data-label="'+(games ? "Kick-off" : "Starts")+'" class="kx-col-when">'+whenTile(item.startsAt)+'</td>'
          + '<td data-label="'+(games ? "Players" : "Teams")+'" class="kx-col-fill"><span class="kx-fill'+(capacity && count >= capacity ? ' is-full' : '')+'"><span class="kx-fill-num"><b>'+count+'</b> / '+capacity+'</span>'
          + '<span class="kx-fill-bar" aria-hidden="true"><i style="inline-size:'+fill+'%"></i></span><small>'+extra+'</small></span></td>'
          + '<td data-label="Status" class="kx-col-status"><span class="kx-status" data-status="'+esc(item.status)+'">'+esc(item.status)+'</span></td>'
          + '<td data-label="Actions" class="kx-col-actions"><a class="kx-eye-btn" href="'+href+'">'+EYE+ui("View", "عرض")+'<span class="kx-sr-only"> '+esc(item.title || item.name)+'</span></a></td>';
        body.append(tr);
      }
      return wrap;
    }
    // The player's own team, from /api/teams/{id}: crest, how full the squad is, who plays where, and (for the
    // captain) the join requests waiting. Text carries data-ui-en/ar so it follows the page language.
    async function teamCard(id) {
      const response = await fetch("/api/teams/" + id, {credentials: "same-origin", cache: "no-store"});
      if (!response.ok) throw Error();
      const t = await response.json();
      const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
      const both = (tag, cls, en, ar) => { const n = el(tag, cls, en); n.dataset.uiEn = en; n.dataset.uiAr = ar; return n; };
      const POS = {Goalkeeper: "حارس مرمى", Defender: "مدافع", Midfielder: "لاعب وسط", Forward: "مهاجم"};
      const members = t.members || [], count = members.length, capacity = t.capacity || count || 1;
      const pending = (t.requests || []).filter(r => r.status === "Pending").length;
      const manage = directory + "?team=" + t.id;
      const card = el("article", "kx-team-card");
      card.setAttribute("aria-labelledby", "kxTeamName");
      // Head: crest, name, where and how they play, and the reader's place in the team.
      const head = el("header", "kx-team-head");
      const crest = el("span", "kx-team-crest"); crest.dataset.color = t.color || "";
      if (t.logo) { const img = el("img"); img.src = t.logo; img.alt = ""; img.width = 64; img.height = 64; crest.append(img); } else crest.textContent = t.initials || "";
      const titles = el("div", "kx-team-titles"), name = el("h3", null, t.name); name.id = "kxTeamName"; name.dir = "auto";
      const meta = el("p", "kx-team-meta"); [t.city, t.format, t.level].filter(Boolean).forEach((part, i) => { if (i) meta.append(" · "); const b = el("bdi", null, part); meta.append(b); });
      titles.append(name, meta);
      const role = el("span", "kx-status", t.isCaptain ? "Captain" : "Member"); role.dataset.status = role.textContent;
      head.append(crest, titles, role);
      // Squad size as a meter: 5 of 12 players.
      const fill = el("div", "kx-team-fill");
      const fillText = el("p"); fillText.append(el("strong", null, String(count)), both("span", null, " of " + capacity + " players", " من " + capacity + " لاعبين"));
      const meter = el("div", "kx-team-meter"); meter.setAttribute("role", "img");
      meter.setAttribute("aria-label", count + " / " + capacity); const bar = el("i"); bar.style.setProperty("--fill", Math.min(100, Math.round(count / capacity * 100)) + "%"); meter.append(bar);
      fill.append(fillText, meter);
      if (t.schedule) { const when = el("p", "kx-team-when"); when.append(both("span", null, "Usually plays: ", "موعد اللعب المعتاد: "), el("bdi", null, t.schedule)); fill.append(when); }
      // Squad list: initials, name, position, captain marked.
      const squad = el("section", "kx-team-squad"); squad.append(both("h4", null, "Squad", "التشكيلة"));
      const list = el("ul");
      for (const m of members) {
        const li = el("li"), mark = el("span", "kx-team-avatar", String(m.name || "").trim().split(/\s+/).slice(0, 2).map(w => Array.from(w.replace(/^ال(?=\S{2,})/, ""))[0]).join(""));
        mark.setAttribute("aria-hidden", "true");
        const body = el("div"), who = el("strong", null, m.name); who.dir = "auto";
        const pos = m.position ? both("small", null, m.position, POS[m.position] || m.position) : el("small");
        body.append(who, pos);
        li.append(mark, body);
        if (m.role === "Captain") li.append(both("span", "kx-team-captain", "Captain", "القائد"));
        list.append(li);
      }
      squad.append(list);
      // Actions: requests first when the captain has some waiting, then the full team page; the directory is secondary.
      const actions = el("div", "kx-team-actions");
      if (t.isCaptain && pending) { const a = both("a", "dash-btn", "Review " + pending + (pending === 1 ? " request" : " requests"), "مراجعة " + (pending === 1 ? "طلب واحد" : pending === 2 ? "طلبين" : pending + " طلبات")); a.href = manage; actions.append(a); }
      const open = both("a", pending && t.isCaptain ? "dash-btn secondary" : "dash-btn", "Manage team", "إدارة الفريق"); open.href = manage; actions.append(open);
      const browse = both("button", "kx-link-quiet", "Browse all teams", "تصفّح كل الفرق"); browse.type = "button";
      browse.onclick = () => { form.elements.mode.value = "discover"; form.elements.mode.dispatchEvent(new Event("change", {bubbles: true})); };
      actions.append(browse);
      card.append(head, fill, squad, actions);
      return card;
    }
    function pageButton(label, number) {
      const button = document.createElement("button");
      button.type = "button"; button.className = "dash-btn secondary"; button.textContent = label;
      button.onclick = () => load(number); pages.append(button);
    }
    async function load(page) {
      const current = ++version, mode = form.elements.mode.value;
      panel.querySelector("[data-directory]").href = isTeam ? directory : directory+"?mode="+mode;
      const params = new URLSearchParams({Page:page,Search:appliedSearch,[isTeam ? "Tab" : "Mode"]:mode});
      status.textContent = "Loading…"; rows.replaceChildren(); pages.replaceChildren();
      rows.setAttribute("aria-busy","true");
      try {
        const response = await fetch("/api/"+kind+"?"+params,{credentials:"same-origin",cache:"no-store"});
        if (!response.ok || response.redirected) throw Error();
        const data = await response.json();
        if (!panel.isConnected || current !== version) return;
        // "My team" for someone on a squad: their team card (squad, captain, requests) instead of a one-row directory.
        const heading = panel.querySelector(".competition-head h2");
        panel.classList.remove("kx-has-team-card");
        if (isTeam && heading.textContent !== listTitle) heading.textContent = listTitle;
        if (isTeam && mode === "my" && data.myTeam && !appliedSearch) {
          const card = await teamCard(data.myTeam).catch(() => null);
          if (!panel.isConnected || current !== version) return;
          if (card) { rows.replaceChildren(card); status.textContent = ""; heading.textContent = "My team"; panel.classList.add("kx-has-team-card"); return; }
        }
        if (asTable && data.items.length) rows.replaceChildren(table(data.items)); else rows.replaceChildren(...data.items.map(row));
        panel.classList.toggle("kx-comp-as-table", asTable);
        status.textContent = data.total ? data.total+" "+(data.total === 1 ? "result" : "results")+" · Page "+data.page
          : ""; // an empty view shows one message: the card below
        if (!data.total) {
          const empty = document.createElement("div");
          empty.className = "competition-empty";
          const heading = document.createElement("h3");
          heading.textContent = appliedSearch ? "Try a different search" : {
            teams:"No teams yet", games:"No games yet", tournaments:"No tournaments yet", challenges:"No challenges yet"
          }[kind];
          const hint = document.createElement("p");
          hint.textContent = appliedSearch ? "Clear your search to see the full list." : {
            teams:"Create a team or ask to join one, and it will show here.",
            games:"Join an open game and it will show here, with its date and pitch.",
            tournaments:"Enter your team in a tournament and it will show here.",
            challenges:"Select Sent or Received to review your team's challenges."
          }[kind];
          empty.append(heading,hint);
          if (appliedSearch) {
            const clear = document.createElement("button");
            clear.type = "button"; clear.className = "dash-btn secondary"; clear.textContent = "Clear search";
            clear.onclick = () => {form.elements.search.value = ""; appliedSearch = ""; form.elements.search.focus(); load(1);};
            empty.append(clear);
          }
          rows.append(empty);
        }
        KicksPager.mount(pages,{page:data.page,total:data.total,size:data.pageSize,attribute:'data-competition-page',label:kind});
        pages.onclick=event=>{const button=event.target.closest('[data-competition-page]');if(button&&!button.disabled)load(Number(button.dataset.competitionPage));};

      } catch {
        if (!panel.isConnected || current !== version) return;
        status.textContent = "This list could not be loaded."; pageButton("Retry",page);
      } finally {
        if (panel.isConnected && current === version) rows.removeAttribute("aria-busy");
      }
    }
    form.onsubmit = event => {event.preventDefault(); appliedSearch = form.elements.search.value.trim(); load(1);};
    form.elements.mode.onchange = () => {appliedSearch = form.elements.search.value.trim(); load(1);};
    load(1);
    window.KicksPanelFocus?.complete(restore);
  }
  function decorateDashboardTables() {
    getElement("dashboardView").querySelectorAll("table").forEach(table => {
      if (table.classList.contains("reservations-table")) return;
      table.classList.add("dashboard-table");
      table.closest(".table-wrap")?.classList.add("dashboard-table-wrap");
      const headings = [...table.querySelectorAll("thead th")].map(th => {
        th.scope = "col";
        return th.textContent.trim();
      });
      table.querySelectorAll("tbody tr").forEach(row => [...row.cells].forEach((cell, index) => {
        if (cell.colSpan === 1) {
          cell.dataset.label = headings[index] || "";
          if (headings[index] === "Status" && !cell.children.length) cell.innerHTML = tableBadge(cell.textContent.trim());
        }
      }));
    });
  }
  // كل مصفوفة تحدد الأعمدة المعروضة في جدول واحد.
  const columns = {
    fields: ["name", "type", "price", "rating", "today"],
    games: ["title", "schedule", "places", "price", "status"],
    tournaments: ["name", "schedule", "places", "fee", "status"],
    users: ["name", "role", "city", "status"],
    bookings: ["bookingInfo", "schedule", "price", "split", "payment", "status"],
    memberships: [...(role === "player" ? [] : ["userId"]), "gameId", "position", "schedule", "payment", "status"],
    registrations: ["tournamentId", "teamName", "schedule", "payment", "status"],
  };
  const getFieldLabel = (k) =>
    ({
      fieldId: "Field",
      userId: "Player",
      gameId: "Match",
      tournamentId: "Tournament",
      today: "Available today",
      teamName: "Team",
      ownerId: "Owner",
      amenities: "Facilities (one per line)",
      address: "Residential address",
      phone: "Phone number",
      now: "Available now",
      commission: "KICKS share (demo)",
      ownerNet: "Owner payout (demo)",
      paymentMethod: "Payment method",
      paymentStatus: "Payment status",
      durationMinutes: "Duration (minutes)",
      schedule: "Date & time",
      places: "Participation",
      payment: "Payment",
      bookingInfo: "Booking",
      split: "Revenue split",
      commissionRate: "Booking commission (%)",
      listingFee: "One-time field listing fee (JD)",
    })[k] || k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
  function getCellText(fieldName, value) {
    const relatedCollections = {
      fieldId: "fields",
      userId: "users",
      gameId: "games",
      tournamentId: "tournaments",
      ownerId: "users",
    };
    const collectionName = relatedCollections[fieldName];
    if (collectionName) {
      const record = getRecord(collectionName, value);
      return escapeHtml(record?.name || record?.title || "—");
    }
    if (typeof value === "boolean") return value ? "Yes" : "No";
    return escapeHtml(value);
  }

  function renderRowActions(collectionName, record) {
    if (collectionName === 'registrations') return record.status === 'Registered' && !store.find('tournaments',record.tournamentId)?.bracket?.started
      ? `<button class="record-delete" data-withdraw-registration="${record.id}">Withdraw & refund</button>` : '<span class="table-secondary">'+(store.find('tournaments',record.tournamentId)?.bracket?.started ? 'Draw locked' : 'History retained')+'</span>';
    if(collectionName==='tournaments' && !store.tournamentAccess(record.id).manage)return '';
    if (collectionName === "memberships") return "";
    if (role === "player" || (collectionName === "bookings" && role === "owner")) return "";
    if (collectionName === "users") {
      const toggle = record.id !== currentUserId && ["Active", "Inactive"].includes(record.status)
        ? '<button class="' + (record.status === "Active" ? 'record-delete' : 'record-edit') + '" data-account-access="' + record.id + '">' + (record.status === "Active" ? 'Deactivate' : 'Reactivate') + '</button>' : '';
      return '<button class="record-edit" data-edit="users" data-id="' + record.id + '">' + (record.status === "Pending" ? 'Review request' : 'Edit') + '</button>' + toggle;
    }
    return `${collectionName==='tournaments' && role==='admin' && !['Cancelled','Ended'].includes(record.status)?`<button class="record-delete" data-cancel-tournament="${record.id}">Cancel & refund</button>`:''}<button class="record-edit" data-edit="${collectionName}" data-id="${record.id}">${collectionName === "users" && record.status === "Pending" ? "Review request" : "Edit"}</button>
            <button class="record-delete" data-delete="${collectionName}" data-id="${record.id}">Delete</button>`;
  }
  function tableBadge(value) {
    const text = String(value || "Not recorded");
    let tone = "neutral";
    if (["Active", "Confirmed", "Joined", "Registered", "Paid (demo)", "Yes"].includes(text)) tone = "success";
    if (["Completed", "Ended"].includes(text)) tone = "complete";
    if (["Pending", "Set duration", "In progress"].includes(text)) tone = "warning";
    if (["Cancelled", "Withdrawn", "Left", "Inactive", "Archived", "Refunded (demo)"].includes(text)) tone = "muted";
    return `<span class="table-badge table-badge--${tone}">${escapeHtml(text)}</span>`;
  }
  function fieldThumbnail(field) {
    return KicksAuth.fieldImage(field).replace(/assets\/images\/(field[1-4])\.jpg$/, "assets/images/$1-home.webp");
  }
  function renderTableCell(kind, key, record) {
    const event = kind === "memberships" ? getRecord("games", record.gameId) : kind === "registrations" ? getRecord("tournaments", record.tournamentId) : record;
    if (key === "schedule") {
      if (!event?.date) return '<span class="table-secondary">Not scheduled</span>';
      const date = new Date(event.date + "T12:00:00+03:00");
      const label = Number.isNaN(date.getTime()) ? event.date : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Amman" });
      return `<strong class="table-primary">${escapeHtml(label)}</strong><small class="table-secondary">${escapeHtml(event.time || "")} · Amman${event.durationMinutes ? " · " + escapeHtml(event.durationMinutes) + " min" : ""}</small>${["games", "tournaments"].includes(kind) && !event.durationMinutes ? tableBadge("Set duration") : ""}`;
    }
    if (kind === "memberships" && key === "position") return '<span class="table-role">' + escapeHtml(record.position || "Not specified") + '</span>';
    if (kind === "memberships" && key === "userId") return '<strong class="table-primary">' + escapeHtml(getRecord("users", record.userId)?.name || "Player") + '</strong>';
    if (key === "status") return tableBadge(record.status);
    if (key === "today") return tableBadge(record.today ? "Yes" : "No");
    if (key === "role") return `<span class="table-role">${escapeHtml(record.role === "owner" ? "Field owner" : record.role)}</span>`;
    if (key === "payment") return `${tableBadge(record.paymentStatus)}<small class="table-secondary">${escapeHtml(record.paymentMethod || "No method recorded")}</small>`;
    if (key === "durationMinutes") return record.durationMinutes ? `${escapeHtml(record.durationMinutes)} <span class="table-secondary">min</span>` : tableBadge("Set duration");
    if (key === "places") return `<strong class="table-primary">${Number(record.joined ?? record.teams ?? 0)} <span class="table-secondary">/ ${Number(record.capacity)}</span></strong><small class="table-secondary">${kind === "games" ? "players" : "teams"}</small>`;
    if (key === "split") return `<strong class="table-primary">KICKS ${Number(record.commission || 0).toFixed(2)} JD</strong><small class="table-secondary">Owner ${Number(record.ownerNet || 0).toFixed(2)} JD</small>`;
    if (key === "bookingInfo") {
      const field = getRecord("fields", record.fieldId);
      const player = getRecord("users", record.userId);
      return `<div class="table-venue"><img src="${escapeHtml(fieldThumbnail(field))}" alt="" loading="lazy"><div><strong class="table-primary" dir="auto">${escapeHtml(field?.name || "Unavailable field")}</strong><small class="table-secondary">${escapeHtml(player?.name || "Player")} · #${record.id}${record.challengeId ? `<br><a href="../Challenges/challenges.html?id=${record.challengeId}">${escapeHtml(record.teamNames?.join(" vs ") || "Team challenge")}</a>` : ""}</small></div></div>`;
    }
    if (["price", "fee", "commission", "ownerNet"].includes(key)) return `<strong class="table-money">${Number(record[key] || 0).toFixed(2)} <small>JD</small></strong>`;
    if (key === "name" && kind === "users") return `<div class="table-person"><span class="table-initial" aria-hidden="true">${escapeHtml(record.name?.charAt(0) || "?")}</span><div><strong class="table-primary" dir="auto">${escapeHtml(record.name)}</strong><small class="table-secondary">${escapeHtml(record.email)}</small></div></div>`;
    if (key === "fieldId" || (kind === "fields" && key === "name")) {
      const field = key === "fieldId" ? getRecord("fields", record.fieldId) : record;
      return `<div class="table-venue"><img src="${escapeHtml(fieldThumbnail(field))}" alt="" loading="lazy"><div><strong class="table-primary" dir="auto">${escapeHtml(field?.name || "Unavailable field")}</strong><small class="table-secondary">${escapeHtml(field?.city || "")}</small></div></div>`;
    }
    if(key==='tournamentId')return `<a class="table-primary" href="../Tournaments/tournament-details.html?id=${record.tournamentId}" dir="auto">${escapeHtml(event?.name||"Tournament")}</a><small class="table-secondary">${escapeHtml(getRecord("fields",event?.fieldId)?.name||"")}</small>`;
    if (["gameId", "tournamentId"].includes(key)) return `<strong class="table-primary" dir="auto">${escapeHtml(event?.title || event?.name || "Unavailable activity")}</strong><small class="table-secondary">${escapeHtml(getRecord("fields", event?.fieldId)?.name || "")}</small>`;
    if (["games", "tournaments"].includes(kind) && ["name", "title"].includes(key)) {
      const field = getRecord("fields", record.fieldId);
      return `<div class="table-venue"><img src="${escapeHtml(fieldThumbnail(field))}" alt="" loading="lazy"><div><strong class="table-primary" dir="auto">${kind==='tournaments'?`<a href="../Tournaments/tournament-details.html?id=${record.id}">${escapeHtml(record[key])}</a>`:escapeHtml(record[key])}</strong><small class="table-secondary">${escapeHtml(field?.name || "Unavailable field")}</small></div></div>`;
    }
    if (["name", "title", "teamName"].includes(key)) return `<strong class="table-primary" dir="auto">${escapeHtml(record[key])}</strong>`;
    return getCellText(key, record[key]) || '<span class="table-secondary">—</span>';
  }

  function renderTableRows(collectionName, records) {
    return records
      .map((record) => {
        const cells = columns[collectionName].map((fieldName) =>
          renderTableCell(collectionName, fieldName, record),
        );
        const searchText = (
          Object.values(record).join(" ") +
          " " +
          cells.join(" ").replace(/<[^>]*>/g, " ")
        ).toLowerCase();
        return `
        <tr data-search="${escapeHtml(searchText)}">
          ${cells.map((text) => "<td>" + text + "</td>").join("")}
          ${role !== "player" ? `<td><div class="row-actions">${collectionName==='tournaments'?`<a class="dash-btn" href="../Tournaments/tournament-details.html?id=${record.id}">Details & bracket</a>`:''}${renderRowActions(collectionName, record)}</div></td>` : ""}
        </tr>`;
      })
      .join("");
  }

  function filterTableRows(searchText) {
    let visibleCount = 0;
    for(const table of document.querySelectorAll('#dashboardView table')){
      if(window.KicksTablePagination){visibleCount+=KicksTablePagination.filter(table,searchText);}
      else for(const row of table.querySelectorAll('tr[data-search]')){row.hidden=!row.dataset.search.includes(searchText.toLowerCase());if(!row.hidden)visibleCount++;}
    }
    getElement("emptySearch").hidden = visibleCount > 0;
    const count = getElement("tableResults");
    if (count) count.textContent = `${visibleCount} record${visibleCount === 1 ? "" : "s"} shown`;
    return visibleCount;
  }

  function renderFeedback() {
    if (role !== "admin") return;
    const feedback = store.list("feedback").reverse();
    let rows = "";
    for (const item of feedback) {
      rows += `<tr><td>${escapeHtml(item.name)}</td><td><a href="mailto:${escapeHtml(item.email)}">${escapeHtml(item.email)}</a></td><td>${item.rating} / 5</td><td style="min-width:240px;white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(item.message)}</td><td>${escapeHtml(item.createdAt.slice(0,10))}</td></tr>`;
    }
    getElement("dashboardView").innerHTML = `<div class="view-heading"><div><h2>Community feedback</h2><p>${feedback.length} responses saved on this browser. Email delivery is separate.</p></div></div><section class="dash-panel"><div class="table-wrap"><table class="records-table"><thead><tr><th>Name</th><th>Email</th><th>Rating</th><th>Message</th><th>Date</th></tr></thead><tbody>${rows || '<tr><td colspan="5">No feedback yet.</td></tr>'}</tbody></table></div></section>`;
  }
  async function renderRevenue(page=1,review=false) {
    if(role!=="admin")return;
    const target=getElement('dashboardView'),restore=window.KicksPanelFocus?.capture(target);target.innerHTML='<section class="dash-panel"><p>Loading payments…</p></section>';
    try{const r=await fetch('/payments/history?'+new URLSearchParams({page,review}),{credentials:'same-origin',cache:'no-store'});if(!r.ok||r.redirected)throw Error('Administrator access is required.');const html=await r.text();if(view==='revenue'){target.innerHTML=html;window.KicksPanelFocus?.complete(restore);}}catch(e){if(view==='revenue'){target.textContent=e.message;window.KicksPanelFocus?.complete(restore);}}
  }
  document.addEventListener('click',e=>{const b=e.target.closest('[data-payment-page]');if(b&&view==='revenue')renderRevenue(Number(b.dataset.paymentPage),b.dataset.review.toLowerCase()==='true');});
  // Refund a payment that needs review. Capture phase, so the click does not also open the row details.
  document.addEventListener('click',e=>{const b=e.target.closest('[data-payment-refund]');if(!b||view!=='revenue')return;e.preventDefault();e.stopPropagation();
   const ar=document.documentElement.lang.startsWith('ar'),amount=escapeHtml(b.dataset.amount),payer=escapeHtml(b.dataset.payer||'');document.getElementById('sqlPaymentRefund')?.remove();
   const d=document.createElement('dialog');d.id='sqlPaymentRefund';d.setAttribute('aria-labelledby','sqlPaymentRefundTitle');
   d.innerHTML='<h2 id="sqlPaymentRefundTitle">'+(ar?'استرجاع هذه الدفعة؟':'Refund this payment?')+'</h2><p>'+(b.dataset.method==='jopacc'?(ar?'سيُسجّل استرجاع مبلغ '+amount+' دينار إلى '+payer+'. بيئة JoPACC التجريبية لا تحوّل أموالًا، فلن يُرسل أي مبلغ. لا يمكن التراجع عن هذه الخطوة.':'A refund of '+amount+' JOD to '+payer+' will be recorded. The JoPACC sandbox moves no money, so nothing is sent. This cannot be undone.'):(ar?'سيرجع مبلغ '+amount+' دينار إلى '+payer+' عبر Stripe في وضع الاختبار. لا يمكن التراجع عن هذه الخطوة.':amount+' JOD goes back to '+payer+' through Stripe in test mode. This cannot be undone.'))+'</p><p class="editor-error" role="alert"></p><div class="editor-actions"><button type="button" class="dash-btn secondary" data-close>'+(ar?'إلغاء':'Cancel')+'</button><button type="button" class="dash-btn" data-confirm>'+(ar?'استرجاع':'Refund')+'</button></div>';
   document.body.append(d);d.addEventListener('close',()=>d.remove());d.querySelector('[data-close]').onclick=()=>d.close();
   const ok=d.querySelector('[data-confirm]');ok.onclick=async()=>{ok.disabled=true;try{const form=new FormData();form.set('__RequestVerificationToken',JSON.parse(document.getElementById('kicks-auth-state').textContent).token);
    const r=await fetch('/payments/'+b.dataset.paymentRefund+'/refund',{method:'POST',body:form,credentials:'same-origin',headers:{Accept:'application/json'}});const data=await r.json().catch(()=>({}));
    if(!r.ok)throw Error(data.message||(ar?'تعذّر الاسترجاع. حاول مرة أخرى.':'The refund did not go through. Try again.'));d.close();window.KicksAuth?.notify?.(ar?'تم استرجاع الدفعة.':(data.message||'Refund issued.'));renderRevenue(1,false);
   }catch(error){d.querySelector('[role=alert]').textContent=error.message;ok.disabled=false;}};d.showModal();},true);
  function renderTable(collectionName) {
    const records = getVisibleRecords(collectionName);
    if (["player", "owner"].includes(role) && collectionName === "bookings") {
      renderBookingsHistory(records);
      return;
    }
    const ownerCanAdd =
      role === "owner" &&
      ["fields", "games"].includes(collectionName);
    const canAdd =
      (role === "admin" && !["users", "memberships", "registrations"].includes(collectionName)) || ownerCanAdd;
    const singularNames = {
      fields: "field",
      games: "game",
      tournaments: "tournament",
    };
    let addButton = "";
    if (canAdd) {
      const buttonLabel =
        "Add " + (singularNames[collectionName] || "record") + " +";
      addButton = createButton(
        buttonLabel,
        'data-add="' + collectionName + '"',
      );
    }
    const tableColumns = columns[collectionName];
    const headings = tableColumns
      .map((fieldName) => "<th>" + (fieldName === "price" ? collectionName === "fields" ? "Price / hour" : collectionName === "games" ? "Player fee" : "Amount" : fieldName === "fee" ? "Team fee" : getFieldLabel(fieldName)) + "</th>")
      .join("");
    const heading = role === "player" ? collectionName === "memberships" ? "Your match history" : "Your team entries" : "Manage " + labels[collectionName].toLowerCase();
    getElement("dashboardView").innerHTML = `
      <div class="view-heading">
        <div><h2>${heading}</h2><p>${records.length} records${role === "player" ? " · Current and past participation" : ""}${["games", "tournaments"].includes(collectionName) ? " · Set a duration to publish older activities. Ended activities stay here as history." : ""}</p></div>
        ${addButton}
      </div>
      <section class="dash-panel dashboard-records-panel">
        <div class="table-tools"><label for="tableSearch"><span>Search ${labels[collectionName].toLowerCase()}</span><input id="tableSearch" type="search" placeholder="Search by name, date or status"></label><span id="tableResults" class="table-results" role="status">${records.length} record${records.length === 1 ? "" : "s"}</span></div>
        <div class="table-wrap"><table class="records-table" aria-label="${labels[collectionName]}">
          <thead><tr>${headings}${role !== "player" ? "<th>Actions</th>" : ""}</tr></thead>
          <tbody>${renderTableRows(collectionName, records)}</tbody>
        </table></div>
        <p id="emptySearch" class="empty-dashboard" ${records.length ? "hidden" : ""}>No records found.</p>
      </section>`;
    getElement("tableSearch").addEventListener("input", (event) =>
      filterTableRows(event.target.value),
    );
  }
  function renderBookingsHistory(records) {
    const ownerView = role === "owner";
    const statusStyles = { Confirmed: "confirmed", Pending: "pending", Completed: "completed", Cancelled: "cancelled" };
    const rows = records.map((booking) => {
      const field = getRecord("fields", booking.fieldId);
      const fieldName = field?.name || "Unavailable field";
      const date = new Date(booking.date + "T12:00:00");
      const dateLabel = Number.isNaN(date.getTime()) ? booking.date : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      const payment = booking.paymentStatus || "Not recorded";
      const paymentStyle = payment === "Paid (demo)" ? "paid" : payment === "Refunded (demo)" ? "refunded" : "unrecorded";
      const playerName = ownerView ? getRecord("users", booking.userId)?.name || "Player" : "";
      const search = Object.values(booking).join(" ") + " " + fieldName + " " + dateLabel + " " + playerName;
      return `<tr data-search="${escapeHtml(search.toLowerCase())}">
        <td data-label="Field"><div class="reservation-field"><img src="${escapeHtml(fieldThumbnail(field))}" alt="" loading="lazy"><div><strong dir="auto">${escapeHtml(fieldName)}</strong><small>Booking #${escapeHtml(String(booking.id))}${ownerView ? " · " + escapeHtml(playerName) : ""}</small>${booking.challengeId ? `<small><a href="../Challenges/challenges.html?id=${booking.challengeId}">${escapeHtml(booking.teamNames?.join(" vs ") || "Team match")}</a></small>` : ""}</div></div></td>
        <td data-label="Date & time"><div class="reservation-schedule"><strong>${escapeHtml(dateLabel)}</strong><small>${escapeHtml(booking.time)} <span>· 1 hour</span></small></div></td>
        <td data-label="Amount"><strong class="reservation-price">${Number(booking.price || 0).toFixed(2)} <small>JD total</small></strong>${booking.splitPayment?`<small>${ownerView?'Two captain payments':('Your half: '+Number(booking.shares?.find(s=>s.userId===currentUserId)?.amount||0).toFixed(2)+' JD')}</small>`:''}</td>
        <td data-label="Payment"><div class="reservation-payment"><span class="payment-label payment-label--${paymentStyle}">${escapeHtml(payment)}</span><small>${escapeHtml(booking.splitPayment ? 'Split between both captains' : booking.challengeId ? "Booked by " + (getRecord("users", booking.userId)?.name || "Posting captain") : booking.paymentMethod || "No method recorded")}</small>${booking.splitPayment?`<small>${booking.shares.filter(s=>s.paid).length}/2 halves received${booking.status==='Pending'?' · Not confirmed yet':''}</small>`:''}</div></td>
        <td data-label="Status"><span class="reservation-status reservation-status--${statusStyles[booking.status] || "pending"}">${escapeHtml(booking.status || "Unknown")}</span></td>
      </tr>`;
    }).join("");
    getElement("dashboardView").innerHTML = `<section class="dash-panel reservations-panel" aria-label="Your bookings">
      <div class="reservations-heading"><div><h2>${ownerView ? "Your field bookings" : "Your reservations"}</h2><p>Keep track of current bookings and completed booking history.</p></div>${ownerView ? "" : '<a class="dash-btn" href="../Fields/fields.html">Book a field</a>'}</div>
      <div class="reservations-tools"><label class="reservation-search" for="tableSearch"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><span class="visually-hidden">Search your bookings</span><input id="tableSearch" type="search" placeholder="Search by field, date or status"></label><span id="bookingResults" class="reservation-count">${records.length} booking${records.length === 1 ? "" : "s"}</span></div>
      <div class="table-wrap reservations-table-wrap"><table class="reservations-table" aria-label="Booking history"><thead><tr><th scope="col">Field</th><th scope="col">Date & time</th><th scope="col">Amount</th><th scope="col">Payment</th><th scope="col">Status</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div id="emptySearch" class="reservations-empty" ${records.length ? "hidden" : ""}><h3>No bookings to show</h3><p>${records.length ? "Try a different field name, date or status." : "Your next game starts with the right pitch. Book a field to see it here."}</p></div>
    </section>`;
    getElement("tableSearch").addEventListener("input", (event) => {
      const count = filterTableRows(event.target.value);
      getElement("bookingResults").textContent = `${count} of ${records.length} booking${records.length === 1 ? "" : "s"}`;
    });
  }
  const select = (...options) => ({ type: "select", options });
  // وصف حقول النماذج: الاسم، نوع الإدخال، وخيارات القائمة.
  const schemas = {
    fields: {
      name: "text",
      city: select(
        "Amman",
        "Irbid",
        "Zarqa",
        "Ajloun",
        "Jerash",
        "Mafraq",
        "Balqa",
        "Madaba",
        "Karak",
        "Tafilah",
        "Ma'an",
        "Aqaba",
      ),
      area: "text",
      description: "textarea",
      amenities: "textarea",
      type: select("5v5", "6v6", "7v7"),
      price: "number",
      rating: "number",
      image: select(1, 2, 3, 4),
      ownerId: {
        ref: "users",
        filter: (x) => ["owner", "admin"].includes(x.role),
      },
      now: "checkbox",
      today: "checkbox",
    },
    games: {
      title: "text",
      fieldId: { ref: "fields" },
      date: "date",
      time: "time",
      durationMinutes: "number",
      joined: "number",
      capacity: "number",
      price: "number",
      level: select("All levels", "Intermediate", "Competitive"),
    },
    tournaments: {
      name: "text",
      fieldId: { ref: "fields" },
      date: "date",
      time: "time",
      durationMinutes: "number",
      fee: "number",
      teams: "number",
      capacity: "number",
      prize: "text",
      system: select("Group stage + knockout", "Single elimination"),
      level: select("All levels", "Intermediate", "Competitive"),
    },
    users: {
      name: "text",
      email: "email",
      role: select("player", "owner", "admin"),
      city: "text",
      status: select("Pending", "Active", "Rejected", "Inactive"),
    },
    bookings: {
      userId: { ref: "users", filter: (x) => x.role === "player" },
      fieldId: { ref: "fields" },
      date: "date",
      time: "time",
      price: "number",
      status: select("Pending", "Confirmed", "Completed", "Cancelled"),
    },
    memberships: {
      userId: { ref: "users", filter: (x) => x.role === "player" },
      gameId: { ref: "games" },
      position: select("Goalkeeper", "Defender", "Midfielder", "Forward"),
      status: select("Joined", "Left"),
    },
    registrations: {
      userId: { ref: "users", filter: (x) => x.role === "player" },
      tournamentId: { ref: "tournaments" },
      teamName: "text",
      captain: "text",
      email: "email",
      status: select("Registered", "Withdrawn"),
    },
  };
  function shouldShowField(fieldName) {
    if (['joined','teams'].includes(fieldName)) return false;
    if (role === "owner" && ["ownerId", "rating"].includes(fieldName))
      return false;
    if (role === "player" && ["userId", "status", "price"].includes(fieldName))
      return false;
    return true;
  }

  // القوائم المرتبطة تعرض الأسماء، لكنها تحفظ أرقام السجلات.
  function getFieldOptions(definition) {
    if (!definition.ref) return definition.options;
    let records = store.list(definition.ref);
    if (definition.ref === "fields" && editing?.old?.fieldId) {
      const previousField = store.find("fields", editing.old.fieldId);
      if (previousField && !records.some(field => field.id === previousField.id)) records.push({ ...previousField, name: previousField.name + " (archived)" });
    }
    if (role === "player" && ["games", "tournaments"].includes(definition.ref)) {
      records = store.publicActivities(definition.ref).filter(record => Date.parse(record.date + "T" + record.time + ":00+03:00") > Date.now());
    }
    if (definition.filter) records = records.filter(definition.filter);
    if (role === "owner") {
      if (definition.ref === "fields") {
        records = records.filter((record) => record.ownerId === currentUserId);
      } else if (["games", "tournaments"].includes(definition.ref)) {
        const fieldIds = getOwnedFieldIds();
        records = records.filter((record) => fieldIds.includes(record.fieldId));
      }
    }
    return records.map((record) => [record.id, record.name || record.title]);
  }

  function renderSelectInput(fieldName, options, value, disabled) {
    const optionHtml = options
      .map((option) => {
        let optionValue = option;
        let optionLabel = option;
        if (Array.isArray(option)) {
          optionValue = option[0];
          optionLabel = option[1];
        }
        const selected =
          String(optionValue) === String(value) ? "selected" : "";
        return `<option value="${escapeHtml(optionValue)}" ${selected}>${escapeHtml(optionLabel)}</option>`;
      })
      .join("");
    return `<select id="edit-${fieldName}" name="${fieldName}" ${disabled ? "disabled" : ""} required>${optionHtml}</select>`;
  }

  function renderInput(fieldName, inputType, value) {
    if (inputType === "textarea")
      return `<textarea id="edit-${fieldName}" name="${fieldName}" rows="4" maxlength="2000" required>${escapeHtml(value)}</textarea>`;
    if (inputType === "checkbox") {
      return `<input id="edit-${fieldName}" name="${fieldName}" type="checkbox" ${value ? "checked" : ""}>`;
    }
    let numberRules = "";
    if (inputType === "number") {
      numberRules = 'min="0" step="1"';
      if (fieldName === "rating") numberRules = 'min="0" max="5" step="0.1"';
      if (fieldName === "durationMinutes") numberRules = 'min="1" step="1"';
    }
    return `<input id="edit-${fieldName}" name="${fieldName}" type="${inputType}" value="${escapeHtml(value)}" ${editing?.kind === "users" && fieldName === "city" ? "" : "required"} maxlength="160" ${numberRules}>`;
  }

  // نفس نافذة الإدخال تستخدم للإضافة والتعديل.
  function openEditor(kind, id, defaults = {}) {
    if(kind==='tournaments'&&!id&&role!=='admin'){showToast('Only an administrator can create a tournament.');return;}
    if(kind==='registrations' && !id){location.assign(KicksAuth.url('Pages/Tournaments/tournaments.html'));return;}

    const old = id ? getRecord(kind, id) : {};
    editing = { kind, old, defaults };
    const initialValues = {
      capacity: kind === "tournaments" ? 8 : 10,
      joined: 0,
      teams: 0,
      rating: 0,
      image: 1,
      price: 0,
      fee: 0,
    };
    const fieldsHtml = [];
    for (const [fieldName, fieldDefinition] of Object.entries(schemas[kind])) {
      if (!shouldShowField(fieldName)) continue;
      let definition = fieldDefinition;
      if (typeof definition === "string") definition = { type: definition };
      const value =
        old[fieldName] ?? defaults[fieldName] ?? initialValues[fieldName] ?? "";
      const options = getFieldOptions(definition);
      const disabled =
        kind === "users" && fieldName === "role" && id === currentUserId;
      let inputHtml;
      if (options) {
        inputHtml = renderSelectInput(fieldName, options, value, disabled);
      } else {
        inputHtml = renderInput(fieldName, definition.type, value);
      }
      fieldsHtml.push(`
        <div class="form-field">
          <label for="edit-${fieldName}">${getFieldLabel(fieldName)}</label>
          ${inputHtml}${fieldName === "durationMinutes" ? '<small>The activity ends and leaves public listings after this many minutes from kickoff (Amman time).</small>' : ""}
        </div>`);
    }
    getElement("editorTitle").textContent =
      (id ? "Edit " : "Add ") + labels[kind];
    getElement("editorError").textContent = "";
    getElement("editorFields").innerHTML =
      '<div class="form-grid">' + fieldsHtml.join("") + "</div>";
    if (kind === "users" && role === "admin") {
      const proof = old.ownershipProof;
      getElement("editorFields").insertAdjacentHTML("beforeend", '<section class="account-review"><h3>Registration review</h3><p>Requested role: ' + escapeHtml(old.requestedRole || old.role) + '</p><p>Choose the assigned role above. Set status to Active to approve, or Rejected to decline.</p>' + (KicksAuth.validOwnershipProof(proof) ? '<a class="dash-btn secondary" href="' + escapeHtml(proof.data) + '" download="' + escapeHtml(proof.name) + '">Download ownership proof: ' + escapeHtml(proof.name) + '</a>' : '<p>No ownership document submitted.</p>') + '</section>');
    }
    if (["games", "tournaments"].includes(kind)) {
      getElement("editorFields").insertAdjacentHTML("beforeend", '<p id="activityEndPreview" class="activity-end-preview" role="status"></p>');
      const updateEndPreview = () => {
        const record = { date: getElement("edit-date").value, time: getElement("edit-time").value, durationMinutes: Number(getElement("edit-durationMinutes").value) };
        const end = store.endsAt(kind, record);
        getElement("activityEndPreview").textContent = Number.isFinite(end) ? "Ends " + new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Amman" }).format(new Date(end)) + " · Amman. It will then disappear from public listings." : "Set the start date, kickoff and duration to calculate the end time.";
      };
      ["date", "time", "durationMinutes"].forEach(key => getElement("edit-" + key).addEventListener("input", updateEndPreview));
      updateEndPreview();
    }
    if (kind === "fields") {
      getElement("editorFields").insertAdjacentHTML("beforeend", '<div class="field-location-editor"><strong>Location from your area</strong><p>Choose the city and enter the area above. Nearby results use an approximate area location automatically — no coordinates needed. Place data: <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p><p id="fieldLocationStatus" role="status"></p></div>');
      const updatePlacePreview = () => {
        const place = window.KicksPlaces?.resolve({city:getElement("edit-city").value,area:getElement("edit-area").value});
        getElement("fieldLocationStatus").textContent = place ? (place.precision === "area" ? "Area found: " : "Area not identified; using city estimate: ") + place.label : "This location is not recognized yet. The field can still be saved and found by city.";
      };
      getElement("edit-city").addEventListener("change", updatePlacePreview);
      getElement("edit-area").addEventListener("input", updatePlacePreview);
      updatePlacePreview();
      editing.photo = old.photo || "";
      editing.readingPhoto = false;
      getElement("editorFields").insertAdjacentHTML(
        "beforeend",
        '<div class="field-photo-editor"><label for="fieldPhotoUpload">Upload your field photo</label><input id="fieldPhotoUpload" type="file" accept="image/jpeg,image/png,image/webp"><small>Optional · JPG, PNG or WebP · up to 5 MB. Your existing image stays until you save.</small><img id="fieldPhotoPreview" alt="Field photo preview"></div>',
      );
      getElement("fieldPhotoPreview").src = KicksAuth.fieldImage({
        ...old,
        image: old.image || 1,
      });
      getElement("fieldPhotoUpload").addEventListener(
        "change",
        async (event) => {
          const file = event.target.files[0];
          if (!file) return;
          const draft = editing;
          const error = getElement("editorError");
          error.textContent = "";
          if (
            !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
            file.size > 5 * 1024 * 1024
          ) {
            error.textContent = "Choose a JPG, PNG or WebP image under 5 MB.";
            event.target.value = "";
            return;
          }
          draft.readingPhoto = true;
          try {
            const dataUrl = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            });
            const image = new Image();
            image.src = dataUrl;
            await image.decode();
            // Keep browser storage small while preserving the photo's proportions.
            const scale = Math.min(
              1,
              1200 / Math.max(image.width, image.height),
            );
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(image.width * scale));
            canvas.height = Math.max(1, Math.round(image.height * scale));
            const context = canvas.getContext("2d");
            context.fillStyle = "#fff";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const photo = canvas.toDataURL("image/jpeg", 0.8);
            if (photo.length > 800000)
              throw Error("Choose a smaller photo to fit browser storage.");
            if (editing === draft) {
              draft.photo = photo;
              getElement("fieldPhotoPreview").src = photo;
            }
          } catch (problem) {
            if (editing === draft)
              error.textContent =
                problem.message || "This image could not be opened.";
          } finally {
            draft.readingPhoto = false;
          }
        },
      );
    }
    KicksDialogs.open(getElement("editorDialog"));
  }
  function validate(kind, r) {
    if (
      kind === "users" &&
      r.id === currentUserId &&
      (r.role !== role || r.status !== "Active")
    )
      throw Error(
        "You cannot disable or change the role of your signed-in account.",
      );
    if (
      kind === "users" &&
      r.role !== "admin" &&
      store
        .list("users")
        .filter((user) => user.role === "admin" && user.status === "Active")
        .length === 1 &&
      getRecord("users", r.id)?.role === "admin"
    )
      throw Error("Keep at least one active administrator.");
    if (
      kind === "users" &&
      r.role !== "owner" &&
      store.list("fields").some((x) => x.ownerId === r.id)
    )
      throw Error("Reassign this owner's fields before changing their role.");
    for (const [k, def] of Object.entries(schemas[kind])) {
      if (typeof r[k] === "string") {
        r[k] = r[k].trim();
        if (!r[k] && !(kind === "users" && k === "city"))
          throw Error("Please complete " + getFieldLabel(k) + ".");
      }
      if (def.ref && !getRecord(def.ref, r[k]))
        throw Error("Choose an existing " + getFieldLabel(k) + ".");
    }
    if (kind === "fields" && r.now) r.today = true;
    if (["games", "tournaments"].includes(kind)) {
      if (!(store.endsAt(kind, r) > Date.parse(r.date + "T" + r.time + ":00+03:00")))
        throw Error("Enter the activity duration in minutes so its end time can be calculated.");
      const count = kind === "games" ? "joined" : "teams";
      r[count] = store.list(kind === 'games' ? 'memberships' : 'registrations').filter(x => x[kind === 'games' ? 'gameId' : 'tournamentId'] === r.id && x.status === (kind === 'games' ? 'Joined' : 'Registered')).length;
      if (r.capacity < 2 || r[count] > r.capacity)
        throw Error(
          "Capacity must be at least 2 and cannot be less than the current entries.",
        );
      if (kind === "tournaments" && (!Number.isInteger(r.capacity) || r.capacity > 64))
        throw Error("Set a whole-number tournament capacity from 2 to 64 teams.");
      const linked = kind === "games" ? "memberships" : "registrations";
      const fk = kind === "games" ? "gameId" : "tournamentId";
      const active = kind === "games" ? "Joined" : "Registered";
      if (
        r[count] <
        store.list(linked).filter((x) => x[fk] === r.id && x.status === active)
          .length
      )
        throw Error("Count cannot be lower than active entries.");
    }
    if (
      kind === "users" &&
      store
        .list("users")
        .some(
          (x) =>
            x.id !== r.id && typeof x.email === "string" && x.email.toLowerCase() === r.email.toLowerCase(),
        )
    )
      throw Error("That email is already used by a account.");
    if (
      kind === "bookings" &&
      ["Pending", "Confirmed"].includes(r.status) &&
      store
        .list(kind)
        .some(
          (x) =>
            x.id !== r.id &&
            x.fieldId === r.fieldId &&
            x.date === r.date &&
            x.time === r.time &&
            ["Pending", "Confirmed"].includes(x.status),
        )
    )
      throw Error("This field already has a booking at this date and time.");
  }
  // نتحقق أولاً؛ المتجر يحفظ السجل وعدّاد المشاركين معاً.
  async function saveRecord(kind, r, old = {}, payment = null) {
    const signedIn = KicksAuth.requireRole(role);
    if (!signedIn || signedIn.id !== currentUserId) throw Error("Please sign in again.");
    validate(kind, r);
    if (role === "player" && ["Cancelled", "Left", "Withdrawn"].includes(r.status)) throw Error("Player cancellations are disabled. Contact the organiser.");
    if (role === "player" && kind === "bookings" && !r.id)
      return (await store.book(currentUserId, r.fieldId, r.date, r.time, payment));
    if (role === "player" && kind === "memberships" && r.status === "Joined")
      return (await store.join(currentUserId, "games", r.gameId, { payment, position: r.position }));
    if (
      role === "player" &&
      kind === "registrations" &&
      r.status === "Registered" &&
      old.status !== "Registered"
    )
      return (await store.join(currentUserId, "tournaments", r.tournamentId, { ...r, payment }));
    if (role === "player") {
      const event =
        kind === "memberships"
          ? getRecord("games", r.gameId)
          : kind === "registrations"
            ? getRecord("tournaments", r.tournamentId)
            : null;
      if (
        event &&
        ["Joined", "Registered"].includes(r.status) &&
        new Date(event.date + "T" + event.time + ":00+03:00") <= new Date()
      )
        throw Error("This event has already started.");
      if (
        kind === "bookings" &&
        ["Pending", "Confirmed"].includes(r.status) &&
        new Date(r.date + "T" + r.time + ":00+03:00") <= new Date()
      )
        throw Error("Choose a future date and time.");
    }
    return (await store.save(kind, r, payment, old.id ? old : undefined));
  }
  getElement("editorForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try {
      if (editing.readingPhoto)
        throw Error("Wait for the photo to finish loading.");
      const { kind, old, defaults } = editing,
        r = { ...old, ...defaults };
      for (const [k, def] of Object.entries(schemas[kind])) {
        const input = getElement("editorForm").elements[k];
        if (!input) continue;
        const type = typeof def === "string" ? def : def.type;
        r[k] =
          type === "checkbox"
            ? input.checked
            : type === "number" || def.ref || k === "image"
              ? Number(input.value)
              : input.value;
      }
      if (role === "owner" && kind === "fields") {
        r.ownerId = currentUserId;
        r.rating = old.rating || 0;
      }
      if (role === "player") {
        r.userId = currentUserId;
        if (kind === "bookings") {
          r.price = getRecord("fields", r.fieldId).price;
          r.status = "Confirmed";
        }
        if (kind === "registrations") r.status = "Registered";
      }
      if (kind === "fields") {
        r.photo = editing.photo || "";
        if (r.city !== old.city || r.area !== old.area) {
          r.latitude = null; r.longitude = null;
        }

      }
      if (kind === "users" && role === "admin") {
        if (r.status === "Active" && r.role === "owner" && !KicksAuth.validOwnershipProof(r.ownershipProof) && old.requestedRole) throw Error("An ownership document is required before approving a field owner.");
        if (["Active", "Rejected"].includes(r.status) && old.status === "Pending") { r.reviewedAt = new Date().toISOString(); r.reviewedBy = currentUserId; }
      }
      validate(kind, r);
      let payment = null;
      if (kind === "fields" && !r.id && getRecord("users", r.ownerId)?.role === "owner") {
        payment = await KicksCheckout.open(Number(store.settings().listingFee), "Publish " + r.name + " · One-time listing fee");
        if (!payment) return;
      }
      if (role === "player" && ((!r.id && kind === "bookings") || (kind === "memberships" && r.status === "Joined" && old.status !== "Joined") || (kind === "registrations" && r.status === "Registered" && old.status !== "Registered"))) {
        const amount = kind === "bookings" ? getRecord("fields", r.fieldId).price : kind === "memberships" ? getRecord("games", r.gameId).price : getRecord("tournaments", r.tournamentId).fee;
        payment = await KicksCheckout.open(Number(amount), "Confirm your " + labels[kind]);
        if (!payment) return;
      }
      (await saveRecord(kind, r, old, payment));
      getElement("editorDialog").close();
      renderDashboard();
      showToast("Changes saved.");
    } catch (err) {
      getElement("editorError").textContent = err.message;
    }
  });
  function confirmAction(title, text, action) {
    getElement("confirmAction").textContent = "Confirm";
    getElement("confirmTitle").textContent = title;
    getElement("confirmText").textContent = text;
    getElement("confirmError").textContent = "";
    confirmTask = action;
    KicksDialogs.open(getElement("confirmDialog"));
  }
  getElement("confirmAction").addEventListener("click", async () => {
    try {
      (await confirmTask());
      getElement("confirmDialog").close();
      renderDashboard();
      showToast("Changes saved.");
    } catch (err) {
      getElement("confirmError").textContent = err.message;
    }
  });
  // الأزرار تحمل data-* لتحديد العملية والسجل المطلوب.
  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.close) getElement(b.dataset.close).close();
    if (b.dataset.add) openEditor(b.dataset.add);
    if (b.dataset.edit) openEditor(b.dataset.edit, Number(b.dataset.id));
    if (b.dataset.cancelTournament || b.dataset.withdrawRegistration) {
      if (!KicksAuth.requireRole('admin')) return;
      const kind = b.dataset.cancelTournament ? 'tournaments' : 'registrations';
      const old = store.find(kind,Number(b.dataset.cancelTournament || b.dataset.withdrawRegistration));
      if (!old) return;
      confirmAction(kind === 'tournaments' ? 'Cancel tournament & refund all teams?' : 'Withdraw team & refund?',
        kind === 'tournaments' ? 'Registration will close, all active team entries will be withdrawn and their demo payments refunded. The draw and financial history will be kept. This cannot be undone.' : 'This team will leave the tournament and its demo payment will be refunded. The entry and receipt will be kept.',
        () => store.save(kind,{...old,status:kind === 'tournaments' ? 'Cancelled' : 'Withdrawn'},null,old));
      getElement('confirmAction').textContent = 'Confirm & refund';
    }
    if (b.dataset.accountAccess) {
      if (!KicksAuth.requireRole("admin")) return;
      const user = store.find("users", Number(b.dataset.accountAccess));
      if (!user) return;
      const activate = user.status === "Inactive";
      confirmAction(activate ? "Reactivate account?" : "Deactivate account?",
        activate ? user.name + " will be able to log in again." : user.name + " will no longer be able to log in. Their account and records will be kept.",
        async () => (await KicksAuth.setAccountActive(user.id, activate)));
      getElement("confirmAction").textContent = activate ? "Reactivate" : "Deactivate";
    }
    if (b.dataset.delete) {
      if (b.dataset.delete === "users") return;
      const kind = b.dataset.delete,
        id = Number(b.dataset.id);
      confirmAction(
        "Delete this record?",
        "Unlinked records are permanently removed. Records with payment, participation or historical references must be retained.",
        async () => {
          (await store.remove(kind, id));
        },
      );
    }
  });
  function renderProfileOrSettings() {
    const settings = view === "settings";
    const data = settings ? store.settings() : getCurrentUser();
    if (!settings && !profileEditing) {
      const avatar = data.avatar || KicksAvatar.url(data.name);
      const roleName = role === "owner" ? "Field owner" : role === "admin" ? "Administrator" : "Player";
      if (window.KicksOwnerProfile) {
        getElement("dashboardView").innerHTML = window.KicksOwnerProfile.render(data, avatar, roleName);
        window.KicksOwnerProfile.bind();
        return;
      }
      const details = [
        ["Full name", data.name],
        ["Email address", data.email],
        ["Phone number", data.phone],
        ["City", data.city],
        ["Address", data.address],
      ];
      getElement("dashboardView").innerHTML = `
        <section class="dash-panel profile-view">
          <div class="profile-view-heading">
            <img src="${escapeHtml(avatar)}" alt="${escapeHtml(data.name)}'s profile picture" class="profile-view-avatar">
            <div><span class="profile-role">${escapeHtml(roleName)} account</span><h2>Your profile</h2><p>Your account information</p></div>
          </div>
          <div class="profile-details-grid">
            ${details.map(([label, value]) => `<div class="profile-detail"><span>${label}</span><strong>${escapeHtml(value || "Not added yet")}</strong></div>`).join("")}
          </div>
          <div class="profile-view-actions"><p>Your information is private to your account.</p><span>Contact the administrator to update account details.</span></div>
        </section>`;
      getElement("editProfile")?.addEventListener("click", () => {
        profileEditing = true;
        renderProfileOrSettings();
      });
      return;
    }
    const keys = settings
      ? ["title", "description", "contact", "city", "commissionRate", "listingFee"]
      : ["name", "email", "phone", "city", "address"];
    const avatar = data.avatar || KicksAvatar.url(data.name);
    const photoEditor = settings
      ? ""
      : `<div class="profile-avatar-editor"><img id="profilePhoto" src="${escapeHtml(avatar)}" alt="Your profile picture"><div><label for="avatarUpload">Profile picture</label><input id="avatarUpload" type="file" accept="image/png,image/jpeg,image/webp"><small>JPG, PNG or WebP · up to 200 KB</small></div></div>`;
    getElement("dashboardView").innerHTML = `
      <section class="dash-panel"><h2>${settings ? "Site settings" : "Edit your profile"}</h2>
      <p>${settings ? "Update public site details, booking commission and field listing fees." : "Update the name and picture shown on your account."}</p>
      <form id="personalForm" class="profile-form">${photoEditor}<div class="form-grid">
      ${keys.map((key) => `<div class="form-field"><label for="personal-${key}">${getFieldLabel(key)}</label><input id="personal-${key}" name="${key}" value="${escapeHtml(data[key] ?? "")}" type="${["commissionRate", "listingFee"].includes(key) ? "number" : key === "email" || key === "contact" ? "email" : key === "phone" ? "tel" : "text"}" ${["commissionRate", "listingFee"].includes(key) ? 'min="0" step="0.01"' : ""} maxlength="300" ${["city", "contact", "phone", "address"].includes(key) ? "" : "required"}></div>`).join("")}
      </div>${settings ? "" : `<fieldset class="password-settings"><legend>Change password</legend><p>Leave these blank to keep your current password.</p><label>Current password<input name="currentPassword" type="password" autocomplete="current-password"></label><label>New password<input name="newPassword" type="password" autocomplete="new-password"></label><label>Confirm new password<input name="confirmPassword" type="password" autocomplete="new-password"></label></fieldset>`}<p id="personalError" role="alert"></p><div class="profile-edit-actions">${createButton("Save changes")}${settings ? "" : '<button type="button" class="dash-btn secondary" id="cancelProfileEdit">Cancel</button>'}</div></form></section>`;
    if (!settings)
      getElement("cancelProfileEdit").addEventListener("click", () => {
        profileEditing = false;
        renderProfileOrSettings();
      });
    let selectedAvatar = data.avatar || "";
    let readingPhoto = false;
    if (!settings)
      getElement("avatarUpload").addEventListener("change", async (event) => {
        const file = event.target.files[0];
        if (!file) return;
        getElement("personalError").textContent = "";
        if (
          !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
          file.size > 200 * 1024
        ) {
          event.target.value = "";
          getElement("personalError").textContent =
            "Choose a PNG, JPG or WebP image under 200 KB.";
          return;
        }
        readingPhoto = true;
        try {
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          const image = new Image();
          image.src = dataUrl;
          await image.decode();
          selectedAvatar = dataUrl;
          getElement("profilePhoto").src = dataUrl;
        } catch {
          getElement("personalError").textContent =
            "This image could not be opened.";
        }
        readingPhoto = false;
      });
    getElement("personalForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      if (readingPhoto) {
        getElement("personalError").textContent =
          "Wait for the picture to finish loading.";
        return;
      }
      const values = {};
      for (const [name, value] of new FormData(event.target)) {
        values[name] = value;
      }
      try {
        Object.keys(values).forEach(
          (key) => (values[key] = values[key].trim()),
        );
        if (settings) {
          if (!values.title || !values.description)
            throw Error("Enter the title and description.");
          values.commissionRate = Number(values.commissionRate);
          values.listingFee = Number(values.listingFee);
          if (!Number.isFinite(values.commissionRate) || values.commissionRate < 0 || values.commissionRate > 100 || !Number.isFinite(values.listingFee) || values.listingFee < 0) throw Error("Commission must be 0–100%; listing fee must be zero or more.");
          (await store.updateSettings(values));
        } else {
          if (values.name.length < 2) throw Error("Enter your full name.");
          const { currentPassword, newPassword, confirmPassword, ...profile } =
            values;
          if (newPassword !== confirmPassword)
            throw Error("New passwords do not match.");
          const credentials =
            currentPassword || newPassword || confirmPassword
              ? await KicksAuth.passwordChanges(currentPassword, newPassword)
              : {};
          (await saveRecord(
            "users",
            {
              ...getCurrentUser(),
              ...profile,
              ...credentials,
              avatar: selectedAvatar,
            },
            getCurrentUser(),
          ));
        }
        if (!settings) profileEditing = false;
        renderDashboard();
        showToast("Changes saved.");
      } catch (error) {
        getElement("personalError").textContent = error.message;
      }
    });
  }
  document
    .querySelectorAll("[data-logout]")
    .forEach((button) => button.addEventListener("click", KicksAuth.logout));
  window.addEventListener("pageshow", () => {
    if (!KicksAuth.requireRole(role)) return;
  });
  window.addEventListener("hashchange", renderDashboard);
  store.watchActivityClock(() => {
    // Background refresh must not replace a field, dialog opener or focused record.
    if(document.querySelector('dialog[open]') || getElement('dashboardView').contains(document.activeElement))return;
    if (["overview", "bookings"].includes(view)) renderDashboard();
  });
  // Compatibility summaries support existing activity modules without reloading the SQL overview.
  fetch('/api/tournaments/summary',{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(!r.ok||r.redirected)throw Error('Unavailable');window.KicksTournamentSummary=await r.json();}).catch(()=>{});
  if(role!=='admin')fetch('/api/activities/summary',{credentials:'same-origin',cache:'no-store'}).then(async r=>{if(!r.ok||r.redirected)throw Error('Unavailable');window.KicksActivitySummary=await r.json();}).catch(()=>{});
  renderDashboard();
})();
