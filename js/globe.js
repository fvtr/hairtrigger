// the globe: a cloth ball under one lamp. the lit part is everything light can reach and come back from in your time
'use strict';
globalThis.HT = globalThis.HT || {};

HT.coastRings = () => {
  if (HT._rings) return HT._rings;
  const D = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  return HT._rings = HT.coast.split(' ').map((s) => {
    const out = []; let i = 0, x = 0, y = 0;
    const num = () => { let v = D.indexOf(s[i++]); if (v >= 32) v = (v - 32 << 6) + D.indexOf(s[i++]); return v & 1 ? -(v + 1) / 2 : v / 2; };
    while (i < s.length) {
      const skip = s[i] === '!'; if (skip) i++;
      x += num(); y += num();
      if (!skip) out.push(HT.vec([y / 4, x / 4]));
    }
    return out;
  });
};
HT.vec = ([lat, lon]) => { const r = Math.PI / 180, c = Math.cos(lat * r); return [c * Math.cos(lon * r), c * Math.sin(lon * r), Math.sin(lat * r)]; };

// g: canvas context, w x h, at: [lat, lon] of the middle of the light, km: radius, o: options
HT.drawGlobe = (g, w, h, at, km, o = {}) => {
  const r = Math.PI / 180, cap = Math.min(Math.PI, km / HT.EARTH), size = Math.min(w, h);
  // a small circle is looked at from nearer by; a huge one from the side, so that its edge stays in sight
  const zoomCap = (o.fullKm ?? km) / HT.EARTH;
  const R = size * 0.46 * Math.min(7, Math.max(1, 0.62 / Math.sin(Math.min(Math.PI / 2, Math.max(0.02, zoomCap)))));
  const away = Math.max(0, Math.min(Math.PI * 0.9, zoomCap - 0.9));
  let lon = at[1] * r - away, lat = Math.max(-1.35, Math.min(1.35, at[0] * r * (1 - Math.min(1, away))));
  const cx = w * (o.cx ?? 0.5), cy = h * (o.cy ?? 0.5), sl = Math.sin(lon), cl = Math.cos(lon), sp = Math.sin(lat), cp = Math.cos(lat);
  // screen x to the right, y down, z towards you
  const see = ([x, y, z]) => { const e = -x * sl + y * cl, f = x * cl + y * sl; return [cx + R * e, cy - R * (z * cp - f * sp), z * sp + f * cp]; };
  const limb = ([x, y, z]) => { if (z >= 0) return [x, y]; const l = Math.hypot(x - cx, y - cy) || 1; return [cx + (x - cx) * R / l, cy + (y - cy) * R / l]; };
  const disc = (p) => { p.moveTo(cx + R, cy); p.arc(cx, cy, R, 0, 7); };

  const land = new Path2D();
  for (const ring of HT.coastRings()) {
    const q = ring.map(see); if (q.every((p) => p[2] < 0)) continue;
    q.forEach((p, i) => { const [x, y] = limb(p); i ? land.lineTo(x, y) : land.moveTo(x, y); }); land.closePath();
  }
  const ringAt = (c, a) => {
    const v = HT.vec(c), t = Math.abs(v[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let u = cross(v, t); const l = Math.hypot(...u); u = u.map((k) => k / l); const s = cross(v, u);
    return Array.from({ length: 240 }, (_, i) => { const b = i / 120 * Math.PI; return see(v.map((k, j) => k * Math.cos(a) + (u[j] * Math.cos(b) + s[j] * Math.sin(b)) * Math.sin(a))); });
  };
  const capPath = (a) => {
    const p = new Path2D(), big = a > Math.PI / 2;
    const pts = big ? ringAt([-at[0], at[1] + 180], Math.PI - a) : ringAt(at, a);
    if (big) disc(p);
    if (pts.some((q) => q[2] > 0)) { pts.forEach((q, i) => { const [x, y] = limb(q); i ? p.lineTo(x, y) : p.moveTo(x, y); }); p.closePath(); }
    return p;
  };

  g.save();
  const ball = new Path2D(); disc(ball);
  g.save(); g.clip(ball);
  let f = g.createRadialGradient(cx - R * 0.2, cy - R * 0.3, R * 0.1, cx, cy, R);
  f.addColorStop(0, '#0b3328'); f.addColorStop(1, '#051b15'); g.fillStyle = f; g.fill(ball);
  g.fillStyle = '#17503e'; g.fill(land);
  // everything again, in the light
  const lit = capPath(cap), [hx, hy, hz] = see(HT.vec(at)), reach = Math.max(8, R * (cap > Math.PI / 2 ? 1.6 : Math.sin(cap)));
  g.save(); g.clip(lit, 'evenodd');
  f = g.createRadialGradient(hx, hy, 0, hx, hy, reach * 1.05);
  f.addColorStop(0, '#5da383'); f.addColorStop(0.55, '#3a8467'); f.addColorStop(1, '#276a51'); g.fillStyle = f; g.fill(ball);
  f = g.createRadialGradient(hx, hy, 0, hx, hy, reach * 1.05);
  f.addColorStop(0, '#fff8e6'); f.addColorStop(0.6, '#f0e2bf'); f.addColorStop(1, '#d9c593'); g.fillStyle = f; g.fill(land);
  g.restore();
  // edges
  const line = (pts, style, width, dash) => { g.strokeStyle = style; g.lineWidth = width; g.setLineDash(dash || []); g.beginPath(); let up = true; [...pts, pts[0]].forEach((q) => { if (q[2] < 0) { up = true; return; } up ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); up = false; }); g.stroke(); g.setLineDash([]); };
  const k = o.scale || 1;
  if (cap < Math.PI - 0.01) line(ringAt(at, cap), '#fffaf0', 2.5 * k);
  if (o.friendKm) line(ringAt(at, Math.min(3.1, o.friendKm / HT.EARTH)), '#a9cfda', 2.5 * k, [2 * k, 7 * k]);
  g.restore();

  // names: the ones near the line, each where it fits
  const taken = [], font = (s, b) => `${b} ${s * k}px Besley, Georgia, serif`;
  const label = (c, own) => {
    const [x, y, z] = see(HT.vec(c.at)); if (z < 0.08 || x < 8 * k || x > w - 8 * k || y < 10 * k || y > h - 10 * k) return;
    g.font = font(own ? 19 : 16, own ? 850 : 650);
    const tw = g.measureText(c.name).width, th = 20 * k;
    const spots = [[11 * k, 6 * k], [-tw - 11 * k, 6 * k], [-tw / 2, -13 * k], [-tw / 2, 25 * k]];
    const spot = spots.map(([a, b]) => [x + a - 3 * k, y + b - 16 * k, tw + 6 * k, th]).find((b) => b[0] > 2 && b[0] + b[2] < w - 2 && b[1] > 2 && b[1] + b[3] < h - 2 && taken.every((t) => b[0] > t[0] + t[2] || t[0] > b[0] + b[2] || b[1] > t[1] + t[3] || t[1] > b[1] + b[3]));
    if (!spot && !own) return;
    const b = spot || [x + 8 * k, y - 10 * k, tw, th];
    taken.push(b, [x - 5 * k, y - 5 * k, 10 * k, 10 * k]);
    const inLight = HT.distance(at, c.at) <= km;
    g.lineJoin = 'round'; g.lineWidth = 4.5 * k; g.strokeStyle = inLight ? '#f4ead3e6' : '#04160fe0'; g.fillStyle = inLight ? '#06231a' : '#f4ead3';
    g.beginPath(); g.arc(x, y, (own ? 6 : 4) * k, 0, 7); g.lineWidth = 3 * k; g.stroke(); g.fill();
    g.lineWidth = 4.5 * k; g.strokeText(c.name, b[0] + 3 * k, b[1] + 16 * k); g.fillText(c.name, b[0] + 3 * k, b[1] + 16 * k);
  };
  if (hz > 0.05 && o.home) label({ name: o.home, at }, true);
  for (const c of o.cities || []) label(c, false);
  g.restore();
  return { R };
};
