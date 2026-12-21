(() => {
    const page = document.querySelector('.ae');
    if (!page) return;
    const play = page.querySelector('[data-play]');
    const status = page.querySelector('[role=status] span');
    const ball = page.querySelector('.ae-ball');
    const routes = [...page.querySelectorAll('.ae-route path')];
    const arabic = () => document.documentElement.lang.startsWith('ar');

    function localize() {
        document.title = arabic() ? 'عن كيكس | KICKS' : 'About | KICKS';
        document.querySelectorAll('.ae [data-ab-en], .ae-page>.skip-link').forEach(node => {
            node.textContent = arabic() ? node.dataset.abAr : node.dataset.abEn;
        });
    }
    function label(node, en, ar) {
        node.dataset.abEn = en;
        node.dataset.abAr = ar;
        node.textContent = arabic() ? ar : en;
    }
    localize();
    new MutationObserver(localize).observe(document.documentElement, { attributes:true, attributeFilter:['lang'] });

    play.addEventListener('click', () => {
        if (play.getAttribute('aria-disabled') === 'true') return;
        play.setAttribute('aria-disabled', 'true');
        label(status, 'Two passes, one goal', 'تمريرتين وهدف');
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const durations = [850, 740, 430];
        function pass(index) {
            const path = routes[index];
            const length = path.getTotalLength();
            const start = performance.now();
            function frame(now) {
                const progress = reduced ? 1 : Math.max(0, Math.min(1, (now - start) / durations[index]));
                const {x, y} = path.getPointAtLength(length * progress);
                ball.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + progress * 360 + ')');
                if (progress < 1) requestAnimationFrame(frame);
                else if (index + 1 < routes.length) setTimeout(() => pass(index + 1), reduced ? 0 : 180);
                else {
                    label(status, 'Goal! No. 9 scores', 'هدف! سجّله رقم ٩');
                    label(play.querySelector('span'), 'Replay', 'إعادة الهجمة');
                    play.removeAttribute('aria-disabled');
                }
            }
            frame(start);
        }
        pass(0);
    });

    page.querySelector('[data-about-assistant]').addEventListener('click', () => {
        if (window.KicksAssistant?.open) window.KicksAssistant.open();
        else document.querySelector('.ka-launch')?.click();
    });

    async function count(endpoint) {
        const response = await fetch(endpoint + '?pageSize=1');
        if (!response.ok) return null;
        const data = await response.json();
        return Number.isInteger(data.total) ? data.total : null;
    }
    Promise.all([count('/api/fields'), count('/api/tournaments')]).then(([fields, cups]) => {
        if (fields === null || cups === null) return;
        page.querySelector('[data-fields]').textContent = fields;
        page.querySelector('[data-cups]').textContent = cups;
        page.querySelector('.ae-stats').hidden = false;
    }).catch(() => { /* Keep the optional totals hidden when offline. */ });
})();
