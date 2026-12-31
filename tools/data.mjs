// makes js/land.js from public domain data:
//   node tools/data.mjs ne_110m_land.geojson ne_50m_populated_places_simple.geojson zone.tab
// land and cities: Natural Earth (public domain). time zones: IANA tz database, zone.tab (public domain).
import fs from 'node:fs';
const [land, places, zones] = process.argv.slice(2).map((f) => fs.readFileSync(f, 'utf8'));

// coast: points on a quarter-degree grid, written as steps, two characters a number
const D = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const num = (n) => { const z = n < 0 ? -2 * n - 1 : 2 * n; return z < 32 ? D[z] : D[32 + (z >> 6 & 31)] + D[z & 63]; };
const rings = [];
for (const f of JSON.parse(land).features) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const p of polys) {
    let x = 0, y = 0, s = '', n = 0;
    for (const [lon, lat] of p[0]) {
      const a = Math.round(lon * 4), b = Math.round(lat * 4);
      if (n && a === x && b === y) continue;
      // a step longer than a character pair can hold is cut in halves
      const k = Math.ceil(Math.max(Math.abs(a - x), Math.abs(b - y)) / 900) || 1;
      for (let i = 1; i <= k; i++) {
        const u = Math.round(x + (a - x) * i / k), v = Math.round(y + (b - y) * i / k);
        if (n || i === k) { s += num(u - x) + num(v - y); x = u; y = v; }
        else { s += '!' + num(u - x) + num(v - y); x = u; y = v; }
      }
      n++;
    }
    if (n > 5) rings.push(s);
  }
}

const cities = JSON.parse(places).features.map((f) => f.properties)
  .filter((p) => p.pop_max > 1.4e6 || p.adm0cap && p.pop_max > 2e5 || ['Reykjavík', 'Honolulu', 'Anchorage', 'Perth', 'Wellington', 'Nuuk', 'Suva', 'Cape Town', 'Marseille', 'Halifax', 'Edinburgh', 'Bergen', 'Darwin', 'Las Vegas', 'Ushuaia', 'Punta Arenas', 'Murmansk', 'Noumea', 'Papeete'].includes(p.name))
  .sort((a, b) => b.pop_max - a.pop_max)
  .map((p) => [p.name.replace('Washington, D.C.', 'Washington').replace('Shenyeng', 'Shenyang').replace('Bogota', 'Bogotá'), +p.latitude.toFixed(1), +p.longitude.toFixed(1), Math.round(p.pop_max / 1e5)]);

const deg = (s) => { const m = /^([+-])(\d{2,3})(\d\d)(\d\d)?$/.exec(s); return (m[1] === '-' ? -1 : 1) * (+m[2] + m[3] / 60); };
const z = zones.split('\n').filter((l) => l && l[0] !== '#').map((l) => {
  const [, c, name] = l.split('\t'); const [, a, b] = /^([+-]\d+)([+-]\d+)$/.exec(c);
  return `${name} ${deg(a).toFixed(1)} ${deg(b).toFixed(1)}`;
});
fs.writeFileSync(new URL('../js/land.js', import.meta.url), `// made by tools/data.mjs. coast and cities: Natural Earth. time zones: IANA tz database. all public domain.
'use strict';
globalThis.HT = globalThis.HT || {};
HT.coast = ${JSON.stringify(rings.join(' '))};
HT.cities = ${JSON.stringify(cities.map((c) => c.join('|')).join(';'))};
HT.zones = ${JSON.stringify(z.join(';'))};
`);
console.log(rings.length, 'coasts', cities.length, 'cities', z.length, 'zones');
