// is the delay real? measured on the pixels the page draws:  node test/delay.mjs [chromium firefox webkit] [--md]
//
// a made-up hand crosses the page at 1000 px a second and is reported 60, 144 or 1000 times a second. in every frame the
// middle of the light is looked up in the canvas. how far it lies behind the newest report, divided by the speed, is its delay.
// then the browser's own mouse input does the same once, to show that real events with real time stamps give the same.
import * as pw from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const launch = (name) => pw[name].launch({ ...(name === 'chromium' ? { args: ['--mute-audio'] } : {}), ...(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {}) });   // CHANNEL=chrome: the installed one
const args = process.argv.slice(2), md = args.includes('--md'), names = args.filter((a) => !a.startsWith('--'));
const file = path.join(os.tmpdir(), 'hairtrigger-delay.html');
execFileSync('node', [fileURLToPath(new URL('../tools/one.mjs', import.meta.url)), file]);
const table = [], bad = [];
// the middle value decides, not the average: one frame in which the computer held its breath says nothing about the page
const judge = (who, asked, got, may) => { if (!(Math.abs(got - asked) <= may)) bad.push(`${who} ${asked}: ${got}`); };

for (const name of names.length ? names : ['chromium', 'firefox', 'webkit']) {
  const b = await launch(name); console.log(name, b.version(), process.platform);
  const page = await b.newPage({ viewport: { width: 1000, height: 640 } });
  page.on('pageerror', (e) => bad.push(name + ' ' + e.message));
  await page.goto(pathToFileURL(file).href); await page.mouse.move(500, 200); await page.mouse.click(500, 200); await page.evaluate(() => document.getElementById('start').click());
  const rows = await page.evaluate(async () => {
    const V = 1000, X0 = 100, X1 = 900, Y = 220, g = document.getElementById('light').getContext('2d'), k = document.getElementById('light').width / innerWidth;
    const path = (t) => { const L = X1 - X0, u = (t * V / 1000) % (2 * L); return u < L ? X0 + u : X1 - (u - L); };
    const light = () => {          // middle of the bright disc in the canvas
      const w = Math.round(innerWidth * k), y = Math.round((Y - 20) * k), h = Math.round(40 * k), px = g.getImageData(0, y, w, h).data; let s = 0, m = 0;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = px[(j * w + i) * 4 + 3] - 160; if (a > 0) { s += a; m += a * (i + 0.5); } }
      return s ? m / s / k : null;
    };
    HT.pixels = light;
    const run = (rate, d, view) => new Promise((done) => {
      const r = HT.app.round; r.d = d; r.late = 'b'; r.view = view; r.dark = 0; r.spoilt = '';
      const every = 1000 / rate, t0 = performance.now(), lags = []; let s = t0, newest = 0;
      const tick = () => {
        // the page has just drawn this frame, from the reports up to `newest`
        const now = performance.now(), x = light(), dir = path(newest - t0 + 0.01) > path(newest - t0) ? 1 : -1, into = ((newest - t0) * V / 1000) % (X1 - X0);
        if (x !== null && newest > t0 + 150 && into > d * V / 1000 + 45 && into < X1 - X0 - 1) lags.push((path(newest - t0) - x) * dir / V * 1000);
        if (now > t0 + 1000) { const mean = lags.reduce((a, b) => a + b, 0) / lags.length; return done({ mean, mid: lags.sort((a, b) => a - b)[lags.length >> 1], sd: Math.sqrt(lags.reduce((a, b) => a + (b - mean) ** 2, 0) / lags.length), n: lags.length }); }
        const list = []; for (; s <= now; s += every) { const e = new PointerEvent('pointermove', { clientX: path(s - t0), clientY: Y, pointerId: 1, isPrimary: true, pointerType: 'mouse' }); Object.defineProperty(e, 'timeStamp', { value: s }); list.push(e); newest = s; }
        if (list.length) {
          const e = new PointerEvent('pointermove', { clientX: list.at(-1).clientX, clientY: Y, pointerId: 1, isPrimary: true, pointerType: 'mouse', bubbles: true });
          Object.defineProperty(e, 'timeStamp', { value: newest }); Object.defineProperty(e, 'getCoalescedEvents', { value: () => list }); document.body.dispatchEvent(e);
        }
        requestAnimationFrame(tick);
      };
      HT.app.hand.clear(); requestAnimationFrame(tick);
    });
    const out = [];
    for (const rate of [60, 144, 1000]) { const a = await run(rate, 0, 'a'); for (const d of [1, 3, 8, 20, 60]) { const b = await run(rate, d, 'b'); out.push({ rate, d, got: b.mean - a.mean, mid: b.mid - a.mid, sd: b.sd, n: b.n }); } }
    return out;
  });
  for (const r of rows) judge(`${name} ${r.rate}`, r.d, r.mid, 0.5);
  for (const r of rows) table.push({ browser: name, 'reports a second': r.rate, 'asked, ms': r.d, 'measured, ms': +r.got.toFixed(2), 'spread, ms': +r.sd.toFixed(2), frames: r.n });

  // the browser's own input
  await page.evaluate(() => {
    const r = HT.app.round; Object.assign(r, { d: 20, late: 'b', view: 'b', dark: 0 }); HT.app.hand.clear(); window.ev = []; window.px = [];
    addEventListener('pointermove', (e) => { for (const c of e.getCoalescedEvents?.() || [e]) ev.push([c.timeStamp, c.clientX, e.isTrusted]); });
    HT.watch = () => { px.push([ev.length ? ev.at(-1) : null, HT.pixels()]); };
  });
  const t0 = performance.now(); for (let t = 0; t < 1200; t = performance.now() - t0) { await page.mouse.move(60 + t * 0.7, 220); await new Promise((r) => setTimeout(r, 3)); }
  const real = await page.evaluate(() => {
    const u = ev.slice(5), mt = u.reduce((s, e) => s + e[0], 0) / u.length, mx = u.reduce((s, e) => s + e[1], 0) / u.length;
    const v = u.reduce((s, e) => s + (e[0] - mt) * (e[1] - mx), 0) / u.reduce((s, e) => s + (e[0] - mt) ** 2, 0);
    const lags = px.filter((p) => p[0] && p[1] !== null && p[0][1] > 200).map((p) => (p[0][1] - p[1]) / v);
    return { mean: lags.reduce((a, b) => a + b, 0) / lags.length, mid: lags.sort((a, b) => a - b)[lags.length >> 1], n: lags.length, trusted: ev.every((e) => e[2]), rate: 1000 / ((u.at(-1)[0] - u[0][0]) / (u.length - 1)) };
  });
  // without a window these browsers pass on 60 reports a second. fewer means that the machine was too busy to hand them over in time
  if (real.n < 20 || real.rate < 57) console.log(`${name}: only ${real.n} frames and ${Math.round(real.rate)} reports a second for the browser's own input, too few to judge it`);
  else judge(name + ' real', 20, real.mid, 1), table.push({ browser: name, 'reports a second': `real, ${Math.round(real.rate)}`, 'asked, ms': 20, 'measured, ms': +real.mean.toFixed(2), 'spread, ms': '', frames: real.n });
  if (!real.trusted) bad.push(name + ' input was not real');
  await b.close();
}
if (md) { const k = Object.keys(table[0]); console.log([k, k.map(() => '---'), ...table.map(Object.values)].map((r) => `| ${r.join(' | ')} |`).join('\n')); } else console.table(table);
fs.rmSync(file, { force: true });
console.log(bad.length ? 'FAILED\n' + bad.join('\n') : 'ok'); process.exit(bad.length ? 1 : 0);
