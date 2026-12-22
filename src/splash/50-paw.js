// Лапка: объём из простых форм (нормали) + тысячи волосков, каждый красится своим светом. Части — отдельные картинки, гнутся в суставах.
const FUR = { base: [226, 132, 58], light: [255, 205, 146], dark: [170, 78, 26], cream: [255, 232, 204], pad: [244, 160, 146] };
function shade(L, c, nx, ny, nz, q) { // q — затенение 0…1
  const d = nx * L.nd[0] + ny * L.nd[1] + nz * L.nd[2], w = Math.max(0, (d + .45) / 1.45), k = w * w * .35 + w * .65;
  const r = Math.pow(1 - clamp(nz, 0, 1), 2.2) * Math.max(0, nx * L.rimDir[0] + ny * L.rimDir[1]) * .8;
  return [0, 1, 2].map(i => soft(c[i] * (L.fill[i] + L.key[i] * k) * q + r * L.rim[i] * 95));
}
function hair(x, px, py, dx, dy, len, w, bend, col) { // сужающийся волосок
  const nx = -dy, ny = dx, mx = px + dx * len * .5 + nx * bend * len, my = py + dy * len * .5 + ny * bend * len, ex = px + dx * len + nx * bend * len * .4, ey = py + dy * len + ny * bend * len * .4;
  x.fillStyle = col; x.beginPath(); x.moveTo(px - nx * w, py - ny * w); x.quadraticCurveTo(mx - nx * w * .8, my - ny * w * .8, ex, ey); x.quadraticCurveTo(mx + nx * w * .8, my + ny * w * .8, px + nx * w, py + ny * w); x.fill();
}
// part: {box:[x0,y0,x1,y1], at(x,y) → null | {nx,ny,nz,c,q,len,fx,fy,a}}
function furPart(L, part, K, r, step) {
  const [x0, y0, x1, y1] = part.box, [c, x] = canvas(x1 - x0, y1 - y0, K); x.translate(-x0, -y0);
  if (part.under) part.under(x);
  const roots = [];
  for (let y = y0; y < y1; y += step) for (let X = x0; X < x1; X += step) { const px = X + (r() - .5) * step * 1.6, py = y + (r() - .5) * step * 1.6, s = part.at(px, py); if (s) roots.push([px, py, s, (part.ord ? part.ord(px, py) : py) + (r() - .5) * 13]); }
  // подложка
  for (let i = 0; i < roots.length; i += 3) { const [px, py, s] = roots[i]; const l = shade(L, s.c, s.nx, s.ny, s.nz, s.q * .72); x.fillStyle = rgb(l); x.beginPath(); x.arc(px, py, step * 1.9, 0, TAU); x.fill(); }
  roots.sort((a, b) => a[3] - b[3]);
  for (const [px, py, s] of roots) {
    const cl = noise(px * .10 + 30, py * .035 + 8), wob = (noise(px * .05 + 60, py * .03) - .5) * .9 + (r() - .5) * .34;
    const e = 1 - s.nz, spl = s.sp == null ? .25 + e * .55 : s.sp; let dx = s.fx + s.nx * spl, dy = s.fy + s.ny * spl * .6; const cw = Math.cos(wob), sw = Math.sin(wob); [dx, dy] = [dx * cw - dy * sw, dx * sw + dy * cw]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const v = (.80 + cl * .34 + (r() - .5) * .22) * s.q, lift = r();
    const col = shade(L, lift > .86 ? mix(s.c, FUR.cream, .38) : s.c, s.nx + (cl - .5) * .36, s.ny, s.nz, v);
    if (s.a < 1 && r() > s.a) continue;
    hair(x, px, py, dx, dy, s.len * (.7 + r() * .6), .62 + r() * .5, (r() - .5) * .22, rgb(col));
  }
  if (part.over) part.over(x, r);
  c.style.left = x0 + 'px'; c.style.top = y0 + 'px';
  return c;
}
const nz = (a, b) => Math.sqrt(Math.max(.02, 1 - a * a - b * b));
function stripe(x, y, amp) { // тигровые полоски-браслеты: темнее по бокам
  const w = noise(x * .035 + 3, y * .02 + 1) * 34, b = Math.sin((y + w + x * x * .0045) / 78 * TAU); return ss(.35, .85, b) * amp;
}
const armHW = y => 42 + 8 * ss(20, 160, y) + 16 * ss(160, 560, y);
function armPart(palm) {
  return {
    box: [-92, -26, 92, palm ? 270 : 520], ord: (x, y) => y,
    at(x, y) {
      const h = armHW(y); if (Math.abs(x) > h || y < (palm ? 36 : -6) || y > (palm ? 262 : 512)) return null;
      const n = x / h, st = stripe(x, y, palm ? .35 : .85) * (.35 + .65 * Math.min(1, Math.abs(n) * 1.5));
      let c = mix(FUR.base, FUR.light, .20 * noise(x * .04, y * .02 + 20)); c = mix(c, FUR.dark, st);
      if (palm) c = mix(c, FUR.cream, .62 * (1 - n * n) + .05);
      return { nx: n * .98, ny: 0, nz: nz(n * .98, 0), c, q: 1, len: 18, sp: .12 + .42 * n * n, fx: 0, fy: -1, a: 1 };
    },
  };
}
const handHW = y => y > -36 ? lerp(69, 43, ss(-36, 50, y)) : 69 * Math.pow(Math.max(0, 1 - Math.pow((-36 - y) / 48, 2.4)), .5);
function handPart(palm) {
  return {
    box: [-92, -118, 92, 78],
    at(x, y) {
      if (y < -84 || y > 56) return null; const h = handHW(y); if (Math.abs(x) > h) return null;
      const n = x / h, f = clamp((-34 - y) / 60, 0, 1), nx = n * .95, ny = -f * .55;
      let g = 0; for (const a of [-31, 0, 31]) { const gx = a * (1 + (y + 80) * -.004); g = Math.max(g, ss(7, 0, Math.abs(x - gx)) * ss(-34, -76, y)); } // ложбинки между пальцами
      let c = mix(FUR.base, FUR.light, .14 + .22 * noise(x * .05 + 9, y * .05) + .22 * ss(-10, -70, y));
      c = mix(c, FUR.dark, stripe(x, y + 34, .55) * ss(-58, -10, y) * (.3 + .7 * Math.abs(n)));
      if (palm) c = mix(c, FUR.cream, .55 * (1 - n * n * .7));
      return { nx, ny, nz: nz(nx, ny), c, q: 1 - .5 * g, len: 10 + ss(-50, 40, y) * 11, fx: nx * .25, fy: -1, a: 1 };
    },
  };
}
// палец: начало координат — у основания, смотрит вверх
const TOES = [{ x: -49, y: -67, r: -17, s: 1.06 }, { x: -18.5, y: -83, r: -4, s: 1.17 }, { x: 19.5, y: -84, r: 5, s: 1.19 }, { x: 51, y: -69, r: 18, s: 1.08 }];
function toePart(palm) {
  const cx = 0, cy = -13, rx = 22, ry = 27;
  return {
    box: [-40, -66, 40, 44],
    under(x) { const g = x.createRadialGradient(0, 0, .55, 0, 0, 1); x.save(); x.translate(0, cy + 5); x.scale(rx + 9, ry + 10); g.addColorStop(0, 'rgba(50,14,4,.75)'); g.addColorStop(.5, 'rgba(50,14,4,.30)'); g.addColorStop(1, 'rgba(60,18,4,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill(); x.restore(); },
    at(x, y) {
      const nx = (x - cx) / rx; let ny = y < cy ? (y - cy) / ry : (y - cy) / 90; const d = nx * nx + ny * ny; if (d > 1 || y > 30) return null;
      const a = 1;
      let c = mix(FUR.base, FUR.light, clamp(.26 + .54 * ss(6, -38, y) + (noise(x * .1, y * .1) - .5) * .3, 0, 1)); c = mix(c, FUR.cream, .24 * ss(-14, -42, y));
      if (palm) c = mix(c, FUR.cream, .45);
      return { nx: nx * .95, ny: ny * .95, nz: nz(nx * .95, ny * .95), c, q: (1 - .36 * ss(.5, 1, Math.abs(nx)) * ss(-40, -8, y)) * (1 - .22 * ss(-8, 14, y)), len: 7.5, sp: .10 + .5 * nx * nx, fx: nx * .35, fy: -1 + .75 * ss(-26, -40, y), a };
    },
  };
}
function padShape(x, pts) { x.beginPath(); const n = pts.length; for (let i = 0; i <= n; i++) { const a = pts[i % n], b = pts[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? x.quadraticCurveTo(a[0], a[1], m[0], m[1]) : x.moveTo(m[0], m[1]); } x.closePath(); }
function drawPad(L, x, pts, cx, cy, R, r) { // подушечка: мягкий объём, матовая кожа, блик
  const P = FUR.pad, lx = L.nd[0], ly = L.nd[1];
  x.save(); padShape(x, pts.map(p => [cx + (p[0] - cx) * 1.07, cy + (p[1] - cy) * 1.07])); x.fillStyle = 'rgba(70,20,10,.26)'; x.fill();
  padShape(x, pts); x.clip();
  const g = x.createRadialGradient(cx + lx * R * .55, cy + ly * R * .55, R * .1, cx, cy, R * 1.45);
  g.addColorStop(0, rgb(shade(L, mix(P, [255, 214, 196], .5), lx * .5, ly * .5, .85, 1.04))); g.addColorStop(.5, rgb(shade(L, P, 0, 0, 1, .95))); g.addColorStop(1, rgb(shade(L, [226, 118, 108], -lx * .8, -ly * .8, .5, .9)));
  x.fillStyle = g; x.fillRect(cx - R * 2, cy - R * 2, R * 4, R * 4);
  for (let i = 0; i < R * R * .5; i++) { const a = r() * TAU, q = Math.sqrt(r()) * R * 1.3; x.fillStyle = r() > .5 ? 'rgba(255,225,215,.05)' : 'rgba(120,30,30,.05)'; x.beginPath(); x.arc(cx + Math.cos(a) * q, cy + Math.sin(a) * q, .5 + r() * .6, 0, TAU); x.fill(); }
  x.restore();
  x.save(); x.translate(cx + lx * R * .5, cy + ly * R * .5); x.rotate(Math.atan2(ly, lx) + Math.PI / 2); x.scale(R * .42, R * .2); const h = x.createRadialGradient(0, 0, 0, 0, 0, 1), hc = L.key.map(v => 225 * Math.min(1, v)); h.addColorStop(0, rgb(hc, .55)); h.addColorStop(1, rgb(hc, 0)); x.fillStyle = h; x.beginPath(); x.arc(0, 0, 1, 0, TAU); x.fill(); x.restore();
}
function fringe(L, x, r, m, cx, cy, len, part) { // шёрстка, которая ложится на края подушечки
  const n = m.length;
  for (let i = 0; i < n; i++) for (let k = 0; k < len * 2.4; k++) {
    const a = m[i], b = m[(i + 1) % n], t = r(), X = lerp(a[0], b[0], t), Y = lerp(a[1], b[1], t), o = Math.hypot(X - cx, Y - cy) || 1, up = (Y - cy) / o; // снизу шерсть наползает, сверху — уходит от края
    const q = up > -.25 ? 1.03 + r() * .10 : 1.0 + r() * .06, px = cx + (X - cx) * q, py = cy + (Y - cy) * q, s = part.at(px, py); if (!s) continue;
    const dx = (X - cx) / o * (up > .2 ? .25 : .75) + (r() - .5) * .5, c = shade(L, mix(s.c, FUR.cream, r() * .35), s.nx, s.ny, s.nz, .74 + r() * .36), h = Math.hypot(dx, 1);
    hair(x, px, py, dx / h, -1 / h, len * (up > .3 ? .62 : 1) * (.55 + r() * .75), .55 + r() * .45, (r() - .5) * .3, rgb(c));
  }
}
function claw(L) { const [c, x] = canvas(14, 24, L.K); x.translate(7, 22); const g = x.createLinearGradient(-4, 0, 5, 0), a = shade(L, [255, 232, 204], 0, 0, 1, 1), b = shade(L, [226, 168, 126], 0, 0, 1, .92); g.addColorStop(0, rgb(a)); g.addColorStop(1, rgb(b)); x.fillStyle = g; x.beginPath(); x.moveTo(-3.2, 0); x.quadraticCurveTo(-3.6, -11, 2.4, -18); x.quadraticCurveTo(2.6, -9, 3.2, 0); x.fill(); c.style.left = '-7px'; c.style.top = '-22px'; return c; }
function buildPaw(L, K, palm, done) { // → порции работы: предплечье, кисть, каждый палец
  L.K = K; const r = rng(palm ? 21 : 11), out = { toes: [], claws: [] }, jobs = [];
  jobs.push(() => { out.arm = furPart(L, armPart(palm), K, r, 2.6); });
  const hp = handPart(palm);
  if (palm) hp.over = (x, r) => {
    const m = [[0, -60], [16, -59], [25, -45], [39, -32], [44, -13], [31, 3], [16, -5], [0, 5], [-16, -5], [-31, 3], [-44, -13], [-39, -32], [-25, -45], [-16, -59]];
    drawPad(L, x, m, 0, -28, 32, r);
    fringe(L, x, r, m, 0, -28, 9, hp);
  };
  jobs.push(() => { out.hand = furPart(L, hp, K, r, 2.4); });
  for (let i = 0; i < 4; i++) {
    const tp = toePart(palm);
    if (palm) tp.over = (x, r) => { const m = [[0, -37], [9.5, -33], [13, -20], [10, -8], [0, -4], [-10, -8], [-13, -20], [-9.5, -33]]; drawPad(L, x, m, 0, -20, 13, r); fringe(L, x, r, m, 0, -20, 6, tp); };
    jobs.push(() => { out.toes.push(furPart(L, tp, K, r, 1.8)); out.claws.push(claw(L)); });
  }
  jobs.push(() => done(out)); return jobs;
}
