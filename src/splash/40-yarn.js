// Нитка и клубок. Нитка нарисована целиком заранее и разрезана на короткие кусочки: каждый открывается ровно тогда, когда над ним прошёл клубок.
const NEU = [1.14, 1.06, .95], YARN = { hi: [255, 243, 224], mid: [250, 219, 180], lo: [176, 110, 70], deep: [84, 44, 26] };
function yarnTone(L, k) { // k: −1 тень … 1 свет
  const c = k > 0 ? mix(YARN.mid, YARN.hi, k) : mix(YARN.mid, YARN.lo, -k), q = .62 + .34 * k;
  return [0, 1, 2].map(i => soft(c[i] * (lerp(L.fill[i], .40, .4) * .84 + lerp(L.key[i], NEU[i], .55) * q * 1.06)));
}
function threadChunks(L, path, w, n, K, r) { // path: [[x,y]…] с шагом 1 px (условно), n — точек в кусочке
  const out = [], N = path.length, tan = i => { const a = path[Math.max(0, i - 2)], b = path[Math.min(N - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const pad = w * 1.7 + 3;
  for (let s = 0; s < N - 1; s += n) {
    const e = Math.min(N - 1, s + n); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = s; i <= e; i++) { const p = path[i]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    x0 = Math.floor(x0 - pad); y0 = Math.floor(y0 - pad); x1 = Math.ceil(x1 + pad); y1 = Math.ceil(y1 + pad);
    const [c, x] = canvas(x1 - x0, y1 - y0, K); x.translate(-x0, -y0); x.lineJoin = 'round';
    const line = (off, lw, col, cap) => { x.lineWidth = lw; x.strokeStyle = col; x.lineCap = cap || 'butt'; x.beginPath(); for (let i = s; i <= e; i++) { const p = path[i], t = tan(i); x.lineTo(p[0] - t[1] * off, p[1] + t[0] * off); } x.stroke(); };
    line(0, w * 1.36, 'rgba(46,20,10,.42)'); line(0, w, rgb(yarnTone(L, -.55)));
    for (let i = s; i <= e; i++) { // свет зависит от наклона нитки: светлая сторона — к источнику
      if (i === e && e < N - 1) break; const p = path[i], q = path[Math.min(N - 1, i + 1)], t = tan(i), nx = -t[1], ny = t[0], d = nx * L.nd[0] + ny * L.nd[1], ox = nx * d, oy = ny * d, lx = ox * w * .16, ly = oy * w * .16;
      x.lineCap = 'round'; x.lineWidth = w * .66; x.strokeStyle = rgb(yarnTone(L, .10)); x.beginPath(); x.moveTo(p[0] + lx, p[1] + ly); x.lineTo(q[0] + lx, q[1] + ly); x.stroke();
      x.lineWidth = w * .26; x.strokeStyle = rgb(yarnTone(L, .85)); x.beginPath(); x.moveTo(p[0] + lx * 1.7, p[1] + ly * 1.7); x.lineTo(q[0] + lx * 1.7, q[1] + ly * 1.7); x.stroke();
    }
    const st = w * .60; // скрутка
    for (let d = Math.ceil(s / st) * st; d < e; d += st) {
      const i = Math.round(d), p = path[i], t = tan(i), nx = -t[1], ny = t[0], h = w * .47, f = w * .42;
      x.lineCap = 'round'; x.lineWidth = w * .115; x.strokeStyle = rgb(yarnTone(L, -.95), .62); x.beginPath(); x.moveTo(p[0] + nx * h - t[0] * f, p[1] + ny * h - t[1] * f); x.quadraticCurveTo(p[0] - t[0] * f * .1, p[1] - t[1] * f * .1, p[0] - nx * h + t[0] * f, p[1] - ny * h + t[1] * f); x.stroke();
    }
    x.lineCap = 'round'; x.lineWidth = .45;
    for (let k = 0; k < n * .5; k++) { const i = s + (r() * (e - s) | 0), p = path[i], t = tan(i), sg = r() > .5 ? 1 : -1, a = w * (.35 + r() * .2), b = w * (.6 + r() * .35), z = (r() - .3) * w; x.strokeStyle = rgb(yarnTone(L, .6), .34); x.beginPath(); x.moveTo(p[0] - t[1] * a * sg, p[1] + t[0] * a * sg); x.quadraticCurveTo(p[0] - t[1] * b * sg + t[0] * z * .3, p[1] + t[0] * b * sg + t[1] * z * .3, p[0] - t[1] * b * sg * .95 + t[0] * z, p[1] + t[0] * b * sg * .95 + t[1] * z); x.stroke(); }
    c.style.transform = `translate(${x0}px,${y0}px)`;
    out.push({ el: c, s, e });
  }
  return out;
}
// Клубок: настоящие витки на шаре, поворачиваются по-честному вслед за качением
const M3 = (a, b) => [0, 1, 2].flatMap(i => [0, 1, 2].map(j => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]));
function rollM(dx, dy) { // поворот шара при смещении (dx,dy) в радиусах
  const an = Math.hypot(dx, dy); if (an < 1e-6) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const ax = -dy / an, ay = dx / an, c = Math.cos(an), s = Math.sin(an), t = 1 - c; // ось лежит в плоскости пола
  return [t * ax * ax + c, t * ax * ay, s * ay, t * ax * ay, t * ay * ay + c, -s * ax, -s * ay, s * ax, c];
}
const BUND = (() => { const r = rng(5), a = []; for (let i = 0; i < 6; i++) { const z = r() * 2 - 1, f = r() * TAU, q = Math.sqrt(1 - z * z), n = [q * Math.cos(f), q * Math.sin(f), z], u = norm(Math.abs(n[2]) < .8 ? [n[1], -n[0], 0] : [0, n[2], -n[1]]), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; a.push({ n, u, v, k: 4 + (r() * 2 | 0), o: (r() - .5) * .5 }); } return a; })();
const SG = 18, CS = [...Array(SG + 1)].map((_, i) => [Math.cos(i / SG * TAU), Math.sin(i / SG * TAU)]);
function drawBall(L, x, R, M, w, fine) { // центр 0,0
  x.save(); x.fillStyle = rgb(yarnTone(L, -1).map(v => v * .55)); x.beginPath(); x.arc(0, 0, R - w * .3, 0, TAU); x.fill();
  const T = p => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[3] * p[0] + M[4] * p[1] + M[5] * p[2], M[6] * p[0] + M[7] * p[1] + M[8] * p[2]], d = w * 1.02 / R;
  x.lineCap = 'round'; x.lineJoin = 'round';
  const DK = rgb(yarnTone(L, -.95).map(v => v * .72));
  BUND.forEach((b, bi) => {
    const n = T(b.n), u = T(b.u), v = T(b.v), zt = -.06 + .40 * ss(.84, .95, Math.abs(n[2])), rr = R - w * .42;
    for (let k = -b.k; k <= b.k; k++) {
      const h = b.o + k * d; if (Math.abs(h) > .96) continue; const q = Math.sqrt(1 - h * h); let pen = 0; x.beginPath();
      for (let i = 0; i <= SG; i++) { const c = CS[i][0] * q, s = CS[i][1] * q; if (n[2] * h + u[2] * c + v[2] * s > zt) { const X = (n[0] * h + u[0] * c + v[0] * s) * rr, Y = (n[1] * h + u[1] * c + v[1] * s) * rr; pen ? x.lineTo(X, Y) : x.moveTo(X, Y); pen = 1; } else pen = 0; }
      const j = NT[(bi * 31 + k + 40) & 65535] * .3 - .15;
      x.lineWidth = w * 1.12; x.strokeStyle = DK; x.stroke(); x.lineWidth = w * .80; x.strokeStyle = rgb(yarnTone(L, -.12 + j)); x.stroke(); x.lineWidth = w * .30; x.strokeStyle = rgb(yarnTone(L, .6 + j)); x.stroke();
      if (fine) { x.setLineDash([w * .12, w * .5]); x.lineCap = 'butt'; x.lineWidth = w * .74; x.strokeStyle = rgb(yarnTone(L, -.8), .24); x.stroke(); x.setLineDash([]); x.lineCap = 'round'; }
    }
  });
  // общий объём шара
  x.globalCompositeOperation = 'source-atop'; const lx = L.nd[0] * R, ly = L.nd[1] * R;
  let g = x.createRadialGradient(lx * .62, ly * .62, R * .1, lx * .25, ly * .25, R * 1.36); const sc = mix(L.shC, [120, 58, 22], .38).map(Math.round);
  g.addColorStop(0, `rgba(${sc},0)`); g.addColorStop(.42, `rgba(${sc},.08)`); g.addColorStop(.72, `rgba(${sc},.46)`); g.addColorStop(1, `rgba(${sc},.90)`); x.fillStyle = g; x.fillRect(-R - 6, -R - 6, 2 * R + 12, 2 * R + 12);
  g = x.createRadialGradient(lx * .6, ly * .6, 0, lx * .6, ly * .6, R * .8); const hc = yarnTone(L, .9); g.addColorStop(0, rgb(hc, .30)); g.addColorStop(1, rgb(hc, 0)); x.fillStyle = g; x.fillRect(-R - 6, -R - 6, 2 * R + 12, 2 * R + 12);
  x.globalCompositeOperation = 'source-over'; x.lineWidth = .5; // ворсинки
  for (let i = 0; i < 46; i++) { const a = NT[i] * TAU + M[1] * 2, e = R - 1, l = 2 + NT[i + 99] * 4, b = a + (NT[i + 200] - .5) * .5, k = Math.cos(a) * L.nd[0] + Math.sin(a) * L.nd[1]; x.strokeStyle = rgb(yarnTone(L, k * .8), .30); x.beginPath(); x.moveTo(Math.cos(a) * e, Math.sin(a) * e); x.quadraticCurveTo(Math.cos(b) * (e + l * .7), Math.sin(b) * (e + l * .7), Math.cos(b + .08) * (e + l), Math.sin(b + .08) * (e + l)); x.stroke(); }
  x.restore();
}

function threadShade(L, path, w, n, K, off) { // тень нитки на полу, крупными кусками
  const out = [], N = path.length, pad = w * 2 + 2;
  for (let s = 0; s < N - 1; s += n) {
    const P = path.slice(s, Math.min(N, s + n + 1)), xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.floor(Math.min(...xs) - pad), y0 = Math.floor(Math.min(...ys) - pad), x1 = Math.ceil(Math.max(...xs) + pad), y1 = Math.ceil(Math.max(...ys) + pad);
    const [c, x] = canvas(x1 - x0, y1 - y0, K); x.translate(-x0, -y0); x.lineJoin = 'round'; x.lineCap = 'butt';
    for (const [m, a] of [[2.5, .07], [2, .09], [1.6, .12], [1.2, .16], [.8, .2]]) { x.lineWidth = w * m; x.strokeStyle = `rgba(${L.shC},${a * L.shA * 1.9})`; x.beginPath(); P.forEach(p => x.lineTo(p[0], p[1])); x.stroke(); }
    c.style.transform = `translate(${x0 + off[0]}px,${y0 + off[1]}px)`; out.push({ el: c, s, e: s + P.length - 1 });
  }
  return out;
}
function softBlob(L, w, h, draw, blur, a) { // мягкая тень любой формы: силуэт в малом размере, трижды размытый
  const k = Math.min(1, 7 / blur), W = Math.ceil((w + blur * 4) * k), H = Math.ceil((h + blur * 4) * k), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
  x.scale(k, k); x.translate(blur * 2, blur * 2); draw(x); const im = x.getImageData(0, 0, W, H), D = im.data; let A = new Float32Array(W * H), B = new Float32Array(W * H); for (let i = 0; i < A.length; i++) A[i] = D[i * 4 + 3];
  const R = Math.max(1, Math.round(blur * k * .55)), q = 1 / (2 * R + 1);
  for (let n = 0; n < 3; n++) {
    for (let j = 0; j < H; j++) { let v = 0; for (let i = -R; i < W + R; i++) { if (i + R < W) v += A[j * W + i + R]; if (i - R - 1 >= 0) v -= A[j * W + i - R - 1]; if (i >= 0 && i < W) B[j * W + i] = v * q; } }
    for (let i = 0; i < W; i++) { let v = 0; for (let j = -R; j < H + R; j++) { if (j + R < H) v += B[(j + R) * W + i]; if (j - R - 1 >= 0) v -= B[(j - R - 1) * W + i]; if (j >= 0 && j < H) A[j * W + i] = v * q; } }
  }
  const r = rng(9); for (let i = 0; i < A.length; i++) { D[i * 4] = L.shC[0]; D[i * 4 + 1] = L.shC[1]; D[i * 4 + 2] = L.shC[2]; D[i * 4 + 3] = A[i] * a + (A[i] > 2 ? r() * 2 - .5 : 0); }
  x.putImageData(im, 0, 0); c.style.width = W / k + 'px'; c.style.height = H / k + 'px'; c.style.left = -blur * 2 + 'px'; c.style.top = -blur * 2 + 'px'; return c;
}
