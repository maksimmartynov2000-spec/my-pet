// для крупного значка шерсть тоньше и гуще, чем в заставке; форма пальцев — круглее
const FF = .40;
FUR.base = [232, 124, 44]; FUR.light = [255, 190, 116]; FUR.dark = [164, 66, 18];
function furPart(L, part, K, r, step) {
  const [x0, y0, x1, y1] = part.box, [c, x] = canvas(x1 - x0, y1 - y0, K); x.translate(-x0, -y0); if (part.under) part.under(x); step *= FF;
  const roots = []; for (let y = y0; y < y1; y += step) for (let X = x0; X < x1; X += step) { const px = X + (r() - .5) * step * 1.6, py = y + (r() - .5) * step * 1.6, s = part.at(px, py); if (s) roots.push([px, py, s, (part.ord ? part.ord(px, py) : py) + (r() - .5) * 11]); }
  for (let i = 0; i < roots.length; i += 3) { const [px, py, s] = roots[i], l = shade(L, s.c, s.nx, s.ny, s.nz, s.q * .74); x.fillStyle = rgb(l); x.beginPath(); x.arc(px, py, step * 2, 0, TAU); x.fill(); }
  roots.sort((a, b) => a[3] - b[3]);
  for (const [px, py, s] of roots) {
    const cl = noise(px * .13 + 30, py * .05 + 8), wob = (noise(px * .06 + 60, py * .035) - .5) * .8 + (r() - .5) * .22, e = 1 - s.nz, spl = s.sp == null ? .25 + e * .55 : s.sp;
    let dx = s.fx + s.nx * spl, dy = s.fy + s.ny * spl * .6; const cw = Math.cos(wob), sw = Math.sin(wob); [dx, dy] = [dx * cw - dy * sw, dx * sw + dy * cw]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const v = (.86 + cl * .24 + (r() - .5) * .16) * s.q, lift = r(), col = shade(L, lift > .9 ? mix(s.c, FUR.cream, .30) : s.c, s.nx + (cl - .5) * .30, s.ny, s.nz, v);
    hair(x, px, py, dx, dy, s.len * (.62 + r() * .45), (.62 + r() * .5) * FF * 1.15, (r() - .5) * .2, rgb(col));
  }
  if (part.over) part.over(x, r); c.style.left = x0 + 'px'; c.style.top = y0 + 'px'; return c;
}
YARN.mid = [255, 226, 186]; YARN.lo = [214, 146, 96]; YARN.hi = [255, 248, 234]; YARN.deep = [120, 66, 36];
const V = {
  wood: { bg: 'wood', ball: [250, 196, 164], paw: { x: 292, y: 304, a: -.16, h: -.06 }, P: 2.05, tw: 26, thread: [[250, 196], [440, 70], [560, 10]], roll: [1.1, .7] },
  teal: { bg: 'teal', ball: [226, 204, 166], paw: { x: 300, y: 296, a: -.42, h: -.12 }, P: 2.05, tw: 26, thread: [[226, 204], [80, 60], [-40, 60]], roll: [-.7, 1.5] },
  cream: { bg: 'cream', ball: [256, 188, 160], paw: { x: 256, y: 306, a: 0, h: 0 }, P: 2.1, tw: 24, thread: [[330, 260], [430, 372], [486, 400], [560, 372]], roll: [.6, -1.2] },
};
const LT = { dir: [-.45, -.62, .66], key: [1.12, .95, .78], fill: [.46, .38, .36], rim: [1.0, .86, .66], rimDir: [-.6, -.8], sh: [9, 15], shA: .5, shB: 8, shC: [40, 16, 8], amb: [.62, .56, .52], win: [.5, .4, .28] };
function stripe(x, y, amp) { const w = noise(x * .035 + 3, y * .02 + 1) * 26, b = Math.sin((y + w + x * x * .0050 + 6) / 52 * TAU); return ss(.25, .80, b) * Math.min(1, amp * 1.35); }
function icon(name) {
  const C = V[name], W = 512, K = 2, L = Object.assign({}, LT, C.light || {}); L.nd = norm(L.dir);
  const cv = document.createElement('canvas'); cv.width = cv.height = W * K; const G = makeGL(cv), { gl } = G;
  // фон
  const [bg, x] = canvas(W, W, K);
  if (C.bg === 'cream') { const g = x.createRadialGradient(170, 90, 20, 256, 256, 420); g.addColorStop(0, '#FFF3DC'); g.addColorStop(.55, '#FBD9A6'); g.addColorStop(1, '#EFB06C'); x.fillStyle = g; x.fillRect(0, 0, W, W); }
  else {
    const w = W * K, im = x.createImageData(w, w), D = im.data, r = rng(3), wood = C.bg === 'wood';
    for (let j = 0, o = 0; j < w; j++) for (let i = 0; i < w; i++, o += 4) {
      const X = i / K, Y = j / K, l = 1.12 - .62 * ss(40, 620, Math.hypot(X - 150, Y - 90)); let R, Q, B;
      if (wood) {
        const A = 1.30, ca = Math.cos(A), sa = Math.sin(A), u = X * ca + Y * sa + 4000, v = -X * sa + Y * ca + 4000, pw = 150, pi = Math.floor(v / pw), fv = v / pw - pi, id = NT[(pi * 131) & 65535];
        const gy = fv * 5 + id * 60, warp = noise(u * .008, gy * .5) * 3, fine = noise(u * .02 + id * 40, v * .6), ring = Math.sin((gy + warp) * 5.2 + fine * 1.4) * .5 + .5, gap = Math.min(fv, 1 - fv) * pw;
        const t = (.80 + id * .26 + ring * .13 + (fine - .5) * .22) * (.30 + .70 * ss(.6, 5, gap)) * l; R = 150 * t; Q = 92 * t; B = 54 * t;
      } else { // крупная вязка
        const cw = 64, ch = 52, px = X + 6, py = Y + 10, ci = Math.floor(px / cw), f = px / cw - ci - .5, s = Math.abs(f), yy = py + s * 64, ri = Math.floor(yy / ch), g = yy / ch - ri - .5, lx = (s - .25) / .25;
        const hh = Math.sqrt(Math.max(0, 1 - lx * lx) * Math.max(0, 1 - g * g * 3)), dn = f < 0 ? 1 : -1, str = Math.sin((g * 2.2 + lx * dn * 1.1) * 7) * .07 + (noise(px * .3, yy * .3) - .5) * .2;
        const lit = clamp(.66 + ((f < 0 ? -1 : 1) * lx * .6 * L.dir[0] + g * 1.3 * L.dir[1]) * .5, .3, 1.3), t = (.40 + .78 * hh) * lit * (1 + str) * 1.3 * l; R = 62 * t; Q = 138 * t; B = 130 * t;
      }
      const d = (r() - .5) * 4; D[o] = R + d; D[o + 1] = Q + d; D[o + 2] = B + d; D[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
  }
  const floor = G.tex(bg);
  G.cam = [0, 0, 1, 0]; G.res = [W, W]; gl.viewport(0, 0, cv.width, cv.height); G.sprite2(floor, [0, 0, W, W]);
  // нитка
  const path = spline(C.thread, 1), th = drawThread(L, path, C.tw || 24, 40, K, () => .5), sh = threadShade(L, path, 26, K, [6, 10]);
  for (const c of [sh, th]) { const box = c.box; G.sprite2(G.tex(c), box); }
  // клубок
  const [bx, by, R] = C.ball, blob = (X, Y, q, b, a) => G.disc2(X, Y, q, q, L.shC, a, b / q);
  blob(bx + 16, by + 30, R * .98, 60, .55); blob(bx + 3, by + 8, R, 20, .4);
  let wound; for (const f of windBall(t => { wound = G.tex(t, BN + 2, BN + 2); })) f();
  const lt = new Uint8Array(1024); for (let i = 0; i < 256; i++) { const c = yarnTone(L, i / 127.5 - 1); for (let z = 0; z < 3; z++) lt[i * 4 + z] = clamp(c[z], 0, 255); lt[i * 4 + 3] = 255; } const lut = G.tex(lt, 256, 1);
  const M = M3(rollM(C.roll ? C.roll[0] : 1.1, C.roll ? C.roll[1] : .7), rollM(.4, .6)), us = G.use(G.ball);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lut); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, wound); gl.uniform1i(us.t, 0); gl.uniform1i(us.lut, 1);
  gl.uniformMatrix3fv(us.M, false, [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]]); gl.uniform3fv(us.L, L.nd); gl.uniform3fv(us.rim, L.rim); const rl = Math.hypot(...L.rimDir); gl.uniform2f(us.rd, L.rimDir[0] / rl, L.rimDir[1] / rl); gl.uniform1f(us.px, R * K);
  G.quad(bx - R * 1.01, by - R * 1.01, bx + R * 1.01, by + R * 1.01, -1.01, -1.01, 1.01, 1.01);
  // лапа
  let paw; const pj = buildPaw(L, C.P * K, 0, q => { paw = makePaw(G, q, 0); }); pj.forEach(f => f());
  const S = { P: C.P, U: 1, H: 900 }, o = Object.assign({ t: 0, z: .1, pr: .7, cl: 0, fx: 0, fy: 0, tn: 0, sps: [.55, .35, .35, .55], cus: [.35, .22, .22, .35], toe: [0, 0, 0, 0] }, C.paw, C.pose);
  paw.pose(S, o); paw.load();
  const Z = G.target(256, 256); gl.bindFramebuffer(gl.FRAMEBUFFER, Z.f); gl.viewport(0, 0, 256, 256); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); G.cam = [64, 64, .25, 0]; G.res = [256, 256]; paw.draw(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); G.cam = [0, 0, 1, 0]; G.res = [W, W];
  const shade = (dx, dy, soft, a, disc) => { const u = G.use(G.shadow); gl.bindTexture(gl.TEXTURE_2D, Z.t); gl.uniform4f(u.c, L.shC[0] / 255, L.shC[1] / 255, L.shC[2] / 255, a); gl.uniform2f(u.r, soft / 1024, soft / 1024); gl.uniform3f(u.disc, disc ? bx : 0, disc ? by : 0, disc ? R : 0); G.quad(-256 + dx, -256 + dy, 768 + dx, 768 + dy, 0, 1, 1, 0); };
  shade(20, 34, 46, .55); shade(8, -10, 34, .55, 1); shade(2, -5, 12, .45, 1);
  paw.draw();
  return cv.toDataURL('image/png');
}
