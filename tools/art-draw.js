// Что рисуется (выполняется в браузере вместе с кодом src/splash): каждая картинка — в тройной плотности
const AL = { dir: [-.35, -.70, .62], key: [1.08, .92, .72], fill: [.50, .42, .38], rim: [1, .8, .6], rimDir: [-.4, -.9], sh: [2, 4], shA: .5, shB: 4, shC: [20, 10, 4] };
const url = (c, q = .86) => c.toDataURL('image/webp', q);
const crop = (src, box, x, y, w, h, K) => { const [c, g] = canvas(w, h, K); g.drawImage(src, box[0] - x, box[1] - y, box[2] - box[0], box[3] - box[1]); return c; };
function threadTile(len, w, h, vertical, tone) { // бесшовный кусочек нитки: длина кратна шагу скрутки
  const K = 3, st = w * .60, L = Math.round(len / st) * st, keep = Object.assign({}, YARN); if (tone) Object.assign(YARN, tone);
  const path = []; for (let i = 0; i <= L * 3 * 4; i++) path.push(vertical ? [h / 2, i / 4] : [i / 4, h / 2]);
  // точки в четверть пикселя: шаг скрутки в drawThread считается в точках, поэтому рисуем вчетверо крупнее
  const big = path.map((p) => [p[0] * 4, p[1] * 4]), t = drawThread(AL, big, w * 4, Math.round(L * 4), K / 4, () => NaN), b = t.box;
  const c = document.createElement('canvas'), W = Math.round((vertical ? h : L) * K), H = Math.round((vertical ? L : h) * K); c.width = W; c.height = H; const g = c.getContext('2d');
  const s = K / 4; g.drawImage(t, b[0] * s - (vertical ? 0 : L * K), b[1] * s - (vertical ? L * K : 0), (b[2] - b[0]) * s, (b[3] - b[1]) * s); Object.assign(YARN, keep); return url(c, .9);
}
function ballPic(R, size, K, roll, tone) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size * K; const keep = Object.assign({}, YARN); if (tone) Object.assign(YARN, tone);
  AL.nd = norm(AL.dir); const G = makeGL(cv), { gl } = G; let wound; for (const f of windBall((t) => { wound = G.tex(t, BN + 2, BN + 2); })) f();
  const lt = new Uint8Array(1024); for (let i = 0; i < 256; i++) { const c = yarnTone(AL, i / 127.5 - 1); for (let z = 0; z < 3; z++) lt[i * 4 + z] = clamp(c[z], 0, 255); lt[i * 4 + 3] = 255; } const lut = G.tex(lt, 256, 1);
  gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); G.cam = [0, 0, 1, 0]; G.res = [size, size];
  const M = M3(rollM(roll[0], roll[1]), rollM(.4, .6)), us = G.use(G.ball), c = size / 2;
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lut); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, wound); gl.uniform1i(us.t, 0); gl.uniform1i(us.lut, 1);
  gl.uniformMatrix3fv(us.M, false, [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]]); gl.uniform3fv(us.L, AL.nd); gl.uniform3fv(us.rim, AL.rim); gl.uniform2f(us.rd, -.4, -.9); gl.uniform1f(us.px, R * K);
  G.quad(c - R * 1.06, c - R * 1.06, c + R * 1.06, c + R * 1.06, -1.06, -1.06, 1.06, 1.06); Object.assign(YARN, keep);
  const o = document.createElement('canvas'); o.width = o.height = cv.width; o.getContext('2d').drawImage(cv, 0, 0); return url(o, .85);
}
function ringPic(size, rad, w, tone) {
  const K = 3, keep = Object.assign({}, YARN); if (tone) Object.assign(YARN, tone); const n = Math.round(TAU * rad * 4 / (w * 4 * .6)) * w * 4 * .6, p = [];
  for (let i = 0; i <= Math.round(n); i++) { const a = i / Math.round(n) * TAU - Math.PI / 2; p.push([(size / 2 + Math.cos(a) * rad) * 4, (size / 2 + Math.sin(a) * rad) * 4]); }
  const t = drawThread(AL, p, w * 4, 40, K / 4, () => NaN), b = t.box, [c, g] = canvas(size, size, K); g.drawImage(t, b[0] / 4, b[1] / 4, (b[2] - b[0]) / 4, (b[3] - b[1]) / 4); Object.assign(YARN, keep); return url(c, .88);
}
function woodPic(W, H, k) { // пол из заставки, в глубокой тени; наискосок — тёплый свет окна
  const w = Math.ceil(W * k), h = Math.ceil(H * k), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), D = im.data, r = rng(3);
  const S = { U: 1, cx: W / 2, cy: H * .30, wide: false }, win = winTest(S, { wx: [1, .10], wy: [.60, 1], pw: 128, ph: 150, gap: 15, cols: 2, rows: 3, soft: 12, wo: [-.70, -.80] }), A = 1.30, ca = Math.cos(A), sa = Math.sin(A), pwid = 96, plen = 640;
  for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) {
    const X = i / k - W / 2, Y = j / k - H / 2, u = X * ca + Y * sa + 4000, v = -X * sa + Y * ca + 4000, pi = Math.floor(v / pwid), fv = v / pwid - pi, off = NT[pi * 37 & 65535] * plen, bi = Math.floor((u + off) / plen), fu = (u + off) - bi * plen, id = NT[(pi * 131 + bi * 17) & 65535], id2 = NT[(pi * 71 + bi * 191 + 5) & 65535];
    const gx = u * .010 + id * 90, gy = fv * 5 + id2 * 60, warp = noise(gx * .8, gy * .5) * 3.2, fine = noise(u * .035 + id * 40, v * 1.15), ring = Math.sin((gy + warp) * 5.2 + fine * 1.4) * .5 + .5;
    let t = .78 + id * .20 + ring * .10 + (fine - .5) * .20; const gap = Math.min(Math.min(fv, 1 - fv) * pwid, fu, plen - fu); t *= .45 + .55 * ss(.2, 2.6, gap);
    const m = win(i / k, j / k), fade = ss(H * .86, H * .10, j / k), a = .30 + .03 * noise(i / k * .01, j / k * .01), d = (r() - .5) * 3 + .5;
    D[o] = 118 * t * (a + .52 * m * fade) + d + 4; D[o + 1] = 80 * t * (a + .40 * m * fade) + d + 3; D[o + 2] = 54 * t * (a + .25 * m * fade) + d + 2; D[o + 3] = 255;
  }
  x.putImageData(im, 0, 0); return url(c, .74);
}
function knitTile(col, amb) { // вязка: бесшовный кусочек 8 петель × 8 рядов
  const cw = 20, ch = 16, nx0 = 8, ny0 = 8, k = 2, W = cw * nx0, H = ch * ny0, w = W * k, h = H * k, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), D = im.data, r = rng(3);
  for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) {
    const px = i / k, py = j / k, ci = Math.floor(px / cw), f = px / cw - ci - .5, s = Math.abs(f), yy = py + s * ch * 1.25, ri = Math.floor(yy / ch), g = yy / ch - ri - .5, lx = (s - .25) / .25, hh = Math.sqrt(Math.max(0, 1 - lx * lx) * Math.max(0, 1 - g * g * 3)), dn = f < 0 ? 1 : -1;
    const str = Math.sin((g * 2.2 + lx * dn * 1.1) * 7) * .08 + (r() - .5) * .10, lit = clamp(.62 + ((f < 0 ? -1 : 1) * lx * .6 * AL.dir[0] + g * 1.3 * AL.dir[1]) * .55, .2, 1.3), id = NT[((ri + 8) % 8 * 13 + ci * 7) & 65535], t = (.30 + .86 * hh) * lit * (1 + str) * 1.25 * amb * (.93 + id * .14);
    D[o] = col[0] * t; D[o + 1] = col[1] * t; D[o + 2] = col[2] * t; D[o + 3] = 255;
  }
  x.putImageData(im, 0, 0); return url(c, .7);
}
function cornerPic(w, r, box) { // поворот нитки: слева направо и вниз
  const K = 3, p = [], n = 400; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; p.push([(box - 4 - r + Math.cos(a) * r) * 4, (4 + r + Math.sin(a) * r) * 4]); }
  const t = drawThread(AL, [[-40, 16], ...p, [(box - 4) * 4, (box + 10) * 4]].flatMap((q, i, A) => { if (!i) return [q]; const o = A[i - 1], m = Math.max(1, Math.round(Math.hypot(q[0] - o[0], q[1] - o[1]))); return Array.from({ length: m }, (_, k) => [o[0] + (q[0] - o[0]) * (k + 1) / m, o[1] + (q[1] - o[1]) * (k + 1) / m]); }), w * 4, 40, K / 4, () => NaN), b = t.box, [c, g] = canvas(box, box, K);
  g.drawImage(t, b[0] / 4, b[1] / 4, (b[2] - b[0]) / 4, (b[3] - b[1]) / 4); return url(c, .9);
}
const GINGER = { hi: [255, 226, 178], mid: [255, 176, 96], lo: [190, 88, 34], deep: [100, 40, 16] };
function art() {
  AL.nd = norm(AL.dir);
  return {
    yarn: threadTile(48, 4.4, 8, false), yarnv: threadTile(48, 4.4, 8, true), yarno: threadTile(48, 4.4, 8, false, GINGER),
    ring: ringPic(80, 33, 7, GINGER), yarnc: cornerPic(4.4, 22, 32), ball: ballPic(30, 64, 3, [1.1, .7], { mid: [255, 168, 88], lo: [206, 92, 34], hi: [255, 220, 164], deep: [120, 46, 16] }), mini: ballPic(8.4, 20, 4, [-.7, 1.5], { mid: [255, 226, 186], lo: [214, 146, 96], hi: [255, 250, 238], deep: [120, 66, 36] }),
    wood: woodPic(440, 956, 1.5), knit: knitTile([92, 66, 46], .52), knitt: knitTile([70, 128, 120], .9),
  };
}
