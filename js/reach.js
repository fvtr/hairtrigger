// from milliseconds to kilometres, and to a few other things
'use strict';
globalThis.HT = globalThis.HT || {};

HT.FIBRE = 200;      // km per ms. light in glass: 299,792 km/s / 1.468 = 204; ITU-T G.114 plans with 5 µs per km, which is 200
HT.SOUND = 0.343;    // m per ms, in air at 20 °C
HT.NERVE = 0.06;     // m per ms, fast motor nerve in the forearm (50 to 70 m/s)
HT.EARTH = 6371;
HT.HALF = Math.PI * HT.EARTH;   // half way round, the farthest any place can be: 20,015 km

HT.reach = (ms) => ms * HT.FIBRE / 2;                       // there and back
HT.roundTrip = (km) => 2 * km / HT.FIBRE;
HT.distance = (a, b) => {                                   // [lat, lon] in degrees, km
  const r = Math.PI / 180, s = Math.sin((b[0] - a[0]) * r / 2), u = Math.sin((b[1] - a[1]) * r / 2);
  return 2 * HT.EARTH * Math.asin(Math.min(1, Math.sqrt(s * s + Math.cos(a[0] * r) * Math.cos(b[0] * r) * u * u)));
};

// the city of your time zone. nothing is asked or sent, the browser knows it
HT.home = (zone) => {
  if (zone === undefined) { try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { zone = ''; } }
  const old = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon', 'Europe/Kiev': 'Europe/Kyiv', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'America/Indianapolis': 'America/Indiana/Indianapolis', 'America/Louisville': 'America/Kentucky/Louisville', 'Atlantic/Faeroe': 'Atlantic/Faroe', 'America/Godthab': 'America/Nuuk', 'Pacific/Truk': 'Pacific/Chuuk', 'Pacific/Ponape': 'Pacific/Pohnpei', 'Africa/Asmera': 'Africa/Asmara', 'America/Coral_Harbour': 'America/Atikokan', 'America/Catamarca': 'America/Argentina/Catamarca', 'America/Cordoba': 'America/Argentina/Cordoba', 'America/Jujuy': 'America/Argentina/Jujuy', 'America/Mendoza': 'America/Argentina/Mendoza', 'Pacific/Enderbury': 'Pacific/Kanton' };
  zone = old[zone] || zone;
  for (const z of HT.zones.split(';')) {
    const [name, lat, lon] = z.split(' ');
    if (name === zone) return { name: name.split('/').pop().replace(/_/g, ' ').replace('Ho Chi Minh', 'Ho Chi Minh City'), at: [+lat, +lon], known: true };
  }
  return { name: 'London', at: [51.5, -0.1], known: false };
};

// the last cities inside the circle and the first ones outside, biggest first when they are equally near the line
HT.edge = (at, km, n = 3) => {
  const all = HT.cityList().map((c) => ({ ...c, km: HT.distance(at, c.at) })).filter((c) => c.km > 40);
  const chosen = [], apart = Math.max(250, Math.min(1500, km * 0.42));
  const near = (list) => {
    const out = [];
    for (const c of list.sort((a, b) => Math.abs(a.km - km) / (a.size + 6) ** 0.35 - Math.abs(b.km - km) / (b.size + 6) ** 0.35))
      if (out.length < n && chosen.every((o) => HT.distance(o.at, c.at) > apart)) { out.push(c); chosen.push(c); }
    return out.sort((a, b) => a.km - b.km);
  };
  return { inside: near(all.filter((c) => c.km <= km)), outside: near(all.filter((c) => c.km > km)) };
};
HT.cityList = () => HT._cities ||= HT.cities.split(';').map((c) => { const [name, lat, lon, size] = c.split('|'); return { name, at: [+lat, +lon], size: +size }; });
