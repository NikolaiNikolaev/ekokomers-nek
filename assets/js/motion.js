// Движение: плавно скролване, преливане между секциите, история и производство при скролване.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 760px)').matches;
  const COLORS = { white: '#ffffff', wood: '#efcb95', pine: '#10382c' };
  const hexPts = (x, y, r, a = 0) => Array.from({ length: 6 }, (_, i) => { const t = Math.PI / 3 * i + a; return `${(x + r * Math.cos(t)).toFixed(1)},${(y + r * Math.sin(t)).toFixed(1)}`; });
  const make = (tag, at, parent) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); parent?.append(n); return n; };

  /* ---------- Пита между секциите ---------- */
  const combs = $$('.comb').map(box => {
    const W = small ? 420 : 1300, H = small ? 84 : 120, R = small ? 17 : 24, dx = R * 1.5, dy = R * 1.732;
    const svg = make('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' }, box), cells = [];
    for (let c = 0; c * dx < W + R; c++) for (let r = 0; r < 4; r++) {
      const x = c * dx, y = H - r * dy + (c % 2 ? dy / 2 : 0);
      cells.push({ n: make('polygon', { points: hexPts(x, y, R + .8).join(' '), fill: COLORS[box.dataset.c] }, svg), d: r * .16 + ((c * 13 + r * 7) % 11) / 11 * .4, r });
    }
    cells.filter(c => c.r === 3 && c.d > .62).forEach(c => c.n.remove());
    return { box, cells: cells.filter(c => c.n.isConnected) };
  });

  /* ---------- Стена от брикети ---------- */
  let fire = 0, wake = () => {};
  const wall = $('#wall');
  if (wall) {
    const R = 66, W = 960, H = 800, cw = R * 1.5, ch = R * 1.732, tone = ['#e3b271', '#d8a35f', '#ebc084', '#cf9750', '#dfad6b'];
    const cells = []; let out = '<defs><radialGradient id="w-ember"><stop offset="0" stop-color="#fff0b8"/><stop offset=".3" stop-color="#ffb03a"/><stop offset=".72" stop-color="#ff5b1f"/><stop offset="1" stop-color="#c42d08"/></radialGradient></defs>';
    const poly = (p, f, more = '') => `<polygon points="${p.join(' ')}" fill="${f}" ${more}/>`;
    for (let c = 0; c * cw < W + R; c++) for (let r = 0; r * ch < H + ch; r++) {
      const x = c * cw + 8, y = r * ch + (c % 2 ? ch / 2 : 0), noise = ((c * 5 + r * 11) % 7 - 3) * .07;
      cells.push({ x, y, noise, h: 0 });
      const a = hexPts(x, y, R - 6), b = hexPts(x, y, R - 13);
      out += poly(hexPts(x, y, R - 1.5), '#4b2d13') + poly(a, tone[(c * 7 + r * 3) % 5]) + poly([a[3], a[4], a[5], b[5], b[4], b[3]], '#fff', 'opacity=".28"') +
        poly(hexPts(x, y, R * .66), 'none', 'stroke="#9a6733" stroke-width="2" opacity=".6"') + poly(hexPts(x, y, R * .45), 'none', 'stroke="#9a6733" stroke-width="2" opacity=".5"') +
        `<path d="M${x - 40} ${y + 12}l9 5M${x + 28} ${y - 26}l8-4M${x - 8} ${y + 42}l11 2M${x + 34} ${y + 18}l6 7" fill="none" stroke="#8a5a2c" stroke-width="2.5" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="17" fill="#2a1708"/><g class="heat">${poly(hexPts(x, y, R - 4), 'url(#w-ember)')}<circle cx="${x}" cy="${y}" r="17" fill="#ffd36b"/></g>`;
    }
    wall.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">${out}</svg>`;
    const svg = $('svg', wall), layers = $$('.heat', wall);
    const base = c => Math.max(0, Math.min(1, (c.y - H * (.52 - fire * 1.05)) / (H * .4) + c.noise));
    cells.forEach((c, i) => { c.h = base(c); layers[i].style.opacity = c.h.toFixed(2); });
    let px = -999, py = -999, run = false;
    const tick = () => {
      let busy = px > -999;
      cells.forEach((c, i) => {
        const goal = Math.max(base(c), 1 - Math.hypot(c.x - px, c.y - py) / 210), n = c.h + (goal - c.h) * (goal > c.h ? .16 : .04);
        if (Math.abs(n - c.h) > .002) { c.h = n; layers[i].style.opacity = n.toFixed(3); busy = true; }
      });
      run = busy; if (busy) requestAnimationFrame(tick);
    };
    wake = () => { if (!run && !calm) { run = true; requestAnimationFrame(tick); } };
    const heat = e => { const m = svg.getScreenCTM(); if (!m) return; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); px = p.x; py = p.y; wake(); };
    const cool = () => { px = py = -999; wake(); };
    ['pointermove', 'pointerdown'].forEach(n => wall.addEventListener(n, heat));
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(n => wall.addEventListener(n, cool));
  }

  if (calm || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  if (window.Flip) gsap.registerPlugin(Flip);
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* ---------- Плавно скролване ---------- */
  if (window.Lenis) {
    const lenis = new Lenis({ anchors: { offset: -80 } });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  }
  gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });

  /* ---------- История ---------- */
  const story = $('#story');
  if (story) {
    document.documentElement.classList.add('js-story');
    if (small) { $('#scene').setAttribute('viewBox', '425 150 750 550'); $('#scene').setAttribute('preserveAspectRatio', 'xMidYMax meet'); }
    gsap.set('#van .wheel', { transformOrigin: '50% 50%' });
    gsap.set('#sky', { attr: { fill: '#f7cf95' } }); gsap.set('#hill1', { attr: { fill: '#d9a662' } }); gsap.set('#hill2', { attr: { fill: '#b97f3f' } }); gsap.set('#land', { attr: { fill: '#8f6a3a' } });
    gsap.set('#sun', { attr: { cx: 560, cy: 330, r: 60, fill: '#fff0b8' } });
    gsap.set(['#m1w', '#m2w', '#m3w'], { x: 0 });
    gsap.set(['#w1', '#w2', '#table', '#bulb'], { opacity: 1 });
    $('#fab').removeAttribute('transform');
    gsap.set('#w2i', { scale: 0, svgOrigin: '0 0' }); gsap.set('#fab', { opacity: 0, x: 0, y: 40, scale: .6, svgOrigin: '800 580' });
    gsap.set('#town', { y: 360, opacity: 0 }); gsap.set('#van', { x: -1700 }); gsap.set('#snow', { opacity: 0 }); gsap.set('#prod', { opacity: 0, y: 120 });

    // Тримата се събират, хрумва им идея, появява се първата работилница
    gsap.timeline({ defaults: { ease: 'power1.out' }, scrollTrigger: { trigger: story, start: 'top 60%', end: () => `top+=${innerHeight * .28} top`, scrub: .8 } })
      .from('#m1', { x: -420, duration: 1 }, 0).from('#m3', { x: 420, duration: 1 }, .1).from('#m2', { y: 180, duration: .9 }, .1).from('#table', { opacity: 0, duration: .3 }, .8)
      .from('#bulb', { scale: 0, svgOrigin: '790 440', duration: .5, ease: 'back.out(2.5)' }, 1.1)
      .from('#w1i', { scale: 0, svgOrigin: '0 0', duration: .7, ease: 'back.out(1.6)' }, 1.4);

    const t = gsap.timeline({ defaults: { duration: .55, ease: 'power1.inOut' }, scrollTrigger: { trigger: story, start: 'top top', end: 'bottom bottom', scrub: .8 } });
    // 1992: един от тях тръгва по своя път и основава втората фирма
    t.to('#sky', { attr: { fill: '#9fd3e6' } }, .4).to('#hill1', { attr: { fill: '#4c9a7d' } }, .4).to('#hill2', { attr: { fill: '#2f7a5f' } }, .4).to('#land', { attr: { fill: '#c9a25c' } }, .4)
      .to('#sun', { attr: { cx: 760, cy: 130, r: 46 } }, .4).to(['#bulb', '#table'], { opacity: 0, duration: .2 }, .4)
      .to('#m3w', { x: 105 }, .45).to('#m1w', { x: -60 }, .45).to('#m2w', { x: -55 }, .45).to('#w2i', { scale: 1, duration: .45, ease: 'back.out(1.6)' }, .62)
      // 1998: тръгва производството
      .to('#sky', { attr: { fill: '#f3b06a' } }, 1.4).to('#sun', { attr: { cx: 960, cy: 150, r: 56, fill: '#fff0b8' } }, 1.4).to('#hill1', { attr: { fill: '#b9733a' } }, 1.4).to('#hill2', { attr: { fill: '#7d4a24' } }, 1.4)
      .to(['#m1', '#m2', '#m3'], { y: 220, duration: .3 }, 1.4).to('#prod', { opacity: 1, duration: .2 }, 1.45).to('#prod', { y: 0, duration: .35 }, 1.45).from('#briqs', { x: -420, duration: 1.3, ease: 'none' }, 1.45)
      // 2003: двете фирми се събират в една
      .to('#prod', { y: 140, opacity: 0, duration: .3 }, 2.4).to('#sky', { attr: { fill: '#bfe3ea' } }, 2.4).to('#hill1', { attr: { fill: '#3f8d70' } }, 2.4).to('#hill2', { attr: { fill: '#246350' } }, 2.4).to('#sun', { attr: { cx: 1080, cy: 120, r: 46 } }, 2.4)
      .to('#w1', { x: 190 }, 2.4).to('#w2', { x: -200 }, 2.4).to(['#w1', '#w2'], { opacity: 0, duration: .2 }, 2.75)
      .to('#fab', { opacity: 1, duration: .15 }, 2.72).to('#fab', { scale: 1, x: small ? 20 : 90, y: 0, duration: .4, ease: 'back.out(1.5)' }, 2.72)
      .set('#m1w', { x: small ? -10 : 40 }, 2.4).set('#m2w', { x: small ? 15 : 70 }, 2.4).set('#m3w', { x: small ? 40 : 100 }, 2.4).to(['#m1', '#m2', '#m3'], { y: 0, duration: .35, stagger: .05 }, 2.5)
      // Днес: топлина в домовете
      .to('#sky', { attr: { fill: '#1d4257' } }, 3.35).to('#hill1', { attr: { fill: '#2b5b58' } }, 3.35).to('#hill2', { attr: { fill: '#1f4a43' } }, 3.35).to('#land', { attr: { fill: '#e9f1f3' } }, 3.35).to('#sun', { attr: { cx: 1040, cy: 110, r: 46, fill: '#fdf3d0' } }, 3.35)
      .to('#fab', { x: -160, scale: .72, y: 0 }, 3.35).to('#m1w', { x: -150 }, 3.35).to('#m2w', { x: -197 }, 3.35).to('#m3w', { x: -245 }, 3.35)
      .set('#town', { opacity: 1 }, 3.45).to('#town', { y: 0, duration: .5, ease: 'back.out(1.2)' }, 3.45).to('#snow', { opacity: .9, duration: .3 }, 3.5)
      .to('#van', { x: 0, duration: .6, ease: 'power1.out' }, 3.4).to('#van .wheel', { rotation: 1080, duration: .6, ease: 'power1.out' }, 3.4).to({}, { duration: .01 }, 3.99);
    gsap.to('.puff, .puff2', { y: -16, x: 8, opacity: .25, duration: 2.2, repeat: -1, yoyo: true, ease: 'sine.inOut', stagger: .3 });
    if (small) {
      const acts = $$('.acts li');
      gsap.set(acts.slice(1), { opacity: 0, y: 50 });
      acts.forEach((a, i) => { if (i) t.to(acts[i - 1], { opacity: 0, y: -40, duration: .16 }, i - .62).to(a, { opacity: 1, y: 0, duration: .22 }, i - .48); });
    } else $$('.act').forEach(a => gsap.from(a, { y: 90, opacity: 0, ease: 'power1.out', scrollTrigger: { trigger: a, start: 'top 98%', end: 'top 62%', scrub: .5 } }));
  }

  /* ---------- Производство ---------- */
  const runs = $$('.run');
  if (runs.length) {
    document.documentElement.classList.add('js-run');
    let live;
    const build = run => {
      live?.scrollTrigger?.kill(); live?.kill();
      const track = $('.track', run), dist = () => Math.max(0, track.scrollWidth - innerWidth);
      gsap.set(track, { x: 0 });
      run.style.height = `${Math.round(dist() * (small ? 1.25 : 1.1)) + innerHeight}px`;
      live = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: run, start: 'top 66px', end: 'bottom bottom', scrub: .6, invalidateOnRefresh: true } })
        .to(track, { x: () => -dist() }, 0).to($('.belt', run), { backgroundPositionX: () => `${-dist()}px` }, 0).fromTo($('.belt i', run), { width: '6%' }, { width: '100%' }, 0);
      $$('li', track).forEach((li, i, all) => { if (i) live.fromTo($('img', li), { rotation: 5, scale: .82 }, { rotation: 0, scale: 1, duration: .22 }, Math.max(0, i / all.length - .16)); });
    };
    build(runs[0]);
    $('#proc').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('#proc button').forEach(x => x.setAttribute('aria-pressed', x === b));
      runs.forEach(r => { r.hidden = r.id !== `run-${b.dataset.p}`; });
      build($(`#run-${b.dataset.p}`)); ScrollTrigger.refresh();
    });
  }

  /* ---------- Начален екран ---------- */
  if (wall) {
    gsap.from('.hero-text > *', { y: 40, opacity: 0, duration: .8, stagger: .12, ease: 'power3.out' });
    ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom top', onUpdate: s => { fire = s.progress; wake(); } });
    gsap.to('.hero-text', { y: 70, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  }

  /* ---------- Общи движения ---------- */
  combs.forEach(({ box, cells }) => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: box, start: 'top 98%', end: 'top 62%', scrub: .4 } });
    cells.forEach(c => tl.from(c.n, { scale: 0, transformOrigin: '50% 50%', duration: .4, ease: 'power2.out' }, c.d));
  });
  const rise = $$('[data-rise], .card, .srow .pic, .tale').filter(n => n.getBoundingClientRect().top > innerHeight * .9);
  if (rise.length) {
    gsap.set(rise, { y: 56, opacity: 0 });
    ScrollTrigger.batch(rise, { start: 'top 92%', once: true, onEnter: b => gsap.to(b, { y: 0, opacity: 1, duration: .8, stagger: .1, ease: 'power3.out', overwrite: true, clearProps: 'transform,opacity' }) });
  }
  $$('.card .pic img, .srow .pic img, .tale img').forEach(i => gsap.fromTo(i, { yPercent: -5, scale: 1.12 }, { yPercent: 5, scale: 1.12, ease: 'none', scrollTrigger: { trigger: i.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } }));
  $$('.road').forEach(r => {
    const top = r.closest('.band').previousElementSibling ? 'top 95%' : 'top bottom';
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: r, start: top, end: 'bottom 5%', scrub: .7 } });
    tl.fromTo($('.truck', r), { x: () => -r.offsetWidth * .5 - 120 }, { x: () => r.offsetWidth * .5 + 190 }, 0).to($$('.wheel', r), { rotation: 1800, transformOrigin: '50% 50%' }, 0);
  });
  addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
})();
