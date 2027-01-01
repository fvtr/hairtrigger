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

// does a coast go round this direction? then it is crossed an odd number of times on the way north, because the pole is sea
HT.within = (ring, [x, y, z]) => {
  const h = Math.hypot(x, y); let odd = false;
  ring.forEach((b, i) => {
    const a = ring[i ? i - 1 : ring.length - 1], u = a[1] * x - a[0] * y, v = b[1] * x - b[0] * y; if (u < 0 === v < 0) return;
    const [p, q, n] = a.map((k, j) => k + (b[j] - k) * u / (u - v)), ahead = (p * x + q * y) / h;
    if (ahead > 0 && n * h > z * ahead) odd = !odd;
  });
  return odd;
};

// radius in pixels: as given, or larger when the circle would be too small to see
HT.globeSize = (r, km, least = 90) => Math.max(r, Math.min(r * 5, least / Math.sin(Math.min(Math.PI / 2, km / HT.EARTH))));

// a circle so large that it runs round the back: then the whole ball has to be in sight
HT.globeFill = (fill, cap) => fill + (Math.min(fill, 0.45) - fill) * Math.max(0, Math.min(1, (cap - 0.4) / 0.6));

// g: canvas context, w x h, at: [lat, lon] of the middle of the light, km: radius, o: options
HT.drawGlobe = (g, w, h, at, km, o = {}) => {
  const r = Math.PI / 180, cap = Math.min(Math.PI, km / HT.EARTH), size = Math.min(w, h);
  // a small circle is looked at from nearer by; a huge one from the side, so that its edge stays in sight
  const zoomCap = (o.fullKm ?? km) / HT.EARTH;
  const R = HT.globeSize(size * HT.globeFill(o.fill || 0.47, zoomCap), o.fullKm ?? km, o.least);
  const away = Math.max(0, Math.min(Math.PI * 0.9, zoomCap - 0.9));
  let lon = at[1] * r - away, lat = Math.max(-1.35, Math.min(1.35, at[0] * r * (1 - Math.min(1, away))));
  const cx = w * (o.cx ?? 0.5), cy = h * (o.cy ?? 0.5), sl = Math.sin(lon), cl = Math.cos(lon), sp = Math.sin(lat), cp = Math.cos(lat);
  // screen x to the right, y down, z towards you
  const see = ([x, y, z]) => { const e = -x * sl + y * cl, f = x * cl + y * sl; return [cx + R * e, cy - R * (z * cp - f * sp), z * sp + f * cp]; };
  const limb = ([x, y, z]) => { if (z >= 0) return [x, y]; const l = Math.hypot(x - cx, y - cy) || 1; return [cx + (x - cx) * R / l, cy + (y - cy) * R / l]; };
  const disc = (p) => { p.moveTo(cx + R, cy); p.arc(cx, cy, R, 0, 7); };

  // the coasts. their far side is laid on the rim
  const land = new Path2D(), behind = [-cp * cl, -cp * sl, -sp], turn = ([x, y]) => Math.atan2(y - cy, x - cx);
  for (const ring of HT.coastRings()) {
    const q = ring.map(see); if (q.every((p) => p[2] < 0)) continue;
    q.forEach((p, i) => {
      const [x, y] = limb(p), last = q[i - 1]; if (!i) { land.moveTo(x, y); return; }
      // a long step there goes along the rim, not straight through the globe
      if (p[2] < 0 && last[2] < 0) { const from = turn(last), d = turn(p) - from, way = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(way) > 0.1) land.arc(cx, cy, R, from, from + way, way < 0); }
      land.lineTo(x, y);
    });
    land.closePath();
    // land exactly behind the globe: its coast runs once round the whole rim, and everything inside that turns land into sea and sea into land. a circle the other way round undoes it
    if (HT.within(ring, behind)) disc(land);
  }
  const ringAt = (c, a) => {
    const v = HT.vec(c), t = Math.abs(v[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let u = cross(v, t); const l = Math.hypot(...u); u = u.map((k) => k / l); const s = cross(v, u);
    return Array.from({ length: 240 }, (_, i) => { const b = i / 120 * Math.PI; return see(v.map((k, j) => k * Math.cos(a) + (u[j] * Math.cos(b) + s[j] * Math.sin(b)) * Math.sin(a))); });
  };
  // is this direction inside the circle? asked of the rim of the globe, by the angle on the screen
  const [vx, vy, vz] = HT.vec(at), hx3 = -vx * sl + vy * cl, hf = vx * cl + vy * sl, hy3 = vz * cp - hf * sp, home = vz * sp + hf * cp;
  const rimLit = (q, a) => Math.cos(q) * hx3 - Math.sin(q) * hy3 >= Math.cos(a);
  // the part of the disc that lies inside: the visible piece of the line, closed along the rim on the side that is inside
  const capPath = (a) => {
    const p = new Path2D(), pts = ringAt(at, a), n = pts.length, seen = pts.filter((q) => q[2] >= 0).length;
    if (!seen) { if (home >= Math.cos(a)) disc(p); return p; }
    if (seen === n) { if (rimLit(0, a)) disc(p); pts.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](q[0], q[1])); p.closePath(); return p; }
    const from = pts.findIndex((q, i) => q[2] >= 0 && pts[(i + n - 1) % n][2] < 0), arc = [];
    for (let i = from; pts[i % n][2] >= 0; i++) arc.push(pts[i % n]);
    arc.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
    const angle = (q) => Math.atan2(q[1] - cy, q[0] - cx), start = angle(arc.at(-1)), way = (angle(arc[0]) - start + 4 * Math.PI) % (2 * Math.PI), ahead = rimLit(start + way / 2, a);
    p.arc(cx, cy, R, start, start + way, !ahead); p.closePath(); return p;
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

  // names: the ones near the line, each where it fits, and never on another city's dot
  const list = [...hz > 0.05 && o.home ? [{ name: o.home, at, own: true }] : [], ...(o.cities || [])].map((c) => ({ ...c, p: see(HT.vec(c.at)) })).filter(({ p: [x, y, z] }) => z > 0.08 && x > 8 * k && x < w - 8 * k && y > (o.top || 10 * k) && y < h - (o.foot || 10 * k) && x > (o.left || 0));
  const dot = ({ p: [x, y] }) => [x - 8 * k, y - 8 * k, 16 * k, 16 * k], hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
  const taken = [], inLight = (x, y) => Math.hypot(x - hx, y - hy) < reach * 0.96 && cap < Math.PI / 2;
  for (const c of list) {
    const [x, y] = c.p, own = c.own; g.font = `${own ? 850 : 700} ${(own ? 20 : 16) * k}px Besley, Georgia, serif`;
    const tw = g.measureText(c.name).width, right = [x + 11 * k, y - 10 * k], left = [x - tw - 11 * k, y - 10 * k], up = [x - tw / 2, y - 30 * k], down = [x - tw / 2, y + 10 * k];
    const lit = own || HT.distance(at, c.at) <= km, away = x > hx ? right : left, back = x > hx ? left : right;
    const box = [...own ? [right, left, up, down] : [away, up, down, back]].map(([a, b]) => [a - 2 * k, b, tw + 4 * k, 20 * k])
      .find((b) => b[0] > 2 && b[0] + b[2] < w - 2 && b[1] > 2 && b[1] + b[3] < h - 2 && !taken.some((t) => hit(b, t)) && !list.some((o) => o !== c && hit(b, dot(o))));
    const mark = (r, style) => { g.fillStyle = style; g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill(); };
    mark(own ? 8.5 : 6.5, lit ? '#f4ead3' : '#04160f'); mark(own ? 6 : 4, lit ? '#06231a' : '#f4ead3');
    if (!box) continue; taken.push(box);
    const dark = [0, 1].every((i) => [0, 1].every((j) => inLight(box[0] + i * box[2], box[1] + j * box[3])));
    g.lineJoin = 'round'; g.lineWidth = 5 * k; g.strokeStyle = dark ? '#efe2c4' : '#04160f'; g.fillStyle = dark ? '#06231a' : '#f4ead3';
    g.strokeText(c.name, box[0] + 2 * k, box[1] + 16 * k); g.fillText(c.name, box[0] + 2 * k, box[1] + 16 * k);
  }
  if (o.shade) { const s = g.createLinearGradient(0, 0, w * o.shade, 0); for (let i = 0; i <= 12; i++) s.addColorStop(i / 12, `rgba(3,19,15,${(0.84 * (0.5 + 0.5 * Math.cos(Math.PI * i / 12))).toFixed(3)})`); g.fillStyle = s; g.fillRect(0, 0, w * o.shade, h); }
  g.restore();
  return { R };
};
