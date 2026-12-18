(() => {
    'use strict';
    const body = document.body;
    const sidebar = document.querySelector('#workspaceSidebar');
    const themeControl = document.querySelector('#site-header [data-theme-control]');
    if (themeControl) document.querySelector('.dash-top').append(themeControl);
    const main = document.querySelector('#dashboardMain');
    const toggle = document.querySelector('.rail-toggle');
    const backdrop = document.querySelector('.drawer-backdrop');
    const mobile = matchMedia('(max-width: 960px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const opener = document.querySelector('.drawer-open-control');
    let compact = false, suppressPreview = false;
    try { compact = localStorage.getItem('kicks.dashboard.compact') === '1'; } catch {}
    function setNavigation(open) {
        const drawer = mobile.matches && open;
        body.classList.toggle('drawer-open', drawer);
        body.classList.toggle('rail-compact', compact && !mobile.matches);
        if(mobile.matches)body.classList.remove('rail-preview');
        backdrop.hidden = !drawer;
        sidebar.inert = mobile.matches && !drawer;
        main.inert = drawer;
        toggle.setAttribute('aria-expanded', String(mobile.matches ? drawer : !compact || body.classList.contains('rail-preview')));
        opener?.setAttribute('aria-expanded',String(drawer));
        if (drawer) sidebar.querySelector('.drawer-close').focus();
    }
    function closeDrawer() { setNavigation(false);opener?.focus(); }
    function previewRail(active) {
        if(mobile.matches || suppressPreview)return;
        body.classList.toggle('rail-preview',active && compact);
        toggle.setAttribute('aria-expanded',String(!compact || active));
    }
    sidebar.addEventListener('pointerenter',()=>previewRail(true));
    sidebar.addEventListener('pointerleave',()=>{suppressPreview=false;if(!sidebar.contains(document.activeElement))previewRail(false);});
    sidebar.addEventListener('focusin',()=>previewRail(true));
    sidebar.addEventListener('focusout',e=>{if(!sidebar.contains(e.relatedTarget)){suppressPreview=false;previewRail(false);}});
    toggle.addEventListener('click', () => {
        if(mobile.matches){closeDrawer();return;}
        compact = !compact;suppressPreview=compact;
        body.classList.remove('rail-preview');
        try { localStorage.setItem('kicks.dashboard.compact', compact ? '1' : '0'); } catch {}
        setNavigation(false);
    });
    opener?.addEventListener('click',()=>setNavigation(true));
    backdrop.addEventListener('click', closeDrawer);
    sidebar.querySelector('.drawer-close').addEventListener('click', closeDrawer);
    sidebar.addEventListener('click', event => {
        if (event.target.closest('a, [data-logout]')) {
            sidebar.querySelector('details').open = false;
            if (mobile.matches) closeDrawer();
        }
    });
    document.addEventListener('keydown', event => {
        if(event.defaultPrevented)return;
        if(event.key==='Escape' && !mobile.matches && body.classList.contains('rail-preview')){suppressPreview=true;body.classList.remove('rail-preview');toggle.setAttribute('aria-expanded',String(!compact));return;}
        if(!body.classList.contains('drawer-open'))return;
        if(event.key==='Escape'){event.preventDefault();closeDrawer();return;}
        if(event.key==='Tab'){
            const links=[...sidebar.querySelectorAll('a,button,summary')].filter(el=>el.getClientRects().length&&!el.closest('[hidden]'));
            const first=links[0],last=links.at(-1);
            if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
            if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
        }
    });
    mobile.addEventListener('change',()=>{suppressPreview=false;body.classList.remove('rail-preview');setNavigation(false);});
    setNavigation(false);

    const view = document.querySelector('#dashboardView');
    view.addEventListener('change', event => {
        if (!event.target.matches('.activity-range select')) return;
        const range = event.target.value;
        const panel = event.target.closest('section');
        const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Amman'}).format(new Date());
        let visible = 0;
        for (const row of panel.querySelectorAll('[data-activity-day]')) {
            const days = (Date.parse(row.dataset.activityDay) - Date.parse(today)) / 86400000;
            row.hidden = range !== 'all' && (days < 0 || days >= Number(range));
            if (!row.hidden) visible++;
        }
        panel.querySelector('.activity-range-empty').hidden = visible > 0;
    });
    let chart;
    // Booking status as a donut: the status list beside it stays the legend and the accessible values.
    // Segment order (Confirmed, Ended, Completed, Pending, Cancelled) keeps neighbouring colours apart for colour-blind readers.
    function drawChart() {
        if (chart) { chart.destroy(); chart = null; }
        const panel = view.querySelector('.booking-distribution');
        if (!panel || !window.Chart) return;
        const order = ['Confirmed', 'Ended', 'Completed', 'Pending', 'Cancelled'];
        const rows = [...panel.querySelectorAll('li[data-count]')].sort((a, b) => order.indexOf(a.dataset.label) - order.indexOf(b.dataset.label));
        const total = rows.reduce((sum, row) => sum + Number(row.dataset.count), 0);
        const style = getComputedStyle(panel);
        const color = label => style.getPropertyValue('--ki-' + label.toLowerCase()).trim() || style.getPropertyValue('--ki-bar').trim();
        const plot = panel.querySelector('.distribution-plot');
        plot.hidden = false;
        const ar = document.documentElement.lang.startsWith('ar');
        let center = plot.querySelector('.kx-donut-center');
        if (!center) { center = document.createElement('p'); center.className = 'kx-donut-center'; center.setAttribute('aria-hidden', 'true'); plot.append(center); }
        center.innerHTML = '<strong>' + total.toLocaleString('en-US') + '</strong><span>' + (ar ? 'حجز' : total === 1 ? 'reservation' : 'reservations') + '</span>';
        const canvas = plot.querySelector('canvas');
        canvas.setAttribute('role', 'img');
        canvas.removeAttribute('aria-hidden');
        // Labels in the page language (the pill text), and each row's share of the total beside its count.
        const label = row => row.querySelector('.kx-status')?.textContent.trim() || row.dataset.label;
        rows.forEach(row => {
            let share = row.querySelector('.kx-share');
            if (!share) { share = document.createElement('small'); share.className = 'kx-share'; row.querySelector('strong')?.after(share); }
            const text = Math.round(Number(row.dataset.count) / Math.max(1, total) * 100) + '%';
            if (share.textContent !== text) share.textContent = text;
        });
        canvas.setAttribute('aria-label', (ar ? 'حالة الحجوزات: ' : 'Booking status: ') + rows.map(row => label(row) + ' ' + row.dataset.count).join(', '));
        chart = new Chart(canvas, {
            type: 'doughnut',
            data: { labels: rows.map(label), datasets: [{
                data: rows.map(row => Number(row.dataset.count)), backgroundColor: rows.map(row => color(row.dataset.label)),
                borderColor: style.getPropertyValue('--ki-surface').trim() || style.backgroundColor, borderWidth: 2, hoverOffset: 4
            }] },
            options: { responsive: true, maintainAspectRatio: true, cutout: '74%',
                animation: reduced.matches ? false : {duration: 420},
                plugins: {legend: {display: false}, tooltip: {rtl: ar, callbacks: {label: item => ' ' + item.label + ': ' + item.parsed + ' (' + Math.round(item.parsed / Math.max(1, total) * 100) + '%)'}}}
            }
        });
    }
    const nav = document.querySelector('#dashNav');
    let previousTop;
    function moveIndicator() {
        const active = nav.querySelector('a[aria-current]');
        if (!active) return;
        const offset = active.offsetTop;
        if (previousTop !== undefined && previousTop !== offset && !reduced.matches && active.animate) {
            active.animate([{transform:'translateY(' + (previousTop - offset) + 'px)'}, {transform:'translateY(0)'}],
                {duration:180, easing:'ease-out', pseudoElement:'::before'});
        }
        previousTop = offset;
    }
    new MutationObserver(moveIndicator).observe(nav, {childList:true});
    moveIndicator();
    const seen = new Set();
    const presented = new WeakSet(), animations = new Set();
    function animate(node, frames, options = {}) {
        if (reduced.matches || !node.animate || !node.getClientRects().length || node.contains(document.activeElement)) return;
        const animation = node.animate(frames, {duration:360, easing:'cubic-bezier(.22,1,.36,1)', ...options});
        animations.add(animation);
        animation.finished.catch(() => {}).finally(() => { animations.delete(animation); animation.cancel(); });
    }
    function introduce() {
        // One restrained entrance per content root; no nested or table-row cascades.
        [...view.children].filter(node => !node.matches('template,script')).forEach((node, i) => {
            if (presented.has(node)) return;
            presented.add(node);
            animate(node, [{opacity:.65, transform:'translateY(8px)'}, {opacity:1, transform:'none'}], {delay:Math.min(i * 45, 135)});
        });
    }
    const counters = new Map();
    function finishCounters() {
        for (const [node, state] of counters) {
            cancelAnimationFrame(state.frame);state.layer.remove();node.style.removeProperty('color');
        }
        counters.clear();
    }
    reduced.addEventListener('change', () => {
        if (reduced.matches) { animations.forEach(animation => animation.cancel());finishCounters(); }
        drawChart();
    });
    document.addEventListener('toggle', event => {
        const node = event.target;
        if (!node.closest?.('body[data-dashboard]')) return;
        if (node.matches('dialog[open]')) animate(node, [{opacity:.7, transform:'translateY(10px) scale(.99)'}, {opacity:1, transform:'none'}], {duration:240});
        if (node.matches('#dashboardView details[open],.workspace-account details[open]')) {
            [...node.children].filter(child => child.tagName !== 'SUMMARY').forEach(child => animate(child, [{opacity:.6, transform:'translateY(-4px)'}, {opacity:1, transform:'none'}], {duration:220}));
        }
    }, true);
    window.addEventListener('pagehide', () => { animations.forEach(animation => animation.cancel());finishCounters(); });
    function labelTables() {
        for (const table of view.querySelectorAll('table')) {
            const headers = [...(table.tHead?.rows[0]?.cells || [])];
            if (!headers.length || !table.tBodies[0]) continue;
            headers.forEach(cell => cell.scope = 'col');
            for (const row of table.tBodies[0].rows) {
                if (row.cells.length !== headers.length) continue;
                [...row.cells].forEach((cell,i) => {
                    if (!cell.dataset.label) cell.dataset.label = headers[i].textContent.trim();
                });
            }
        }
    }

    const arabicLabels={'ai-tools':'أدوات الذكاء الاصطناعي',overview:'نظرة عامة',fields:'الملاعب',bookings:'الحجوزات',games:body.dataset.dashboard==='owner'?'المباريات واللاعبون':'المباريات المفتوحة',tournaments:'البطولات',users:'الحسابات',revenue:'مراجعة المدفوعات',feedback:'الآراء والتقييمات',memberships:'مبارياتي',registrations:'بطولاتي',teams:'فريقي',challenges:'التحديات',messages:'الرسائل',profile:'ملفي الشخصي',settings:'إعدادات الموقع'};
    const language=document.querySelector('#dashboardLanguage');
    function translateNavigation(){const ar=document.documentElement.lang.startsWith('ar');if(language){language.textContent=ar?'EN':'عربي';language.setAttribute('aria-label',ar?'Switch to English':'التبديل إلى العربية');}for(const a of nav.querySelectorAll('a')){const key=a.hash.slice(1),label=a.querySelector('.sidebar-link-label');if(label){if(!label.dataset.en)label.dataset.en=label.textContent;label.textContent=ar?(arabicLabels[key]||label.dataset.en):label.dataset.en;a.title=label.textContent;a.setAttribute('aria-label',label.textContent);}}const title=document.querySelector('#viewTitle');if(title){const key=location.hash.slice(1).split('?')[0]||'overview';if(!title.dataset.en||title.dataset.key!==key){title.dataset.en=title.textContent;title.dataset.key=key;}title.textContent=ar?(arabicLabels[key]||title.dataset.en):title.dataset.en;}const crumb=document.querySelector('.workspace-heading > a');if(crumb){if(!crumb.dataset.en)crumb.dataset.en=crumb.textContent;crumb.textContent=ar?'لوحة التحكم':crumb.dataset.en;}}
    language?.addEventListener('click',()=>{const next=document.documentElement.lang.startsWith('ar')?'en':'ar';document.documentElement.lang=next;document.documentElement.dir=next==='ar'?'rtl':'ltr';try{localStorage.setItem('kicks-lang',next)}catch{}translateNavigation();});
    try{if(localStorage.getItem('kicks-lang')==='ar'){document.documentElement.lang='ar';document.documentElement.dir='rtl';}}catch{}
    // "In 3 days" under the next booking, in the page language (Arabic counts: يومين، 3–10 أيام، 11+ يوماً).
    function countdown(){
        const time = view.querySelector('.booking-countdown');
        if (!time) return;
        const hours = Math.ceil((Date.parse(time.dateTime) - Date.now()) / 3600000), days = Math.ceil(hours / 24);
        if (hours <= 0) return;
        const arDays = days === 2 ? 'بعد يومين' : 'بعد ' + days + (days <= 10 ? ' أيام' : ' يوماً');
        const arHours = hours === 1 ? 'خلال ساعة' : hours === 2 ? 'خلال ساعتين' : 'خلال ' + hours + (hours <= 10 ? ' ساعات' : ' ساعة');
        time.textContent = document.documentElement.lang.startsWith('ar') ? (hours > 24 ? arDays : arHours)
            : (hours > 24 ? 'In ' + days + ' days' : 'Within ' + hours + (hours === 1 ? ' hour' : ' hours'));
    }
    const localeObserver=new MutationObserver(()=>{translateNavigation();countdown();});localeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    // No "quick access" block on the overview: it repeated the sidebar link for link and pushed what's next further down.
    function polishComponents(){translateNavigation();for(const td of view.querySelectorAll('#serverAccounts tbody tr td:first-child')){if(td.hasAttribute('data-desk-initial'))continue;const name=td.querySelector('strong')?.textContent?.trim();if(name)td.dataset.deskInitial=name.split(/\s+/).slice(0,2).map(p=>Array.from(p)[0]).join('').toUpperCase();}}
    new MutationObserver(translateNavigation).observe(nav,{childList:true});

    function present() {
        polishComponents();
        introduce();
        labelTables();
        drawChart();
        countdown();
        view.querySelectorAll('[data-metric]').forEach(node => {
            const key = node.dataset.metric;
            const original = node.textContent;
            const count = Number(original.replaceAll(',', ''));
            if (seen.has(key) || reduced.matches || !Number.isInteger(count) || count < 1) return;
            seen.add(key);
            // Overlay is decorative: server text, selection, and accessible value stay exact.
            const layer = document.createElement('span');
            layer.className = 'desk-count';layer.setAttribute('aria-hidden','true');
            node.append(layer);
            node.style.color = 'transparent';
            const state = {layer, frame:0};counters.set(node,state);
            const start = performance.now();
            function frame(now) {
                if (!node.isConnected || reduced.matches) { layer.remove();node.style.removeProperty('color');counters.delete(node);return; }
                const ratio = Math.min(1, (now - start) / 650);
                layer.textContent = Math.round(count * (1 - Math.pow(1 - ratio, 3))).toLocaleString('en-US');
                if (ratio < 1) state.frame = requestAnimationFrame(frame);
                else {layer.remove();node.style.removeProperty('color');counters.delete(node);}
            }
            state.frame = requestAnimationFrame(frame);
        });
    }
    new MutationObserver(present).observe(view, {childList:true});
    new MutationObserver(drawChart).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme','lang']});
    present();
})();

/* Overview insights: an analytics board under the statistics, built from the reservations the person can already
   see (players and owners: /bookings/data, admin: the read-only reservation history). Read-only, capped at the
   latest 120 reservations, all times in Amman. Four views of the same reservations:
   trend (smooth area), week rhythm (radar), kick-off times (gradient bars), top fields (bars). Below FEW active
   reservations the board is one line instead. */
(() => {
    'use strict';
    const body = document.body, role = body.dataset.dashboard;
    const view = document.querySelector('#dashboardView');
    if (!role || !view || !window.fetch) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const ar = () => document.documentElement.lang.startsWith('ar');
    const FEW = 5; // fewer active reservations than this: no charts, one line saying when they appear
    const words = () => ar() ? {
        region: 'تحليلات الحجوزات', trend: 'نشاط الحجوزات', trendNote: 'كل الحجوزات الفعّالة والمكتملة منها، أسبوعياً',
        active: 'حجوزات فعّالة', completed: 'مكتملة', inWeeks: n => 'خلال ' + n + ' أسابيع', thisWeek: 'هذا الأسبوع', weekOf: 'أسبوع',
        few: n => 'تظهر الرسوم البيانية بعد ' + FEW + ' حجوزات فعّالة. لديك ' + (n === 0 ? 'لا شيء' : n === 1 ? 'حجز واحد' : n === 2 ? 'حجزان' : n + ' حجوزات') + ' حتى الآن.',
        rhythm: 'إيقاع الأسبوع', rhythmNote: 'الحجوزات الفعّالة حسب يوم الأسبوع', busiestDay: 'اليوم الأكثر حجزاً',
        days: ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'],
        hours: 'أوقات الذروة', hoursNote: 'حسب ساعة بداية الحجز', peak: 'الأكثر طلباً',
        fields: role === 'player' ? 'ملاعبك المفضلة' : 'الملاعب الأكثر حجزاً', fieldsNote: 'حصة كل ملعب من الحجوزات الفعّالة',
        bookings: n => n + ' حجز', share: p => p + '٪',
        basis: (n, t, c) => 'مبني على ' + (n < t ? 'آخر ' + n + ' من ' + t : n) + ' حجز' + (c ? '، منها ' + c + ' ملغاة لا تدخل في رسوم النشاط' : '') + ' · بتوقيت عمّان',
        empty: 'لا توجد حجوزات كافية لعرض هذا الرسم بعد.'
    } : {
        region: 'Reservation insights', trend: 'Reservation activity', trendNote: 'Active reservations and how many were completed, per week',
        active: 'Active', completed: 'Completed', inWeeks: n => 'in ' + n + ' weeks', thisWeek: 'This week', weekOf: 'Week of',
        few: n => 'Charts appear after ' + FEW + ' active reservations. You have ' + (n === 0 ? 'none' : n) + ' so far.',
        rhythm: 'Weekly rhythm', rhythmNote: 'Active reservations by day of the week', busiestDay: 'Busiest day',
        days: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        hours: 'Peak kick-off times', hoursNote: 'By the hour each reservation starts', peak: 'Busiest',
        fields: role === 'player' ? 'Your most-booked pitches' : 'Most-booked fields', fieldsNote: 'Each field’s share of active reservations',
        bookings: n => n + (n === 1 ? ' reservation' : ' reservations'), share: p => p + '%',
        basis: (n, t, c) => 'Based on ' + (n < t ? 'the latest ' + n + ' of ' + t : n) + (t === 1 ? ' reservation' : ' reservations') + (c ? '; ' + c + ' cancelled are left out of the activity charts' : '') + ' · Amman time',
        empty: 'Not enough reservations to chart yet.'
    };
    const amman = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Amman', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'});
    const parts = date => Object.fromEntries(amman.formatToParts(date).map(p => [p.type, p.value]));
    const months = {Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};
    // Reservations as {day: UTC midnight of the Amman date, hour, minutes, status, field}.
    async function fromApi() {
        const page = async n => { const r = await fetch('/bookings/data?Period=all&Page=' + n, {credentials: 'same-origin', cache: 'no-store'}); if (!r.ok) throw Error('unavailable'); return r.json(); };
        const first = await page(1), size = first.pageSize || 12, total = first.total || 0;
        const pages = Math.min(Math.ceil(total / size), Math.ceil(120 / size));
        const rest = await Promise.all(Array.from({length: Math.max(0, pages - 1)}, (_, i) => page(i + 2)));
        const items = [first, ...rest].flatMap(p => p.items || []);
        return {total, rows: items.map(b => { const p = parts(new Date(b.startsAt)); return {day: Date.UTC(+p.year, +p.month - 1, +p.day), hour: +p.hour, minutes: +b.durationMinutes || 60, status: b.status, field: b.fieldName}; })};
    }
    async function fromRecords() {
        const page = async n => { const r = await fetch('/dashboard/records/bookings?page=' + n, {credentials: 'same-origin', cache: 'no-store'}); if (!r.ok) throw Error('unavailable'); return new DOMParser().parseFromString(await r.text(), 'text/html'); };
        const first = await page(1), pager = first.querySelector('[data-kx-pager]');
        const total = Number(pager?.dataset.total || 0), size = Number(pager?.dataset.size || 20);
        const pages = Math.min(Math.ceil(total / size), Math.ceil(120 / size));
        const rest = await Promise.all(Array.from({length: Math.max(0, pages - 1)}, (_, i) => page(i + 2)));
        const rows = [first, ...rest].flatMap(doc => [...doc.querySelectorAll('#sqlWorkspaceRecords tbody tr')]).map(tr => {
            const m = (tr.cells[2]?.querySelector('[data-when]')?.dataset.when || tr.cells[2]?.textContent || '').match(/(\d{1,2}) (\w{3}) (\d{4}) · (\d{2}):/);
            const minutes = Number((tr.cells[1]?.textContent || '').match(/(\d+) min/)?.[1] || 60);
            return m ? {day: Date.UTC(+m[3], months[m[2]], +m[1]), hour: +m[4], minutes, status: tr.querySelector('[data-status]')?.dataset.status || '', field: (tr.cells[0]?.textContent || '').replace('↗', '').trim()} : null;
        }).filter(Boolean);
        return {total: total || rows.length, rows};
    }
    let cache = null;
    const load = () => { if (!cache || Date.now() - cache.at > 60000) cache = {at: Date.now(), data: (role === 'admin' ? fromRecords() : fromApi()).catch(() => null)}; return cache.data; };
    // Bilingual field names ("الحصن | Al Husn Pitch") show the half that matches the page language.
    const fieldName = name => { const [a, b] = String(name).split('|').map(s => s.trim()); return b ? (ar() ? a : b) : a; };
    const featured = role === 'owner' || role === 'admin';
    const charts = [];
    const pending = new Map();
    const observer = featured && 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.unobserve(entry.target);
            if (entry.target.isConnected) pending.get(entry.target)?.();
            pending.delete(entry.target);
        }
    }, {threshold: .12}) : null;
    function reveal(node, paint) {
        if (!observer || reduced.matches) return paint();
        pending.set(node, paint);
        observer.observe(node);
    }
    const destroy = () => {
        observer?.disconnect();
        pending.clear();
        charts.splice(0).forEach(c => c.destroy());
    };
    function tokens(node) {
        const s = getComputedStyle(node), v = n => s.getPropertyValue(n).trim();
        return {c1: v('--ki-c1'), c2: v('--ki-c2'), c3: v('--ki-c3'), c4: v('--ki-c4'), done: v('--ki-completed'), cancelled: v('--ki-cancelled'), grid: v('--ki-grid'), tick: v('--ki-tick'), surface: v('--ki-surface'),
            tipBg: v('--ki-tip-bg'), tipText: v('--ki-tip-text'), font: s.fontFamily};
    }
    const alpha = (hex, a) => { const n = parseInt(hex.replace('#', ''), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
    // Vertical gradient from the series colour to transparent, sized to the plot area once it is known.
    const fade = (color, top, bottom) => context => {
        const {chart} = context, area = chart.chartArea;
        if (!area) return alpha(color, top);
        const g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
        g.addColorStop(0, alpha(color, top)); g.addColorStop(1, alpha(color, bottom));
        return g;
    };
    function panel(className, title, note) {
        const section = document.createElement('section');
        section.className = 'dash-panel kx-insight ' + className;
        section.innerHTML = '<div class="kx-insight-head"><div><h2></h2><p class="kx-insight-note"></p></div><p class="kx-insight-figure" hidden></p></div><div class="kx-insight-plot"><canvas role="img"></canvas></div><p class="kx-insight-empty" hidden></p>';
        section.querySelector('h2').textContent = title;
        section.querySelector('.kx-insight-note').textContent = note;
        return section;
    }
    const figure = (section, value, label) => { const f = section.querySelector('.kx-insight-figure'); f.hidden = false; f.innerHTML = '<strong></strong><span></span>'; f.firstChild.textContent = value; f.lastChild.textContent = label; };
    function legend(section, items) {
        const list = document.createElement('ul'); list.className = 'kx-insight-legend';
        items.forEach(([label, color, line]) => { const li = document.createElement('li'); li.innerHTML = '<span class="kx-key' + (line ? ' kx-key--line' : '') + '"></span>'; li.firstChild.style.setProperty('--key', color); li.append(label); list.append(li); });
        section.querySelector('.kx-insight-head').after(list);
    }
    function tooltip(t) {
        const rtl = document.documentElement.dir === 'rtl';
        return {rtl, textDirection: rtl ? 'rtl' : 'ltr', backgroundColor: t.tipBg, titleColor: t.tipText, bodyColor: t.tipText, borderWidth: 0,
            padding: {x: 12, y: 8}, cornerRadius: 12, caretSize: 6, displayColors: true, boxWidth: 8, boxHeight: 8, boxPadding: 4, usePointStyle: true,
            titleFont: {family: t.font, weight: '700', size: 12}, bodyFont: {family: t.font, size: 12}};
    }
    function axes(t, horizontal) {
        const rtl = document.documentElement.dir === 'rtl';
        const value = {beginAtZero: true, ticks: {precision: 0, color: t.tick, font: {family: t.font, size: 11}, maxTicksLimit: 5, padding: 6}, grid: {color: t.grid, drawTicks: false}, border: {display: false}};
        const category = {ticks: {color: t.tick, font: {family: t.font, size: 11}, autoSkip: true, maxRotation: 0, padding: 6}, grid: {display: false}, border: {display: false}, reverse: rtl && !horizontal};
        return horizontal ? {x: {...value, reverse: rtl}, y: {...category, position: rtl ? 'right' : 'left'}} : {x: category, y: {...value, position: rtl ? 'right' : 'left'}};
    }
    const base = () => ({responsive: true, maintainAspectRatio: false, animation: reduced.matches ? false : {duration: featured ? 1150 : 600, easing: featured ? 'easeOutCubic' : 'easeOutQuart'}, layout: {padding: {top: 6}}});
    function draw(section, config, label) {
        const canvas = section.querySelector('canvas');
        canvas.setAttribute('aria-label', label);
        reveal(canvas.parentElement, () => charts.push(new Chart(canvas, config)));
    }
    function empty(section) { section.querySelector('.kx-insight-plot').hidden = true; const p = section.querySelector('.kx-insight-empty'); p.hidden = false; p.textContent = words().empty; }
    let building = 0;
    async function build() {
        const overview = view.querySelector('#sqlOverview');
        if (!overview || overview.classList.contains('workspace-quiet') || !window.Chart) return;
        const token = ++building;
        const data = await load();
        if (token !== building || !overview.isConnected || !data) return;
        destroy();
        overview.querySelector('.kx-insights')?.remove();
        const w = words(), all = data.rows, rows = all.filter(r => r.status !== 'Cancelled');
        const wrap = document.createElement('section');
        wrap.className = 'kx-insights';
        wrap.setAttribute('aria-label', w.region);
        const place = () => {
            const intro = overview.querySelector('.workspace-intro');
            if (featured && intro && rows.length >= FEW) return intro.after(wrap);
            const note = overview.querySelector('.phase8-footnote');
            note ? note.before(wrap) : overview.append(wrap);
        };
        // A handful of reservations makes a radar with one point and a single bar: say so in one line instead of charting.
        if (rows.length < FEW) {
            const few = document.createElement('p'); few.className = 'kx-insights-few'; few.textContent = w.few(rows.length);
            wrap.append(few); place(); return;
        }
        const trend = panel('kx-insight-trend', w.trend, w.trendNote),
            rhythm = panel('kx-insight-rhythm', w.rhythm, w.rhythmNote), hours = panel('kx-insight-hours', w.hours, w.hoursNote),
            fields = panel('kx-insight-fields', w.fields, w.fieldsNote);
        const basis = document.createElement('p'); basis.className = 'kx-insights-basis'; basis.textContent = w.basis(all.length, data.total, all.length - rows.length);
        wrap.append(trend, rhythm, hours, fields, basis);
        place();
        const t = tokens(wrap), day = 86400000;

        // 1. Activity trend: smooth area for active reservations, a line for completed ones.
        const today = parts(new Date()), todayUtc = Date.UTC(+today.year, +today.month - 1, +today.day);
        const weekStart = d => d - ((new Date(d).getUTCDay() + 1) % 7) * day; // Saturday, as the Jordanian week starts
        const current = weekStart(todayUtc), earliest = rows.length ? weekStart(Math.min(...rows.map(r => r.day))) : current;
        const back = Math.min(9, Math.max(5, Math.round((current - earliest) / (7 * day))));
        const starts = Array.from({length: back + 3}, (_, i) => current + (i - back) * 7 * day);
        const inWeek = (s, list) => list.filter(r => r.day >= s && r.day < s + 7 * day).length;
        const perWeek = starts.map(s => inWeek(s, rows)), done = starts.map(s => inWeek(s, rows.filter(r => r.status === 'Completed')));
        const fmt = new Intl.DateTimeFormat(ar() ? 'ar-JO-u-nu-latn' : 'en-GB', {day: 'numeric', month: 'short', timeZone: 'UTC'});
        if (perWeek.some(Boolean)) {
            legend(trend, [[w.active, t.c1], [w.completed, t.done, true]]);
            figure(trend, String(perWeek.reduce((a, b) => a + b, 0)), w.inWeeks(starts.length));
            draw(trend, {type: 'line', data: {labels: starts.map(s => s === current ? w.thisWeek : fmt.format(s)), datasets: [
                {label: w.active, data: perWeek, borderColor: t.c1, backgroundColor: fade(t.c1, .42, 0), fill: 'origin', tension: .4, cubicInterpolationMode: 'monotone', borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 6, pointHoverBorderWidth: 3, pointHoverBackgroundColor: t.surface, pointHoverBorderColor: t.c1},
                {label: w.completed, data: done, borderColor: t.done, backgroundColor: t.done, fill: false, tension: .4, cubicInterpolationMode: 'monotone', borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, pointHoverBorderWidth: 3, pointHoverBackgroundColor: t.surface, pointHoverBorderColor: t.done}]},
                options: {...base(), interaction: {mode: 'index', intersect: false}, scales: axes(t, false),
                    plugins: {legend: {display: false}, tooltip: {...tooltip(t), callbacks: {title: items => w.weekOf + ' ' + fmt.format(starts[items[0].dataIndex]), label: item => ' ' + item.dataset.label + ': ' + item.parsed.y}}}}},
                w.trend + ': ' + starts.map((s, i) => fmt.format(s) + ' ' + perWeek[i] + '/' + done[i]).join(', '));
        } else empty(trend);

        // (No separate "reservation mix": the Booking status card already shows every status with its count.)

        // 2. Weekly rhythm
        const radar = featured ? t.c4 : t.c1;
        const dayIndex = r => (new Date(r.day).getUTCDay() + 1) % 7; // 0 = Saturday
        const perDay = w.days.map((_, i) => rows.filter(r => dayIndex(r) === i).length);
        if (rows.length) {
            figure(rhythm, w.days[perDay.indexOf(Math.max(...perDay))], w.busiestDay);
            draw(rhythm, {type: 'radar', data: {labels: w.days, datasets: [
                {label: w.active, data: perDay, borderColor: radar, backgroundColor: alpha(radar, .24), borderWidth: 2, pointRadius: 3.5, pointBackgroundColor: radar, pointBorderColor: t.surface, pointBorderWidth: 1.5, pointHoverRadius: 6}]},
                options: {...base(), scales: {r: {beginAtZero: true, angleLines: {color: t.grid}, grid: {color: t.grid}, ticks: {display: false, precision: 0, maxTicksLimit: 4},
                    pointLabels: {color: t.tick, font: {family: t.font, size: 11, weight: '600'}}}},
                    plugins: {legend: {display: false}, tooltip: {...tooltip(t), callbacks: {label: item => ' ' + item.dataset.label + ': ' + item.parsed.r}}}}},
                w.rhythm + ': ' + w.days.map((d, i) => d + ' ' + perDay[i]).join(', '));
        } else empty(rhythm);

        // 3. Kick-off times: gradient columns, the busiest hour called out.
        const hourList = Array.from({length: 11}, (_, i) => 13 + i);
        const perHour = hourList.map(h => rows.filter(r => r.hour === h).length);
        if (perHour.some(Boolean)) {
            const busiest = hourList[perHour.indexOf(Math.max(...perHour))];
            figure(hours, String(busiest).padStart(2, '0') + ':00', w.peak);
            const column = i => perHour[i] === Math.max(...perHour) ? t.c2 : t.c3;
            draw(hours, {type: 'bar', data: {labels: hourList.map(h => h + ':00'), datasets: [{label: w.hours, data: perHour,
                backgroundColor: featured ? ctx => fade(column(ctx.dataIndex), 1, .58)(ctx) : fade(t.c1, 1, .35),
                hoverBackgroundColor: featured ? ctx => column(ctx.dataIndex) : t.c1, borderRadius: 6, borderSkipped: 'start', maxBarThickness: 22, categoryPercentage: .72}]},
                options: {...base(), scales: axes(t, false), plugins: {legend: {display: false}, tooltip: {...tooltip(t), displayColors: false, callbacks: {label: item => w.bookings(item.parsed.y)}}}}},
                w.hours + ': ' + hourList.map((h, i) => h + ':00 ' + perHour[i]).join(', '));
        } else empty(hours);

        // 4. Top fields
        fields.querySelector('.kx-insight-plot').remove();
        const counts = new Map();
        rows.forEach(r => counts.set(r.field, (counts.get(r.field) || 0) + 1));
        const leaders = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4);
        if (leaders.length) {
            const list = document.createElement('ol'); list.className = 'kx-share-list';
            const colors = [t.c1, t.c4, t.c3, t.c2];
            leaders.forEach(([name, count], index) => {
                const share = Math.round(count / rows.length * 100), li = document.createElement('li');
                li.innerHTML = '<div class="kx-share-row"><span class="kx-share-name"><bdi></bdi></span><span class="kx-share-value"></span></div><div class="kx-share-track"><span class="kx-share-bar"></span></div>';
                li.querySelector('bdi').textContent = fieldName(name);
                li.querySelector('.kx-share-value').textContent = w.share(share) + ' · ' + count;
                const bar = li.querySelector('.kx-share-bar'); bar.style.setProperty('--share', share + '%'); bar.style.setProperty('--bar', featured ? colors[index] : t.c1);
                li.setAttribute('aria-label', fieldName(name) + ': ' + w.bookings(count) + ', ' + w.share(share));
                list.append(li);
            });
            fields.querySelector('.kx-insight-head').after(list);
            reveal(list, () => requestAnimationFrame(() => list.classList.add('is-drawn')));
        } else { const p = fields.querySelector('.kx-insight-empty'); p.hidden = false; p.textContent = w.empty; }
    }
    let queued = false;
    const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; const o = view.querySelector('#sqlOverview'); if (!o) destroy(); else if (!o.querySelector('.kx-insights')) build(); }); };
    new MutationObserver(schedule).observe(view, {childList: true});
    new MutationObserver(() => { if (view.querySelector('#sqlOverview .kx-insights')) build(); }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'lang', 'dir']});
    const start = () => window.Chart ? schedule() : setTimeout(start, 120);
    start();
})();

/* Detail sheets: fields, open games, tournaments, reservations and feedback open in a side sheet (a bottom sheet on
   phones) instead of leaving the dashboard. Read-only: data comes from the endpoints the pages already use
   (/api/fields, /api/games, /api/tournaments, /bookings/{id}) or from the row itself. Actions that live on a full page
   (join, register, manage, pay) stay one clear button away; row actions (cancel, complete) still run through the
   existing handlers by pressing the row's own button. */
(() => {
    'use strict';
    const body = document.body, role = body.dataset.dashboard;
    if (!role || !document.querySelector('#dashboardView')) return;
    const ar = () => document.documentElement.lang.startsWith('ar');
    const L = (en, arText) => ar() ? arText : en;
    const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const half = name => { const [a, b] = String(name ?? '').split('|').map(s => s.trim()); return b ? (ar() ? a : b) : a; };
    const other = name => { const [a, b] = String(name ?? '').split('|').map(s => s.trim()); return b ? (ar() ? b : a) : ''; };
    const amman = (iso, opts) => iso ? new Date(iso).toLocaleString(ar() ? 'ar-JO-u-nu-latn' : 'en-GB', {timeZone: 'Asia/Amman', ...opts}) : '';
    const day = iso => amman(iso, {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'});
    const time = iso => amman(iso, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
    const money = (value, unit = 'JOD') => Number(value) > 0 ? Number(value).toFixed(2) + ' ' + L(unit, unit === 'JOD' ? 'د.أ' : unit) : L('Free', 'مجاني');
    const svg = d => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const I = {
        close: svg('<path d="m6 6 12 12M18 6 6 18"/>'),
        pin: svg('<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>'),
        date: svg('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4m8-4v4"/>'),
        clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
        users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'),
        ball: svg('<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10Z"/>'),
        money: svg('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
        star: svg('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z"/>'),
        trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4.5a3.5 3.5 0 0 0 3.7 3.5M16 6h3.5a3.5 3.5 0 0 1-3.7 3.5M12 13v4m-4 4h8l-1-4H9Z"/>'),
        user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'),
        mail: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>'),
        level: svg('<path d="M4 20V14M10 20V9M16 20V4"/>'),
        card: svg('<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19"/>'),
        hash: svg('<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>'),
        external: svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>')
    };
    let sheet = null, opener = null, version = 0;
    function ensure() {
        if (sheet?.isConnected) return sheet;
        sheet = document.createElement('dialog');
        sheet.className = 'kx-sheet';
        sheet.setAttribute('aria-labelledby', 'kxSheetTitle');
        // The close event arrives after a task; if another sheet opened meanwhile, leave it alone.
        sheet.addEventListener('close', () => { if (sheet.open) return; version++; sheet.innerHTML = ''; if (opener?.isConnected) opener.focus({preventScroll: true}); opener = null; });
        document.body.append(sheet);
        return sheet;
    }
    const fact = (icon, label, value, wide) => value === '' || value == null ? '' : `<div class="kx-fact${wide ? ' kx-fact--wide' : ''}"><dt>${icon}<span>${esc(label)}</span></dt><dd dir="auto">${value}</dd></div>`;
    const span = text => `<span dir="ltr">${esc(text)}</span>`;
    const STATUS_AR = {'In progress': 'جارية', Pending: 'معلّق', Confirmed: 'مؤكد', Cancelled: 'ملغى', Completed: 'مكتمل', Expired: 'منتهي الصلاحية', Paid: 'مدفوع', Unpaid: 'غير مدفوع',
        Refunded: 'مُسترد', Failed: 'فشل', Archived: 'مؤرشف', Published: 'منشور', Open: 'مفتوحة', Full: 'مكتملة العدد', Upcoming: 'قادمة',
        'Registration Open': 'التسجيل مفتوح', 'Registration Closed': 'التسجيل مغلق', 'In Progress': 'جارية', Draft: 'مسودة', 'Not required': 'غير مطلوب',
        Active: 'نشط', Inactive: 'غير نشط', Approved: 'مقبول', Rejected: 'مرفوض', FinancialReview: 'مراجعة مالية', Ended: 'انتهت'};
    // Table status pills keep their English value in data-status (colours, charts); the sheet reads that, not the shown words.
    // data-display, when set, is what the pill says instead (a confirmed booking whose session is over reads "Ended").
    const statusOf = el => { const pill = el?.matches?.('.kx-status') ? el : el?.querySelector?.('.kx-status[data-status]'); return pill?.dataset.display || pill?.dataset.status || el?.textContent.trim() || ''; };
    // Payment words for the reservation sheet; the views show the same words through PaymentLabel.cs.
    const PAY = {Paid: ['Paid', 'مدفوع'], Pending: ['Awaiting payment', 'بانتظار الدفع'], Expired: ['Payment expired', 'انتهت مهلة الدفع'],
        Cancelled: ['Payment cancelled', 'أُلغي الدفع'], Failed: ['Payment failed', 'فشل الدفع'], Free: ['Free', 'مجاني'],
        'Legacy / deferred': ['No online payment', 'بدون دفع إلكتروني'], 'Simulated success': ['Paid', 'مدفوع'], SimulatedPaid: ['Paid', 'مدفوع']};
    const payText = (raw, review) => {
        raw = String(raw ?? '').trim();
        const cliq = raw.startsWith('CliQ demo · '), key = cliq ? raw.slice(12) : raw, pair = PAY[key] || [key, key];
        let text = L(pair[0], pair[1]);
        if (cliq) text += L(' · CliQ demo', ' · تجربة CliQ');
        return review ? text + L(' · In financial review', ' · قيد المراجعة المالية') : text;
    };
    const statusText = s => ar() ? (STATUS_AR[String(s ?? '').trim()] || s) : s;
    const badge = status => status ? `<span class="kx-status kx-sheet-status" data-status="${esc(status)}">${esc(statusText(status))}</span>` : '';
    const meter = (count, capacity, label) => capacity ? `<div class="kx-sheet-meter"><div class="kx-sheet-meter-head"><span>${esc(label)}</span><strong>${count} / ${capacity}</strong></div><div class="kx-sheet-meter-track"><span style="inline-size:${Math.min(100, Math.round(count / capacity * 100))}%"></span></div></div>` : '';
    function frame({kind, image, title, subtitle, status, facts = '', extra = '', actions = []}) {
        const s = ensure();
        s.dataset.kind = kind;
        s.innerHTML = `
            <div class="kx-sheet-top${image ? '' : ' is-plain'}">
                ${image ? `<img src="${esc(image)}" alt="" loading="eager">` : ''}
                <span class="kx-sheet-kind">${esc(kind)}</span>
                <button type="button" class="kx-sheet-close" aria-label="${L('Close details', 'إغلاق التفاصيل')}">${I.close}</button>
            </div>
            <div class="kx-sheet-body">
                <header class="kx-sheet-head">${badge(status)}<h2 id="kxSheetTitle" dir="auto">${esc(title)}</h2>${subtitle ? `<p dir="auto">${subtitle}</p>` : ''}</header>
                ${facts ? `<dl class="kx-sheet-facts">${facts}</dl>` : ''}
                ${extra}
            </div>
            ${actions.length ? `<footer class="kx-sheet-foot">${actions.map((a, i) => a.href
                ? `<a class="kx-sheet-btn ${a.primary ? 'is-primary' : ''}" href="${esc(a.href)}" data-sheet-full>${esc(a.label)}${a.primary ? '' : I.external}</a>`
                : `<button type="button" class="kx-sheet-btn ${a.primary ? 'is-primary' : ''} ${a.danger ? 'is-danger' : ''}" data-sheet-action="${i}">${esc(a.label)}</button>`).join('')}</footer>` : ''}`;
        s.querySelector('.kx-sheet-close').addEventListener('click', () => s.close());
        s.querySelectorAll('[data-sheet-action]').forEach(b => b.addEventListener('click', () => { const a = actions[b.dataset.sheetAction]; s.close(); a.run?.(); }));
        s.querySelector('.kx-sheet-top img')?.addEventListener('error', e => e.target.closest('.kx-sheet-top').classList.add('is-plain'), {once: true});
        return s;
    }
    function loading(kind) {
        const s = frame({kind, title: L('Loading…', 'جارٍ التحميل…')});
        s.classList.add('is-loading');
        if (!s.open) (window.KicksDialogs?.open || (d => d.showModal()))(s);
        return ++version;
    }
    function failed(kind, message) {
        frame({kind, title: L('Details unavailable', 'التفاصيل غير متاحة'), extra: `<p class="kx-sheet-note">${esc(message || L('These details could not be loaded. Close and try again.', 'تعذّر تحميل التفاصيل. أغلق النافذة وحاول مجدداً.'))}</p>`}).classList.remove('is-loading');
    }
    async function get(url) {
        const r = await fetch(url, {credentials: 'same-origin', cache: 'no-store', headers: {Accept: 'application/json'}});
        if (!r.ok || r.redirected || !(r.headers.get('content-type') || '').includes('json')) throw Error();
        return r.json();
    }
    const done = s => { s.classList.remove('is-loading'); s.querySelector('.kx-sheet-close')?.focus({preventScroll: true}); };

    // Row buttons (edit, archive, restore, cancel, complete) appear in the sheet and run the row's own handler.
    function rowActions(row) {
        const actions = [];
        row?.querySelectorAll('.row-actions button:not([data-booking-view]), .row-actions a.dash-btn').forEach(control => {
            const label = control.textContent.trim();
            if (!label) return;
            if (control.tagName === 'A') actions.push({label, href: control.getAttribute('href'), primary: true});
            else actions.push({label, danger: /^(Archive|Cancel|Reject|Deactivate)$/.test(enText(control)) || control.dataset.bookingAction === 'cancel', run: () => control.click()});
        });
        return actions;
    }
    function fieldFromRow(row) {
        const name = row.querySelector('a.table-primary')?.dataset.kxFull || row.querySelector('a.table-primary')?.textContent.trim() || '';
        const price = row.querySelector('td[data-label^="Price"]')?.textContent.trim();
        const status = statusOf(row.querySelector('.kx-status'));
        done(frame({kind: L('Field', 'ملعب'), image: row.querySelector('img')?.getAttribute('src'), title: half(name), status,
            subtitle: esc(row.querySelector('.table-secondary')?.textContent.trim() || ''),
            facts: fact(I.money, L('Price per hour', 'السعر للساعة'), esc(price)) + fact(I.ball, L('Status', 'الحالة'), esc(statusText(status))),
            extra: `<p class="kx-sheet-note">${L('Archived fields keep their history but have no public page. Restore the field to publish it again.', 'تحتفظ الملاعب المؤرشفة بسجلها لكن ليست لها صفحة عامة. استعد الملعب لنشره من جديد.')}</p>`,
            actions: rowActions(row)}));
    }
    async function showField(id, row) {
        const kind = L('Field', 'ملعب'), v = loading(kind);
        try {
            const f = await get('/api/fields/' + id).catch(error => { if (row?.querySelector('a.table-primary')) return null; throw error; });
            if (v !== version) return;
            if (!f) return fieldFromRow(row);
            const amenities = (f.amenities || []).map(a => `<li>${esc(a.name)}</li>`).join('');
            done(frame({kind, image: f.photo || f.images?.[0], title: half(f.name), status: f.isArchived ? 'Archived' : null,
                subtitle: [other(f.name), [f.area, f.city].filter(Boolean).join(', ')].filter(Boolean).map(esc).join(' · '),
                facts: fact(I.ball, L('Format', 'نوع الملعب'), esc(f.type)) + fact(I.money, L('Price per hour', 'السعر للساعة'), esc(money(f.price))) +
                    fact(I.star, L('Rating', 'التقييم'), f.rating ? esc(Number(f.rating).toFixed(1)) + ' / 5' : '') + fact(I.pin, L('City', 'المدينة'), esc(f.city)),
                extra: (f.description ? `<section class="kx-sheet-section"><h3>${L('About this pitch', 'عن الملعب')}</h3><p dir="auto">${esc(f.description)}</p></section>` : '') +
                    (amenities ? `<section class="kx-sheet-section"><h3>${L('Amenities', 'المرافق')}</h3><ul class="kx-sheet-tags">${amenities}</ul></section>` : ''),
                actions: [...rowActions(row).map(a => ({...a, primary: false})), {label: role === 'player' ? L('Book this field', 'احجز هذا الملعب') : L('View public listing', 'عرض صفحة الملعب'), href: '/Pages/Fields/field-details.html?id=' + id, primary: role === 'player'}]}));
        } catch { if (v === version) failed(kind); }
    }
    async function showGame(id) {
        const kind = L('Open game', 'مباراة مفتوحة'), v = loading(kind);
        try {
            const g = await get('/api/games/' + id);
            if (v !== version) return;
            const roster = Array.isArray(g.participants) && g.participants.length ? `<section class="kx-sheet-section"><h3>${L('Players', 'اللاعبون')}</h3><ul class="kx-sheet-people">${g.participants.map(p => `<li><span aria-hidden="true">${esc(String(p.name || '').trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0]).join(''))}</span><div><strong dir="auto">${esc(p.name)}</strong><small>${esc(p.position || '')}</small></div></li>`).join('')}</ul></section>` : '';
            const actions = [];
            if (g.canManage) actions.push({label: L('Manage game', 'إدارة المباراة'), href: '/Pages/OpenGames/game-details.html?id=' + id, primary: true});
            else if (g.canJoin && role === 'player') actions.push({label: L('Join this game', 'انضم للمباراة'), href: '/Pages/OpenGames/game-details.html?id=' + id, primary: true});
            else actions.push({label: L('Open game page', 'صفحة المباراة'), href: '/Pages/OpenGames/game-details.html?id=' + id});
            done(frame({kind, image: g.image, title: g.title, status: g.status, subtitle: esc(half(g.field)) + (g.city ? ' · ' + esc(g.city) : ''),
                facts: fact(I.date, L('Date', 'التاريخ'), esc(day(g.startsAt))) + fact(I.clock, L('Kick-off', 'وقت البداية'), span(time(g.startsAt) + '–' + time(g.endsAt)) + ` <small>${g.durationMinutes} ${L('min', 'دقيقة')}</small>`) +
                    fact(I.ball, L('Format', 'النوع'), esc(g.format)) + fact(I.level, L('Level', 'المستوى'), esc(g.level)) + fact(I.money, L('Player fee', 'رسوم اللاعب'), esc(money(g.playerFee))),
                extra: meter(g.count, g.capacity, L('Players joined', 'اللاعبون المنضمّون')) + roster, actions}));
        } catch { if (v === version) failed(kind); }
    }
    async function showTournament(id) {
        const kind = L('Tournament', 'بطولة'), v = loading(kind);
        try {
            const t = await get('/api/tournaments/' + id);
            if (v !== version) return;
            const entries = (t.entries || []).map(e => `<li><span aria-hidden="true">${esc(String(e.teamName || e.name || '').trim().slice(0, 2))}</span><div><strong dir="auto">${esc(e.teamName || e.name || '')}</strong><small>${esc(e.status || '')}</small></div></li>`).join('');
            const actions = [];
            if (t.canManage) actions.push({label: L('Manage tournament', 'إدارة البطولة'), href: '/Pages/Tournaments/tournament-details.html?id=' + id, primary: true});
            else if (t.canRegister) actions.push({label: L('Register a team', 'سجّل فريقاً'), href: '/Pages/Tournaments/tournament-details.html?id=' + id, primary: true});
            else actions.push({label: L('Open tournament page', 'صفحة البطولة'), href: '/Pages/Tournaments/tournament-details.html?id=' + id});
            done(frame({kind, image: t.image, title: t.name, status: t.status, subtitle: esc(half(t.field)) + (t.city ? ' · ' + esc(t.city) : ''),
                facts: fact(I.date, L('Starts', 'تبدأ'), esc(day(t.startsAt) + ' · ' + time(t.startsAt))) +
                    fact(I.clock, L('Registration closes', 'إغلاق التسجيل'), esc(day(t.registrationClosesAt))) +
                    fact(I.trophy, L('System', 'النظام'), esc(t.system)) + fact(I.ball, L('Format', 'النوع'), esc(t.format)) +
                    fact(I.money, L('Entry fee', 'رسوم المشاركة'), esc(money(t.entryFee))) + fact(I.user, L('Organiser', 'المنظّم'), esc(t.organizer)) +
                    fact(I.star, L('Prize', 'الجائزة'), esc(t.prize), true),
                extra: meter(t.count, t.capacity, L('Teams registered', 'الفرق المسجّلة')) +
                    (t.description ? `<section class="kx-sheet-section"><h3>${L('About', 'نبذة')}</h3><p dir="auto">${esc(t.description)}</p></section>` : '') +
                    (entries ? `<section class="kx-sheet-section"><h3>${L('Teams', 'الفرق')}</h3><ul class="kx-sheet-people">${entries}</ul></section>` : ''),
                actions}));
        } catch { if (v === version) failed(kind); }
    }
    // Owner and player reservations: the /bookings/{id} record plus what the row already shows (player, money split).
    async function showBooking(id, row) {
        const kind = L('Reservation', 'حجز'), v = loading(kind);
        try {
            const b = await get('/bookings/' + id);
            if (v !== version) return;
            const cell = label => row?.querySelector(`td[data-label="${label}"]`);
            const player = cell('Player')?.textContent.trim();
            // The payment line has its own fact below, so the earnings breakdown leaves it out.
            const smalls = [...(cell('Price')?.querySelectorAll('small:not(.kx-pay)') || [])].map(s => s.textContent.trim()).filter(Boolean);
            const fieldId = row?.querySelector('a[href*="field-details"]')?.href.match(/id=(\d+)/)?.[1];
            const field = fieldId ? await get('/api/fields/' + fieldId).catch(() => null) : null;
            if (v !== version) return;
            const actions = rowActions(row);
            done(frame({kind, image: field?.photo, title: half(b.fieldName), status: b.status === 'Confirmed' && b.ended ? 'Ended' : b.status,
                subtitle: esc([b.area, b.city].filter(Boolean).join(', ')),
                facts: fact(I.hash, L('Reference', 'رقم الحجز'), '#' + esc(b.id)) + (player ? fact(I.user, L('Player', 'اللاعب'), esc(player)) : '') +
                    fact(I.date, L('Date', 'التاريخ'), esc(day(b.startsAt))) + fact(I.clock, L('Session', 'الجلسة'), span(time(b.startsAt) + '–' + time(b.endsAt)) + ` <small>${b.durationMinutes} ${L('min', 'دقيقة')}</small>`) +
                    fact(I.money, role === 'owner' ? L('Gross', 'الإجمالي') : L('Total', 'المجموع'), esc(Number(b.price).toFixed(2) + ' ' + L('JOD', 'د.أ'))) + fact(I.card, L('Payment', 'الدفع'), esc(payText(b.paymentStatus))),
                extra: (role === 'owner' && smalls.length ? `<section class="kx-sheet-section"><h3>${L('Earnings breakdown', 'تفاصيل الأرباح')}</h3><ul class="kx-sheet-lines">${smalls.map(s => `<li>${esc(s)}</li>`).join('')}</ul></section>` : '') +
                    (b.financialReview ? `<p class="kx-sheet-note">${L('This reservation is in manual financial review.', 'هذا الحجز قيد المراجعة المالية اليدوية.')}</p>` : '') +
                    (b.cancelledAt ? `<p class="kx-sheet-note">${L('Cancelled', 'أُلغي في')} ${esc(day(b.cancelledAt) + ' · ' + time(b.cancelledAt))}</p>` : ''),
                actions}));
        } catch { if (v === version) failed(kind); }
    }
    // Admin ledgers (reservation history, field review, feedback) are read-only rows; the sheet is built from them.
    function cells(row) { return [...row.cells].map(c => c.cloneNode(true)); }
    // Date cells carry a readable Amman time in data-when; older markup has it as the cell text.
    // In Arabic the month reads in Arabic ("20 ديسمبر 2026 · 16:00"); data-when itself stays English for the charts.
    const AR_MONTHS = {Jan: 'يناير', Feb: 'فبراير', Mar: 'مارس', Apr: 'أبريل', May: 'مايو', Jun: 'يونيو', Jul: 'يوليو', Aug: 'أغسطس', Sep: 'سبتمبر', Oct: 'أكتوبر', Nov: 'نوفمبر', Dec: 'ديسمبر'};
    const whenText = cell => {
        const when = cell?.querySelector('[data-when]')?.dataset.when || cell?.textContent.trim() || '';
        return ar() ? when.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/, m => AR_MONTHS[m]) : when;
    };
    async function showLedgerRow(row) {
        const ledger = row.closest('#sqlWorkspaceRecords'), kindKey = ledger?.dataset.kind;
        // Fields have city / format / price columns; the date and status are always the last two cells.
        const all = cells(row).filter(c => !c.classList.contains('kx-col-actions')), [first, details] = all, [date, status] = all.slice(-2);
        const cityFormatPrice = ['City', 'Format', 'Price'].map(l => row.querySelector(`td[data-label="${l}"]`)?.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' · ');
        first.querySelectorAll('small').forEach(s => s.remove());
        const title = (row.cells[0].querySelector('a[title], button[title]')?.title || first.textContent).replace('↗', '').trim(), context = row.cells[0].querySelector('small')?.textContent.trim();
        const link = row.cells[0].querySelector('a[href*="field-details"]'), fieldId = link?.href.match(/id=(\d+)/)?.[1];
        const statusText = statusOf(status);
        if (kindKey === 'fields' && fieldId) return showField(fieldId);
        if (kindKey === 'fields') {
            frame({kind: L('Field', 'ملعب'), title: half(title), status: statusText, subtitle: esc(other(title)),
                facts: fact(I.user, L('Owner', 'المالك'), esc(context)) + fact(I.ball, L('City · format · price', 'المدينة · النوع · السعر'), esc(cityFormatPrice || details.textContent.trim()), true) + fact(I.date, L('Listed', 'تاريخ الإضافة'), esc(whenText(date))),
                extra: `<p class="kx-sheet-note">${L('This field is not public right now, so it has no public listing.', 'هذا الملعب غير منشور حالياً، لذلك لا توجد له صفحة عامة.')}</p>`});
            (window.KicksDialogs?.open || (d => d.showModal()))(sheet); done(sheet); return;
        }
        if (kindKey === 'feedback') {
            // Feedback columns: Name, Rating, Details, Received; read by label so the column order does not matter.
            const by = l => row.querySelector(`td[data-label="${l}"]`);
            const details = by('Details') || all[1], date = by('Received') || all.at(-2), status = by('Rating') || all.at(-1);
            const rated = status.querySelector('[data-rating]')?.dataset.rating, score = rated ?? String(statusOf(status)).match(/\d/)?.[0];
            const ratingHtml = score != null ? `<span class="kx-stars"><b class="kx-stars-num">${esc(score)}</b><span class="kx-stars-row" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<i${i <= +score ? ' class="on"' : ''}>★</i>`).join('')}</span></span>` : esc(statusOf(status));
            frame({kind: L('Feedback', 'رأي'), title, status: null, subtitle: context ? `<a class="kx-sheet-mail" href="mailto:${esc(context)}">${I.mail}<span dir="ltr">${esc(context)}</span></a>` : '',
                facts: fact(I.star, L('Rating', 'التقييم'), ratingHtml) + fact(I.date, L('Sent', 'أُرسل'), esc(whenText(date))),
                extra: `<section class="kx-sheet-section"><h3>${L('Message', 'الرسالة')}</h3><blockquote dir="auto">${esc(details.textContent.trim())}</blockquote></section>`});
            (window.KicksDialogs?.open || (d => d.showModal()))(sheet); done(sheet); return;
        }
        const kind = L('Reservation', 'حجز'), v = loading(kind);
        const split = details.dataset.kxSplit ? [details.querySelector('small')?.textContent.split('·')[0], details.querySelector('strong')?.textContent, details.querySelector('small')?.textContent.split('·')[1]] : details.textContent.split('·');
        const [ref, player, minutes] = split.map(s => String(s || '').trim());
        const field = fieldId ? await get('/api/fields/' + fieldId).catch(() => null) : null;
        if (v !== version) return;
        done(frame({kind, image: field?.photo, title: half(title), status: statusText, subtitle: esc([field?.area, field?.city].filter(Boolean).join(', ')),
            facts: fact(I.hash, L('Reference', 'رقم الحجز'), esc(ref)) + fact(I.user, L('Player', 'اللاعب'), esc(player)) +
                fact(I.date, L('Session · Amman', 'الجلسة · عمّان'), esc(whenText(date))) + fact(I.clock, L('Duration', 'المدة'), esc(minutes)) +
                (field ? fact(I.money, L('Field price per hour', 'سعر الملعب للساعة'), esc(money(field.price))) + fact(I.ball, L('Format', 'النوع'), esc(field.type)) : ''),
            extra: `<p class="kx-sheet-note">${L('Read-only review. Players and owners manage their own reservations.', 'عرض للمراجعة فقط. يدير اللاعبون وأصحاب الملاعب حجوزاتهم بأنفسهم.')}</p>`,
            actions: fieldId ? [{label: L('View public listing', 'عرض صفحة الملعب'), href: '/Pages/Fields/field-details.html?id=' + fieldId}] : []}));
    }
    async function showAdminRecent(row) {
        const cell = label => row.querySelector(`td[data-label="${label}"]`);
        const name = cell('Field')?.querySelector('a, .kx-cell-button'), title = name?.title || name?.textContent.trim() || '';
        const fieldId = row.dataset.fieldId, ref = '#' + row.dataset.bookingId;
        const minutes = cell('Field')?.querySelector('small')?.textContent.split('·')[1]?.trim() || '';
        const price = cell('Price')?.textContent.replace(/\s+/g, ' ').trim() || '';
        const kind = L('Reservation', 'حجز'), v = loading(kind);
        const field = fieldId ? await get('/api/fields/' + fieldId).catch(() => null) : null;
        if (v !== version) return;
        done(frame({kind, image: field?.photo, title: half(title), status: statusOf(cell('Status')), subtitle: esc([field?.area, field?.city].filter(Boolean).join(', ')),
            facts: fact(I.hash, L('Reference', 'رقم الحجز'), esc(ref)) + fact(I.user, L('Player', 'اللاعب'), esc(row.dataset.player || '')) +
                fact(I.date, L('Session · Amman', 'الجلسة · عمّان'), esc(whenText(cell('Session')))) + fact(I.clock, L('Duration', 'المدة'), esc(minutes)) +
                fact(I.money, L('Price', 'السعر'), esc(price)) + (field ? fact(I.ball, L('Format', 'النوع'), esc(field.type)) : ''),
            extra: `<p class="kx-sheet-note">${L('Read-only review. Players and owners manage their own reservations.', 'عرض للمراجعة فقط. يدير اللاعبون وأصحاب الملاعب حجوزاتهم بأنفسهم.')}</p>`,
            actions: [{label: L('All bookings', 'كل الحجوزات'), href: '#bookings'}].concat(fieldId ? [{label: L('View public listing', 'عرض صفحة الملعب'), href: '/Pages/Fields/field-details.html?id=' + fieldId}] : [])}));
    }
    // Admin payment review: one row per payment operation, shown in full in the sheet.
    function showPayment(row) {
        const cell = label => row.querySelector(`td[data-label="${label}"]`);
        const op = cell('Operation'), smalls = [...op.querySelectorAll('small')].map(s => s.dataset.kxFull || s.textContent.trim());
        const title = op.querySelector('.kx-cell-button')?.textContent.trim() || op.childNodes[0]?.textContent.trim();
        const amount = cell('Amount') || cell('JOD price'), alloc = cell('Booking allocation');
        const jod = amount?.querySelector('.kx-amount')?.textContent.trim() || amount?.childNodes[0]?.textContent.trim() || '';
        const usd = cell('USD test amount'), usdText = amount?.querySelector('.kx-usd')?.textContent.replace(/\s*(test|تجريبي)$/, '').trim() || usd?.childNodes[0]?.textContent.trim() || '';
        // The split in plain words, from the allocation cell's data (no rate tables or accounting jargon).
        const split = alloc?.dataset.booking === 'yes' ? `<section class="kx-sheet-section"><h3>${L('How it splits', 'توزيع المبلغ')}</h3><ul class="kx-sheet-lines">`
            + `<li>${L('Platform', 'الموقع')} (${esc(alloc.dataset.rate || '0')}%): <b>${esc(alloc.dataset.site || '0.00')} JOD</b></li>`
            + `<li>${L('Field owner', 'صاحب الملعب')}: <b>${esc(alloc.dataset.venue || '0.00')} JOD</b></li></ul>`
            + (alloc.dataset.counted === 'yes' ? '' : `<p class="kx-sheet-note">${L('Not counted in the totals yet: this payment did not complete.', 'لا يدخل في المجاميع بعد لأن الدفع لم يكتمل.')}</p>`) + '</section>' : '';
        const actions = [];
        cell('Review')?.querySelectorAll('button, a[href]').forEach(control => {
            const label = control.textContent.trim(); if (!label) return;
            actions.push(control.tagName === 'A' ? {label, href: control.getAttribute('href'), primary: true} : {label, primary: true, run: () => control.click()});
        });
        frame({kind: L('Payment', 'دفعة'), title, status: statusOf(cell('Status')), subtitle: esc(half(smalls[0] || '')),
            facts: fact(I.user, L('Paid by', 'دفع بواسطة'), esc(cell('Paid by')?.textContent.trim())) + fact(I.date, L('Created · Amman', 'التاريخ · عمّان'), esc((smalls[1] || '').replace(/\s*·\s*(Amman|عمّان|عمان)\s*$/, '').replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/, m => ar() ? AR_MONTHS[m] : m))) +
                (cell('Review')?.textContent.trim().length > 1 ? fact(I.card, L('Review', 'المراجعة'), L('Manual financial review required', 'تحتاج مراجعة مالية يدوية')) : '') +
                fact(I.money, L('Amount', 'المبلغ'), esc(jod)) +
                fact(I.card, L('Charged (test)', 'المبلغ المدفوع (تجريبي)'), esc(usdText.replace(/^≈\s*/, ''))),
            extra: split,
            actions});
        (window.KicksDialogs?.open || (d => d.showModal()))(sheet); done(sheet);
    }
    // Admin accounts: who it is, what they asked for, their ownership proof and the decision. The sheet drives the row's
    // own form, which stays in the page (hidden), so the id, concurrency stamp, antiforgery token and the reject /
    // deactivate confirmation (phase8-ui.js) work exactly as before.
    const ROLE_WORD = {player: ['Player', 'لاعب'], owner: ['Field owner', 'صاحب ملعب'], admin: ['Administrator', 'مشرف']};
    const roleWord = r => ROLE_WORD[r] ? L(...ROLE_WORD[r]) : L('No role yet', 'بدون دور');
    const docIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>';
    function showAccount(row) {
        const name = row.querySelector('.table-primary')?.textContent.trim() || '';
        const email = row.querySelector('.data-email bdi')?.textContent.trim() || '';
        const reviewed = row.querySelector('.kx-reviewed')?.textContent.trim();
        const docs = [...row.querySelectorAll('a.account-document')];
        const reviewForm = row.querySelector('.account-review-source form');
        const statusForm = row.querySelector('form[action$="/accounts/status"]'), statusButton = statusForm?.querySelector('button[name=Status]');
        const requested = row.dataset.requested;
        let choice = reviewForm?.elements.AssignedRole?.value || (requested === 'owner' ? 'owner' : 'player');
        const proof = docs.length
            ? `<section class="kx-sheet-section"><h3>${L('Ownership proof', 'إثبات الملكية')}</h3><ul class="kx-sheet-docs">${docs.map(a => `<li><a href="${esc(a.getAttribute('href'))}" download>${docIcon}<bdi>${esc(a.title || a.textContent.trim())}</bdi><span>${L('Download', 'تنزيل')}</span></a></li>`).join('')}</ul></section>`
            : '';
        const decision = reviewForm ? `<section class="kx-sheet-section kx-sheet-decision"><h3>${L('Decision', 'القرار')}</h3>
            <label class="kx-sheet-choice"><span>${L('Assigned role', 'الدور المعيّن')}</span><select data-kx-role><option value="player">${L('Player', 'لاعب')}</option><option value="owner">${L('Field owner', 'صاحب ملعب')}</option></select></label>
            <p class="kx-sheet-note" data-kx-proof-warning hidden>${L('Approving as a field owner needs an ownership document, and this request has none.', 'الموافقة كصاحب ملعب تتطلب مستند ملكية، وهذا الطلب لا يتضمن أي مستند.')}</p></section>` : '';
        const submitReview = value => {
            const button = reviewForm?.querySelector(`button[name=Decision][value="${value}"]`);
            if (!reviewForm?.isConnected || !button) return;
            reviewForm.elements.AssignedRole.value = choice;
            reviewForm.requestSubmit(button);
        };
        const actions = reviewForm
            ? [{label: L('Approve', 'قبول'), primary: true, run: () => submitReview('approve')}, {label: L('Reject', 'رفض'), danger: true, run: () => submitReview('reject')}]
            : statusButton ? [{label: statusButton.value === 'Inactive' ? L('Deactivate', 'إيقاف') : L('Reactivate', 'إعادة تفعيل'), danger: statusButton.value === 'Inactive', primary: statusButton.value !== 'Inactive',
                run: () => statusForm.isConnected && statusForm.requestSubmit(statusButton)}] : [];
        frame({kind: L('Account', 'حساب'), title: name, status: statusOf(row.querySelector('td[data-label="Status"]')),
            facts: fact(I.mail, L('Email', 'البريد الإلكتروني'), `<a class="kx-sheet-mail" href="mailto:${esc(email)}"><span dir="ltr">${esc(email)}</span></a>`, true) +
                fact(I.user, L('Requested role', 'الدور المطلوب'), esc(roleWord(requested))) + fact(I.user, L('Current role', 'الدور الحالي'), esc(roleWord(row.dataset.role))) +
                (reviewed ? fact(I.date, L('Review', 'المراجعة'), esc(reviewed), true) : ''),
            extra: decision + proof, actions});
        const select = sheet.querySelector('[data-kx-role]'), warning = sheet.querySelector('[data-kx-proof-warning]');
        const warn = () => { if (warning) warning.hidden = !(choice === 'owner' && !docs.length); };
        if (select) { select.value = choice; select.addEventListener('change', () => { choice = select.value; warn(); }); warn(); }
        (window.KicksDialogs?.open || (d => d.showModal()))(sheet); done(sheet);
    }
    async function showTeam(id) {
        const kind = L('Team', 'فريق'), v = loading(kind);
        try {
            const t = await get('/api/teams/' + id);
            if (v !== version) return;
            const members = (t.members || []).map(m => `<li><span aria-hidden="true">${esc(String(m.name || '').trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0]).join(''))}</span><div><strong dir="auto">${esc(m.name)}</strong><small>${esc([m.position, m.role === 'Captain' ? L('Captain', 'القائد') : ''].filter(Boolean).join(' · '))}</small></div></li>`).join('');
            const count = (t.members || []).length;
            done(frame({kind, image: t.logo, title: t.name, status: t.open ? L('Open', 'مفتوح') : null, subtitle: esc([t.area, t.city].filter(Boolean).join(' · ')),
                facts: fact(I.ball, L('Format', 'النوع'), esc(t.format)) + fact(I.level, L('Level', 'المستوى'), esc(t.level)) +
                    fact(I.user, L('Captain', 'القائد'), esc(t.captain)) + fact(I.date, L('Usually plays', 'موعد اللعب المعتاد'), esc(t.schedule)),
                extra: meter(count, t.capacity, L('Squad', 'التشكيلة')) +
                    (t.bio ? `<section class="kx-sheet-section"><h3>${L('About', 'نبذة')}</h3><p dir="auto">${esc(t.bio)}</p></section>` : '') +
                    (members ? `<section class="kx-sheet-section"><h3>${L('Players', 'اللاعبون')}</h3><ul class="kx-sheet-people">${members}</ul></section>` : ''),
                actions: [{label: t.isCaptain ? L('Manage team', 'إدارة الفريق') : L('Open team page', 'صفحة الفريق'), href: '/Pages/Teams/teams.html?team=' + id, primary: !!t.isCaptain}]}));
            sheet.querySelector('.kx-sheet-top')?.classList.add('is-logo');
        } catch { if (v === version) failed(kind); }
    }
    const routes = [[/field-details\.html\?id=(\d+)/, showField], [/game-details\.html\?id=(\d+)/, showGame], [/tournament-details\.html\?id=(\d+)/, showTournament], [/teams\.html\?team=(\d+)/, showTeam]];
    document.addEventListener('click', event => {
        if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const view = document.querySelector('#dashboardView');
        const target = event.target instanceof Element ? event.target : null;
        if (!target || !view?.contains(target)) return;
        // Admin overview "Recent bookings": the row opens that booking's sheet (built from the row; the admin cannot fetch
        // another person's booking), instead of jumping to the whole Bookings section.
        const adminRecent = role === 'admin' && target.closest('#sqlOverview tbody tr[data-booking-id]');
        if (adminRecent) { event.preventDefault(); opener = target.closest('a, button') || adminRecent; showAdminRecent(adminRecent); return; }
        const recent = target.closest('[data-kx-booking]');
        if (recent) { event.preventDefault(); opener = recent; showBooking(recent.dataset.kxBooking, null); return; }
        const viewButton = target.closest('[data-booking-view]');
        if (viewButton) { event.preventDefault(); event.stopImmediatePropagation(); opener = viewButton; showBooking(viewButton.dataset.bookingView, viewButton.closest('tr')); return; }
        // Admin accounts: the row, its name or its Review button opens the account sheet. Document links download,
        // and the inline Deactivate / Reactivate form keeps working as it is.
        const accountRow = target.closest('#serverAccounts tr[data-account-id]');
        if (accountRow && !target.closest('a[href], form, select, input, textarea')) { event.preventDefault(); opener = target.closest('button') || accountRow.querySelector('.kx-cell-button') || accountRow; showAccount(accountRow); return; }
        const paymentRow = target.closest('tr[data-kx-sheet=payment]');
        if (paymentRow && !target.closest('button:not(.kx-cell-button), a[href], input, select, textarea')) { event.preventDefault(); opener = paymentRow.querySelector('.kx-cell-button') || paymentRow; showPayment(paymentRow); return; }
        const ledgerRow = target.closest('#sqlWorkspaceRecords tbody tr');
        if (ledgerRow && ledgerRow.cells.length >= 4 && !target.closest('button:not(.kx-cell-button)')) { event.preventDefault(); opener = ledgerRow.querySelector('a, .kx-cell-button') || ledgerRow; showLedgerRow(ledgerRow); return; }
        const link = target.closest('a[href]');
        if (link) {
            for (const [pattern, show] of routes) { const m = link.getAttribute('href').match(pattern); if (m) { event.preventDefault(); opener = link; show(m[1], link.closest('tr')); return; } }
            return;
        }
        // A click anywhere on a row that has a details link opens that link's sheet.
        const row = target.closest('tbody tr');
        if (row && !target.closest('button, input, select, textarea, label')) {
            const inner = row.querySelector('[data-booking-view]') || row.querySelector('[data-kx-booking]') || row.querySelector('a[href*="-details.html?id="], a[href*="teams.html?team="]');
            if (inner) { event.preventDefault(); inner.click(); }
        }
    }, true);
    // Sets text only when it differs, so the observer that calls enhance() never loops on its own writes.
    const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    // A control's English words, even when the dashboard shows them in Arabic (the translator keeps them on __kxEn).
    const enText = el => [...el.childNodes].map(n => n.nodeType === 3 ? (n.__kxEn ?? n.textContent) : n.nodeType === 1 ? enText(n) : '').join('').replace(/\s+/g, ' ').trim();
    // The views render the table markup (row buttons, bilingual names, player and reference, sheet-only lines).
    // What stays here is behaviour that depends on the role or the page language: row hover, sheet links,
    // action tones, the overview "View" button and accessible names.
    // Table words in the page language: headers, card labels (data-label-ar, used by CSS) and status pills.
    // The English stays the source: data-label and data-status are what scripts and colours read.
    const HEAD_AR = {Field: 'الملعب', Pitch: 'الملعب', Player: 'اللاعب', Session: 'الموعد', Price: 'السعر', 'Price / hour': 'السعر / ساعة',
        'Gross / net': 'الإجمالي / الصافي', Total: 'المجموع', Status: 'الحالة', Actions: 'الإجراءات', Details: 'التفاصيل', Listed: 'تاريخ الإضافة',
        Account: 'الحساب', Role: 'الدور', Review: 'المراجعة', Operation: 'العملية', 'Paid by': 'الدافع', Amount: 'المبلغ',
        'Booking allocation': 'توزيع الحجز', Name: 'الاسم', Received: 'تاريخ الاستلام', Rating: 'التقييم', City: 'المدينة', Format: 'الحجم', 'Last 30 days': 'آخر 30 يوماً',
        Game: 'المباراة', Tournament: 'البطولة', 'Kick-off': 'موعد البداية', Starts: 'تبدأ', Players: 'اللاعبون', Teams: 'الفرق'};
    function headLabel(th) {
        let label = th.querySelector('.kx-th-label, .kx-sr-only');
        if (!label) { label = document.createElement('span'); label.className = 'kx-th-label'; label.textContent = th.textContent.trim(); th.textContent = ''; th.append(label); }
        if (!th.dataset.kxHead) th.dataset.kxHead = label.textContent.trim();
        return label;
    }
    function localizeTables(view) {
        view.querySelectorAll('table thead th').forEach(th => setText(headLabel(th), L(th.dataset.kxHead, HEAD_AR[th.dataset.kxHead] || th.dataset.kxHead)));
        view.querySelectorAll('table td[data-label]').forEach(td => { const ar = HEAD_AR[td.dataset.label]; if (ar && td.dataset.labelAr !== ar) td.dataset.labelAr = ar; });
        view.querySelectorAll('table .kx-status[data-status]').forEach(pill => setText(pill, statusText(pill.dataset.display || pill.dataset.status)));
    }
    // Dashboard words in Arabic: section headings, descriptions, buttons, filter labels, options and placeholders.
    // The views and scripts keep writing English; this swaps each known phrase in place and puts the English back
    // when the page returns to English. Data (names, cities, emails) is never in the dictionary, so it stays as is.
    // Text is changed on its own text node (no new elements), so the observers that run enhance() never loop.
    const UI_AR = {
        // Screen-reader labels and tooltips (aria-label, title) across the dashboard.
        Workspace: 'لوحة التحكم', 'KICKS home': 'الصفحة الرئيسية لـ KICKS', 'Close navigation': 'إغلاق القائمة', 'Open navigation': 'فتح القائمة',
        'Dashboard navigation': 'قائمة لوحة التحكم', 'Filter listed activities by Amman date': 'تصفية النشاطات حسب التاريخ بتوقيت عمّان',
        'Close editor': 'إغلاق المحرّر', 'Close payment': 'إغلاق الدفع', 'Result pages': 'صفحات النتائج', 'Your profile': 'ملفك الشخصي',
        'Booking revenue': 'إيرادات الحجوزات', 'Previous page': 'الصفحة السابقة', 'Next page': 'الصفحة التالية', Filter: 'تصفية', Ratings: 'التقييمات',
        'No teams yet': 'ما في فرق بعد', 'No games yet': 'ما في مباريات بعد', 'No tournaments yet': 'ما في بطولات بعد', 'No challenges yet': 'ما في تحديات بعد',
        'Create a team or ask to join one, and it will show here.': 'أنشئ فريقًا أو اطلب الانضمام لفريق، ورح يظهر هون.', 'Join an open game and it will show here, with its date and pitch.': 'انضم لمباراة مفتوحة، ورح تظهر هون مع موعدها وملعبها.',
        'Enter your team in a tournament and it will show here.': 'سجّل فريقك ببطولة، ورح تظهر هون.', "Select Sent or Received to review your team's challenges.": 'اختر المرسلة أو المستلمة لتراجع تحديات فريقك.',
        'Try a different search': 'جرّب بحثًا مختلفًا', 'Clear your search to see the full list.': 'امسح البحث لتشوف القائمة كاملة.', 'Clear search': 'مسح البحث',
        'Platform overview': 'نظرة عامة على المنصة', 'Review accounts, reservations and payments.': 'راجع الحسابات والحجوزات والمدفوعات.',
        'Review requests': 'مراجعة الطلبات', 'Payment review': 'مراجعة المدفوعات', 'Awaiting approval': 'بانتظار الموافقة', 'Player and owner requests': 'طلبات اللاعبين وأصحاب الملاعب',
        'Payment reviews': 'مراجعات الدفع', 'Online payments · manual review': 'المدفوعات الإلكترونية · مراجعة يدوية', Accounts: 'الحسابات', 'All account statuses': 'جميع حالات الحسابات',
        Fields: 'الملاعب', 'Published and archived': 'المنشورة والمؤرشفة', 'Booking status': 'حالة الحجوزات', 'View bookings': 'عرض الحجوزات', 'total reservations': 'إجمالي الحجوزات',
        'Upcoming activity': 'النشاط القادم', Tournament: 'بطولة', 'Open game': 'مباراة مفتوحة', Show: 'عرض', 'All listed': 'الكل', Today: 'اليوم', '7 days': '7 أيام', '30 days': '30 يومًا',
        'No listed activities in this period.': 'لا توجد أنشطة في هذه الفترة.', 'Recent bookings': 'أحدث الحجوزات',
        'Upcoming bookings': 'الحجوزات القادمة', 'Your next reservations, soonest first.': 'حجوزاتك القادمة، الأقرب أولاً.',
        'Your next booking': 'حجزك القادم', 'View booking': 'عرض الحجز', 'In progress': 'جارية', 'ends': 'ينتهي',
        'Your football starts here': 'كرة القدم تبدأ من هنا', 'Find a local pitch or join an Open Game. Your reservations and upcoming activity will appear here.': 'اعثر على ملعب قريب أو انضم إلى مباراة مفتوحة. ستظهر هنا حجوزاتك ونشاطك القادم.',
        'Explore Open Games': 'استكشف المباريات المفتوحة', 'Football is better together': 'كرة القدم أجمل مع فريق', 'Create a team or find your place in a squad.': 'أنشئ فريقاً أو ابحث عن مكانك في تشكيلة.', 'Explore teams': 'استكشف الفرق',
        'The five latest reservations.': 'آخر خمسة حجوزات.', 'View all': 'عرض الكل',
        'Five most recently created reservations': 'آخر خمسة حجوزات أُنشئت', 'Stripe TEST MODE ONLY · No automatic refunds, commissions or payouts.': 'وضع اختبار Stripe فقط · لا استرداد تلقائي ولا عمولات ولا تحويلات.',
        Bookings: 'الحجوزات', 'Review reservations, session times and booking status.': 'راجع الحجوزات ومواعيد الجلسات وحالاتها.', Overview: 'نظرة عامة',
        'Reservation history': 'سجل الحجوزات', Search: 'بحث', 'Field, player or status': 'الملعب أو اللاعب أو الحالة', 'Field review': 'مراجعة الملاعب',
        'Field, city or owner': 'الملعب أو المدينة أو المالك', 'Review pitches, locations and availability.': 'راجع الملاعب ومواقعها وتوفرها.',
        'Game schedule': 'جدول المباريات', 'Open game directory': 'دليل المباريات المفتوحة', 'Browse all': 'تصفح الكل', 'Search games': 'ابحث في المباريات',
        'Open games': 'المباريات المفتوحة', 'Browse fixtures, kick-off times and player places.': 'تصفح المباريات ومواعيد انطلاقها والأماكن المتاحة للاعبين.',
        Tournaments: 'البطولات', 'Tournament calendar': 'تقويم البطولات', 'Open tournament directory': 'دليل البطولات', 'Search tournaments': 'ابحث في البطولات',
        'Follow tournament dates, venues and team entries.': 'تابع مواعيد البطولات وملاعبها والفرق المشاركة.',
        'Registration & account access': 'التسجيل وصلاحيات الحسابات', 'Review requests and assign one account role. Ownership proof is required for field owners.': 'راجع الطلبات وحدد دورًا واحدًا لكل حساب. يلزم إثبات الملكية لأصحاب الملاعب.',
        'Find an account': 'ابحث عن حساب', Status: 'الحالة', 'All statuses': 'جميع الحالات', Approve: 'قبول', Reject: 'رفض', Reactivate: 'إعادة تفعيل', Deactivate: 'إيقاف',
        'Name or email': 'الاسم أو البريد الإلكتروني', Player: 'لاعب', 'Field owner': 'صاحب ملعب', Users: 'المستخدمون',
        'Review access requests and manage account status.': 'راجع طلبات الانضمام وأدر حالة الحسابات.', Feedback: 'الآراء',
        'CliQ local simulation history · separate from Stripe': 'سجل محاكاة CliQ المحلية · منفصل عن Stripe', 'Stripe sandbox payments': 'مدفوعات Stripe التجريبية', 'Loading payments…': 'جارٍ تحميل المدفوعات…',
        'Needs financial review': 'تحتاج مراجعة مالية', 'All payments': 'كل المدفوعات',
        'No bookings to show': 'لا توجد حجوزات لعرضها', 'Find your next pitch to reserve a session.': 'ابحث عن ملعبك القادم واحجز جلسة.', 'Reservations for your fields will appear here.': 'ستظهر هنا حجوزات ملاعبك.',
        'Booking allocation from verified successful Stripe TEST payments only. Pending payments, cancellations, financial reviews and CliQ simulations are excluded. No cash payout or separate transfer; gateway fees are not calculated here.': 'يُحتسب توزيع الحجز من مدفوعات Stripe التجريبية الناجحة والمؤكدة فقط. تُستثنى المدفوعات المعلّقة والإلغاءات والمراجعات المالية ومحاكاة CliQ. لا يوجد صرف نقدي ولا تحويل منفصل، ولا تُحتسب رسوم بوابة الدفع هنا.',
        'Review sandbox transactions and payments requiring attention.': 'راجع المعاملات التجريبية والمدفوعات التي تحتاج إلى متابعة.',
        'Community feedback': 'آراء المجتمع', 'Name or message': 'الاسم أو الرسالة', 'Read community feedback and ratings.': 'اطّلع على آراء المجتمع وتقييماته.',
        'Direct messages': 'الرسائل المباشرة', 'Keep your football plans in one conversation.': 'اجمع خطط مبارياتك في محادثة واحدة.', Refresh: 'تحديث',
        Contacts: 'جهات الاتصال', 'Find a contact': 'ابحث عن جهة اتصال', 'Your next conversation starts here.': 'محادثتك القادمة تبدأ من هنا.',
        'Choose a contact to discuss a booking, arrange a match or keep in touch with your football community.': 'اختر جهة اتصال لمناقشة حجز أو ترتيب مباراة أو التواصل مع مجتمعك الكروي.',
        'Your conversations are only visible to you and the recipient.': 'لا يرى محادثاتك إلا أنت والطرف الآخر.', 'Refresh to check for new messages': 'اضغط تحديث لعرض الرسائل الجديدة',
        'Search by name…': 'ابحث بالاسم…', 'Write a message…': 'اكتب رسالة…', 'Loading conversations…': 'جارٍ تحميل المحادثات…', Messages: 'الرسائل', 'Read conversations and reply to your contacts.': 'اقرأ المحادثات وردّ على جهات اتصالك.',
        'My profile': 'ملفي الشخصي', 'Manage your account information and preferences.': 'أدر معلومات حسابك وتفضيلاتك.',
        'View your account information and contact details.': 'اطّلع على معلومات حسابك وبيانات التواصل.',
        'SITE PRESENTATION': 'واجهة الموقع', 'Make KICKS feel at home': 'عرّف زوار KICKS بالمنصة', 'Update the public introduction and contact text.': 'حدّث نص التعريف العام ومعلومات التواصل.',
        'Introduction title (required)': 'عنوان التعريف (مطلوب)', 'Introduction description (required)': 'وصف التعريف (مطلوب)', 'City (required)': 'المدينة (مطلوبة)',
        'Public contact text': 'نص التواصل العام', 'Save presentation': 'حفظ التغييرات',
        'The platform share is deducted from the booking total. The customer total does not increase. New bookings only.': 'تُخصم حصة المنصة من إجمالي الحجز، ولا يزيد المبلغ على العميل. تنطبق على الحجوزات الجديدة فقط.',
        'All-time totals, whatever the filters or page.': 'إجماليات كل الفترات، مهما كانت الفلاتر أو الصفحة.', 'Stripe TEST allocation': 'توزيع مدفوعات Stripe التجريبية',
        'Booking commission': 'عمولة الموقع', 'Platform commission (%)': 'نسبة الموقع (%)', 'Save commission': 'حفظ النسبة',
        'Only verified successful Stripe booking payments count toward the platform share. Pending, failed, cancelled and CliQ simulations do not count. Existing bookings keep their original percentage.': 'تُحتسب حصة المنصة من مدفوعات Stripe الناجحة والمؤكدة فقط، ولا تُحتسب المدفوعات المعلّقة أو الفاشلة أو الملغاة أو محاكاة CliQ. تحتفظ الحجوزات الحالية بنسبتها الأصلية.',
        'Test allocation only: no bank transfers, payouts or automatic refunds. Payments flagged for financial review are excluded.': 'توزيع تجريبي فقط: لا تحويلات بنكية ولا صرف ولا استرداد تلقائي. تُستثنى المدفوعات المحالة إلى المراجعة المالية.',
        'Site settings': 'إعدادات الموقع', "Manage the site's public information and contact details.": 'أدر معلومات الموقع العامة وبيانات التواصل.',
        'Venue operations': 'إدارة الملاعب', 'Manage your venues, reservations and competitions in one place.': 'أدر ملاعبك وحجوزاتك ومنافساتك من مكان واحد.',
        'Manage fields': 'إدارة الملاعب', 'Your fields': 'ملاعبك', 'All reservation statuses': 'جميع حالات الحجوزات', 'Your active games': 'مبارياتك النشطة',
        'Players joined': 'اللاعبون المنضمون', 'Across your active Open Games': 'في مبارياتك المفتوحة النشطة', 'Your active tournaments': 'بطولاتك النشطة',
        'My fields': 'ملاعبي', 'Add field': 'إضافة ملعب', Restore: 'استعادة', Edit: 'تعديل', Archive: 'أرشفة',
        'Your field bookings': 'حجوزات ملاعبك', 'Sessions of 1 or 2 hours, between 13:00 and 23:00.': 'جلسات مدتها ساعة أو ساعتين، بين الساعة 13:00 و23:00.',
        'Total paid booking revenue': 'إجمالي إيرادات الحجوزات المدفوعة', 'Platform commission deducted': 'عمولة المنصة المخصومة', 'Net owner earnings': 'صافي أرباح المالك',
        'All-time totals, independent of list filters and pages. CliQ simulations, unpaid/cancelled bookings and financial reviews are excluded. Test allocation before gateway fees; no cash payout.': 'إجماليات كل الفترات، بغض النظر عن الفلاتر والصفحات. تُستثنى محاكاة CliQ والحجوزات غير المدفوعة أو الملغاة والمراجعات المالية. توزيع تجريبي قبل رسوم بوابة الدفع، ولا يوجد صرف نقدي.',
        'Search bookings': 'ابحث في الحجوزات', 'All bookings': 'كل الحجوزات', 'Upcoming / in progress': 'القادمة والجارية', History: 'السجل', Apply: 'تطبيق',
        'All times are Amman time.': 'كل الأوقات بتوقيت عمّان.', 'Reservations, session times, payment status and available actions': 'الحجوزات ومواعيد الجلسات وحالة الدفع والإجراءات المتاحة',
        View: 'عرض', Complete: 'إتمام', 'Field, city or status': 'الملعب أو المدينة أو الحالة', 'Create Open Game': 'إنشاء مباراة مفتوحة', 'Organised by me': 'من تنظيمي',
        Goalkeeper: 'حارس مرمى', Defender: 'مدافع', Midfielder: 'لاعب وسط', Forward: 'مهاجم', 'Games & players': 'المباريات واللاعبون',
        'Matchday overview': 'نظرة على يوم المباراة', 'Your reservations, team and upcoming football, together.': 'حجوزاتك وفريقك ومبارياتك القادمة في مكان واحد.',
        'Find a pitch': 'ابحث عن ملعب', 'Your active joined games': 'المباريات النشطة التي انضممت إليها', 'Your active team entries': 'مشاركات فريقك النشطة',
        'Completed bookings': 'الحجوزات المكتملة', 'Finished reservations': 'الحجوزات المنتهية', 'My team': 'فريقي', 'Team challenges': 'تحديات الفريق',
        'Your reservations': 'حجوزاتك', 'Book a field': 'احجز ملعبًا',
        'Cancel an unpaid hold any time before kick-off, and a confirmed reservation up to 3 hours before. After that, contact the field owner.': 'بتقدر تلغي الحجز المعلّق قبل موعده بأي وقت، والحجز المؤكد لحد 3 ساعات قبل المباراة. بعدها تواصل مع صاحب الملعب.',
        'My games': 'مبارياتي', 'My entries': 'مشاركاتي', 'Your joined games and match history.': 'المباريات التي انضممت إليها وسجل مبارياتك.',
        'My tournaments': 'بطولاتي', "Follow your team's tournament entries and schedule.": 'تابع مشاركات فريقك في البطولات ومواعيدها.',
        'Team directory': 'دليل الفرق', 'Manage teams': 'إدارة الفرق', 'My requests': 'طلباتي', 'All teams': 'كل الفرق', 'Search teams': 'ابحث في الفرق',
        'Review your squad, captain and membership requests.': 'راجع تشكيلتك وقائد الفريق وطلبات الانضمام.', Challenges: 'التحديات', 'Challenge history': 'سجل التحديات',
        'Manage challenges': 'إدارة التحديات', 'Challenge board': 'لوحة التحديات', 'My challenges': 'تحدياتي', 'My applications / invitations': 'طلباتي ودعواتي',
        'Search challenges': 'ابحث في التحديات', 'Track challenges sent and received by your team.': 'تابع التحديات التي أرسلها فريقك أو استقبلها.',
        'Read-only platform review. Players and owners manage their own reservations.': 'مراجعة للاطلاع فقط. يدير اللاعبون وأصحاب الملاعب حجوزاتهم بأنفسهم.',
        'Read-only review of published, archived and unavailable fields. Owners manage their venues.': 'مراجعة للاطلاع فقط على الملاعب المنشورة والمؤرشفة وغير المتاحة. يدير أصحاب الملاعب ملاعبهم.',
        'Submitted feedback is visible only to administrators.': 'لا يرى الآراء المرسلة إلا المشرفون.',
        'Submitted feedback is visible only to administrators.': 'لا يرى الآراء المرسلة إلا المشرفون.',
        // Labels inside table rows (never the names, emails or cities beside them).
        Unassigned: 'بدون دور', player: 'لاعب', owner: 'صاحب ملعب', admin: 'مشرف', 'Requested: player': 'طلب: لاعب', 'Requested: owner': 'طلب: صاحب ملعب',
        'Assigned role': 'الدور المعيّن', Download: 'تنزيل', Review: 'مراجعة', 'Not a field booking': 'ليس حجز ملعب',
        'Not included in confirmed allocation': 'غير مشمول في التوزيع المؤكد', 'Counted in earnings': 'محسوب في الأرباح',
        'Not counted in earnings': 'غير محسوب في الأرباح',
        Captain: 'القائد', Member: 'عضو', 'CliQ demo · Simulated success': 'محاكاة CliQ · ناجحة', 'Legacy / deferred': 'قديم / مؤجل', 'Session ended': 'انتهت الجلسة'
    };
    const MONTH_AR = {Jan: 'يناير', Feb: 'فبراير', Mar: 'مارس', Apr: 'أبريل', May: 'مايو', Jun: 'يونيو', Jul: 'يوليو', Aug: 'أغسطس', Sep: 'سبتمبر', Oct: 'أكتوبر', Nov: 'نوفمبر', Dec: 'ديسمبر'};
    const MON = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
    // Arabic counting: "حجز واحد", "حجزان", "3 حجوزات", "14 حجزًا".
    const arCount = (n, [one, two, few, many]) => { n = +n; return n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${n} ${few}` : `${n} ${n ? many : few}`; };
    const NOUN = {record: ['سجل واحد', 'سجلان', 'سجلات', 'سجلًا'], result: ['نتيجة واحدة', 'نتيجتان', 'نتائج', 'نتيجة'], booking: ['حجز واحد', 'حجزان', 'حجوزات', 'حجزًا'],
        field: ['ملعب واحد', 'ملعبان', 'ملاعب', 'ملعبًا'], payment: ['دفعة واحدة', 'دفعتان', 'دفعات', 'دفعة']};
    const DAY_AR = {Sunday: 'الأحد', Monday: 'الاثنين', Tuesday: 'الثلاثاء', Wednesday: 'الأربعاء', Thursday: 'الخميس', Friday: 'الجمعة', Saturday: 'السبت'};
    const MONTH_LONG = {January: 'Jan', February: 'Feb', March: 'Mar', April: 'Apr', May: 'May', June: 'Jun', July: 'Jul', August: 'Aug', September: 'Sep', October: 'Oct', November: 'Nov', December: 'Dec'};
    const PAGES_AR = {fields: 'الملاعب', bookings: 'الحجوزات', records: 'السجلات', accounts: 'الحسابات', payments: 'المدفوعات'};
    const iso = s => `⁦${s}⁩`; // keeps "#80" whole inside Arabic text
    const UI_PATTERNS = [
        [/^(\d+) records? · (.+)$/, (m, n, rest) => `${arCount(n, NOUN.record)} · ${UI_AR[rest] || rest}`],
        [/^(\d+) results? · Page (\d+)$/, (m, n, p) => `${arCount(n, NOUN.result)} · الصفحة ${p}`],
        [/^(\d+) reservations?$/, (m, n) => arCount(n, NOUN.booking)],
        [/^(\d+) fields? · Archived fields retain their history\.$/, (m, n) => `${arCount(n, NOUN.field)} · تحتفظ الملاعب المؤرشفة بسجلها.`],
        [/^(\d+) \/ (\d+) players · (\d+) minutes$/, (m, a, b, min) => `اللاعبون ${a} من ${b} · ${min} دقيقة`],
        [/^(\d+) \/ (\d+) players · Captain: (.+)$/, (m, a, b, name) => `اللاعبون ${a} من ${b} · القائد: ${name}`],
        [/^(\d+) \/ (\d+) teams · ([\d.]+) JOD per team$/, (m, a, b, fee) => `الفرق ${a} من ${b} · رسوم الفريق ${fee} JOD`],
        [/^(\d+) minutes · No field reservation$/, (m, min) => `${min} دقيقة · بدون حجز ملعب`],
        [new RegExp(`^(\\d{1,2}) ${MON} (\\d{4}), (\\d{2}:\\d{2}) Amman$`), (m, d, mon, y, t) => `${d} ${MONTH_AR[mon]} ${y}، ${t} بتوقيت عمّان`],
        [new RegExp(`^(\\d{1,2}) ${MON} (\\d{4}) (\\d{2}:\\d{2}) · Amman$`), (m, d, mon, y, t) => `${d} ${MONTH_AR[mon]} ${y}، ${t} · عمّان`],
        [new RegExp(`^Reviewed (\\d{1,2}) ${MON} (\\d{4}), (\\d{2}:\\d{2}) by (#\\d+)$`), (m, d, mon, y, t, by) => `رُوجع في ${d} ${MONTH_AR[mon]} ${y}، ${t} بواسطة ${iso(by)}`],
        [/^Updated (\d{1,2}:\d{2}) · Amman$/, (m, t) => `آخر تحديث ${t} · عمّان`],
        [/^Booking (#\d+)$/, (m, ref) => `حجز ${iso(ref)}`],
        [/^Team entry (#\d+)$/, (m, ref) => `مشاركة فريق ${iso(ref)}`],
        [/^(.+) · Open challenge$/, (m, team) => `${team} · تحدٍّ مفتوح`],
        [/^(\d+) pending team requests?\. Manage your roster and captaincy\.$/, (m, n) => `طلبات الانضمام المعلّقة: ${n}. أدر تشكيلة فريقك وقيادته.`],
        [/^(\d+) paid bookings? counted · (.+)$/, (m, n, rest) => `${arCount(n, NOUN.booking)} مدفوعة محسوبة · ${UI_AR[rest] || rest}`],
        [/^Verified test captures: ([\d.,]+) USD · (\d+) payment\(s\) need manual financial review\.$/, (m, amt, n) => `المبالغ التجريبية المؤكدة: ${amt} USD · ${arCount(n, NOUN.payment)} بحاجة إلى مراجعة مالية يدوية.`],
        [/^([\d.,]+) USD test$/, (m, amt) => `${amt} USD تجريبي`],
        [/^([\d.,]+) JOD · site$/, (m, amt) => `${amt} JOD · للمنصة`],
        [/^Site (\d+(?:\.\d+)?)% · ([\d.,]+) JOD$/, (m, pct, amt) => `المنصة ${pct}% · ${amt} JOD`],
        [/^Net ([\d.,]+) JOD$/, (m, amt) => `الصافي ${amt} JOD`],
        [/^(\d+(?:\.\d+)?)% snapshot · ([\d.,]+) JOD venue$/, (m, pct, amt) => `نسبة ${pct}% · ${amt} JOD للملعب`],
        [new RegExp(`^${MON}$`), (m, mon) => MONTH_AR[mon]],
        [/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday), (\d{1,2}) (\w+) (\d{4})$/, (m, d, n, mon, y) => MONTH_LONG[mon] ? `${DAY_AR[d]}، ${n} ${MONTH_AR[MONTH_LONG[mon]]} ${y}` : null],
        [/^(Pending|Confirmed|Ended|Completed|Cancelled) bookings$/, (m, st) => `الحجوزات: ${STATUS_AR[st] || (st === 'Ended' ? 'انتهت' : st)}`],
        [/^(\w+) pages$/, (m, what) => PAGES_AR[what] ? `صفحات ${PAGES_AR[what]}` : null],
        [/^Page (\d+)$/, (m, p) => `الصفحة ${p}`],
        [/^Download (.+)$/, (m, file) => `تنزيل ${iso(file)}`]
    ];
    function uiArabic(text) {
        let out = UI_AR[text] || STATUS_AR[text] || null;
        if (!out) for (const [re, fn] of UI_PATTERNS) { const m = text.match(re); if (m) { out = fn(...m); break; } }
        // "(UTC+03:00)" beside "Stripe" would otherwise pull the brackets and the dot out of place in Arabic.
        return out && out.replace(/\(UTC[^)]*\)/g, iso);
    }
    // Skipped: data (bdi), words other code already translates (headers, table pills, data-ui-en, filter chips,
    // pagers, sheets), and the one-tap filter buttons, which copy their select's option text.
    const UI_SKIP = 'script, style, textarea, select, svg, bdi, thead, table .kx-status, [data-ui-en], .kx-applied, [data-kx-pager], .data-pagination, dialog, [role=radio], [translate=no]';
    function translateText(root, toArabic) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const p = n.parentElement;
            // In table rows only labels inside their own element change; text sitting straight in a cell is left to the
            // mixed-script isolation in data-presentation.js, which rebuilds such cells.
            if (!p || p.closest(UI_SKIP) || (p.tagName === 'TD' && p.closest('tbody'))) continue;
            // A script may have rewritten this node since it was translated: its current text is the new English.
            if (n.__kxEn != null && n.data !== n.__kxAr) { delete n.__kxEn; delete n.__kxAr; }
            if (!toArabic) { if (n.__kxEn != null) { n.data = n.__kxEn; delete n.__kxEn; delete n.__kxAr; } continue; }
            if (n.__kxEn != null) continue;
            const text = n.data.replace(/\s+/g, ' ').trim();
            if (!text || !/[A-Za-z]/.test(text)) continue;
            const arText = uiArabic(text);
            if (!arText) continue;
            // Inside a left-to-right element (a <time dir=ltr>, a dir=auto name) the Arabic is isolated so it reads right to left.
            const rtl = getComputedStyle(p).direction === 'ltr' ? `⁧${arText}⁩` : arText;
            const lead = n.data.match(/^\s*/)[0], trail = n.data.match(/\s*$/)[0];
            n.__kxEn = n.data; n.__kxAr = lead + rtl + trail; n.data = n.__kxAr;
        }
    }
    // aria-label and title: the English is kept beside the Arabic, so switching back restores it, and a label some
    // script rewrote since (its value no longer the Arabic we set) counts as new English.
    function translateAttributes(toArabic) {
        document.querySelectorAll('[aria-label], [title]').forEach(el => {
            if (el.closest('[data-ui-label-en], .ka-dock, .ka-panel, #languageToggle')) return;
            for (const [attr, key] of [['aria-label', 'kxAria'], ['title', 'kxTitle']]) {
                const now = el.getAttribute(attr); if (now == null) continue;
                const en = el.dataset[key + 'En'], arText = el.dataset[key + 'Ar'];
                if (en != null && now !== arText) { delete el.dataset[key + 'En']; delete el.dataset[key + 'Ar']; }
                if (!toArabic) { if (el.dataset[key + 'En'] != null) { el.setAttribute(attr, el.dataset[key + 'En']); delete el.dataset[key + 'En']; delete el.dataset[key + 'Ar']; } continue; }
                if (el.dataset[key + 'En'] != null || !/[A-Za-z]/.test(now)) continue;
                const out = uiArabic(now.replace(/\s+/g, ' ').trim());
                if (out) { el.dataset[key + 'En'] = now; el.dataset[key + 'Ar'] = out; el.setAttribute(attr, out); }
            }
        });
    }
    function translateDashboard(view) {
        const toArabic = ar();
        translateAttributes(toArabic);
        [view, document.querySelector('#sectionMasthead')].forEach(root => root && translateText(root, toArabic));
        view.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(input => {
            const en = input.dataset.kxPhEn ?? input.placeholder, arText = toArabic ? UI_AR[en] : null;
            if (arText) { input.dataset.kxPhEn = en; if (input.placeholder !== arText) input.placeholder = arText; }
            else if (input.dataset.kxPhEn != null) { input.placeholder = input.dataset.kxPhEn; delete input.dataset.kxPhEn; }
        });
        view.querySelectorAll('select').forEach(select => {
            [...select.options].forEach(option => {
                const en = option.dataset.kxEn ?? option.text.trim(), arText = toArabic ? uiArabic(en) : null;
                if (arText) { option.dataset.kxEn = en; if (option.text !== arText) option.text = arText; }
                else if (option.dataset.kxEn != null) { option.text = option.dataset.kxEn; delete option.dataset.kxEn; }
            });
            // One-tap filter buttons copy their option text; keep them in step with the options.
            select.kxSeg?.querySelectorAll('[role=radio][data-value]').forEach(b => {
                const option = [...select.options].find(o => o.value === b.dataset.value), word = b.querySelector('.kx-seg-word') || b;
                if (option && word.textContent !== option.text) word.textContent = option.text;
            });
        });
    }
    // Sorting by column, as in a spreadsheet, but only where the table holds the whole list: its pager says one page
    // covers every record. On a longer, server-paged list a sort would only reorder the visible page and mislead.
    // Press once for ascending, again for descending, a third time for the original order.
    const MONTHS = {Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11};
    const dataRows = table => [...(table.tBodies[0]?.rows || [])].filter(r => !(r.cells.length === 1 && r.cells[0].colSpan > 1));
    function sortKey(td, th) {
        if (!td) return {t: ''};
        const iso = td.querySelector('[data-when-iso]')?.dataset.whenIso; if (iso) return {n: Date.parse(iso)};
        const w = td.querySelector('[data-when]')?.dataset.when?.match(/(\d{1,2}) (\w{3}) (\d{4}) · (\d{2}):(\d{2})/);
        if (w && w[2] in MONTHS) return {n: Date.UTC(+w[3], MONTHS[w[2]], +w[1], +w[4], +w[5])};
        if (th.classList.contains('kx-col-num') || td.classList.contains('kx-col-num')) {
            const v = parseFloat((td.querySelector('.kx-amount, .booking-amount, strong')?.textContent || td.textContent).replace(/[^\d.-]/g, ''));
            if (!Number.isNaN(v)) return {n: v};
        }
        const main = td.querySelector('.kx-status, .table-primary, .kx-cell-button, strong, a') || td;
        return {t: main.textContent.trim()};
    }
    function sortBy(table, col, th) {
        const now = th.getAttribute('aria-sort'), next = now === 'ascending' ? 'descending' : now === 'descending' ? null : 'ascending';
        table.tHead.querySelectorAll('th[aria-sort]').forEach(h => h.removeAttribute('aria-sort'));
        if (next) th.setAttribute('aria-sort', next);
        const collator = new Intl.Collator(document.documentElement.lang || 'en', {numeric: true, sensitivity: 'base'}), dir = next === 'descending' ? -1 : 1;
        const rows = dataRows(table).map(r => ({r, o: +r.dataset.kxOrder, k: sortKey(r.cells[col], th)}));
        rows.sort((a, b) => {
            if (!next) return a.o - b.o;
            const byValue = 'n' in a.k && 'n' in b.k ? a.k.n - b.k.n : collator.compare(String(a.k.t ?? a.k.n), String(b.k.t ?? b.k.n));
            return byValue * dir || a.o - b.o;
        });
        const body = table.tBodies[0]; rows.forEach(({r}) => body.append(r));
    }
    function mountSort(table) {
        if (table.dataset.kxSort || !table.tHead) return;
        const pager = table.closest('.data-panel, .dash-panel, section')?.querySelector('[data-kx-pager]');
        if (!pager || +pager.dataset.total > +pager.dataset.size || dataRows(table).length < 2) return;
        table.dataset.kxSort = 'on';
        dataRows(table).forEach((r, i) => { r.dataset.kxOrder = i; });
        [...table.tHead.rows[0].cells].forEach((th, col) => {
            if (th.classList.contains('kx-col-actions') || th.querySelector('.kx-sr-only') || /^(Review|Booking allocation)$/.test(th.dataset.kxHead || '')) return;
            const button = document.createElement('button'); button.type = 'button'; button.className = 'kx-sort';
            button.append(...th.childNodes);
            button.insertAdjacentHTML('beforeend', '<svg class="kx-sort-icon" viewBox="0 0 10 16" aria-hidden="true"><path class="kx-sort-up" d="M5 2 1 7h8z"/><path class="kx-sort-down" d="M5 14l4-5H1z"/></svg>');
            button.addEventListener('click', () => sortBy(table, col, th));
            th.append(button);
        });
    }
    // On phones a section's filter form folds behind one "Filters" button, so the first rows show without scrolling past
    // search, selects and Apply. The button counts the filters in use; applied-filter chips stay visible either way.
    // Wider screens never see the button (CSS), and the form itself is untouched, so filtering works as before.
    // On phones the assistant button sits over the bottom of cards while reading. It slides away while scrolling down and
    // comes back on scrolling up or near the top; it never hides while open or focused. Wider screens keep it in place (CSS).
    (() => {
        let lastY = scrollY, ticking = false;
        addEventListener('scroll', () => {
            if (ticking) return; ticking = true;
            requestAnimationFrame(() => {
                ticking = false;
                const dock = document.querySelector('.ka-dock'), y = scrollY;
                const busy = dock?.contains(document.activeElement) || dock?.querySelector('[aria-expanded="true"]');
                if (Math.abs(y - lastY) < 6) return;
                document.body.classList.toggle('kx-dock-away', !busy && y > lastY && y > 120);
                lastY = y;
            });
        }, {passive: true});
    })();
    let foldSeq = 0;
    function foldFilters(view) {
        view.querySelectorAll('form.reservations-tools, form.competition-tools, form[data-workspace-filter]').forEach(form => {
            if (form.dataset.kxFold) return;
            form.dataset.kxFold = 'on';
            if (!form.id) form.id = 'kxFilters' + (++foldSeq);
            form.classList.add('kx-foldable');
            const button = document.createElement('button');
            button.type = 'button'; button.className = 'kx-filter-toggle';
            button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', form.id);
            button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span data-ui-en="Filters" data-ui-ar="فلترة">' + (ar() ? 'فلترة' : 'Filters') + '</span><b class="kx-filter-count" hidden></b>';
            const count = () => {
                const used = [...form.elements].filter(f => (f.type === 'search' || f.type === 'text') ? f.value.trim() : f.tagName === 'SELECT' && f.selectedIndex > 0).length;
                const badge = button.querySelector('.kx-filter-count'); badge.hidden = !used; badge.textContent = used || '';
            };
            button.addEventListener('click', () => {
                const open = form.classList.toggle('is-open');
                button.setAttribute('aria-expanded', String(open));
            });
            form.addEventListener('change', count); form.addEventListener('submit', count);
            form.before(button); count();
        });
    }
    function enhance() {
        const view = document.querySelector('#dashboardView'); if (!view) return;
        // Account reviews move into a sheet: the inline form hides only once this script is running (CSS keys on the class).
        view.querySelector('#serverAccounts')?.classList.add('kx-review-sheet');
        // The first card's heading is the section's page header (there is no banner above it), so it reads one step larger.
        // The overview has its own hero and the profile's first heading is the person's name, so both keep theirs.
        const lead = view.querySelector(':scope > :not(p)');
        if (lead && !lead.matches('#sqlOverview, #ownerAccountProfile') && !lead.querySelector('.kx-page-title')) {
            const head = lead.querySelector('h2');
            if (head && !head.closest('table, dialog, #ownerAccountProfile')) {
                head.classList.add('kx-page-title');
                // The details line is the paragraph right under the title (an eyebrow above it stays as it is).
                if (head.nextElementSibling?.matches('p')) head.nextElementSibling.classList.add('kx-page-lede');
            }
        }
        localizeTables(view);
        translateDashboard(view);
        foldFilters(view);
        view.querySelectorAll('table').forEach(mountSort);
        view.querySelectorAll('tbody tr').forEach(row => { if (row.querySelector('a[href*="-details.html?id="], a[href*="teams.html?team="], [data-booking-view], .kx-cell-button')) row.classList.add('kx-row-link'); });
        // A field photo whose file is missing falls back to the default pitch picture (once, so a missing fallback can't loop).
        view.querySelectorAll('img.kx-field-thumb:not([data-kx-fallback])').forEach(img => {
            img.dataset.kxFallback = '';
            const swap = () => { if (!img.dataset.kxFallback) { img.dataset.kxFallback = 'used'; img.src = '/assets/images/field1.jpg'; } };
            if (img.complete && !img.naturalWidth) swap(); else img.addEventListener('error', swap, {once: true});
        });
        // Overview "recent reservations": every role opens the reservation in a sheet instead of jumping to Bookings
        // (the admin's sheet is built from the row, see showAdminRecent).
        if (role === 'admin') view.querySelectorAll('#sqlOverview tbody tr[data-booking-id]').forEach(row => {
            row.classList.add('kx-row-link');
            row.querySelectorAll('a.dash-btn[href="#bookings"]').forEach(a => { setText(a, L('View', 'عرض')); a.setAttribute('role', 'button'); });
        });
        if (role !== 'admin') view.querySelectorAll('#sqlOverview tbody tr[data-booking-id]').forEach(row => {
            const id = row.dataset.bookingId;
            if (!id) return;
            row.dataset.kxBooking = id; row.classList.add('kx-row-link');
            row.querySelectorAll('a[href="#bookings"]').forEach(a => {
                a.dataset.kxBooking = id;
                if (a.classList.contains('dash-btn')) { setText(a, L('View', 'عرض')); a.setAttribute('role', 'button'); }
            });
        });
        // Review and row actions get a tone: approving is positive, rejecting, deactivating and cancelling are not.
        view.querySelectorAll('button').forEach(b => {
            if (b.dataset.tone) return;
            const text = enText(b);
            const tone = /^(Approve|Reactivate|Complete)$/.test(text) ? 'positive' : /^(Reject|Deactivate|Cancel)$/.test(text) && b.closest('td, .account-review, .row-actions') ? 'danger' : '';
            if (tone) { b.dataset.tone = tone; b.classList.add('kx-btn-tone'); }
        });
        // Links that open a sheet read as names; the few that still lead to a full page read as quiet buttons.
        view.querySelectorAll('a[href]').forEach(a => {
            const href = a.getAttribute('href');
            if (/(field|game|tournament)-details\.html\?id=\d+|teams\.html\?team=\d+/.test(href)) a.classList.add('kx-sheet-link');
            else if (!href.startsWith('#') && !href.startsWith('mailto:') && !a.classList.contains('dash-btn') && !a.classList.contains('kx-link-quiet') && !a.classList.contains('account-document') && !a.closest('.kx-applied, nav, .kx-seg') && a.closest('.competition-rows, td, .kx-ledger, .data-panel')) a.classList.add('kx-link-btn');
        });
        // Other dashboard scripts still render ↗ and ledger arrow icons; links here open sheets or read as buttons, so drop them.
        view.querySelectorAll('a, button').forEach(el => {
            el.querySelectorAll('svg.ledger-icon').forEach(icon => icon.remove());
            el.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.includes('↗')) n.textContent = n.textContent.replace(/\s*↗\s*/g, ' ').trimEnd(); });
        });
        // Row buttons keep an accessible name that follows the page language.
        view.querySelectorAll('button.kx-cell-button').forEach(b => b.setAttribute('aria-label', L('Show details: ', 'عرض التفاصيل: ') + b.textContent.trim()));
    }
    const view = document.querySelector('#dashboardView');
    let queued = false;
    // The section masthead sits beside the view, so watch their shared parent.
    new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; enhance(); }); }).observe(view.closest('#dashboardMain') || view, {childList: true, subtree: true});
    new MutationObserver(enhance).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
    enhance();
})();
