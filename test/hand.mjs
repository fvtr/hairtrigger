// the delay engine alone, with made-up samples:  node test/hand.mjs
import '../js/hand.js';
import assert from 'node:assert/strict';
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} is not ${b}`);
let n = 0; const test = (name, f) => { f(); n++; console.log('ok', name); };
// a hand at 1 px per ms, reported every `every` ms, screen at `hz`; path(t) gives x
const play = (path, every, hz, d, ms, round = 0) => {
  const h = new HT.Hand(), out = []; let s = 0, px = null;
  for (let f = 1000 / hz; f < ms; f += 1000 / hz) {
    for (; s <= f - 0.7; s += every) { const x = path(s); if (x !== px) h.push(round ? Math.floor(s / round) * round : s, x, 0); px = x; }
    if (!h.t.length) continue;
    h.frame(f); out.push({ f, a: h.late(0)[0], b: h.late(d)[0], newest: h.t.at(-1) });
  }
  return out;
};
test('A minus B is speed times delay, at any mouse and screen rate', () => {
  for (const every of [1, 2, 1000 / 144, 8, 1000 / 60]) for (const hz of [30, 60, 144, 240]) for (const d of [1, 3, 8, 20, 60])
    for (const o of play((t) => t, every, hz, d, 900).filter((o) => o.f > 200)) near(o.a - o.b, d, 1e-6, `every ${every} hz ${hz} d ${d}`);
});
test('nothing is added to A: it is the newest sample', () => { for (const o of play((t) => t, 8, 60, 20, 900)) near(o.a, o.newest, 1e-9, 'A'); });
test('after a stop the late dot arrives, and not before its time', () => {
  for (const d of [3, 20, 60, 200]) {
    const o = play((t) => Math.min(t, 500), 8, 144, d, 1200); near(o.at(-1).b, 500, 1e-9, 'end');
    const first = o.find((q) => q.b >= 499.99).f; assert.ok(first >= 495 + d && first < 500 + d + 50, `d ${d} arrived at ${first}`);
  }
});
test('after a rest the late dot does not start before the hand', () => {
  for (const o of play((t) => t < 600 ? Math.min(t, 100) : 100 + (t - 600), 8, 144, 20, 900).filter((q) => q.f > 640 && q.f < 890)) near(o.a - o.b, 20, 0.6, 'start at ' + o.f);
});
test('a clock rounded to 1 ms (Firefox, Safari) changes little', () => {
  const o = play((t) => t, 1, 60, 8, 900, 1).filter((q) => q.f > 200); near(o.reduce((s, q) => s + q.a - q.b, 0) / o.length, 8, 0.3, 'mean');
});
test('frames and reports that beat against each other don\'t change it', () => {
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (const every of [8, 1000 / 60]) for (const d of [3, 8, 20]) {
    const h = new HT.Hand(); let s = 0, off = 0, all = 0;
    for (let f = 16.7; f < 4000; f += 1000 / 60) { const at = f + rnd() * 6; for (; s <= at - 1; s += every + (rnd() - 0.5) * 2) h.push(s, s, 0); h.frame(at); if (f < 300) continue; all++; if (Math.abs(h.late(0)[0] - h.late(d)[0] - d) > 0.01) off++; }
    assert.ok(off <= all * 0.005, `every ${every}, d ${d}: ${off} of ${all} frames off`);
  }
});
test('a swinging hand in whole pixels: the best fitting shift between A and B is the delay', () => {
  for (const every of [1, 8, 1000 / 60]) for (const d of [3, 8, 20]) {
    const path = (t) => Math.round(500 + 380 * Math.sin(t / 1000 * 2 * Math.PI * 1.4)), o = play(path, every, 144, d, 4000).filter((q) => q.f > 300 && q.f < 3700);
    // least squares: a - b = shift * speed, with the hand's true speed at the newest report
    let num = 0, den = 0; for (const q of o) { const v = 380 * Math.cos(q.newest / 1000 * 2 * Math.PI * 1.4) * 2 * Math.PI * 1.4 / 1000; num += v * (q.a - q.b); den += v * v; }
    near(num / den, d, 0.06 * d + 0.25, `every ${every} d ${d}`);
  }
});
test('a computer that pauses is not mistaken for a browser that rounds its clock', () => {
  const real = [performance.now, Date.now];
  const step = (round, pauses) => {   // every look at the clock takes 0.002 ms, and some of them 60 ms longer
    let t = 1e6, looks = 0; const go = () => t += 0.002 + (pauses.includes(++looks) ? 60 : 0);
    performance.now = () => Math.floor(go() / round) * round; Date.now = () => Math.floor(go());
    try { return HT.clockStep(); } finally { [performance.now, Date.now] = real; }
  };
  for (const pauses of [[], [1], [2], [3], [4], [2, 3], [2, 3, 4, 5, 6]]) {
    for (const round of [0.005, 0.1, 1]) near(step(round, pauses), round, round * 0.02 + 0.006, `rounded to ${round}, pauses ${pauses}`);
    for (const round of [16.67, 100]) assert.ok(step(round, pauses) > 5, `rounded to ${round} is let in, pauses ${pauses}`);
  }
});
console.log(n, 'tests passed');
