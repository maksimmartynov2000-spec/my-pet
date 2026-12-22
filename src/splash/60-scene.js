// ————— Сцена: раскладка, расчёт движения, анимации —————
const END = 10, REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (cls, p) => { const d = document.createElement('div'); d.className = cls; if (p) p.append(d); return d; };
const EZ = { l: t => t, o: t => 1 - Math.pow(1 - t, 3), i: t => t * t * t, s: t => t * t * (3 - 2 * t), b: t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2), q: t => t * t, u: t => 1 - (1 - t) * (1 - t) };
function track(keys) { // [t, значение | f(t), плавность подхода]
  return t => { let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++; const v = k => typeof k[1] === 'function' ? k[1](t) : k[1], a = keys[i], b = keys[i + 1]; if (!b || t <= a[0]) return v(a); return lerp(v(a), v(b), EZ[b[2] || 's']((t - a[0]) / (b[0] - a[0]))); };
}
function smooth(A, sig) { // гауссово сглаживание ряда (sig — в отсчётах)
  const R = Math.ceil(sig * 3), g = []; let q = 0; for (let i = -R; i <= R; i++) { const v = Math.exp(-i * i / (2 * sig * sig)); g.push(v); q += v; }
  return A.map((_, i) => { let v = 0; for (let j = -R; j <= R; j++) v += A[clamp(i + j, 0, A.length - 1)] * g[j + R]; return v / q; });
}
function layout() { // с экрана «Домой» iPhone может сперва назвать высоту без полосы сверху — берём сразу весь экран, чтобы не рисовать дважды
  const W = innerWidth, sw = screen.width, sh = screen.height, full = navigator.standalone && W === sw && innerHeight > sh * .85 && innerHeight < sh, H = full ? sh : innerHeight, wide = W > H * .85, low = wide && H < 500; // low — телефон боком
  const U = Math.min(W / 393, H / (wide ? 720 : 780), 1.62), cx = W / 2, S = { W, H, U, cx, cy: H / 2, wide };
  S.wordW = Math.min(W * .885, 600 * (wide ? 1 : 1.12), H * (low ? .78 : .92)); S.ws = S.wordW / 506; S.vs = S.ws * 1.15;
  S.wordY = Math.round(H * (low ? .30 : wide ? .335 : .325)); S.wx = cx - S.wordW / 2;
  S.plaidY = H - 118 * U; S.plaidK = -.10; S.w = 9.4 * S.ws;
  S.R0 = 76 * S.ws; S.R1 = 60 * S.ws; S.P = 1.16 * U;
  S.capY = S.wordY + Math.max(22, 30 * U);
  S.rest = [cx - 66 * U, H - (low ? 212 : 258) * U];
  return S;
}
// Движение считается по физике, а не рисуется ключами:
//  • клубок катится по прямой и равномерно замедляется от трения; поворот — ровно путь / радиус; за краем экрана отскакивает и возвращается;
//  • лапа — перекрывающиеся движения «с наименьшим рывком» (так тянутся живые руки и лапы), кисть, каждый палец и шерсть — свои пружины;
//  • под лапой клубок зажат между ней и полом, поэтому проходит ровно половину её пути.
const mj = u => { u = clamp(u, 0, 1); return u * u * u * (10 - 15 * u + 6 * u * u); };
const moves = (v0, L) => t => { let v = v0, p = v0; for (const [t0, d, to] of L) { v += (to - p) * mj((t - t0) / d); p = to; } return v; };
const TB = 3.02, TC = 4.30, TREL = 6.62; // лапа накрыла клубок; отпустила
function motion(S) {
  const { U, cx, H, W, ws, vs, wordY, wx, rest } = S, dt = 1 / 60, N = Math.round(END / dt) + 1, T = [...Array(N)].map((_, i) => i * dt), R0 = S.R0, R1 = S.R1;
  const word = spline(WORD, 1 / ws).map(q => [wx + (q[0] - .10 * q[1] - 6) * ws, wordY + q[1] * vs]), b0 = word[0], e = word[word.length - 1];
  const Y1 = wordY - 52 * vs, XL = -R0 - 14, XR = W + R0 + 14, Y2 = rest[1] - Math.min(190 * U, (rest[1] - wordY) * .52);
  const lead = spline([[XL, b0[1] + 5 * U], [lerp(XL, b0[0], .5), b0[1] + 9 * U], [b0[0] - 9 * ws, b0[1] + 5 * ws], b0], 1).slice(0, -1);
  const out = spline([e, [lerp(e[0], XR, .4), e[1] + 7 * U], [XR, e[1] + 3 * U]], 1).slice(1);
  const nx = rest[0] - XR, ny = rest[1] - Y2, D2 = Math.hypot(nx, ny), dir = [nx / D2, ny / D2], sag = v => Math.sin(v * Math.PI) * 5 * U + Math.sin(v * 9) * 2.2 * U;
  const back = spline([0, .17, .34, .5, .67, .84, 1].map(v => [lerp(XR, rest[0], v) - dir[1] * sag(v), lerp(Y2, rest[1], v) + dir[0] * sag(v)]), 1);
  const path = lead.concat(word, out, back), n1 = lead.length + word.length + out.length, LT = path.length - 1;
  // первый проход: равнозамедленно, вдвое медленнее к краю; второй — после отскока за экраном
  const Ta = .30, D1 = 2.35, Tb = TB, d2 = TC - Tb, k1 = .52, k2 = .42, run = (u, k) => (u - (1 - k) * u * u / 2) / ((1 + k) / 2);
  const x1 = t => lerp(XL, XR, run(clamp((t - Ta) / D1, 0, 1), k1)), p2 = t => run(clamp((t - Tb) / d2, 0, 1), k2), vc = D2 / d2 * k2 / ((1 + k2) / 2); // vc — скорость в миг поимки
  const slide = t => t < TC ? 0 : vc / 20 * Math.exp(-(t - TC) * 13) * Math.sin((t - TC) * 20); // вместе с лапой чуть проехал и вернулся
  const kx = moves(0, [[5.02, .62, -30 * U], [5.50, .66, 10 * U], [6.04, .56, -16 * U]]), ky = moves(0, [[5.02, .62, -13 * U], [5.50, .66, 7 * U], [6.04, .56, -4 * U]]);
  const rock = t => t < TREL ? 0 : 6 * U * Math.exp(-(t - TREL) * 1.9) * Math.sin((t - TREL) * 5.2);
  const at = t => {
    if (t < Tb) { const x = x1(t), a = (x - XL) / R0; return t > Ta + D1 ? [XR, lerp(Y1, Y2, (t - Ta - D1) / (Tb - Ta - D1))] : [x + 1.7 * U * Math.sin(a * 1.0 + .6), Y1 + 1.3 * U * Math.sin(a * .53 + 2)]; } // намотка неровная — чуть переваливается
    const q = p2(t) * D2 + slide(t), a = q / R1, w = (1 - ss(TC - .2, TC, t)) * U, h = Math.min(t, TREL);
    return [XR + dir[0] * q + .5 * kx(h) + rock(t) + w * 1.4 * Math.sin(a), Y2 + dir[1] * q + .5 * ky(h) + rock(t) * .35 + w * Math.sin(a * .6)];
  };
  const bx = T.map(t => at(t)[0]), by = T.map(t => at(t)[1]);
  // когда клубок прошёл над точкой нитки
  const tm = new Float32Array(LT + 1); let mx = -1e9, k = 0;
  for (let i = 0; i < n1; i++) { mx = Math.max(mx, path[i][0]); while (k < N - 1 && T[k] < Ta + D1 && x1(T[k]) < mx) k++; tm[i] = T[k]; }
  k = Math.floor(Tb / dt); for (let i = n1; i <= LT; i++) { const v = (path[i][0] - XR) * dir[0] + (path[i][1] - Y2) * dir[1]; while (k < N - 1 && T[k] < TC && p2(T[k]) * D2 < v) k++; tm[i] = T[k]; }
  k = 0; const R = T.map(t => { while (k < LT && tm[k] <= t) k++; return Math.sqrt(lerp(R0 * R0, R1 * R1, k / LT)); });
  return { T, N, dt, path, n1, XL, XR, Y2, D2, R, bx, by, kx, ky, slide, dir };
}
// Пружина: значение догоняет цель, чуть перелетает и успокаивается — так двигается всё мягкое (кисть, пальцы, шерсть)
function spring(T, f, w, z, lag = 0) { const n = 4, h = 1 / 60 / n, out = []; let q = f(0), v = 0; for (const t of T) { const g = f(Math.max(0, t - lag)); for (let j = 0; j < n; j++) { v += (-w * w * (q - g) - 2 * z * w * v) * h; q += v * h; } out.push(q); } return out; }
const bump = (t, t0, d) => { const u = (t - t0) / d; return u <= 0 || u >= 1 ? 0 : Math.pow(Math.sin(u * Math.PI), 2); };
const LAG = [.05, 0, .025, .08]; // пальцы никогда не двигаются разом
function finish(S, res, T, base, tense) { // общее для обеих лап: кисть на пружине, шерсть отстаёт от движения
  const { U } = S, N = T.length, D = (q, i) => (q[Math.min(N - 1, i + 1)] - q[Math.max(0, i - 1)]) * 30, vx = i => D(res.x, i), vy = i => D(res.y, i), at = t => Math.min(N - 1, Math.round(t * 60));
  const push = T.map((_, i) => { const a = res.a[i], ax = (vx(Math.min(N - 1, i + 1)) - vx(Math.max(0, i - 1))) * 30 / U, ay = (vy(Math.min(N - 1, i + 1)) - vy(Math.max(0, i - 1))) * 30 / U; return clamp(ax * Math.cos(a) + ay * Math.sin(a), -7000, 7000) * .00003; });
  res.h = spring(T, t => { const i = at(t); return base(t) - res.a[i] * .25 - push[i]; }, 16, .55);
  const soft = v => 6 * U * Math.tanh(v / (900 * U));
  res.fx = spring(T, t => -soft(vx(at(t))), 26, .38); res.fy = spring(T, t => -soft(vy(at(t))), 26, .38);
  res.tn = T.map(tense || (() => 0));
}
function pawMotion(S, m) { // тыльная сторона: выглянула, следит за клубком, потянулась и передумала, подобралась, прыг — и мнёт
  const { U, cx, H, rest } = S, { T, bx, by } = m, X = o => cx + o * U, Y = o => H - o * U, res = {}, cy = 30, at = t => clamp(Math.round(t * 60), 0, T.length - 1);
  const x = moves(X(96), [[.50, .70, X(80)], [1.30, .80, X(87)], [1.98, .38, X(102)], [2.46, .55, X(90)], [3.20, .30, X(95)], [3.46, .15, X(89)], [3.60, .16, X(98)], [3.75, .15, X(91)], [TC - .33, .33, rest[0] + 9 * U], [TREL + .03, .85, X(38)]]);
  const y = moves(Y(-70), [[.42, .70, Y(92)], [1.02, .45, Y(82)], [1.40, .70, Y(100)], [1.96, .42, Y(132)], [2.44, .60, Y(98)], [3.16, .40, Y(84)], [3.84, .14, Y(78)], [TC - .33, .335, rest[1] + cy * U], [TREL + .08, .92, Y(-110)]]);
  const f = t => t < TC ? 0 : t < TREL ? 1 : 1 - mj((t - TREL) / .5), hold = t => Math.min(t, TREL);
  res.x = T.map(t => x(t) + m.slide(t) * m.dir[0] + m.kx(hold(t)) * f(t)); res.y = T.map(t => y(t) + m.slide(t) * m.dir[1] + m.ky(hold(t)) * f(t));
  // высота: приподнялась, передумала; при броске взлетает и падает с ускорением, дальше лежит на клубке
  const up = moves(.10, [[.42, .4, .32], [.98, .22, .10], [1.96, .3, .62], [2.62, .3, .10], [TC - .34, .20, 1.45]]), lie = moves(.10, [[TC, .22, .24], [TREL - .02, .24, .62], [TREL + .5, .4, .2]]);
  res.z = T.map(t => { const q = clamp((t - (TC - .12)) / .12, 0, 1); return t < TC ? lerp(up(t), .10, q * q) : lie(t); });
  // вес: оперлась, оттолкнулась, шлёпнула, мнёт
  res.pr = spring(T, moves(0, [[.98, .16, .55], [1.3, .4, .15], [1.9, .15, 0], [2.88, .16, .5], [3.2, .3, .8], [TC - .34, .12, 0], [TC - .02, .05, 1.5], [TC + .14, .3, .5], [5.02, .35, 1.0], [5.45, .3, .35], [5.62, .35, .9], [6.0, .25, .4], [6.12, .3, 1.05], [TREL - .14, .3, 0]]), 30, .5);
  res.a = res.x.map((v, i) => Math.atan2(v - (cx + 96 * U), H + 330 * U - res.y[i]) * .95);
  const watch = t => { const i = at(t - .10), on = ss(.7, 1.1, t) * (1 - ss(TC - .36, TC - .24, t)); return on * clamp(Math.atan2(bx[i] - res.x[i], Math.max(60 * U, res.y[i] - by[i])) * .30, -.24, .20); }; // кисть поворачивается за клубком
  finish(S, res, T, t => watch(t) + moves(-.02, [[1.96, .3, .07], [2.44, .4, -.02], [3.44, .16, -.07], [3.59, .16, .08], [3.74, .15, -.05], [TC - .33, .25, .07], [TC, .2, -.02], [5.02, .5, -.12], [5.50, .5, .07], [6.04, .45, -.06], [TREL, .5, .03]])(t));
  // пальцы: у каждого своя задержка и своя пружина
  const sp = moves(.05, [[.95, .2, .30], [1.3, .4, .10], [1.98, .25, .45], [2.5, .4, .08], [3.16, .3, -.08], [TC - .32, .17, 1.05], [TC - .03, .12, .50], [4.72, .3, .35], [5.02, .4, .95], [5.5, .4, .25], [6.04, .4, .75], [TREL - .1, .3, .05]]);
  const cu = moves(.35, [[.75, .35, .0], [1.3, .4, .14], [1.96, .25, -.12], [2.5, .4, .16], [3.14, .3, .55], [TC - .33, .16, -.42], [TC - .03, .11, .75], [TC + .25, .3, .45], [5.02, .42, -.02], [5.42, .42, .72], [6.04, .36, .05], [6.36, .24, .5], [TREL, .3, -.1], [TREL + .35, .4, .4]]);
  const tap = (t, j) => .9 * bump(t, 1.42 + j * .075, .30) + .8 * bump(t, 2.94 + (3 - j) * .05, .24) + (j === 1 ? .9 * bump(t, 4.70, .26) + .5 * bump(t, 4.90, .2) : 0) + (j === 3 ? .7 * bump(t, 4.80, .24) : 0);
  res.sps = LAG.map((l, j) => spring(T, sp, 24 + j * 1.5, .5, l)); res.cus = LAG.map((l, j) => spring(T, cu, 27 - j, .46, l));
  res.toe = LAG.map((l, j) => T.map(t => tap(t, j)));
  res.cl = spring(T, moves(0, [[3.24, .2, .35], [3.5, .2, .1], [TC - .24, .12, 1.1], [TC + .10, .3, .1], [5.06, .35, .7], [5.5, .3, .1], [6.06, .3, .6], [6.5, .2, 0]]), 34, .6);
  return res;
}
function palmMotion(S, m) { // кошка перевернулась: расслабленная лапка поднимается, сладко тянется до дрожи и обмякает
  const { U, cx, H } = S, { T } = m, X = o => cx + o * U, Y = o => H + o * U, res = {};
  res.x = T.map(moves(X(140), [[6.98, 1.05, X(88)], [8.02, .62, X(91)], [8.86, .9, X(86)]])); res.y = T.map(moves(Y(110), [[6.94, 1.10, Y(-172)], [7.98, .66, Y(-224)], [8.80, .95, Y(-186)]]));
  res.a = res.x.map((v, i) => Math.atan2(v - (cx + 186 * U), H + 250 * U - res.y[i]));
  const shake = t => bump(t, 8.30, .62) * Math.sin(t * TAU * 10.5); // дрожь на пике потягивания
  finish(S, res, T, t => moves(.34, [[7.15, .95, .08], [8.02, .55, -.10], [8.84, .8, .10], [9.5, .4, .06]])(t) + shake(t) * .010, t => shake(t));
  const sp = moves(.0, [[7.7, .4, .18], [8.02, .5, 1.2], [8.78, .6, .16]]), cu = moves(.95, [[7.35, .7, .42], [8.0, .5, -.45], [8.80, .6, .34], [9.38, .22, .62], [9.62, .35, .26]]);
  res.sps = LAG.map((l, j) => spring(T, t => sp(t) + shake(t + j * .02) * .05, 20, .55, l * 1.3)); res.cus = LAG.map((l, j) => spring(T, cu, 20 - j, .52, l * 1.6));
  res.toe = LAG.map((l, j) => T.map(t => j === 2 ? .7 * bump(t, 9.06, .26) : j === 0 ? .5 * bump(t, 9.2, .24) : 0));
  res.cl = spring(T, moves(0, [[8.08, .4, .95], [8.80, .4, 0], [9.40, .2, .25], [9.62, .3, 0]]), 26, .7);
  res.z = T.map(() => .28); res.pr = T.map(() => 0);
  return res;
}
