// Пол и вязаный плед: считается по точкам один раз при запуске (свет сразу в цвете, лёгкое зерно вместо колец)
function winTest(S, L) { // окно: наклонные стёкла с переплётом → функция (x, y) → 0…1
  const { U, cx, cy, wide } = S, [ax, ay] = L.wx, [ex, ey] = L.wy, D = ax * ey - ay * ex, gx = L.pw + L.gap, gy = L.ph + L.gap, w = L.cols * gx, h = L.rows * gy, per = w + 95, ox = L.wo[0] * 393, oy = L.wo[1] * 393, sf = L.soft, pw = L.pw, ph = L.ph, W1 = w - L.gap, H1 = h - L.gap;
  const st = (e, v) => { v = (v + e) / (2 * e); return v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v); };
  return (x, y) => {
    const X = (x - cx) / U - ox, Y = (y - cy) / U - oy, b = (Y * ax - X * ay) / D; if (b < -20 || b > h + 20) return 0;
    let a = (X * ey - Y * ex) / D; if (wide) { const i = Math.floor((a + 47) / per); if (i < -1 || i > 1) return 0; a -= i * per; } if (a < -20 || a > w + 20) return 0;
    const e = sf * (1 + (b < 0 ? 0 : b / h) * .8), fa = a - Math.floor(a / gx) * gx, fb = b - Math.floor(b / gy) * gy;
    return st(e, fa) * st(e, pw - fa) * st(e, fb) * st(e, ph - fb) * st(6, a) * st(6, W1 - a) * st(6, b) * st(6, H1 - b);
  };
}
function plaidEdge(S, x) { return S.plaidY + (x - S.cx) * S.plaidK + (noise(x / S.U * .02 + 9, 3) - .5) * 9 * S.U; }
function paintFloor(S, L) {
  const { W, H, U, cx, cy } = S, k = clamp(Math.sqrt(560000 / (W * H)), .72, 1.6), w = Math.ceil(W * k), h = Math.ceil(H * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.className = 'sp-bg';
  const x2 = c.getContext('2d'), im = x2.createImageData(w, h), D = im.data, r = rng(3);
  const A = 1.30, ca = Math.cos(A), sa = Math.sin(A), pwid = 82, plen = 560, ik = 1 / (k * U);
  const lx = L.lamp ? cx + L.lamp[0] * 393 * U : 0, ly = L.lamp ? S.wordY + L.lamp[1] * 393 * U : 0;
  const pa = Math.atan(S.plaidK), pc = Math.cos(pa), ps = Math.sin(pa);
  const TEAL = [70, 116, 112], CREAM = [226, 204, 172], RUST = [190, 92, 48];
  const PE = [...Array(w)].map((_, i) => plaidEdge(S, i / k));
  const qx = 1 / (178 * U) ** 2, qy = 1 / (92 * U) ** 2, winM = winTest(S, L);
  let o = 0;
  for (let j = 0; j < h; j++) {
    const y = j / k;
    for (let i = 0; i < w; i++) {
      const x = i / k, X = (x - cx) / U, Y = (y - cy) / U;
      let R, G, B, spec = 0;
      const ed = (y - PE[i]) / U;
      if (ed < 0) { // доски
        const u = X * ca + Y * sa + 4000, v = -X * sa + Y * ca + 4000, pi = Math.floor(v / pwid), fv = v / pwid - pi;
        const off = NT[pi * 37 & 65535] * plen, bi = Math.floor((u + off) / plen), fu = (u + off) - bi * plen, id = NT[(pi * 131 + bi * 17) & 65535], id2 = NT[(pi * 71 + bi * 191 + 5) & 65535];
        const gx = u * .010 + id * 90, gy = fv * 5 + id2 * 60, warp = noise(gx * .8, gy * .5) * 3.2;
        const fine = noise(u * .035 + id * 40, v * 1.15), ring = Math.sin((gy + warp) * 5.2 + fine * 1.4) * .5 + .5, pore = noise(u * .10, v * 2.1 + 50);
        let t = .74 + id * .30 + ring * .12 + (fine - .5) * .26 - (pore > .72 ? (pore - .72) * .9 : 0);
        const dg = Math.min(fv, 1 - fv) * pwid, de = Math.min(fu, plen - fu);
        const gapv = Math.min(dg, de); t *= .30 + .70 * ss(.2, 1.9, gapv); if (gapv > 1.6 && gapv < 3.4) t *= 1.07;
        R = 116 * t * (1 + id2 * .06); G = 80 * t; B = 54 * t * (1.05 - id2 * .12); spec = .10 * ring + .05;
        const sh = ss(26, 0, -ed + (L.sh[1] > 0 ? 4 : 0)); const q = 1 - .55 * sh; R *= q; G *= q; B *= q; // тень от пледа
      } else { // вязка: петли-«косички»
        const px = (X * pc + Y * ps), py = ed + 0, cw = 19, ch = 15.5;
        const ci = Math.floor(px / cw), f = px / cw - ci - .5, s = Math.abs(f), yy = py + s * 19 + (NT[(ci * 13) & 65535] - .5) * 1.5, ri = Math.floor(yy / ch), g = yy / ch - ri - .5;
        const lx0 = (s - .25) / .25, hh = Math.max(0, 1 - lx0 * lx0) * Math.max(0, 1 - g * g * 3.0), hgt = Math.sqrt(hh);
        const dirn = f < 0 ? 1 : -1, str = Math.sin((g * 2.2 + lx0 * dirn * 1.1) * 7) * .07 + (noise(px * .9, yy * .9) - .5) * .22;
        const nx = (f < 0 ? -1 : 1) * lx0 * .6, ny = g * 1.3, lit = clamp(.62 + (nx * L.dir[0] + ny * L.dir[1]) * .55, .2, 1.3);
        const row = ri; let col = TEAL; if (row === 5 || row === 9) col = CREAM; else if (row === 7) col = (ci & 1) ? RUST : TEAL; else if (row === 6 || row === 8) col = TEAL;
        let t = (.22 + .92 * hgt) * lit * (1 + str) * 1.25; t *= .62 + .38 * ss(0, 15, ed); if (ed < 4) t *= 1.12;
        t *= .9 + .2 * noise(X * .016 + 5, Y * .016);
        R = col[0] * t; G = col[1] * t; B = col[2] * t;
      }
      // свет
      let a0 = L.amb[0], a1 = L.amb[1], a2 = L.amb[2];
      const m = winM(x, y); if (m > 0) { a0 += L.win[0] * m; a1 += L.win[1] * m; a2 += L.win[2] * m; }
      if (L.lamp) { const dx = (x - lx) / (L.lampR * U), dy = (y - ly) / (L.lampR * 1.12 * U), q = dx * dx + dy * dy, f = 1 / (1 + q * 2.6) * ss(2.9, .25, q); a0 += L.lampC[0] * f; a1 += L.lampC[1] * f * (1 - q * .06); a2 += L.lampC[2] * f * (1 - q * .12); }
      const cq = 1 - (L.lamp ? .10 : .26) * ss(1, .06, (x - cx) * (x - cx) * qx + (y - S.capY - 44 * U) * (y - S.capY - 44 * U) * qy); R *= cq; G *= cq; B *= cq;
      const ex = (x / W - .5), ey = (y / H - .46), vg = 1 - L.vig * ss(.12, .62, ex * ex * 1.1 + ey * ey * 1.5) * 1.6, d = (r() - .5) * 5 + .5;
      D[o] = R * a0 * vg + d + spec * a0 * 10; D[o + 1] = G * a1 * vg + d + spec * a1 * 8; D[o + 2] = B * a2 * vg + d + spec * a2 * 6; D[o + 3] = 255; o += 4;
    }
  }
  x2.putImageData(im, 0, 0);
  paintPage(S, L, x2, k); return [c, x2, k];
}

function paintPage(S, L, x, k) { // листок календаря, выглядывает сверху
  const { U, W, cx } = S, w = 250, h = 232, m = [.74, .70, .63], X = S.wide ? cx - 250 * U : cx - 96 * U, Y = S.wordY - 134 * S.ws * 1.15 - (h / 2 + 2) * U;
  const wm = winTest(S, L), lit = (px, py) => { let a = L.amb.slice(); const q = wm(px, py); a = a.map((v, i) => v + L.win[i] * q * .8); if (L.lamp) { const dx = (px - cx - L.lamp[0] * 393 * U) / (L.lampR * U), dy = (py - S.wordY - L.lamp[1] * 393 * U) / (L.lampR * 1.12 * U), d = dx * dx + dy * dy, f = 1 / (1 + d * 2.6) * ss(2.9, .25, d); a = a.map((v, i) => v + L.lampC[i] * f * .8); } return a; };
  const c = document.createElement('canvas'), K = k * U; c.width = Math.ceil(w * K); c.height = Math.ceil(h * K); const p = c.getContext('2d'); p.scale(K, K);
  p.fillStyle = '#f3e6d0'; p.fillRect(0, 0, w, h); p.textAlign = 'center'; p.textBaseline = 'middle';
  const cw = 32, ch = 33, ox = 13, oy = 34; p.strokeStyle = 'rgba(120,84,56,.30)'; p.lineWidth = .8; for (let i = 0; i <= 7; i++) { p.beginPath(); p.moveTo(ox + i * cw, oy); p.lineTo(ox + i * cw, oy + 5.6 * ch); p.stroke(); } for (let i = 0; i < 6; i++) { p.beginPath(); p.moveTo(ox, oy + i * ch); p.lineTo(ox + 7 * cw, oy + i * ch); p.stroke(); }
  // настоящие числа: нынешняя неделя — четвёртая строка, сегодняшний день обведён
  const now = new Date(), wd = (now.getDay() + 6) % 7, TD = 21 + wd;
  p.font = '600 11px -apple-system,system-ui,sans-serif'; for (let i = 0; i < 35; i++) { const q = new Date(now.getFullYear(), now.getMonth(), now.getDate() - TD + i), X0 = ox + (i % 7) * cw, Y0 = oy + (i / 7 | 0) * ch; p.fillStyle = i % 7 > 4 ? 'rgba(190,84,40,.9)' : 'rgba(84,56,38,.85)'; p.fillText(q.getDate(), X0 + 9, Y0 + 10); }
  const mark = (i, col, t) => { if (i === TD) return; const a = ox + (i % 7) * cw + 20, b = oy + (i / 7 | 0) * ch + 21; p.fillStyle = p.strokeStyle = col; p.lineWidth = 1.8; p.lineCap = 'round'; if (t === 0) { p.beginPath(); p.ellipse(a, b + 2.6, 4.6, 3.7, 0, 0, TAU); p.fill(); for (const [u, v] of [[-5, -1.4], [-1.9, -4.4], [1.9, -4.4], [5, -1.4]]) { p.beginPath(); p.ellipse(a + u, b + v, 1.7, 2.2, u * .06, 0, TAU); p.fill(); } } else if (t === 1) { p.beginPath(); p.moveTo(a - 5, b); p.lineTo(a - 1, b + 4); p.lineTo(a + 6, b - 5); p.stroke(); } else { p.beginPath(); p.moveTo(a, b - 6); p.quadraticCurveTo(a + 8, b + 5, a, b + 5.5); p.quadraticCurveTo(a - 8, b + 5, a, b - 6); p.fill(); } };
  mark(18, '#d9702c', 0); mark(TD - 1, '#d9702c', 1); mark(TD + 3, '#d9702c', 0); mark(TD - 4, '#4e8f88', 2); mark(13, '#4e8f88', 1); mark(11, '#d9702c', 0);
  p.lineWidth = 1.6; p.strokeStyle = 'rgba(205,86,40,.85)'; { const i = TD, a = ox + (i % 7) * cw + 16, b = oy + (i / 7 | 0) * ch + 16; p.beginPath(); for (let t = -.3; t < 6.7; t += .2) p.lineTo(a + Math.cos(t) * (17 - t * .35), b + Math.sin(t) * (15 + t * .3)); p.stroke(); }
  const im = p.getImageData(0, 0, c.width, c.height), D = im.data, r = rng(8), an = -.13, ca = Math.cos(an), sa = Math.sin(an);
  const G = 3, LT = []; for (let j = 0; j <= c.height / G + 1; j++) for (let i = 0; i <= c.width / G + 1; i++) { const a = (i * G / K - w / 2) * U, b = (j * G / K - h / 2) * U; LT.push(lit(X + a * ca - b * sa, Y + a * sa + b * ca)); } const gw = (c.width / G + 1 | 0) + 1;
  for (let j = 0, o = 0; j < c.height; j++) for (let i = 0; i < c.width; i++, o += 4) { const gx = i / G, gy = j / G, a = gx | 0, b = gy | 0, fx = gx - a, fy = gy - b, q = LT[b * gw + a], q1 = LT[b * gw + a + 1], q2 = LT[(b + 1) * gw + a], q3 = LT[(b + 1) * gw + a + 1], cu = 1 + .10 * ss(.72, 1, j / c.height) - .06 * ss(.9, 1, i / c.width), n = (r() - .5) * 5; for (let z = 0; z < 3; z++) D[o + z] = Math.min(255, D[o + z] * m[z] * cu * lerp(lerp(q[z], q1[z], fx), lerp(q2[z], q3[z], fx), fy) + n); }
  p.putImageData(im, 0, 0);
  x.save(); x.setTransform(k, 0, 0, k, 0, 0); x.translate(X, Y); x.rotate(an); const s = k * U; x.shadowColor = `rgba(${L.shC},${L.shA + .1})`; x.shadowBlur = 9 * s; x.shadowOffsetX = L.sh[0] * .5 * s; x.shadowOffsetY = L.sh[1] * .5 * s; x.drawImage(c, -w / 2 * U, -h / 2 * U, w * U, h * U); x.restore();
}
