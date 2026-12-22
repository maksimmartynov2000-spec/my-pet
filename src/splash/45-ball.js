// Клубок — настоящий шар: намотка один раз раскладывается на его поверхность (рельеф и тени между витками),
// а потом шар рисуется заново на каждом кадре экрана: любой поворот точный, свет стоит на месте, витки под ним едут.
// Один небольшой холст, никаких заготовленных лент кадров — подменять и «терять» нечего.
const BN = 512, PITCH = .172; // размер развёртки; шаг витков в радиусах
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function windBall() { // восьмигранная развёртка: для каждой точки шара — нормаль витка (3 числа) и «глубина» (1 — вершина нитки, 0 — щель)
  const r = rng(23), G = BN + 2, tex = new Float32Array(G * G * 4), bands = [];
  for (let i = 0; i < 15; i++) { // последние слои — сверху; оси разведены по шару, чтобы пучки пересекались
    const z = 1 - 2 * ((i * .618034 + .13) % 1), f = i * 2.39996 + r() * .5, q = Math.sqrt(1 - z * z), n = [q * Math.cos(f), q * Math.sin(f), z], u = norm(Math.abs(z) < .8 ? cross(n, [0, 0, 1]) : cross(n, [1, 0, 0]));
    bands.push({ n, u, v: cross(n, u), h: i ? (3 + (r() * 3 | 0)) * PITCH / 2 + PITCH : 9, o: i ? (r() - .5) * .5 : 0, p: r() * TAU, b: .02 + r() * .03, t: (r() - .5) * .16, e: r() * 9 | 0 });
  }
  bands.reverse();
  for (let j = 0, o = 0; j < G; j++) for (let i = 0; i < G; i++, o += 4) {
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
      tex[o] = nx / nl; tex[o + 1] = ny / nl; tex[o + 2] = nz / nl;
      tex[o + 3] = s * (1 - .50 * Math.pow(Math.abs(t), 6)) * (1 - .22 * Math.pow(Math.abs(w), 6)) * (.93 + .12 * NT[(id * 53 + B.e * 17 + 900) & 65535]) * (k < 14 ? lerp(.8, 1, ss(0, .04, ed)) : 1);
      break;
    }
  }
  return tex;
}
let WOUND = null;
function makeBall(L, R, K) { // → {el, draw(M)}: шар радиуса R, K — точек экрана на пиксель
  const tex = WOUND || (WOUND = windBall()), G = BN + 2, pad = Math.ceil(R * .13) + 2, S = Math.ceil((R + pad) * 2 * K), C = S / 2, Q = R * K, c = document.createElement('canvas'); c.width = c.height = S;
  const css = S / K; c.style.cssText = `position:absolute;width:${css}px;height:${css}px;left:${-css / 2}px;top:${-css / 2}px`;
  const g = c.getContext('2d', { willReadFrequently: true }), im = g.createImageData(S, S), D = im.data;
  const LUT = new Float32Array(257 * 3); for (let i = 0; i <= 256; i++) { const t = yarnTone(L, i / 128 - 1); for (let z = 0; z < 3; z++) LUT[i * 3 + z] = t[z]; }
  const P = [], sh = L.shC, rd = norm([L.rimDir[0], L.rimDir[1], 0]);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    let x = (i + .5 - C) / Q, y = (j + .5 - C) / Q; const d = Math.hypot(x, y), a = clamp((1 - d) * Q + .5, 0, 1); if (!a) continue; if (d > .998) { x *= .998 / d; y *= .998 / d; }
    const z = Math.sqrt(1 - x * x - y * y), nl = x * L.nd[0] + y * L.nd[1] + z * L.nd[2], lim = Math.pow(1 - z, 2.4);
    P.push((j * S + i) * 4, x, y, z, a * 255, lerp(.58, 1, ss(-.45, .62, nl)) * (1 - .30 * lim), 34 * lim * Math.max(0, x * rd[0] + y * rd[1])); // общий объём и кромка света
  }
  const A = new Float32Array(P), hr = rng(41), hairs = [...Array(120)].map(() => { const z = hr() * 2 - 1, f = hr() * TAU, q = Math.sqrt(1 - z * z); return { p: [q * Math.cos(f), q * Math.sin(f), z], l: .025 + hr() * .06, b: (hr() - .5) * 2.6 }; });
  const draw = M => {
    const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = M, l0 = m0 * L.nd[0] + m3 * L.nd[1] + m6 * L.nd[2], l1 = m1 * L.nd[0] + m4 * L.nd[1] + m7 * L.nd[2], l2 = m2 * L.nd[0] + m5 * L.nd[1] + m8 * L.nd[2], H = BN / 2; // свет — в осях шара
    for (let e = 0; e < A.length; e += 7) {
      const vx = A[e + 1], vy = A[e + 2], vz = A[e + 3]; let x = m0 * vx + m3 * vy + m6 * vz, y = m1 * vx + m4 * vy + m7 * vz; const z = m2 * vx + m5 * vy + m8 * vz, s = 1 / (Math.abs(x) + Math.abs(y) + Math.abs(z)); x *= s; y *= s;
      if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (q < 0 ? -1 : 1); y = (1 - Math.abs(q)) * (y < 0 ? -1 : 1); }
      const fx = (x + 1) * H + .5, fy = (y + 1) * H + .5, ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy, o = (iy * G + ix) * 4, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, o1 = o + 4, o2 = o + G * 4, o3 = o2 + 4;
      const nl = (tex[o] * w0 + tex[o1] * w1 + tex[o2] * w2 + tex[o3] * w3) * l0 + (tex[o + 1] * w0 + tex[o1 + 1] * w1 + tex[o2 + 1] * w2 + tex[o3 + 1] * w3) * l1 + (tex[o + 2] * w0 + tex[o1 + 2] * w1 + tex[o2 + 2] * w2 + tex[o3 + 2] * w3) * l2;
      const ao = tex[o + 3] * w0 + tex[o1 + 3] * w1 + tex[o2 + 3] * w2 + tex[o3 + 3] * w3; let k = 52 + nl * 172; k = (k < 0 ? 0 : k > 256 ? 256 : k) | 0; k *= 3; const q = ao * A[e + 5], rm = A[e + 6] * ao, i = A[e];
      D[i] = LUT[k] * (.14 + .86 * q) + rm * L.rim[0]; D[i + 1] = LUT[k + 1] * q * (.80 + .20 * q) + rm * L.rim[1]; D[i + 2] = LUT[k + 2] * q * (.62 + .38 * q) + rm * L.rim[2]; D[i + 3] = A[e + 4];
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.putImageData(im, 0, 0); g.setTransform(Q, 0, 0, Q, C, C); g.lineCap = 'round'; g.lineWidth = .55 / R;
    for (const h of hairs) { // ворсинки растут из шара и крутятся вместе с ним
      const p = h.p, z = m6 * p[0] + m7 * p[1] + m8 * p[2]; if (z < -.2 || z > .5) continue; const x = m0 * p[0] + m1 * p[1] + m2 * p[2], y = m3 * p[0] + m4 * p[1] + m5 * p[2], n = Math.hypot(x, y), e = 1 + h.l, bx = -y * h.b * h.l, by = x * h.b * h.l;
      g.strokeStyle = rgb(yarnTone(L, clamp((x * L.nd[0] + y * L.nd[1]) * .6 + .35, -.5, 1)), .38 * Math.min(1, (z + .2) * 6, (.5 - z) * 5)); g.beginPath(); g.moveTo(x * .98, y * .98); g.quadraticCurveTo(x * (1 + h.l * .6), y * (1 + h.l * .6), x * e + bx, y * e + by); g.stroke();
    }
  };
  return { el: c, draw };
}
