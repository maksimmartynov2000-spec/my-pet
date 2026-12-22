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
function layout() {
  const W = innerWidth, H = innerHeight, wide = W > H * .85;
  const U = Math.min(W / 393, H / (wide ? 720 : 780), 1.62), cx = W / 2, S = { W, H, U, cx, cy: H / 2, wide };
  S.wordW = Math.min(W * .885, 600 * (wide ? 1 : 1.12), H * .92); S.ws = S.wordW / 506; S.vs = S.ws * 1.15;
  S.wordY = Math.round(H * (wide ? .335 : .325)); S.wx = cx - S.wordW / 2;
  S.plaidY = H - 118 * U; S.plaidK = -.10; S.w = 9.4 * S.ws;
  S.R0 = 69 * S.ws; S.R1 = 53 * S.ws; S.P = 1.16 * U;
  S.capY = S.wordY + Math.max(22, 30 * U);
  S.rest = [cx - 66 * U, H - 258 * U];
  return S;
}
// Движение считается по физике, а не рисуется ключами:
//  • клубок катится по прямой и равномерно замедляется от трения; поворот — ровно путь / радиус; за краем экрана отскакивает и возвращается;
//  • лапа — перекрывающиеся движения «с наименьшим рывком» (так тянутся живые руки и лапы), кисть — пружина, которая запаздывает за рукой;
//  • под лапой клубок зажат между ней и полом, поэтому проходит ровно половину её пути.
const mj = u => { u = clamp(u, 0, 1); return u * u * u * (10 - 15 * u + 6 * u * u); };
const moves = (v0, L) => t => { let v = v0, p = v0; for (const [t0, d, to] of L) { v += (to - p) * mj((t - t0) / d); p = to; } return v; };
const TB = 3.02, TC = 4.30, TREL = 6.62; // лапа накрыла клубок; отпустила
function motion(S) {
  const { U, cx, H, W, ws, vs, wordY, wx, rest } = S, dt = 1 / 60, N = Math.round(END / dt) + 1, T = [...Array(N)].map((_, i) => i * dt), R0 = S.R0, R1 = S.R1;
  const word = spline(WORD, 1 / ws).map(q => [wx + (q[0] - .10 * q[1] - 6) * ws, wordY + q[1] * vs]), b0 = word[0], e = word[word.length - 1];
  const Y1 = wordY - 45 * vs, XL = -R0 - 14, XR = W + R0 + 14, Y2 = rest[1] - Math.min(190 * U, (rest[1] - wordY) * .52);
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
  return { T, N, dt, path, when: i => tm[clamp(Math.round(i), 0, LT)], R, bx, by, kx, ky, slide, dir };
}
function hinge(T, x, y, a, U, base) { // кисть на пружине: рука ушла — кисть догоняет
  const n = 4, h = 1 / 60 / n, w = 17, z = .62, N = T.length, out = []; let q = base(0), v = 0;
  for (let i = 0; i < N; i++) { const i0 = clamp(i, 1, N - 2), ax = (x[i0 + 1] - 2 * x[i0] + x[i0 - 1]) * 3600 / U, ay = (y[i0 + 1] - 2 * y[i0] + y[i0 - 1]) * 3600 / U, c = clamp(ax * Math.cos(a[i]) + ay * Math.sin(a[i]), -9000, 9000), g = base(T[i]) - a[i] * .25;
    for (let j = 0; j < n; j++) { v += (-w * w * (q - g) - 2 * z * w * v - c * .0085) * h; q += v * h; } out.push(q); }
  return out;
}
function pawMotion(S, m) { // тыльная сторона: выглянула, следит, замерла, накрыла клубок, покатала, ушла
  const { U, cx, H, rest } = S, { T } = m, X = o => cx + o * U, Y = o => H - o * U, res = {}, cy = 30;
  const x = moves(X(92), [[.55, .75, X(80)], [1.45, .95, X(90)], [3.16, .30, X(94)], [TC - .33, .34, rest[0] + 9 * U], [TREL + .02, .85, X(38)]]);
  const y = moves(Y(-70), [[.45, .80, Y(84)], [1.35, .90, Y(112)], [2.05, .60, Y(105)], [3.12, .34, Y(88)], [3.62, .36, Y(94)], [TC - .34, .35, rest[1] + cy * U], [TREL + .06, .92, Y(-110)]]);
  const f = t => t < TC ? 0 : t < TREL ? 1 : 1 - mj((t - TREL) / .5);
  res.x = T.map(t => x(t) + m.slide(t) * m.dir[0] + m.kx(Math.min(t, TREL)) * f(t)); res.y = T.map(t => y(t) + m.slide(t) * m.dir[1] + m.ky(Math.min(t, TREL)) * f(t));
  // высота: при броске взлетает и падает с ускорением, дальше лежит
  const up = moves(0, [[TC - .36, .22, 1.25], [TC, .2, 1.25]]);
  res.z = T.map(t => { const fall = clamp((t - (TC - .13)) / .13, 0, 1), rest0 = .10 + .16 * mj((t - TC - .02) / .2) * (t < TREL ? 1 : 0); return t < TC ? Math.max(.10, up(t) * (1 - fall * fall)) : t < TREL ? rest0 : .26 + .3 * mj((t - TREL) / .3) - .4 * mj((t - TREL - .35) / .5); });
  res.a = res.x.map((v, i) => Math.atan2(v - (cx + 96 * U), H + 330 * U - res.y[i]) * .95);
  res.h = hinge(T, res.x, res.y, res.a, U, moves(-.02, [[1.4, .9, .05], [3.1, .4, -.03], [TC - .3, .3, .06], [5.05, .6, -.07], [5.55, .65, .05], [6.1, .5, 0]]));
  // пальцы: следят, поджались, растопырились в броске, обхватили, мнут
  res.sp = T.map(moves(.08, [[3.14, .25, -.05], [3.72, .25, .12], [TC - .30, .22, 1.05], [TC - .02, .16, .45], [5.05, .5, .75], [5.6, .5, .25], [6.1, .45, .5], [TREL, .4, .05]]));
  res.cu = T.map(moves(.05, [[3.12, .25, .42], [3.66, .3, .12], [TC - .30, .2, -.12], [TC - .01, .13, .55], [5.0, .45, .12], [5.55, .5, .55], [6.1, .45, .2], [TREL, .4, .1]]));
  res.cl = T.map(moves(0, [[TC - .24, .14, 1], [TC + .12, .35, 0], [5.1, .4, .45], [5.6, .4, 0]]));
  // ленивое шевеление, пока ждёт: каждый палец в своё время
  const tap = (t, t0, d) => { const u = (t - t0) / d; return u < 0 || u > 1 ? 0 : Math.pow(Math.sin(u * Math.PI), 2); };
  res.toe = [0, 1, 2, 3].map(j => T.map(t => .55 * tap(t, 1.50 + j * .07, .34) + .4 * tap(t, 2.18 + (3 - j) * .06, .3) + .5 * tap(t, 3.66 + j * .045, .26)));
  return res;
}
function palmMotion(S, m) { // кошка перевернулась: лапка подушечками к нам лениво вытягивается и расслабляется
  const { U, cx, H } = S, { T } = m, X = o => cx + o * U, Y = o => H + o * U, res = {};
  res.x = T.map(moves(X(150), [[7.35, 1.25, X(98)], [8.55, .75, X(104)], [9.25, 1.0, X(100)]])); res.y = T.map(moves(Y(100), [[7.30, 1.30, Y(-186)], [8.50, .75, Y(-226)], [9.20, 1.05, Y(-196)]]));
  res.a = res.x.map((v, i) => Math.atan2(v - (cx + 186 * U), H + 250 * U - res.y[i]));
  res.h = hinge(T, res.x, res.y, res.a, U, moves(.22, [[7.6, .95, .05], [8.5, .7, -.06], [9.2, .9, .06]]));
  res.sp = T.map(moves(0, [[8.45, .6, 1.35], [9.15, .9, .22]])); res.cu = T.map(moves(.45, [[8.0, .6, .30], [8.42, .6, -.28], [9.12, .9, .14]])); res.cl = T.map(moves(0, [[8.5, .4, .8], [9.1, .5, 0]]));
  res.z = T.map(() => .28); res.toe = [0, 1, 2, 3].map(() => T.map(() => 0));
  return res;
}
