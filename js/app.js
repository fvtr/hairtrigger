'use strict';
(() => {
  const { Hand, Method } = HT, $ = (id) => document.getElementById(id), body = document.body;
  const canvas = $('light'), g = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const DARK = 150;                          // ms without light between A and B, so that the jump can't be seen
  const hand = new Hand();
  let W = 0, H = 0, k = 1, floor = 0, sprite, old = null;
  let screen = 'open', pointer = null, touch = matchMedia('(pointer: coarse)').matches, inside = false, idle = true;
  let last = 0, frames = [], base = 16.7;
  let method, round, practice, again = 0, bumpy = 0, trace = null, friend = null, result = null;

  // ---------- the light

  function size() {
    W = innerWidth; H = innerHeight; k = Math.min(3, devicePixelRatio || 1);
    canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); old = null;
    floor = screen === 'test' ? $('bar').getBoundingClientRect().top : H;
    const r = touch ? 58 : 15, pool = Math.min(420, Math.max(W, H) * 0.34), s = document.createElement('canvas');
    s.width = s.height = Math.ceil(pool * 2 * k); const c = s.getContext('2d'); c.scale(k, k);
    let f = c.createRadialGradient(pool, pool, 0, pool, pool, pool);
    f.addColorStop(0, '#5fb18c8c'); f.addColorStop(0.35, '#3e8c6b55'); f.addColorStop(1, '#2a6b5000'); c.fillStyle = f; c.fillRect(0, 0, pool * 2, pool * 2);
    c.fillStyle = '#fff9ea'; c.beginPath(); c.arc(pool, pool, r, 0, 7); c.fill();
    sprite = { s, pool, r };
  }

  function draw(p) {
    const P = sprite.pool;
    if (old) g.clearRect((old[0] - P) * k - 2, (old[1] - P) * k - 2, 2 * P * k + 4, 2 * P * k + 4);
    old = p; if (p) g.drawImage(sprite.s, (p[0] - P) * k, (p[1] - P) * k);
  }

  // the graphics process can restart: a driver reset, waking up, a very busy computer. every canvas is empty after that,
  // the stored picture of the light as well, so it is made again. until then there is nothing to see, and the round is off
  const lost = () => { if (round) round.spoilt ||= 'lost'; };
  canvas.addEventListener('contextlost', lost);
  canvas.addEventListener('contextrestored', () => { lost(); size(); });

  // ---------- one pointer, the first one. others are ignored

  const mine = (e) => pointer === null ? e.isPrimary !== false : e.pointerId === pointer;
  function follow(e) {
    if (screen === 'result' || !mine(e)) return;
    const over = e.target.closest?.('#bar, #start');
    const was = inside; inside = !over && e.clientY < floor;
    if (e.pointerType === 'touch' && e.type === 'pointermove' && pointer === null) return;
    if (idle || !was && inside) hand.clear();
    idle = false; if (inside) hand.event(e);
    body.classList.toggle('live', inside && e.pointerType !== 'touch');
  }
  let down = null;
  addEventListener('pointermove', follow, { passive: true });
  addEventListener('pointerdown', (e) => {
    if (screen === 'result') return;
    const t = e.pointerType !== 'mouse'; if (t !== touch) { touch = t; size(); words(); }
    if (pointer !== null && e.pointerId !== pointer || e.isPrimary === false) return;
    const stage = !e.target.closest('#bar, #start');
    if (t) { pointer = e.pointerId; inside = false; }
    follow(e);
    if (screen === 'test' && stage) { if (t) down = { x: e.clientX, y: e.clientY, t: e.timeStamp }; else swap(); }
  });
  const up = (e) => {
    if (e.pointerId !== pointer) return; pointer = null; inside = false;
    if (e.type === 'pointerup' && down && e.timeStamp - down.t < 260 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 14) swap();
    down = null;
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  document.documentElement.addEventListener('pointerleave', () => { inside = false; });
  addEventListener('contextmenu', (e) => { if (screen === 'test') e.preventDefault(); });
  addEventListener('blur', () => { inside = false; });
  document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden && round) round.spoilt = 'hidden'; });
  addEventListener('resize', () => { size(); if (round) round.spoilt = 'resize'; if (screen === 'result') paint(); });

  // ---------- every frame

  function frame(now) {
    requestAnimationFrame(frame);
    if (screen === 'result') return;
    const dt = last ? now - last : 0; last = now;
    if (dt > 0) { frames.push(dt); if (frames.length > 90) frames.shift(); if (frames.length % 30 === 0) base = [...frames].sort((a, b) => a - b)[frames.length >> 1]; }

    if (idle) {                                // nobody has touched anything yet: the light wanders by itself
      const t = calm.matches ? 2.2 : now / 1000, p = [W * (0.5 + 0.36 * Math.sin(t * 0.9)), H * (0.4 + 0.2 * Math.sin(t * 1.7 + 1))];
      if (screen === 'open') { draw(p); shine(p); } else draw(null);
      return;
    }
    hand.frame(now);
    if (screen === 'open') { const p = inside ? hand.late(0) : null; draw(p); shine(p); return; }
    if (!round) { draw(null); return; }
    const v = round.view, dark = now < round.dark || !inside, d = v === round.late ? round.d : 0;
    // both versions take exactly this path. only d is different
    const p = hand.late(d); draw(dark ? null : p);
    if (HT.watch) HT.watch(now, p, dark, round);
    if (!dark) judge(now, dt, v);
  }

  function shine(p) {
    if (!p) { for (const h of document.querySelectorAll('.lit')) h.style.setProperty('--r', '0px'); return; }   // the letters keep their last light
    for (const h of document.querySelectorAll('.lit')) { const r = h.getBoundingClientRect(); h.style.setProperty('--x', p[0] - r.left + 'px'); h.style.setProperty('--y', p[1] - r.top + 'px'); h.style.setProperty('--r', sprite.r + 'px'); }
  }

  // counts how far the hand has gone in this version, and whether the screen kept up
  function judge(now, dt, v) {
    const s = round.seen[v], p = hand.late(0);
    if (s.at && hand.moved && dt < 120) {
      const step = Math.hypot(p[0] - s.at[0], p[1] - s.at[1]);
      if (step / Math.max(1, dt) > 0.25) { s.way += step; s.time += dt; }
    }
    s.at = p;
    // time the screen lost, not frames: at 240 Hz a third of the time can go missing in a few long frames
    if (dt) { round.time += dt; if (dt > base * 1.6 + 1) round.lost += dt - base; if (dt > 150) round.spoilt ||= 'stutter'; }
    const seen = Math.min(1, s.way / Math.min(900, W * 1.7), s.time / 600);
    if (seen > s.full) { s.full = seen; $(v).style.setProperty('--seen', seen.toFixed(3)); if (seen === 1) ready(); }
  }

  // ---------- the test

  const show = (id) => { screen = id; body.dataset.screen = id; for (const s of ['open', 'test', 'result']) $(s).hidden = s !== id; };

  function start() {
    if (HT.clockStep() > 5) return warn('This browser rounds its clock so much that small delays can’t be made. It is a privacy setting; the test needs another browser.');
    show('test'); body.classList.remove('live'); scrollTo(0, 0);
    method = new Method(); trace = null; again = bumpy = 0; practice = true; result = null;
    $('ticks').innerHTML = Array.from({ length: Method.MANY }, (_, i) => `<i${i >= Method.FEW ? ' class="may"' : ''}></i>`).join('');
    size(); begin(220); words();
  }

  function begin(d) {
    round = { d, late: Math.random() < 0.5 ? 'a' : 'b', view: 'a', dark: performance.now() + 260, time: 0, lost: 0, spoilt: '',
      seen: { a: { way: 0, time: 0, full: 0 }, b: { way: 0, time: 0, full: 0 } } };
    for (const v of ['a', 'b']) $(v).style.setProperty('--seen', 0);
    [...$('ticks').children].forEach((t, i) => t.classList.toggle('done', i < method.rounds.length));
    look(); ready();
  }

  function look() { for (const v of ['a', 'b']) { $(v).classList.toggle('on', round.view === v); $(v).setAttribute('aria-pressed', round.view === v); } }
  function ready() {
    const { a, b } = round.seen, ok = a.full === 1 && b.full === 1, L = $('late');
    L.disabled = !ok;
    L.textContent = ok ? `${round.view.toUpperCase()} is late` : a.full === 1 && round.view === 'a' ? 'Now look at B' : b.full === 1 && round.view === 'b' ? 'Now look at A' : 'Swing the light';
  }
  function swap(to) {
    const now = performance.now(); if (!round || now < round.dark + 180 || to === round.view) return;
    round.view = round.view === 'a' ? 'b' : 'a'; round.dark = now + DARK;
    for (const s of Object.values(round.seen)) s.at = null;
    look(); ready();
  }

  function words(text) {
    if (screen !== 'test') return;
    const n = method.rounds.length;
    $('say').textContent = text ?? (practice
      ? touch ? 'Put a finger down and swing it from side to side. In A or B, the light falls behind. Your finger hides the middle, so watch the rim.' : 'Swing the light quickly from side to side. In one of A and B, it falls behind your hand.'
      : n < 2 ? 'Now it counts. The delays get smaller. When you can’t tell, guess.' : '');
    $('keys').textContent = touch ? 'Tap to switch' : 'Click or space to switch, enter to choose';
  }

  function choose() {
    if ($('late').disabled || !round) return;
    const r = round, right = r.view === r.late;
    // the window changed: this round never happened, the same delay comes again. the same when the screen stuttered, but only
    // four times in a row. a stutter hits A and B alike, so it can make somebody look slower than they are, not quicker
    const moved = r.spoilt && r.spoilt !== 'stutter', rough = r.spoilt === 'stutter' || r.lost > Math.max(50, r.time * 0.08);
    if (moved || rough && !practice && again < 4) {
      if (!moved) again++; begin(r.d);
      return words(r.spoilt === 'lost' ? 'The graphics restarted. That round doesn’t count, here it is again.' : moved ? 'The window changed. That round doesn’t count, here it is again.' : again > 2 ? 'The screen keeps stuttering. Closing other programs or plugging in the charger helps.' : 'The screen stuttered. That round doesn’t count, here it is again.');
    }
    if (rough && !practice) bumpy++; else again = 0;
    if (practice) {
      if (!right) { begin(220); return words('It was the other one. The late light comes after your hand, like a toy on a string. Once more.'); }
      practice = false;
    } else {
      method.tell(r.d, right); keep();
      if (method.done()) return finish();
    }
    begin(method.next()); words();
  }

  // the fastest stroke of the test is kept, to show it slowly at the end
  function keep() {
    const { t, x, y } = hand; let best = trace ? trace.way : 60, from = -1, to = -1;
    for (let i = 0, j = 0; j < t.length; j++) {
      while (t[j] - t[i] > 170) i++;
      const way = Math.hypot(x[j] - x[i], y[j] - y[i]);
      if (t[j] - t[i] > 120 && way > best) { best = way; from = i; to = j; }
    }
    if (from < 0) return;
    let a = from; while (a > 0 && t[from] - t[a] < 300) a--;
    const h = new Hand(); h.t = t.slice(a, to + 1); h.x = x.slice(a, to + 1); h.y = y.slice(a, to + 1);
    trace = { hand: h, way: best, from: t[from], to: t[to] };
  }

  // ---------- the answer

  function finish() {
    round = null; const a = method.answer();
    show('result'); body.classList.remove('live'); draw(null);
    HT.show({ ...a, rounds: method.rounds, bumpy, trace, friend, touch, hz: Math.round(1000 / base), every: hand.every, w: W });
    result = a; scrollTo(0, 0); $('ms').focus({ preventScroll: true });
  }
  const paint = () => HT.paint?.();
  const warn = (t) => { $('warn').textContent = t; $('warn').hidden = false; };

  function address() {
    const m = /^#(\d{1,3})$/.exec(location.hash); friend = m && +m[1] >= 1 && +m[1] <= 250 ? +m[1] : null;
    $('lead').textContent = friend
      ? `Whoever sent you this can feel ${friend} ms. Move the light. In the test there are two of them, and one is late. You say which, down to your own limit.`
      : 'Move the light. In the test there are two of them, and one is late by a few milliseconds. You say which.';
    $('start').textContent = friend ? `Beat ${friend}` : 'Start';
  }

  $('start').onclick = start; $('late').onclick = choose; $('again').onclick = () => { idle = false; inside = false; hand.clear(); start(); };
  $('a').onclick = () => round?.view !== 'a' && swap('a'); $('b').onclick = () => round?.view !== 'b' && swap('b');
  addEventListener('keydown', (e) => {
    if (screen !== 'test' || e.repeat) return;
    if (e.key === ' ') { e.preventDefault(); swap(); }
    if (e.key === 'Enter') { e.preventDefault(); choose(); }
    if (e.key === 'a' || e.key === 'b') swap(e.key);
  });
  addEventListener('hashchange', address);
  address(); size(); requestAnimationFrame(frame);
  if (HT.clockStep() > 5) warn('This browser rounds its clock so much that small delays can’t be made. It is a privacy setting; the test needs another browser.');
  // for the tests in test/
  HT.app = { hand, get round() { return round; }, get method() { return method; }, get screen() { return screen; }, get practice() { return practice; }, get base() { return base; }, get again() { return again; } };
})();
