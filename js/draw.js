// the answer: number, globe, the stroke in slow motion, ruler, rounds, picture
'use strict';
(() => {
  const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const n0 = (x) => Math.round(x).toLocaleString('en-US'), ms = (x) => x < 9.95 ? x.toFixed(1) : String(Math.round(x));
  const whole = (x) => Math.max(1, Math.round(x));
  const round2 = (km) => km < 1000 ? Math.round(km / 10) * 10 : Math.round(km / 100) * 100;
  const names = (list) => { const s = list.map((c) => c.name); return s.length < 2 ? s.join('') : s.slice(0, -1).join(', ') + ' and ' + s.at(-1); };
  let R = null, spot = null, home = null, grow = 1, growing = 0;

  const fit = (c) => { const r = c.getBoundingClientRect(), k = Math.min(2.5, devicePixelRatio || 1); c.width = Math.round(r.width * k); c.height = Math.round(r.height * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return [g, r.width, r.height]; };

  HT.show = (r) => {
    R = r; home = HT.home(); spot = { ...home }; const L = whole(r.limit), km = HT.reach(L);
    R.L = L; R.km = km; R.over = r.sure && r.limit > 200; R.found = r.sure && !R.over;
    for (const id of ['globe', 'where', 'thread-part', 'ruler-part', 'send-say', 'copy', 'picture', 'address']) $(id).hidden = !R.found;
    $('before').hidden = !R.found; $('card').hidden = true;
    $('send-title').textContent = R.found ? 'Send it to somebody' : 'Try it again';
    $('ms').className = R.found ? '' : 'words';
    $('friend').hidden = true;
    if (R.found) {
      $('ms').innerHTML = `${L}<small>ms</small>`;
      $('range').textContent = `somewhere between ${whole(r.low)} and ${whole(r.high)}`;
      $('why').textContent = `Light needs ${L} ms to go ${n0(round2(km))} km through glass and come back. Anything that has to hear back from outside the circle before it moves will always feel late to you. No faster connection changes that.`;
      if (r.friend) { $('friend').hidden = false; $('friend').textContent = versus(r); }
      thread(); ruler(); $('address').value = link(L);
      grow = calm.matches ? 1 : 0.02; growing = performance.now();
    } else if (R.over) {
      $('ms').textContent = 'More than 200 ms'; $('range').textContent = '';
      $('why').textContent = `Light in glass gets to the far side of the earth and back in ${Math.round(HT.roundTrip(HT.HALF))} ms. At your limit there is no circle to draw: you can’t feel the distance to anywhere. If that seems wrong, swing the light faster.`;
    } else {
      $('ms').textContent = 'Couldn’t find a limit'; $('range').textContent = '';
      const right = r.rounds.filter((x) => x.right).length;
      $('why').textContent = `You picked the late light in ${right} of ${r.rounds.length} rounds. A tossed coin gets about ${Math.round(r.rounds.length / 2)}. That isn’t enough to be sure, so there is no number. Fast, wide swings make the delay easiest to feel.`;
    }
    if (r.bumpy) $('range').textContent += `${R.found ? '. ' : ''}The screen stuttered in ${r.bumpy} round${r.bumpy > 1 ? 's' : ''}, so you may be better than this.`;
    track(); HT.paint(); requestAnimationFrame(tick);
  };

  function versus({ L, friend, low, high }) {
    const d = friend - L, sure = friend < low || friend > high;
    if (!d) return `The same as the ${friend} ms you were sent.`;
    const by = `${Math.abs(d)} ms ${d > 0 ? 'less' : 'more'} than the ${friend} ms you were sent`;
    return sure ? `That is ${by}. You ${d > 0 ? 'win' : 'lose'}.` : `That is ${by}, but ${friend} lies in your range. Too close to call.`;
  }
  const link = (L) => (/^https?:$/.test(location.protocol) && location.host ? location.href.split('#')[0] : 'https://fvtr.github.io/hairtrigger/') + '#' + L;

  // ---------- globe

  HT.paint = () => {
    if (!R) return;
    if (R.found) { globe(); ruler(); }
    track();
  };
  function globe() {
    const [g, w, h] = fit($('globe')), km = R.km * grow, e = HT.edge(spot.at, R.km, w < 500 ? 2 : 3);
    HT.drawGlobe(g, w, h, spot.at, km, { ...shape(w, h), fullKm: R.km, home: spot.name, cities: grow < 1 ? [] : [...e.inside, ...e.outside], friendKm: R.friend && HT.reach(R.friend) });
    $('globe').setAttribute('aria-label', `Globe with a circle of ${n0(round2(R.km))} km around ${spot.name || 'the point you chose'}. Arrow keys move it.`);
    const p = $('where'); p.textContent = '';
    const say = (t) => p.append(t);
    if (e.inside.length) say(`Just inside: ${names(e.inside)}. `);
    say(e.outside.length ? `Just outside: ${names(e.outside)}. ` : 'No large city is outside. ');
    if (spot.moved) { const b = document.createElement('button'); b.type = 'button'; b.textContent = `Back to ${home.name}`; b.onclick = () => { spot = { ...home }; HT.paint(); }; say(b); }
    else say(home.known ? `${home.name} is the city of your time zone. Drag the globe to move.` : 'Your time zone has no city here, so this is London. Drag the globe to move.');
  }
  const shape = (w, h) => w > 760 ? { cx: 0.7, cy: 0.47, shade: 0.62, left: w * 0.43, scale: Math.max(1, Math.min(1.7, w / 1600)), foot: 120 * Math.max(1, Math.min(1.7, w / 1600)), fill: Math.min(0.78, 0.42 * w / Math.min(w, h)), least: Math.min(w * 0.12, h * 0.2) } : { cx: 0.5, cy: 0.5, fill: 0.6, least: w * 0.24 };
  const move = (dx, dy) => { // degrees
    let lon = spot.at[1] + dx; lon = (lon + 540) % 360 - 180;
    spot = { at: [Math.max(-85, Math.min(85, spot.at[0] + dy)), lon], name: '', moved: true }; grow = 1; requestAnimationFrame(HT.paint);
  };
  let drag = null; const G = $('globe');
  G.addEventListener('contextrestored', () => { if (R) HT.paint(); });   // the thread is drawn anew in every frame anyway
  G.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; G.setPointerCapture(e.pointerId); });
  G.addEventListener('pointermove', (e) => {
    if (!drag) return; const r = G.getBoundingClientRect(), o = shape(r.width, r.height), s = 57.3 / HT.globeSize(Math.min(r.width, r.height) * HT.globeFill(o.fill, R.km / HT.EARTH), R.km, o.least);
    move(-(e.clientX - drag[0]) * s / Math.max(0.3, Math.cos(spot.at[0] / 57.3)), (e.clientY - drag[1]) * s); drag = [e.clientX, e.clientY];
  });
  for (const t of ['pointerup', 'pointercancel']) G.addEventListener(t, () => { drag = null; });
  G.addEventListener('keydown', (e) => { const m = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key]; if (m) { e.preventDefault(); move(...m); } });

  // ---------- the stroke, fifty times slower

  const SLOW = 50;
  function thread() {
    const T = R.trace; $('thread-part').hidden = !T; if (!T) return;
    $('thread-say').textContent = `One of your own strokes, ${SLOW} times slower. The cross is your hand, the light is ${R.L} ms behind it. At this distance you pick the late one three times out of four. Any shorter, and you are mostly guessing.`;
  }
  function drawThread(now) {
    const T = R.trace, c = $('thread'); if (!T || !R.found) return;
    const box = c.getBoundingClientRect(); if (box.bottom < 0 || box.top > innerHeight) return;
    const [g, w, h] = fit(c), len = T.to - T.from, hold = 45, u = calm.matches ? len * 0.6 : (now / SLOW) % (len + hold), t = T.from + Math.min(u, len + R.L);
    // the stroke laid across the picture
    const P = []; for (let q = T.from - R.L; q <= T.to; q += 2) P.push(T.hand.at(q));
    const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const s = Math.min((w - Math.max(90, w * 0.16)) / Math.max(1, x1 - x0), (h - 90) / Math.max(1, y1 - y0)), X = ([x, y]) => [w / 2 + (x - (x0 + x1) / 2) * s, h / 2 + (y - (y0 + y1) / 2) * s];
    const hand = X(T.hand.at(Math.min(t, T.to))), dot = X(T.hand.at(t - R.L));
    const f = g.createRadialGradient(...dot, 0, ...dot, Math.min(w * 0.45, h * 0.62)); f.addColorStop(0, '#5fb18c90'); f.addColorStop(1, '#2a6b5000'); g.fillStyle = f; g.fillRect(0, 0, w, h);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#a9cfda38'; g.lineWidth = 2; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...X(p))); g.stroke();
    g.strokeStyle = '#a9cfda'; g.lineWidth = 3; g.beginPath(); g.moveTo(...dot);
    for (let q = t - R.L; q < Math.min(t, T.to); q += 1) g.lineTo(...X(T.hand.at(q))); g.lineTo(...hand); g.stroke();
    g.fillStyle = '#fff6df'; g.beginPath(); g.arc(...dot, 19, 0, 7); g.fill();
    g.lineWidth = 5; g.beginPath(); g.moveTo(hand[0] - 13, hand[1]); g.lineTo(hand[0] + 13, hand[1]); g.moveTo(hand[0], hand[1] - 13); g.lineTo(hand[0], hand[1] + 13); g.stroke();
    R.gap = Math.hypot(...[0, 1].map((i) => T.hand.at(t)[i] - T.hand.at(t - R.L)[i]));
    g.font = '650 17px Besley, Georgia, serif'; g.fillStyle = '#f4ead3'; const label = `${Math.round(R.gap)} pixels behind`, tw = g.measureText(label).width;
    if (R.gap > 1) g.fillText(label, Math.max(4, Math.min(w - tw - 4, (dot[0] + hand[0] - tw) / 2)), Math.min(h - 8, Math.max(dot[1], hand[1]) + 52));
  }
  function tick(now) {
    if ($('result').hidden) return;
    requestAnimationFrame(tick);
    if (grow < 1 && R.found) { const t = Math.min(1, (now - growing - 250) / 1500); grow = t <= 0 ? 0.02 : Math.max(0.02, 1 - (1 - t) ** 3); if (t >= 1) grow = 1; globe(); }
    drawThread(now);
  }

  // ---------- ruler

  function ruler() {
    const box = $('ruler'), w = Math.max(320, box.clientWidth || 900), small = w < 620, L = R.L;
    const top = Math.max(20, L * 1.35, Math.min(L * 2, R.high * 1.08)), X = (t) => 2 + (w - 4) * Math.min(1, t / top), screens = [60, 144, 240, 480];
    $('ruler-title').textContent = `What ${L} ms is`;
    const step = [1, 2, 5, 10, 20, 50].find((s) => top / s <= (small ? 7 : 14)), minor = step / (step === 2 ? 2 : 5) ; let s = '';
    const rowH = 38, y0 = 150, h = y0 + 34 + screens.length * rowH + 10;
    s += `<rect x="${X(R.low)}" y="${y0 - 62}" width="${X(R.high) - X(R.low)}" height="62" fill="#1f6a50"/>`;
    if (minor >= 0.2) for (let t = 0; t <= top; t += minor) s += `<path d="M${X(t)} ${y0}v-9" stroke="#86a796" stroke-width="1.5"/>`;
    for (let t = 0; t <= top; t += step) s += `<path d="M${X(t)} ${y0}v-20" stroke="#f4ead3" stroke-width="2"/><text x="${X(t)}" y="${y0 - 30}" text-anchor="${t ? X(t) > w - 24 ? 'end' : 'middle' : 'start'}" fill="#f4ead3">${t}</text>`;
    s += `<path d="M0 ${y0}H${w}" stroke="#f4ead3" stroke-width="2"/>`;
    const lx = X(L), place = lx + 200 < w ? [lx + 20, 45, 'start'] : lx > 200 ? [lx - 20, 45, 'end'] : [Math.max(90, Math.min(w - 90, lx)), 18, 'middle'];
    s += `<path d="M${X(L)} 44V${h - 8}" stroke="#cfab66" stroke-width="3"/><circle cx="${X(L)}" cy="38" r="9" fill="#fff6df"/><text x="${place[0]}" y="${place[1]}" text-anchor="${place[2]}" fill="#f4ead3" style="font-size:20px;font-weight:800">your limit, ${L} ms</text>`;
    screens.forEach((hz, i) => {
      const t = 1000 / hz, y = y0 + 26 + i * rowH, label = small ? `${hz} Hz, ${t.toFixed(1)} ms` : `one picture at ${hz} Hz, ${t.toFixed(1)} ms`, lw = label.length * 8.6, at = X(t) + 12;
      const cross = at < X(L) + 6 && at + lw > X(L) - 6, side = cross ? X(L) + 14 : at, into = side + lw > w;
      s += `<rect x="0" y="${y}" width="${X(t)}" height="18" fill="#86a796"/>`;
      s += `<text x="${into ? 8 : side}" y="${y + 15}" fill="${into ? '#03130f' : '#f4ead3'}">${label}</text>`;
    });
    box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Ruler in milliseconds with your limit at ${L} and the length of one picture at 60, 144, 240 and 480 Hz">${s}</svg>`;
    const f = (a, b) => 1000 / a - 1000 / b, own = [60, 75, 90, 100, 120, 144, 165, 180, 240, 280, 360, 480, 500].find((x) => Math.abs(x - R.hz) / x < 0.04) || R.hz;
    const next = [120, 144, 240, 480].filter((x) => x > own * 1.15);
    $('faster').textContent = `This screen shows ${own} pictures a second. ` + (next.length
      ? `At ${next.slice(0, 2).map((x, i) => i ? `${x} Hz it would be ${f(own, x).toFixed(1)} ms, or ${Math.round(100 * f(own, x) / L)} %` : `${x} Hz each would come up to ${f(own, x).toFixed(1)} ms sooner. That is ${Math.round(100 * f(own, x) / L)} % of your limit`).join('. At ')}.`
      : 'There is hardly a faster one to buy.');
    $('else').textContent = `In ${L} ms a nerve signal travels ${length(L * HT.NERVE)}, sound goes ${length(L * HT.SOUND)} through air, and light goes ${n0(round2(L * HT.FIBRE))} km through glass.`;
  }
  const length = (m) => m < 0.995 ? `${Math.round(m * 100)} cm` : m < 9.95 ? `${+m.toFixed(1)} m` : `${Math.round(m)} m`;

  // ---------- all rounds

  function track() {
    const box = $('track'), w = Math.max(320, box.clientWidth || 900), h = 300, n = R.rounds.length, right = R.rounds.filter((r) => r.right).length;
    $('track-title').textContent = 'Every round you played';
    $('track-say').textContent = `Full: you picked the late one, ${right} times. Hollow: you picked the other, ${n - right} times. The delay goes down when you are right and up when you are wrong, and every sixth round is easy on purpose.`;
    const y = (d) => 16 + (h - 40) * (1 - Math.log(Math.max(1, d)) / Math.log(HT.Method.MAX)), left = 62, x = (i) => left + 16 + (w - left - 28) * i / (n - 1);
    let s = '';
    if (R.found) s += `<rect x="${left}" y="${y(R.high)}" width="${w - left}" height="${y(R.low) - y(R.high)}" fill="#1f6a50" opacity=".6"/><path d="M${left} ${y(R.limit)}H${w}" stroke="#cfab66" stroke-width="3"/>`;
    for (const d of [1, 3, 10, 30, 100]) s += `<path d="M${left} ${y(d)}H${w}" stroke="#2c5b4a" stroke-width="1"/><text x="0" y="${y(d) + 6}" fill="#86a796">${d} ms</text>`;
    const rad = Math.min(9, (w - left) / n / 2.6);
    R.rounds.forEach((r, i) => { s += `<circle cx="${x(i)}" cy="${y(r.d)}" r="${rad}" fill="${r.right ? '#f4ead3' : '#062019'}" stroke="#f4ead3" stroke-width="2.5"><title>round ${i + 1}: ${ms(r.d)} ms, ${r.right ? 'right' : 'wrong'}</title></circle>`; });
    box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${n} rounds, ${right} right">${s}</svg>`;
  }

  // ---------- send

  $('copy').onclick = async () => {
    const i = $('address'); let ok = false; i.focus(); i.select();
    try { await navigator.clipboard.writeText(i.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { /* the text is selected, that has to do */ } }
    $('copy').textContent = ok ? 'Copied' : 'Selected, copy it'; setTimeout(() => { $('copy').textContent = 'Copy'; }, 1800);
  };
  $('picture').onclick = () => {
    const c = HT.card(document.createElement('canvas'), R, spot), img = $('card'); img.src = c.toDataURL('image/png'); img.hidden = false;
    img.alt = `${R.L} ms. The circle around ${spot.name || 'the point you chose'} is ${n0(round2(R.km))} km wide on each side.`;
    try { const a = document.createElement('a'); a.href = img.src; a.download = `hairtrigger-${R.L}ms.png`; a.click(); } catch { /* it can be saved from the page */ }
    img.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'nearest' });
  };
  HT.card = (c, r, at) => {
    const w = c.width = 1200, h = c.height = 1500, g = c.getContext('2d');
    const f = g.createRadialGradient(600, 850, 100, 600, 850, 1000); f.addColorStop(0, '#0c382c'); f.addColorStop(1, '#03130f'); g.fillStyle = f; g.fillRect(0, 0, w, h);
    const e = HT.edge(at.at, r.km, 3);
    HT.drawGlobe(g, w, h, at.at, r.km, { home: at.name, cities: [...e.inside, ...e.outside], scale: 1.8, cy: 0.59, fill: 0.62, least: 270, top: 420, foot: 230 });
    for (const [y, a, b] of [[0, '#03130f', '#03130f00'], [h - 330, '#03130f00', '#03130f']]) { const n = y ? 330 : 600, s = g.createLinearGradient(0, y, 0, y + n); s.addColorStop(0, a); if (!y) s.addColorStop(0.55, '#03130fd8'); s.addColorStop(1, b); g.fillStyle = s; g.fillRect(0, y, w, n); }
    g.fillStyle = '#f4ead3'; g.font = '700 46px Besley, Georgia, serif'; g.fillText('I can feel', 66, 96);
    g.font = '900 330px Besley, Georgia, serif'; g.letterSpacing = '-14px'; g.fillText(r.L, 58, 380); const tw = g.measureText(String(r.L)).width;
    g.letterSpacing = '0px'; g.font = '900 110px Besley, Georgia, serif'; g.fillText('ms', 58 + tw + 24, 380);
    g.font = '700 42px Besley, Georgia, serif'; g.fillText(`Answers from beyond ${n0(round2(r.km))} km are always late.`, 64, h - 122);
    g.font = '850 42px Besley, Georgia, serif'; g.fillText('fvtr.github.io/hairtrigger', 64, h - 58);
    return c;
  };
})();
