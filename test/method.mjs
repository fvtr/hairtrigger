// simulated people with known limits: how far off is the answer, and what does a guesser get?
//   node test/method.mjs [people] [--md]
import '../js/method.js';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const N = isMainThread ? +(process.argv[2] || 2000) : workerData.N, { Method } = HT;
const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

function run(person, rounds, r) {
  const m = new Method(r);
  while (rounds === 'page' ? !m.done() : m.rounds.length < rounds) { const d = m.next(); m.tell(d, r() < person(d, m)); }
  return { ...m.answer(), n: m.rounds.length, right: m.rounds.filter((x) => x.right).length };
}
// people: limits spread evenly in the logarithm from 4 to 120 ms, steepness 1 to 4, slips 0 to 8 %
function feelers(rounds, seed) {
  const r = rng(seed), out = [];
  for (let i = 0; i < N; i++) {
    const a = 4 * 30 ** r(), who = [a, 1 + 3 * r(), 0.08 * r()];
    out.push({ a, ...run((d) => Method.right(d, who), rounds, r) });
  }
  const ok = out.filter((o) => o.sure), e = ok.map((o) => Math.log(o.limit / o.a));
  const band = (lo, hi) => { const b = ok.filter((o) => o.a >= lo && o.a < hi).map((o) => Math.log(o.limit / o.a)); return +(100 * (Math.exp(q(b, 0.5)) - 1)).toFixed(1); };
  return {
    rounds, asked: +(out.reduce((s, o) => s + o.n, 0) / N).toFixed(1), 'middle error %': +(100 * (Math.exp(q(e, 0.5)) - 1)).toFixed(1),
    'half within %': +(100 * (Math.exp(q(e.map(Math.abs), 0.5)) - 1)).toFixed(0), '9 of 10 within %': +(100 * (Math.exp(q(e.map(Math.abs), 0.9)) - 1)).toFixed(0),
    'range holds the truth %': +(100 * ok.filter((o) => o.low <= o.a && o.a <= o.high).length / ok.length).toFixed(1),
    'range, high/low': +q(ok.map((o) => o.high / o.low), 0.5).toFixed(2), 'no limit found %': +(100 * (1 - ok.length / N)).toFixed(1),
    'answers right %': +(100 * out.reduce((s, o) => s + o.right / o.n, 0) / N).toFixed(0), '4-12 ms': band(4, 12), '12-40 ms': band(12, 40), '40-120 ms': band(40, 121),
  };
}
const cheats = {
  'tosses a coin': () => 0.5,
  'always wrong': () => 0.02,
  'gives up half way': (d, m) => m.rounds.length < 15 ? Method.right(d, [20, 2.5, 0.02]) : 0.5,
  'feels it below 60 ms only if lucky': (d) => d > 60 ? 0.98 : 0.5,
};
function cheater(name, i) {
  const r = rng(99 + i), out = Array.from({ length: N }, () => run(cheats[name], 'page', r)), ok = out.filter((o) => o.sure).map((o) => o.limit);
  return { who: name, 'gets a number %': +(100 * ok.length / N).toFixed(2), smallest: ok.length ? +q(ok, 0).toFixed(1) : '-', middle: ok.length ? +q(ok, 0.5).toFixed(1) : '-' };
}
if (!isMainThread) {
  const [kind, x, i] = workerData.job;
  parentPort.postMessage(kind === 'feel' ? feelers(x, 11 + i) : cheater(x, i)); process.exit(0);
}
// seven groups that don't depend on each other, four at a time
const jobs = [...[30, 40, 'page'].map((n, i) => ['feel', n, i]), ...Object.keys(cheats).map((n, i) => ['cheat', n, i])];
const got = []; let turn = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (turn < jobs.length) {
    const j = turn++;
    got[j] = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { N, job: jobs[j] } }).once('message', ok).once('error', no));
  }
}));
const a = got.slice(0, 3), b = got.slice(3);
console.table(a); console.table(b);
const p = a[2], bad = [];
if (Math.abs(p['middle error %']) > 5) bad.push('bias');
if (p['range holds the truth %'] < 85) bad.push('range too narrow');
if (p['no limit found %'] > 6) bad.push('gives up on people who feel it');
if (b[0]['gets a number %'] > 1) bad.push('guessers get a number');
if (b[1]['gets a number %'] > 0) bad.push('always wrong gets a number');
console.log(bad.length ? 'FAILED: ' + bad.join(', ') : 'ok'); process.exit(bad.length ? 1 : 0);
