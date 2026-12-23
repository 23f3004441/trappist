(() => {
  'use strict';
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true }); /* no jumps when a phone's address bar hides */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const touch = matchMedia('(hover: none)').matches;
  /* sideways swipe on touch screens: -1 = previous, 1 = next */
  function swipe(el, go) {
    let x = 0, y = 0;
    el.addEventListener('touchstart', (e) => { x = e.touches.length === 1 ? e.touches[0].clientX : NaN; y = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  /* ---------- clips: edit titles, sentences and colors here ---------- */
  /* w, h = real video size. bg, tint = the page colors while this clip is on. */
  const CLIPS = [
    { id: 'gnomes', w: 1080, h: 608, bg: '#0f2f2e', tint: '#ffab7d', title: 'Temple Trek', text: 'Furry explorers meet a talking tree at a jungle temple' },
    { id: 'wa2', w: 720, h: 1280, bg: '#0d2340', tint: '#97d2ff', title: 'Heart Lights', text: 'A heart of glowing pebbles lights a beach at dusk' },
    { id: 'car', w: 1080, h: 608, bg: '#3b1a0f', tint: '#ffb48a', title: 'Dune Burn', text: 'A rally car throws up sand across desert dunes' },
    { id: 'horses', w: 866, h: 1080, bg: '#17301f', tint: '#c4e6ac', title: 'Green Stampede', text: 'White horses run over misty green hills, seen from above' },
    { id: 'train', w: 1080, h: 608, bg: '#33211a', tint: '#f3cd9b', title: 'Prairie Express', text: 'A rider chases a steam train across the open prairie' },
    { id: 'action-kling', w: 1080, h: 464, bg: '#241c42', tint: '#d0c0ff', title: 'Steel Clash', text: 'Two giant robots brawl in the middle of the city' },
    { id: 'wa1', w: 720, h: 1280, bg: '#29220a', tint: '#f5d766', title: 'Moonwalk Ridge', text: 'A giant golden moon rises behind a dark ridge' },
    { id: 'red-dress', w: 1080, h: 608, bg: '#3d1016', tint: '#ffc188', title: 'Grand Entrance', text: 'A red gown goes from a gold elevator to the runway' },
    { id: 'action', w: 866, h: 1080, bg: '#322623', tint: '#efcdb8', title: 'Dust Duel', text: 'Two sword fighters duel in a storm of dust' },
    { id: 'flower-girl', w: 1080, h: 802, bg: '#263419', tint: '#f6e384', title: 'Petal Stare', text: 'A portrait framed by a bed of white daisies' },
    { id: 'bird', w: 866, h: 1080, bg: '#33270e', tint: '#f7c665', title: 'Golden Perch', text: 'A white bird rests in a tree full of autumn leaves' },
    { id: 'wa3', w: 1080, h: 608, bg: '#421a30', tint: '#ffbcd6', title: 'Pink Static', text: 'A close-up in a pink headset as snow drifts past' },
    { id: 'vlog', w: 1080, h: 608, bg: '#28331f', tint: '#f2dfa8', title: 'Sidewalk Selfie', text: 'A vlogger films her dog walk on a leafy street' },
    { id: 'wa4', w: 1080, h: 608, bg: '#18341f', tint: '#ffab9b', title: 'Kickoff', text: 'Friends gather beside a football pitch before the game' },
    { id: 'wa5', w: 848, h: 480, bg: '#133044', tint: '#f5d6ab', title: 'Pier Calm', text: 'A dog walk on a seaside boardwalk turns into a hello' }
  ];
  const ENGINES = [
    { name: 'Seedance 2.5', text: 'Cinematic. Long takes and trailer-style camera moves.', draw: 'zoom' },
    { name: 'HappyWan', text: 'Endurance. Whole scenes in a single run.', draw: 'loop' },
    { name: 'Kling 4.5', text: 'Physical. Weight, speed and impact that feel real.', draw: 'bounce' },
    { name: 'Genjutsu 2', text: 'Remix. Keep the motion and swap everything else.', draw: 'swap' },
    { name: 'Genjutsu Light', text: 'Quick. The same remix idea, lighter and faster.', draw: 'dash' }
  ];
  CLIPS.forEach((c) => { c.ar = c.w / c.h; });
  const byId = (id) => CLIPS.find((c) => c.id === id);
  const src = (c) => 'media/' + c.id + '.mp4';
  const poster = (c) => 'posters/' + c.id + '.jpg';
  const play = (v) => { const p = v.play(); if (p) p.catch(() => {}); };
  const tone = (c) => { root.style.setProperty('--bg', c.bg); root.style.setProperty('--tint', c.tint); };

  /* ---------- screening room ---------- */
  let live = CLIPS[0], roomSeen = true;
  (() => {
    const room = $('#room'), frame = $('#frame'), glow = $('#glow'), line = $('#nowLine'), pause = $('#pause');
    const vids = $$('video', frame);
    const HOLD = 7;
    let cur = -1, front = 0, paused = reduce, bar = null;

    const thumbs = CLIPS.map((c, i) => {
      const b = document.createElement('button');
      b.style.setProperty('--ar', c.ar);
      b.setAttribute('aria-label', c.title);
      b.innerHTML = '<img src="' + poster(c) + '" alt=""><i></i>';
      b.addEventListener('click', () => show(i));
      $('#film').append(b);
      return b;
    });

    /* largest box with the clip's own proportions that fits the room */
    function fit(c) {
      const w = room.clientWidth, h = room.clientHeight;
      const k = Math.min(w / c.ar, h);
      return { width: Math.round(k * c.ar), height: Math.round(k) };
    }
    function show(i) {
      if (i === cur) return;
      const first = cur === -1;
      cur = i;
      const c = live = CLIPS[i];
      const old = vids[front];
      front = 1 - front;
      const v = vids[front];
      gsap.killTweensOf(vids);
      v.poster = poster(c);
      v.src = src(c);
      if (!paused) play(v);
      v.style.zIndex = 2; old.style.zIndex = 1;
      const d = first || reduce ? 0 : 0.8;
      gsap.to(frame, { ...fit(c), duration: d, ease: 'expo.inOut', overwrite: true });
      gsap.fromTo(v, { opacity: 0 }, { opacity: 1, duration: d * 0.6, delay: d * 0.45 });
      gsap.to(old, { opacity: 0, duration: d * 0.45, onComplete: () => old.pause() });
      glow.style.backgroundImage = 'url(' + poster(c) + ')';
      frame.setAttribute('aria-label', 'Open full screen: ' + c.title);
      line.innerHTML = c.text.split(' ').map((w) => '<span>' + w + '</span>').join(' ');
      if (!reduce) gsap.from(line.children, { yPercent: 70, opacity: 0, rotation: 6, duration: 0.6, stagger: 0.045, ease: 'back.out(1.6)' });
      if (roomSeen) tone(c);
      thumbs.forEach((t, n) => t.setAttribute('aria-pressed', n === i));
      if (bar) { bar.progress(0).kill(); }
      gsap.set($$('.film i'), { scaleX: 0 });
      bar = gsap.fromTo($('i', thumbs[i]), { scaleX: 0 }, { scaleX: 1, duration: HOLD, ease: 'none', paused: paused || !roomSeen, onComplete: () => show((cur + 1) % CLIPS.length) });
      if (paused) bar.progress(0.999);
      const film = $('#film');
      if (film.scrollWidth > film.clientWidth) film.scrollTo({ left: thumbs[i].offsetLeft - film.clientWidth / 2, behavior: 'smooth' });
    }
    function setPaused(p) {
      paused = p;
      pause.textContent = p ? 'Play' : 'Pause';
      if (p) { bar.pause(); vids[front].pause(); } else { if (bar.progress() > 0.99) bar.restart(); else bar.play(); play(vids[front]); }
    }
    pause.addEventListener('click', () => setPaused(!paused));
    if (reduce) pause.textContent = 'Play';
    frame.addEventListener('click', () => openPlayer(live));
    swipe(room, (d) => show((cur + d + CLIPS.length) % CLIPS.length));
    show(0);
    new ResizeObserver(() => gsap.set(frame, fit(live))).observe(room);
    const run = (on) => {
      if (paused) return;
      if (on) { bar.play(); play(vids[front]); } else { bar.pause(); vids[front].pause(); }
    };
    new IntersectionObserver(([e]) => { roomSeen = e.isIntersecting; run(roomSeen); }, { threshold: 0.15 }).observe($('#screen'));
    document.addEventListener('player', (e) => run(!e.detail && roomSeen));
    if (!reduce && !touch) gsap.to(glow, { scale: 1.12, duration: 5, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  })();

  /* ---------- write, choose, watch: drawings and letters follow the scroll ---------- */
  (() => {
    $$('.step h2').forEach((h) => {
      const word = h.textContent;
      h.setAttribute('aria-label', word);
      h.innerHTML = Array.from(word).map((l) => '<span aria-hidden="true">' + l + '</span>').join('');
    });
    const path = $('.draw'), nib = $('.nib'), len = path.getTotalLength();
    const dots = $$('#stepChoose circle');
    const iris = $('.iris');
    const write = (p) => {
      path.style.strokeDasharray = len;
      path.style.strokeDashoffset = len * (1 - p);
      const q = path.getPointAtLength(len * p);
      nib.setAttribute('cx', q.x); nib.setAttribute('cy', q.y);
    };
    const choose = (p) => dots.forEach((d, i) => {
      d.setAttribute('cx', 120 + (i - 2) * 48 * Math.min(1, p * 1.5));
      const lift = Math.max(0, p * 3 - 2);
      if (i === 3) { d.setAttribute('cy', 70 - 26 * lift); d.style.fill = 'var(--tint)'; d.style.fillOpacity = lift; }
    });
    const watch = (p) => {
      const r = 6 + 40 * p, turn = p * 1.4, a = [];
      for (let i = 0; i < 6; i++) {
        const t = turn + (i * Math.PI) / 3;
        const x = 120 + r * Math.cos(t), y = 70 + r * Math.sin(t);
        /* each blade edge runs from the opening out to the ring */
        const dx = Math.cos(t + 2.1), dy = Math.sin(t + 2.1);
        const b = (x - 120) * dx + (y - 70) * dy;
        const k = -b + Math.sqrt(Math.max(0, b * b - (r * r - 62 * 62)));
        a.push('M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'L' + (x + dx * k).toFixed(1) + ' ' + (y + dy * k).toFixed(1));
      }
      iris.setAttribute('d', a.join(''));
    };
    [['#stepWrite', write], ['#stepChoose', choose], ['#stepWatch', watch]].forEach(([id, draw]) => {
      if (reduce) return draw(1);
      const o = { p: 0 };
      draw(0);
      gsap.timeline({ scrollTrigger: { trigger: id, start: 'top 92%', end: () => (innerWidth < innerHeight ? 'top 55%' : 'top 38%'), scrub: 0.5, invalidateOnRefresh: true } })
        .to(o, { p: 1, ease: 'none', duration: 1, onUpdate: () => draw(o.p) }, 0)
        .from(id + ' h2 span', { yPercent: (i) => (i % 2 ? -110 : 110), ease: 'power2.out', duration: 0.7, stagger: 0.06 }, 0);
    });
  })();

  /* ---------- reel ---------- */
  const eye = new IntersectionObserver((list) => list.forEach(({ target: v, isIntersecting }) => {
    if (!isIntersecting) return v.pause();
    if (!v.src) v.src = v.dataset.src;
    if (!reduce) play(v);
  }), { rootMargin: '100px' });
  /* One card is always open. The rest shrink, and nothing is ever cropped.
     Hovering opens a card around the pointer, so it never slides out from under it. */
  (() => {
    const deck = $('#deck'), cap = $('#deckCap'), pause = $('#deckPause');
    const n = CLIPS.length, HOLD = 4.5;
    let W = 0, small = 0, edge = 0, gap = 0, pad = 0;
    let at = 0, seen = false, held = false, paused = reduce, timer = null, run = null;
    const spot = { p: 0, f: 0.5 };          /* point f of the open card sits at screen position p */

    const cards = CLIPS.map((c, i) => {
      const el = document.createElement('button');
      el.className = 'card';
      el.style.setProperty('--card', 'color-mix(in srgb,' + c.tint + ' 78%,' + c.bg + ')');
      el.setAttribute('aria-label', 'Open full screen: ' + c.title + '. ' + c.text);
      el.innerHTML = '<video muted loop playsinline preload="none" aria-hidden="true" poster="' + poster(c) + '" data-src="' + src(c) + '"></video>';
      $('video', el).muted = true;
      eye.observe($('video', el));
      el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && i !== at) open(i, e.clientX); });
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) open(i); });
      el.addEventListener('click', () => { if (i === at) openPlayer(c); else open(i); });
      deck.append(el);
      return { el, c, w: 0, h: 0, k: 1, x: 0 };
    });
    /* k = current height of a card divided by its open height */
    const width = (d) => d.w * d.k;

    function draw() {
      const a = cards[at];
      a.x = spot.p - spot.f * width(a);
      let r = a.x + width(a) + gap, l = a.x - gap;
      for (let s = 1; s <= n - 1; s++) {
        /* deal cards alternately to the right and left so the strip has no ends */
        const right = s % 2 === 1, step = Math.ceil(s / 2);
        const d = cards[(at + (right ? step : n - step)) % n];
        if (right) { d.x = r; r += width(d) + gap; } else { l -= width(d); d.x = l; l -= gap; }
      }
      cards.forEach((d) => { d.el.style.transform = 'translate3d(' + d.x.toFixed(2) + 'px,0,0) scale(' + d.k.toFixed(4) + ')'; });
    }
    function caption(left, now) {
      const c = CLIPS[at];
      const x = Math.max(pad, Math.min(left, W - pad - cap.offsetWidth));
      const put = () => {
        $('h3', cap).textContent = c.title;
        $('p', cap).textContent = c.text;
        gsap.set(cap, { x: Math.max(pad, Math.min(left, W - pad - cap.offsetWidth)) });
      };
      gsap.killTweensOf(cap);
      if (now || reduce) { put(); gsap.set(cap, { opacity: 1, y: 0 }); return x; }
      gsap.timeline().to(cap, { opacity: 0, duration: 0.15, onComplete: put }).fromTo(cap, { y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: 'expo.out' });
    }
    function open(i, pointer, now) {
      const d = cards[i];
      spot.f = pointer === undefined ? 0.5 : gsap.utils.clamp(0, 1, (pointer - d.x) / (width(d) || 1));
      spot.p = d.x + spot.f * width(d);
      at = i;
      cards.forEach((q) => q.el.classList.toggle('on', q === d));
      if (seen) tone(d.c);
      const left = gsap.utils.clamp(pad, Math.max(pad, W - pad - d.w), pointer === undefined ? (W - d.w) / 2 : spot.p - spot.f * d.w);
      const p = pointer === undefined ? left + d.w / 2 : spot.p;
      const to = { p, f: (p - left) / d.w };
      if (run) run.kill();
      const t = now || reduce ? 0 : 0.75;
      run = gsap.timeline({ defaults: { duration: t, ease: 'expo.out' }, onUpdate: draw, onComplete: draw });
      run.to(spot, to, 0);
      cards.forEach((q) => run.to(q, { k: q === d ? 1 : small / q.h }, 0));
      if (now || !t) { run.progress(1); draw(); }
      caption(left, now);
      wait();
    }
    const step = (dir) => open((at + dir + n) % n);
    function wait() {
      if (timer) timer.kill();
      if (paused || held || !seen || document.hidden) return;
      timer = gsap.delayedCall(HOLD, () => step(1));
    }
    function measure() {
      W = deck.clientWidth;
      pad = parseFloat(getComputedStyle($('.work__head')).paddingLeft);
      const tall = Math.min(innerHeight * 0.55, W * 0.8, 1000);
      edge = Math.max(5, Math.round(tall * 0.016));
      gap = Math.max(8, tall * 0.03);
      deck.style.height = tall + 'px';
      cards.forEach((d) => {
        const vh = Math.min(tall - 2 * edge, (Math.min(W - 2 * pad, W * 0.84) - 2 * edge) / d.c.ar);
        d.h = vh + 2 * edge; d.w = vh * d.c.ar + 2 * edge;
        d.el.style.setProperty('--edge', edge + 'px');
        d.el.style.width = d.w + 'px'; d.el.style.height = d.h + 'px';
      });
      /* closed cards share one height, always lower than the smallest open card */
      small = Math.min(tall * 0.56, Math.min(...cards.map((d) => d.h)) * 0.86);
      open(at, undefined, true);
    }

    deck.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { held = true; wait(); } });
    deck.addEventListener('pointerleave', () => { held = false; wait(); });
    let roll = 0, last = 0;
    deck.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;   /* normal page scrolling is left alone */
      e.preventDefault();
      if (e.timeStamp - last > 200) roll = 0;
      last = e.timeStamp; roll += e.deltaX;
      if (Math.abs(roll) > 90) { step(Math.sign(roll)); roll = 0; }
    }, { passive: false });
    swipe(deck, step);
    $('#deckPrev').addEventListener('click', () => step(-1));
    $('#deckNext').addEventListener('click', () => step(1));
    pause.textContent = paused ? 'Play' : 'Pause';
    pause.addEventListener('click', () => { paused = !paused; pause.textContent = paused ? 'Play' : 'Pause'; wait(); });
    document.addEventListener('player', (e) => { if (e.detail) { if (timer) timer.kill(); } else { if (seen) tone(CLIPS[at]); wait(); } });
    document.addEventListener('visibilitychange', wait);

    let lastW = 0, lastH = 0;
    new ResizeObserver(() => {
      if (deck.clientWidth === lastW && Math.abs(innerHeight - lastH) < 140) return;
      lastW = deck.clientWidth; lastH = innerHeight;
      measure();
    }).observe(document.body);
    measure();

    ScrollTrigger.create({ trigger: '#work', start: 'top 60%', end: 'bottom 40%', onToggle: (s) => { seen = s.isActive; if (seen) tone(CLIPS[at]); wait(); } });
    if (!reduce) {
      gsap.from(deck, { y: 120, rotationX: 24, transformPerspective: 1400, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: '#work', start: 'top 95%', end: 'top 35%', scrub: 0.5 } });
    }
  })();

  /* ---------- engines: each drawing acts out how the engine moves ---------- */
  const ART = {
    zoom: '<rect x="10" y="25" width="100" height="70"/><rect x="10" y="25" width="100" height="70"/><rect x="10" y="25" width="100" height="70"/><circle class="solid" cx="60" cy="60" r="5"/>',
    loop: '<path d="M60 60C40 30 10 30 10 60s30 30 50 0 50-30 50 0-30 30-50 0"/><circle class="solid" r="7"/>',
    bounce: '<path d="M10 98h100"/><circle class="solid" cx="60" cy="82" r="15"/>',
    swap: '<rect class="solid" x="12" y="42" width="36" height="36" rx="2"/><circle cx="90" cy="60" r="18"/>',
    dash: '<path d="M8 40h50"/><path d="M8 60h66"/><path d="M8 80h50"/><circle class="solid" cx="96" cy="60" r="12"/>'
  };
  const ACT = {
    zoom(s, t) { t.fromTo($$('rect', s), { scale: 0.1, opacity: 1, transformOrigin: '50% 50%' }, { scale: 1.05, opacity: 0, duration: 3.6, ease: 'none', stagger: { each: 1.2, repeat: -1 } }); },
    loop(s, t) {
      const p = $('path', s), c = $('circle', s), L = p.getTotalLength(), o = { v: 0 };
      t.to(o, { v: 1, duration: 4, ease: 'none', repeat: -1, onUpdate: () => { const q = p.getPointAtLength(L * o.v); c.setAttribute('cx', q.x); c.setAttribute('cy', q.y); } });
    },
    bounce(s, t) {
      const c = $('circle', s);
      t.fromTo(c, { y: -62 }, { y: 0, duration: 0.55, ease: 'power2.in', yoyo: true, repeat: -1 })
        .fromTo(c, { scaleY: 1, scaleX: 1, transformOrigin: '50% 100%' }, { keyframes: [{ scaleY: 0.72, scaleX: 1.2, duration: 0.1 }, { scaleY: 1, scaleX: 1, duration: 0.12 }], repeat: -1, repeatDelay: 0.88 }, 0.5);
    },
    swap(s, t) {
      const o = { repeat: -1, yoyo: true, repeatDelay: 0.7, duration: 0.9, ease: 'back.inOut(1.5)' };
      t.to($('rect', s), { x: 60, rotation: 180, attr: { rx: 18 }, transformOrigin: '50% 50%', ...o }, 0.5).to($('circle', s), { x: -60, ...o }, 0.5);
    },
    dash(s, t) {
      t.fromTo($$('path', s), { scaleX: 0, transformOrigin: '100% 50%' }, { scaleX: 1, duration: 0.28, stagger: 0.06, ease: 'power3.out', repeat: -1, yoyo: true, repeatDelay: 0.25 })
        .fromTo($('circle', s), { x: -14 }, { x: 10, duration: 0.42, ease: 'power3.out', repeat: -1, yoyo: true, repeatDelay: 0.11 }, 0);
    }
  };
  ENGINES.forEach((e) => {
    const d = document.createElement('article');
    d.className = 'engine';
    d.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true">' + ART[e.draw] + '</svg><h3>' + e.name + '</h3><p>' + e.text + '</p>';
    $('#engineRow').append(d);
    const svg = $('svg', d);
    const t = gsap.timeline({ paused: true });
    ACT[e.draw](svg, t);
    if (reduce) { t.progress(0); t.time(1); return; }
    new IntersectionObserver(([x]) => t.paused(!x.isIntersecting)).observe(svg);
  });

  /* ---------- page color per section ---------- */
  $$('[data-tone]').forEach((s) => ScrollTrigger.create({
    trigger: s, start: 'top 55%', end: 'bottom 55%',
    onToggle: (t) => { if (t.isActive) tone(s.dataset.tone === 'live' ? live : byId(s.dataset.tone)); }
  }));

  /* ---------- try it (demo only) ---------- */
  (() => {
    const input = $('#line'), out = $('#out'), v = $('video', out), note = $('#note');
    const skip = new Set(['the', 'and', 'with', 'from', 'over', 'into', 'its', 'for', 'past']);
    const words = (s) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !skip.has(w));
    let last = null, n = 2;
    function closest(s) {
      const want = words(s);
      let best = null, top = 0;
      CLIPS.forEach((c) => {
        const have = words(c.title + ' ' + c.text);
        const k = want.filter((w) => have.includes(w)).length;
        if (k > top) { top = k; best = c; }
      });
      const rest = CLIPS.filter((c) => c !== last);
      return { c: best || rest[Math.floor(Math.random() * rest.length)], hit: !!best };
    }
    $('#idea').addEventListener('click', () => {
      input.value = CLIPS[n++ % CLIPS.length].text;
      if (!touch) input.focus();
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#form').requestSubmit(); } });
    $('#form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!input.value.trim()) { note.textContent = 'Write a sentence first, or ask for an idea.'; input.focus(); return; }
      const { c, hit } = closest(input.value);
      last = c;
      if (touch) input.blur(); /* put the on-screen keyboard away */
      out.hidden = false;
      out.style.setProperty('--ar', c.ar);
      v.poster = poster(c); v.src = src(c);
      if (!reduce) play(v);
      $('#outText').textContent = c.title + '. ' + c.text + '.';
      note.textContent = hit ? 'Closest sample clip: ' + c.title + '. This demo does not generate new videos yet.' : 'No sample matches that, so here is a different one: ' + c.title + '.';
      $('#try').dataset.tone = c.id;
      tone(c);
      ScrollTrigger.refresh();
      if (!reduce) gsap.fromTo(v, { clipPath: 'inset(50% 0% 50% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'expo.inOut', clearProps: 'clipPath' });
      out.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    });
    new IntersectionObserver(([e]) => { if (!v.src) return; if (e.isIntersecting && !reduce) play(v); else v.pause(); }).observe(out);
  })();

  /* ---------- player ---------- */
  const player = $('#player'), pv = $('video', player);
  let at = 0;
  function load(i) {
    at = (i + CLIPS.length) % CLIPS.length;
    const c = CLIPS[at];
    pv.poster = poster(c); pv.src = src(c); play(pv);
    $('#pTitle').textContent = c.title;
    $('#pText').textContent = c.text;
    tone(c);
  }
  function openPlayer(c) {
    load(CLIPS.indexOf(c));
    player.showModal();
    root.style.overflow = 'hidden';
    document.dispatchEvent(new CustomEvent('player', { detail: true }));
    if (!reduce) gsap.fromTo(pv, { scale: 0.92, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'expo.out', clearProps: 'all' });
  }
  player.addEventListener('close', () => {
    pv.pause(); pv.removeAttribute('src'); pv.load();
    root.style.overflow = '';
    if (roomSeen) tone(live);
    document.dispatchEvent(new CustomEvent('player', { detail: false }));
  });
  player.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') load(at + 1);
    if (e.key === 'ArrowLeft') load(at - 1);
  });
  swipe($('.player__stage'), (d) => load(at + d));
  $('.player__stage').addEventListener('click', (e) => { if (e.target !== pv) player.close(); });
  $('#pPrev').addEventListener('click', () => load(at - 1));
  $('#pNext').addEventListener('click', () => load(at + 1));
  $('#pClose').addEventListener('click', () => player.close());

  /* ---------- footer: each office's skyline draws itself ---------- */
  const CITY = {
    houston: 'M0 150H400M34 150V104H62V150M84 150V52L104 34L124 52V150M124 88H150V150M156 150V66H164V56H172V44H196V56H204V66H212V150M184 44V22M212 112H240V150M246 150V78L280 60V150M280 118H312V150M322 150V96H352V150M94 70H114M94 84H114M94 98H114M94 112H114M166 82H202M166 98H202M166 114H202M256 92H270M256 106H270M256 120H270',
    hyderabad: 'M0 150H400M152 150V88H248V150M174 150V122Q176 102 200 94Q224 102 226 122V150M152 88V68H248V88M160 88V80Q165 72 170 80V88M178 88V80Q183 72 188 80V88M195 88V80Q200 72 205 80V88M212 88V80Q217 72 222 80V88M230 88V80Q235 72 240 80V88M138 150V42H152V150M133 88H157M133 64H157M135 42H155M138 42Q134 30 145 20Q156 30 152 42M145 20V10M248 150V42H262V150M243 88H267M243 64H267M245 42H265M248 42Q244 30 255 20Q266 30 262 42M255 20V10M176 68V48H186V68M214 68V48H224V68M176 48Q181 36 186 48M214 48Q219 36 224 48',
    siddipet: 'M0 150H400M40 116H360M116 150V44H126V150M274 150V44H284V150M112 44H130M270 44H288M40 116Q92 100 121 44M121 44Q200 142 279 44M279 44Q308 100 360 116M140 74V116M160 92V116M180 104V116M200 107V116M220 104V116M240 92V116M260 74V116M100 78V116M80 98V116M300 78V116M320 98V116M150 134H176M196 138H232M60 134H92M306 136H338'
  };
  $$('.offices svg').forEach((svg) => {
    const paths = CITY[svg.dataset.city].split('M').filter(Boolean).map((d) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', 'M' + d);
      p.setAttribute('pathLength', 1);
      svg.append(p);
      return p;
    });
    if (reduce) return;
    gsap.fromTo(paths, { strokeDasharray: '1 2', strokeDashoffset: 1.01 }, { strokeDashoffset: 0, duration: 1.1, stagger: 0.05, ease: 'power2.inOut', scrollTrigger: { trigger: svg, start: 'top 88%', once: true } });
  });

  document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
