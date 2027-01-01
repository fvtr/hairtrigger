// the page as one file, opened by double click and inside a sandboxed frame, played by a made-up person, and cheated.
// and the globe of all time zones, laid over a flat map
//   node test/page.mjs [chromium firefox webkit]
import * as pw from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const launch = (name) => pw[name].launch({ ...(name === 'chromium' ? { args: ['--mute-audio'] } : {}), ...(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {}) });   // CHANNEL=chrome: the installed one
import { robot } from './robot.mjs';
const names = process.argv.slice(2), one = path.join(os.tmpdir(), 'hairtrigger-page.html'), frame = path.join(os.tmpdir(), 'hairtrigger-frame.html'), bad = [];
execFileSync('node', [fileURLToPath(new URL('../tools/one.mjs', import.meta.url)), one]);
fs.writeFileSync(frame, `<body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100vh;display:block" srcdoc="${fs.readFileSync(one, 'utf8').replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>`);
let n = 0; const check = (name, ok, more = '') => { n++; if (!ok) bad.push(name + ' ' + more); console.log(ok ? 'ok  ' : 'FAIL', name, more); };

for (const name of names.length ? names : ['chromium', 'firefox', 'webkit']) {
  const b = await launch(name);
  console.log(name, b.version(), process.platform);
  const open = async (url, o = {}) => {
    const c = await b.newContext({ viewport: { width: 1280, height: 720 }, timezoneId: 'Europe/London', ...o }), page = await c.newPage(); page.asked = [];
    page.on('pageerror', (e) => bad.push(`${name} error: ${e.message}`)); page.on('request', (r) => { if (!/^(file:.*hairtrigger-(page|frame)\.html|data:|about:|blob:)/.test(r.url())) page.asked.push(r.url()); });
    await page.goto(url); const f = page.frames().at(-1); await f.waitForFunction(() => window.HT?.app); await f.evaluate(robot); return [f, page, c];
  };
  const play = (f, kind, more = '{}') => f.evaluate(([kind, more]) => robot.play({ feel: () => 0.98, kind, ...new Function('return ' + more)() }), [kind, more]);
  const text = (f, id) => f.evaluate((i) => document.getElementById(i).textContent, id);

  // a whole visit: practice, two rounds by hand, the ones between answered without the screen, the last one by hand
  // four visits at once, as four pages of one browser
  await Promise.all([['file', pathToFileURL(one).href + '#14', 'mouse', {}], ['frame', pathToFileURL(frame).href, 'mouse', {}], ['phone', pathToFileURL(one).href, 'touch', { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 }], ['phone in a frame', pathToFileURL(frame).href, 'touch', { viewport: { width: 360, height: 640 }, hasTouch: true }]].map(async ([where, url, kind, o]) => {
    const [f, page, c] = await open(url, o), t = `${name}, ${where}: `;
    if (where === 'file') check(t + 'the friend’s number is on the first page', await text(f, 'start') === 'Beat 14');
    if (where === 'frame') check(t + 'storage is out of reach and nobody minds', await f.evaluate(() => { try { localStorage; return false; } catch { return origin === 'null'; } }));
    await f.evaluate(() => document.getElementById('start').click());
    const p = await play(f, kind, '{ stop: 2 }'); check(t + 'two rounds by hand', p.played === 2 && await f.evaluate(() => HT.app.method.rounds.length) === 2);
    await f.evaluate(() => { const m = HT.app.method; robot.skip(HT.Method.MANY - 3, (d) => HT.Method.right(d, [18, 2.5, 0])); });
    await play(f, kind);
    const r = await f.evaluate(() => ({ screen: HT.app.screen, ms: ms.textContent, range: range.textContent, where: document.getElementById('where').textContent, link: address.value, wide: document.documentElement.scrollWidth - innerWidth, thread: !document.getElementById('thread-part').hidden }));
    check(t + 'an answer', r.screen === 'result' && (/^\d+ms$/.test(r.ms) || /Couldn/.test(r.ms)) && r.wide <= 0, JSON.stringify([r.ms, r.range, r.link]));
    if (/^\d+ms$/.test(r.ms)) {
      check(t + 'globe, thread and link', r.where.includes('London') && r.thread && r.link === `https://fvtr.github.io/hairtrigger/#${parseInt(r.ms)}`);
      await f.evaluate(() => { document.getElementById('picture').click(); document.getElementById('copy').click(); }); await page.waitForTimeout(200);
      check(t + 'picture', await f.evaluate(async () => { const i = document.getElementById('card'); await i.decode(); return i.naturalWidth === 1200; }));
      const g = await f.evaluate(() => { const c = document.getElementById('globe').getContext('2d').getImageData(0, 0, 400, 400).data; return c.some((v) => v > 60); }); check(t + 'globe is drawn', g);
    }
    check(t + 'no network', page.asked.length === 0, page.asked.join(' '));
    await c.close();
  }));

  // cheats: groups that don't depend on each other, side by side
  const t = name + ', ';
  const lone = async (more) => { const [f, page] = await open(pathToFileURL(one).href), out = await f.evaluate(async (more) => { document.getElementById('start').click(); robot.play({ feel: () => 1, ...more }); await new Promise((r) => setTimeout(r, 1500)); return document.getElementById('late').disabled; }, more); await page.close(); return out; };
  await Promise.all([
    async () => check(t + 'holding still opens nothing', await lone({ still: true })),
    async () => check(t + 'trembling in one spot opens nothing', await lone({ wiggle: 5 })),
    async () => {
      const [k, kp] = await open(pathToFileURL(one).href); await k.evaluate(() => document.getElementById('start').click()); await kp.waitForTimeout(500);
      const v = () => k.evaluate(() => HT.app.round.view), v0 = await v(); await kp.keyboard.press(' '); const v1 = await v(); await kp.keyboard.press('Enter'); check(t + 'space switches, enter waits for the light', v0 === 'a' && v1 === 'b' && await k.evaluate(() => HT.app.practice)); await kp.close();
    },
    async () => {
      const [z, zp] = await open(pathToFileURL(one).href); check(t + 'a clock rounded to 16.7 ms is refused', await z.evaluate(() => { const real = performance.now.bind(performance); performance.now = () => Math.floor(real() / 16.67) * 16.67; document.getElementById('start').click(); return HT.app.screen === 'open' && !document.getElementById('warn').hidden; })); await zp.close();
    },
    // the coast as a flat map, the plainest drawing there is. every globe has to show the same land. places close to a coast are left out
    async () => {
      const [f, page] = await open(pathToFileURL(one).href), r = await f.evaluate(() => {
        const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); }, map = paper(720, 360), deg = 180 / Math.PI;
        map.beginPath(); for (const ring of HT.coastRings()) { ring.forEach(([x, y, z], i) => map[i ? 'lineTo' : 'moveTo'](360 + 2 * deg * Math.atan2(y, x), 180 - 2 * deg * Math.asin(z))); map.closePath(); } map.fill();
        const flat = map.getImageData(0, 0, 720, 360).data, at = (x, y) => flat[4 * (720 * Math.min(359, Math.max(0, y)) + (x + 720) % 720) + 3] > 127;
        const known = (lat, lon) => { const x = Math.round(360 + 2 * lon), y = Math.round(180 - 2 * lat), l = at(x, y); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (at(x + i, y + j) !== l) return null; return l; };
        const w = 240, R = w * 0.45, g = paper(w, w), zones = HT.zones.split(';').map((z) => z.split(' ')[0]), bad = []; let places = 0;
        for (const zone of zones) {
          const home = HT.home(zone).at, lo = home[1] / deg, la = Math.max(-1.35, Math.min(1.35, home[0] / deg)); g.clearRect(0, 0, w, w); HT.drawGlobe(g, w, w, home, 1, { fill: 0.45, least: 0 });
          const d = g.getImageData(0, 0, w, w).data; let wrong = 0;
          for (let y = 0; y < w; y += 5) for (let x = 0; x < w; x += 5) {
            const e = (x + 0.5 - w / 2) / R, n = (w / 2 - y - 0.5) / R, q = e * e + n * n; if (q > 0.95 || q < 0.01) continue;
            const u = Math.sqrt(1 - q), f = u * Math.cos(la) - n * Math.sin(la), want = known(deg * Math.asin(u * Math.sin(la) + n * Math.cos(la)), deg * (lo + Math.atan2(e, f)) % 360); if (want === null) continue;
            places++; if (d[4 * (w * y + x) + 1] > 65 !== want) wrong++;
          }
          if (wrong) bad.push(zone + ' ' + wrong);
        }
        return { zones: zones.length, places, bad };
      });
      check(t + 'the globe shows land as land, from every time zone', r.zones > 400 && r.places > 1e5 && !r.bad.length, `${r.zones} zones, ${r.places} places${r.bad.length ? `, wrong in ${r.bad.length}: ${r.bad.slice(0, 12).join(', ')}` : ''}`); await page.close();
    },
    ...[['#0', 'Start'], ['#999', 'Start'], ['#<img src=x onerror=alert(1)>', 'Start'], ['#7', 'Beat 7']].map(([hash, want]) => async () => { const [q, qp] = await open(pathToFileURL(one).href + hash); check(t + 'address ' + hash, await text(q, 'start') === want); await qp.close(); }),
  ].map((go) => go()));
  // alone, because it makes the page stutter on purpose
  const fresh = async () => { const [f, page] = await open(pathToFileURL(one).href); await f.evaluate(() => document.getElementById('start').click()); await play(f, 'mouse', '{ stop: 1 }'); return [f, page]; };
  const [h, hp] = await fresh(), count = () => h.evaluate(() => HT.app.method.rounds.length);
  check(t + 'a second pointer is ignored', await h.evaluate(() => { const a = HT.app.hand.t.length; for (let i = 0; i < 20; i++) document.body.dispatchEvent(new PointerEvent('pointermove', { clientX: i * 30, clientY: 200, pointerId: 9, isPrimary: false, pointerType: 'touch', bubbles: true })); return HT.app.hand.t.length === a; }));
  const spoil = (how) => h.evaluate(async (how) => {
    const n = HT.app.method.rounds.length, d = HT.app.round.d; const r = HT.app.round; let stop = false;
    if (how === 'hidden') { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }
    if (how === 'zoom') dispatchEvent(new Event('resize'));
    if (how === 'stutter') { (async () => { while (!stop) { const e = performance.now() + Math.max(70, HT.app.base * 3); while (performance.now() < e); await new Promise((k) => setTimeout(k, 130)); } })(); }
    await Promise.race([robot.play({ feel: () => 1, tries: 1 }), new Promise((k) => setTimeout(k, 9000))]); stop = true;
    return { counted: HT.app.method.rounds.length - n, same: HT.app.round.d === d, said: document.getElementById('say').textContent, again: HT.app.again, lost: r.lost, time: r.time };
  }, how);
  for (const how of ['hidden', 'zoom', 'stutter']) {
    // the page repeats a rough round four times at most. a machine that stutters by itself may have used them up already
    const again = () => h.evaluate(() => HT.app.again); if (how === 'stutter') for (let i = 0; i < 4 && await again(); i++) await play(h, 'mouse', '{ tries: 1 }');
    if (how === 'stutter' && await again() === 4) { console.log('    ', t + 'stutter: this machine stutters all the time by itself, so this can’t be judged'); continue; }
    const r = await spoil(how); check(t + `${how}: the round is thrown away and comes back with the same delay`, r.counted === 0 && r.same && (how === 'stutter' ? /stutter/ : /window changed/).test(r.said), JSON.stringify(r));
  }
  check(t + 'a screen that never stops stuttering: after four repeats the round counts, and the answer says so', await h.evaluate(async () => {
    const n = HT.app.method.rounds.length, left = 5 - HT.app.again; let k = 0; for (; k < 9 && HT.app.method.rounds.length === n; k++) { const r = HT.app.round; for (const v of ['a', 'b']) r.seen[v].full = 1; r.lost = 1e4; r.time = 1e4; document.getElementById('late').disabled = false; document.getElementById('late').click(); }
    return k === left;
  }));
  check(t + 'guessing gets no number', await h.evaluate(async () => { const m = HT.app.method; while (m.rounds.length < 39) m.tell(m.next(), m.rounds.length % 2 === 0); await robot.play({ feel: () => 0 }); return /Couldn/.test(ms.textContent) && /stuttered in/.test(range.textContent) && document.getElementById('globe').hidden && document.getElementById('address').hidden; })); await hp.close();
  // the graphics process dies, as it does with a driver reset. the light and the globe have to come back
  if (name === 'chromium') {
    const lit = (f, id) => f.evaluate((id) => { const c = document.getElementById(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i]) n++; return n; }, id);
    const kill = async (page) => { await (await b.newBrowserCDPSession()).send('Browser.crashGpuProcess').catch(() => {}); await page.waitForTimeout(1800); };
    const [f, page] = await fresh(); await kill(page); const said = await f.evaluate(() => HT.app.round.spoilt);
    const more = await f.evaluate(async () => { await robot.play({ feel: () => 1, tries: 1 }); return document.getElementById('say').textContent; });
    check(t + 'graphics restart in a round: the round is off and the light is back', said === 'lost' && /graphics restarted/.test(more) && await f.evaluate(() => new Promise((ok) => { const c = document.getElementById('light'); const x = setInterval(() => { document.body.dispatchEvent(new PointerEvent('pointermove', { clientX: 300 + Math.random() * 200, clientY: 200, pointerId: 1, isPrimary: true, pointerType: 'mouse', bubbles: true })); const d = c.getContext('2d').getImageData(300, 200, 200, 1).data; if (d.some((v) => v)) { clearInterval(x); ok(true); } }, 50); setTimeout(() => ok(false), 4000); })), said + ' ' + more);
    await f.evaluate(async () => { await robot.skip(38, (d) => HT.Method.right(d, [14, 2.5, 0])); await robot.play({ feel: (d) => HT.Method.right(d, [14, 2.5, 0]) }); }); await page.waitForTimeout(2200);
    const had = await lit(f, 'globe'); await kill(page); const has = await lit(f, 'globe'); check(t + 'graphics restart: the globe is back', had > 0 && has === had, `${had} ${has}`); await page.close();
  }
  await b.close();
}
for (const f of [one, frame]) fs.rmSync(f, { force: true });
console.log(bad.length ? `FAILED\n${bad.join('\n')}` : `${n} checks passed`); process.exit(bad.length ? 1 : 0);
