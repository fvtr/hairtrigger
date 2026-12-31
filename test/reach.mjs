// the arithmetic of the circle against ten real cables:  node test/reach.mjs [--md]
import '../js/land.js'; import '../js/reach.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
assert.equal(HT.reach(14), 1400); assert.equal(HT.roundTrip(1400), 14);
assert.ok(Math.abs(HT.distance([0, 0], [0, 180]) - HT.HALF) < 1); assert.ok(Math.abs(HT.distance([51.5, -0.1], [40.7, -74]) - 5570) < 25);
for (const l of HT.zones.split(';')) { const h = HT.home(l.split(' ')[0]); assert.ok(h.known && Math.abs(h.at[0]) <= 90 && Math.abs(h.at[1]) <= 180, l); }
assert.equal(HT.home('Asia/Calcutta').name, 'Kolkata'); assert.equal(HT.home('Mars/Base').known, false); assert.equal(HT.home('').known, false);
for (const km of [100, 1400, 9000, 19000, 25000]) { const e = HT.edge([51.5, -0.1], km); assert.ok(e.inside.every((c) => c.km <= km) && e.outside.every((c) => c.km > km)); }
const list = JSON.parse(fs.readFileSync(new URL('cables.json', import.meta.url)));
const rows = list.map((c) => { const km = HT.distance(c.a, c.b); return { cable: c.name, between: c.between, 'straight, km': Math.round(km), 'cable, km': c.km, 'times as long': +(c.km / km).toFixed(2), 'our best case, ms': +HT.roundTrip(km).toFixed(1), 'light in the cable, ms': +HT.roundTrip(c.km).toFixed(1) }; });
if (process.argv.includes('--md')) { const k = Object.keys(rows[0]); console.log([k, k.map(() => '---'), ...rows.map(Object.values)].map((r) => `| ${r.join(' | ')} |`).join('\n')); } else console.table(rows);
assert.ok(rows.length >= 10 && rows.every((r) => r['times as long'] >= 1), 'no cable is shorter than the straight line');
console.log('ok');
