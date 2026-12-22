// Клубок — настоящий шар: намотка один раз раскладывается на его поверхность (рельеф и тени между витками),
// а видеочип на каждом кадре рисует шар заново (65-gl, BALL_FS): любой поворот точный, свет стоит на месте, витки под ним едут.
const BN = 512, PITCH = .172; // размер развёртки; шаг витков в радиусах
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function windBall(done) { // восьмигранная развёртка: для каждой точки шара — нормаль витка (3 числа) и «глубина» (1 — вершина нитки, 0 — щель)
  const r = rng(23), G = BN + 2, tex = new Uint8Array(G * G * 4), bands = [];
  for (let i = 0; i < 15; i++) { // последние слои — сверху; оси разведены по шару, чтобы пучки пересекались
    const z = 1 - 2 * ((i * .618034 + .13) % 1), f = i * 2.39996 + r() * .5, q = Math.sqrt(1 - z * z), n = [q * Math.cos(f), q * Math.sin(f), z], u = norm(Math.abs(z) < .8 ? cross(n, [0, 0, 1]) : cross(n, [1, 0, 0]));
    bands.push({ n, u, v: cross(n, u), h: i ? (3 + (r() * 3 | 0)) * PITCH / 2 + PITCH : 9, o: i ? (r() - .5) * .5 : 0, p: r() * TAU, b: .02 + r() * .03, t: (r() - .5) * .16, e: r() * 9 | 0 });
  }
  bands.reverse();
  const rows = (j0, j1) => { for (let j = j0, o = j0 * G * 4; j < j1; j++) for (let i = 0; i < G; i++, o += 4) {
    let a = (i - .5) / BN * 2 - 1, b = (j - .5) / BN * 2 - 1, s = 1; // край шириной в точку — продолжение соседней грани, чтобы не было шва
    if (a > 1 || a < -1) { a = (a > 0 ? 2 : -2) - a; b = -b; } if (b > 1 || b < -1) { b = (b > 0 ? 2 : -2) - b; a = -a; }
    let x = a, y = b, z = 1 - Math.abs(a) - Math.abs(b); if (z < 0) { x = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); y = (1 - Math.abs(a)) * (b < 0 ? -1 : 1); } const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
    for (let k = 0; k < 15; k++) {
      const B = bands[k], n = B.n, h0 = x * n[0] + y * n[1] + z * n[2], hh = h0 - B.o; if (hh > B.h + .3 || hh < -B.h - .3) continue; // этот пучок здесь не проходит
      const cu = x * B.u[0] + y * B.u[1] + z * B.u[2], cv = x * B.v[0] + y * B.v[1] + z * B.v[2], ph = Math.atan2(cv, cu);
      const h = Math.asin(clamp(h0, -1, 1)) - B.o + Math.sin(ph + B.p) * B.b + Math.sin(ph * 2 + B.p * 3) * B.b * .4, ah = Math.abs(h);
      if (ah > B.h) { if (ah < B.h + .13) s *= lerp(.60, 1, ss(0, .15, ah - B.h)); continue; } // рядом с верхним пучком — его тень
      const c = h / PITCH, id = Math.floor(c), t = (c - id) * 2 - 1, q = Math.sqrt(Math.max(0, 1 - h0 * h0)), ed = B.h - ah;
      const al = ph * Math.max(.25, q) / PITCH, tw = al * 1.25 + t * .42 + NT[(id * 37 + B.e * 101) & 65535], w = (tw - Math.floor(tw)) * 2 - 1; // скрутка: пряди идут наискосок
      const hx = n[0] - h0 * x, hy = n[1] - h0 * y, hz = n[2] - h0 * z, hl = Math.hypot(hx, hy, hz) || 1, ax = hx / hl, ay = hy / hl, az = hz / hl, dx = ay * z - az * y, dy = az * x - ax * z, dz = ax * y - ay * x; // поперёк и вдоль витка
      const tn = t * .92, un = Math.sqrt(1 - tn * tn), wn = w * .34; let nx = x * un + ax * tn + dx * wn, ny = y * un + ay * tn + dy * wn, nz = z * un + az * tn + dz * wn; const nl = Math.hypot(nx, ny, nz);
      tex[o] = nx / nl * 127 + 128; tex[o + 1] = ny / nl * 127 + 128; tex[o + 2] = nz / nl * 127 + 128;
      tex[o + 3] = 230 * s * (1 - .50 * Math.pow(Math.abs(t), 6)) * (1 - .22 * Math.pow(Math.abs(w), 6)) * (.93 + .12 * NT[(id * 53 + B.e * 17 + 900) & 65535]) * (k < 14 ? lerp(.8, 1, ss(0, .04, ed)) : 1);
      break;
    }
  } };
  const out = []; for (let j = 0; j < G; j += 24) out.push(() => rows(j, Math.min(G, j + 24))); out.push(() => done(tex)); return out;
}
const HAIRS = (() => { const r = rng(41); return [...Array(120)].map(() => { const z = r() * 2 - 1, f = r() * TAU, q = Math.sqrt(1 - z * z); return { p: [q * Math.cos(f), q * Math.sin(f), z], l: .025 + r() * .06, b: (r() - .5) * 2.6 }; }); })(); // ворсинки растут из шара и крутятся вместе с ним
