(() => {
    'use strict';
    const body = document.body;
    const sidebar = document.querySelector('#workspaceSidebar');
    const themeControl = document.querySelector('#site-header [data-theme-control]');
    if (themeControl) document.querySelector('.dash-top').append(themeControl);
    const main = document.querySelector('#dashboardMain');
    const toggle = document.querySelector('.rail-toggle');
    const backdrop = document.querySelector('.drawer-backdrop');
    const mobile = matchMedia('(max-width: 900px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let compact = false;
    try { compact = localStorage.getItem('kicks.dashboard.compact') === '1'; } catch {}
    function setNavigation(open) {
        const drawer = mobile.matches && open;
        body.classList.toggle('drawer-open', drawer);
        body.classList.toggle('rail-compact', compact && !mobile.matches);
        backdrop.hidden = !drawer;
        sidebar.inert = mobile.matches && !drawer;
        main.inert = drawer;
        toggle.setAttribute('aria-expanded', String(mobile.matches ? drawer : !compact));
        if (drawer) sidebar.querySelector('.drawer-close').focus();
    }
    function closeDrawer() {
        setNavigation(false);
        toggle.focus();
    }
    toggle.addEventListener('click', () => {
        if (!mobile.matches) {
            compact = !compact;
            try { localStorage.setItem('kicks.dashboard.compact', compact ? '1' : '0'); } catch {}
        }
        setNavigation(mobile.matches);
    });
    backdrop.addEventListener('click', closeDrawer);
    sidebar.querySelector('.drawer-close').addEventListener('click', closeDrawer);
    sidebar.addEventListener('click', event => {
        if (event.target.closest('a, [data-logout]')) {
            sidebar.querySelector('details').open = false;
            if (mobile.matches) closeDrawer();
        }
    });
    document.addEventListener('keydown', event => {
        if (event.defaultPrevented) return;
        if (!body.classList.contains('drawer-open')) return;
        if (event.key === 'Escape') closeDrawer();
        if (event.key === 'Tab') {
            const links = [...sidebar.querySelectorAll('a, button, summary')].filter(el => el.getClientRects().length);
            const first = links[0], last = links.at(-1);
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    });
    mobile.addEventListener('change', () => setNavigation(false));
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
    function drawChart() {
        if (chart) { chart.destroy(); chart = null; }
        const panel = view.querySelector('.booking-distribution');
        if (!panel || !window.Chart) return;
        const rows = [...panel.querySelectorAll('li[data-count]')];
        const style = getComputedStyle(body);
        const plot = panel.querySelector('.distribution-plot');
        plot.hidden = false;
        chart = new Chart(plot.querySelector('canvas'), {
            type: 'bar',
            data: { labels: rows.map(row => row.dataset.label + " · " + row.dataset.count), datasets: [{
                label: 'Reservations', data: rows.map(row => Number(row.dataset.count)),
                backgroundColor: style.getPropertyValue('--kx-accent').trim(), borderRadius: 4, maxBarThickness: 12
            }] },
            options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false,
                animation: reduced.matches ? false : {duration: 240},
                plugins: {legend: {display: false}},
                scales: {x: {beginAtZero: true, display: false}, y: {border: {display:false}, grid: {display:false},
                    ticks: {color: style.getPropertyValue('--premium-muted').trim()}}}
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
    function present() {
        introduce();
        labelTables();
        drawChart();
        const time = view.querySelector('.booking-countdown');
        if (time) {
            const hours = Math.ceil((Date.parse(time.dateTime) - Date.now()) / 3600000);
            if (hours > 0) time.textContent = hours > 24 ? 'In ' + Math.ceil(hours / 24) + ' days' : 'Within ' + hours + (hours === 1 ? ' hour' : ' hours');
        }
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
    new MutationObserver(drawChart).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
    present();
})();
