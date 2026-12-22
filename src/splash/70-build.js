// Рисуется по частям, чтобы не было тёмной паузы: пол виден сразу; пока он проявляется, дорисовываются нитка, клубок и лапа,
// и только потом сцена начинает движение (born). Лапка подушечками, которая придёт к концу, — пока клубок за краем экрана.
let live = null, info = null, lateT = 0, born = 0, failed = false, spinTo = null, clock = null, zero = null;
const align = () => { if (zero == null && clock) zero = clock.startTime; if (zero != null) for (const a of live) if (a.effect.getTiming().duration === END * 1000) a.startTime = zero; }; // у всех движений — одно общее начало
function build(start) {
  clearTimeout(lateT); const T0 = performance.now(), late = [], sync = REDUCED || start > 2300; if (zero == null && clock) zero = clock.startTime; if (start == null) { born = 0; zero = null; } clock = null; info = null;
  const root = document.getElementById('splash'); if (live) live.forEach(a => a.cancel()); live = []; root.innerHTML = '';
  const S = layout(), mode = pickLight(), L = LIGHTS[mode]; L.nd = norm(L.dir); root.dataset.light = mode;
  const { U, W, H, P, cx } = S, dpr = Math.min(window.devicePixelRatio || 1, 2.4), m = motion(S), pw = pawMotion(S, m), pl = palmMotion(S, m), { T, N } = m, r = rng(4), MS = END * 1000;
  const A = (e, kf, o) => { // при «уменьшении движения» — сразу последний кадр
    o = Object.assign({ duration: MS, fill: 'both', easing: 'linear' }, o);
    if (REDUCED) { if (o.iterations !== Infinity) { const l = kf[kf.length - 1]; for (const k of ['transform', 'opacity']) if (k in l) e.style[k] = l[k]; } return; }
    const a = e.animate(kf, o); if (born) a.currentTime = performance.now() - born; live.push(a); return a;
  };
  const series = (e, f, prop = 'transform', st = 1) => { const kf = []; let last = null, skip = false; for (let i = 0; i < N; i += (T[i] > 5 ? 2 : 1) * st) { const v = f(i); if (v === last && i < N - 3) { skip = true; continue; } if (skip) { kf.push({ [prop]: last, offset: Math.max(0, (T[i] - m.dt) / END) }); skip = false; } kf.push({ [prop]: v, offset: Math.min(1, T[i] / END) }); last = v; } kf[kf.length - 1].offset = 1; return A(e, kf); };
  const f2 = v => v.toFixed(2), cam = el('sp-cam', root), add = (p, ...c) => { p.append(...c); return p; };
  // фон, листва в окне, живой свет
  const [bg] = paintFloor(S, L); cam.append(bg);
  const maskAt = (k, col, al) => { const w = Math.ceil(W * k), h = Math.ceil(H * k), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), wm = winTest(S, L); for (let i = 0; i < w * h; i++) { const M = wm((i % w + .5) / k, ((i / w | 0) + .5) / k); im.data[i * 4] = col[0]; im.data[i * 4 + 1] = col[1]; im.data[i * 4 + 2] = col[2]; im.data[i * 4 + 3] = M * al * 255; } x.putImageData(im, 0, 0); c.className = 'sp-full'; return c; };
  const leaf = softBlob(L, W, H, x => { x.fillStyle = '#000'; const rr = rng(mode === 'day' ? 12 : 31); const ox = cx + L.wo[0] * 393 * U, oy = S.cy + Math.max(-.62, L.wo[1]) * 393 * U; for (let b = 0; b < 5; b++) { let px = ox + (b * 95 - 40) * U + rr() * 40, py = oy + (b % 2 ? 60 : 250) * U, a = -.5 + rr() * 1.1; for (let i = 0; i < 11; i++) { px += Math.cos(a) * 24 * U; py += Math.sin(a) * 24 * U; a += (rr() - .45) * .35; for (const s of [-1, 1]) { x.save(); x.translate(px, py); x.rotate(a + s * (.7 + rr() * .5)); x.beginPath(); x.ellipse(17 * U, 0, (14 + rr() * 8) * U, (5 + rr() * 4) * U, 0, 0, TAU); x.fill(); x.restore(); } } } }, (L.soft + 2) * U, L.leaf);
  { const x = leaf.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in'; const mk = maskAt(.25, [0, 0, 0], 1), b = (L.soft + 2) * U, kk = leaf.width / parseFloat(leaf.style.width); x.imageSmoothingEnabled = true; x.drawImage(mk, 2 * b * kk, 2 * b * kk, W * kk, H * kk); }
  const lw = el('sp-lay', cam); lw.append(leaf); A(lw, [{ transform: 'translate(-3px,-2px) rotate(-.5deg)' }, { transform: 'translate(5px,3px) rotate(.7deg)' }], { duration: 3700, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
  cam.style.transformOrigin = '50% 38%'; cam.style.transform = 'translate(0px,0px) scale(1.0550)';
  A(cam, [{ opacity: 0 }, { opacity: 1 }], { duration: 800, easing: 'cubic-bezier(.3,0,.4,1)' });
  const main = () => {
  // тень нитки, нитка
  const { R, bx, by } = m, off = [L.sh[0] * .24 * S.ws * 1.4, L.sh[1] * .24 * S.ws * 1.4 + 1], n = Math.max(12, Math.round(15 * S.ws / .69));
  const lay = (path, a, X0, Y0, len, pos) => { // нитка открывается краем, который едет точно под серединой клубка
    const h = Math.max(W, H), out = el('sp-lay sp-lane', cam), inn = el('sp-lay', out), q = f2(a * 57.29578); out.style.width = Math.ceil(len) + 'px'; out.style.height = h * 2 + 'px';
    inn.append(threadShade(L, path, S.w, 1.5, off), drawThread(L, path, S.w, n, dpr, r));
    series(out, i => `translate(${f2(X0)}px,${f2(Y0)}px) rotate(${q}deg) translate(${Math.round(pos(i) - len)}px,${-h}px)`);
    series(inn, i => `translate(${-Math.round(pos(i) - len)}px,${h}px) rotate(${-q}deg) translate(${f2(-X0)}px,${f2(-Y0)}px)`);
  };
  const c1 = T.findIndex(t => t >= TB), c2 = T.findIndex(t => t >= TC), dir = m.dir, far = W + S.R0 * 2;
  lay(m.path.slice(0, m.n1), 0, 0, 0, far, i => i < c1 ? Math.min(far, bx[i]) : far);
  lay(m.path.slice(m.n1 - 1), Math.atan2(dir[1], dir[0]), m.XR, m.Y2, Math.ceil(m.D2 + 4), i => i < c1 ? 0 : (bx[Math.min(i, c2)] - m.XR) * dir[0] + (by[Math.min(i, c2)] - m.Y2) * dir[1]);
  // подписи
  const cap = el('sp-cap', cam); cap.style.top = S.capY + 'px'; const fs = clamp(16.5 * U, 16, 25);
  cap.innerHTML = `<div class="sp-sub" style="font-size:${fs}px">Календарь заботы о питомце</div><div class="sp-bar" style="width:${Math.min(210 * U, W * .56) | 0}px;margin-top:${(18 * U) | 0}px"><i></i><div class="sp-run"></div><div class="sp-mini"></div></div><div class="sp-hint" style="font-size:${Math.max(16, fs)}px;margin-top:${(20 * U) | 0}px"><span>Коснитесь, чтобы начать</span></div>`;
  const Q = c => cap.querySelector(c), rise = (e, t) => A(e, [{ opacity: 0, transform: 'translateY(10px)', offset: 0 }, { opacity: 0, transform: 'translateY(10px)', offset: t / END, easing: 'cubic-bezier(.2,.8,.3,1)' }, { opacity: 1, transform: 'none', offset: (t + .55) / END }, { opacity: 1, transform: 'none', offset: 1 }]);
  rise(Q('.sp-sub'), 2.55); rise(Q('.sp-bar'), 2.75); rise(Q('.sp-hint'), 5);
  A(Q('.sp-hint span'), [{ opacity: 1 }, { opacity: .84 }], { duration: 1500, delay: 5700, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', fill: 'none' });
  { // полоса загрузки: крошечный клубок катится и оставляет нитку
    const bw = parseInt(Q('.sp-bar').style.width), run = Q('.sp-run'), mini = Q('.sp-mini'), bwid = clamp(4 * U, 4, 6), mr = clamp(8 * U, 8, 12), tp = []; for (let i = 0; i <= bw; i++) tp.push([i, 10]); const [c, x] = canvas(bw, 20, dpr);
    { const q = drawThread(L, tp, bwid, bw + 1, dpr, r); x.drawImage(q, Math.floor(-bwid * 1.7 - 3), Math.floor(10 - bwid * 1.7 - 3), q.width / dpr, q.height / dpr); } const inn = el('sp-in', run); inn.append(c);
    const pr = [[0, .02], [2.2, .22], [4.6, .5], [5.4, .56], [7.4, .80], [9.7, 1], [10, 1]], kf = (f) => { const g = track(pr.map(p => [...p, 's'])); return [...Array(41)].map((_, i) => ({ transform: f(g(i / 4)), offset: i / 40 })); };
    A(run, kf(p => `translateX(${f2((p - 1) * bw)}px)`)); A(inn, kf(p => `translateX(${f2((1 - p) * bw)}px)`));
    const [b, y] = canvas(mr * 2 + 8, mr * 2 + 8, dpr * 1.2); y.translate(mr + 4, mr + 4); drawBall(L, y, mr, rollM(.5, .8), bwid * .72); mini.style.cssText = `left:${-mr - 4}px;top:${10 - mr - 4 - mr * .3}px;width:${mr * 2 + 8}px;height:${mr * 2 + 8}px`; const mi = el('sp-in', mini); mi.append(b);
    A(mini, kf(p => `translateX(${f2(p * bw)}px)`)); A(mi, kf(p => `rotate(${f2(p * bw / mr * 57.3)}deg)`));
  }
  // клубок
  const bsh = el('sp-lay', cam), ball = el('sp-lay sp-ball', cam), sq = el('sp-lay', ball), yb = makeBall(L, S.R0, Math.min(dpr, 132 / S.R0)); sq.append(yb.el);
  const Ms = [M3(rollM(2.8, 1), rollM(.4, .6))], step = (i, u) => rollM((bx[i + 1] - bx[i]) / R[i] * u, (by[i + 1] - by[i]) / R[i] * u); for (let i = 0; i < N - 1; i++) Ms.push(M3(step(i, 1), Ms[i])); // поворот = путь / радиус
  let seen = -1; const turn = ms => { const t = clamp(ms / 1000 / m.dt, 0, N - 1), i = Math.min(N - 2, Math.floor(t)), M = M3(step(i, t - i), Ms[i]); if (seen >= 0 && Math.abs(bx[i] - W / 2) > W / 2 + S.R0 * 1.3) return; const k = M[0] + M[4] * 3 + M[8] * 7; if (k !== seen) { seen = k; yb.draw(M); } };
  const bs = softBlob(L, S.R0 * 2, S.R0 * 2, x => { x.beginPath(); x.arc(S.R0, S.R0, S.R0 * .97, 0, TAU); x.fill(); }, L.shB * U * 1.4, L.shA), bs2 = softBlob(L, S.R0 * 2, S.R0 * 2, x => { x.beginPath(); x.arc(S.R0, S.R0, S.R0, 0, TAU); x.fill(); }, 5 * U, .5);
  for (const [b, k] of [[bs, 1], [bs2, 0]]) { const w = el('sp-lay', bsh), v = el('sp-lay', w); v.style.transform = `translate(${-S.R0}px,${-S.R0}px)`; v.append(b); series(w, i => `translate(${f2(bx[i] + k * L.sh[0] * .95 * R[i] / 50)}px,${f2(by[i] + (k * L.sh[1] * .95 + 1) * R[i] / 50)}px) scale(${f2(R[i] / S.R0)})`); }
  spinTo = turn; const go = clock = series(ball, i => `translate(${f2(bx[i])}px,${f2(by[i])}px)`);
  turn(REDUCED ? MS : 0); { const me = live, spin = () => { if (live !== me) return; turn(go.currentTime || 0); requestAnimationFrame(spin); }; if (go) requestAnimationFrame(spin); }
  const SQ = T.map(t => .035 * mj((t - TC + .02) / .07) * (1 - mj((t - TREL) / .3)));
  series(sq, i => `scale(${(R[i] / S.R0 * (1 + SQ[i])).toFixed(4)})`);
  // пушинки от ударов
  const puff = (t0, x, y, n, rad) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d = rad * (.7 + r() * .9), [c, q] = canvas(14, 14, dpr); q.translate(7, 7); q.lineCap = 'round'; const y2 = i % 3 === 0; for (let k = 0; k < 5; k++) { const b = r() * TAU, l = 3 + r() * 3; hair(q, 0, 0, Math.cos(b), Math.sin(b), l, .5, .3, rgb(y2 ? yarnTone(L, .6) : shade(L, FUR.light, 0, 0, 1, 1), .8)); } const w = el('sp-lay', cam); w.append(c); const X = k => `translate(${f2(x + Math.cos(a) * d * k - 7)}px,${f2(y + Math.sin(a) * d * k * .8 - 7 + k * k * 8)}px) rotate(${f2(k * 200 * (r() - .5))}deg) scale(${f2(.7 + r() * .7)})`; const o = t => (t0 + t) / END; A(w, [{ opacity: 0, transform: X(.35), offset: 0 }, { opacity: 0, transform: X(.35), offset: o(0) }, { opacity: 1, transform: X(.55), offset: o(.04), easing: 'cubic-bezier(.1,.7,.3,1)' }, { opacity: .85, transform: X(1), offset: o(.6), easing: 'ease-in-out' }, { opacity: 0, transform: X(1.25), offset: o(1.5) }, { opacity: 0, transform: X(1.25), offset: 1 }]); } };
  puff(TC, S.rest[0], S.rest[1], 4, S.R1 * 1.6);
  // пылинки в луче
  for (let i = 0; i < 13; i++) { const d = el('sp-mote', cam), s = (1.4 + r() * 2.4) * Math.sqrt(U), x = W * (.06 + r() * .88), y = H * (.05 + r() * .72), dx = (r() - .4) * 60 * U, dy = -(20 + r() * 60) * U; d.style.cssText = `width:${f2(s)}px;height:${f2(s)}px`; A(d, [{ transform: `translate(${f2(x)}px,${f2(y)}px)`, opacity: 0 }, { transform: `translate(${f2(x + dx * .35)}px,${f2(y + dy * .3)}px)`, opacity: .3 + r() * .35, offset: .3 }, { transform: `translate(${f2(x + dx * .6)}px,${f2(y + dy * .7)}px)`, opacity: .35, offset: .7 }, { transform: `translate(${f2(x + dx)}px,${f2(y + dy)}px)`, opacity: 0 }], { duration: 5200 + r() * 4200, delay: -r() * 6000, iterations: Infinity }); }
  // лапки
  const mkPaw = (palm, mo) => {
    const K = P * dpr, sp = buildPaw(L, K, palm), shw = el('sp-lay', cam), w = el('sp-lay ' + (palm ? 'sp-palm' : 'sp-paw'), cam), idle = el('sp-lay', w), hand = el('sp-lay', idle);
    const si = softBlob(L, 184, 780, x => { x.translate(92, 118); const im = (c) => x.drawImage(c, parseFloat(c.style.left), parseFloat(c.style.top), parseFloat(c.style.width), parseFloat(c.style.height)); im(sp.arm); im(sp.hand); sp.toes.forEach((c, j) => { const t = TOES[j]; x.save(); x.translate(t.x, t.y); x.rotate(t.r / 57.3); x.scale(t.s, t.s); im(c); x.restore(); }); }, 7 + L.shB * .5, L.shA * 1.05); const sv = el('sp-lay', shw); sv.style.transform = 'translate(-92px,-118px)'; sv.append(si);
    const k = i => P * (1 + .075 * mo.z[i]), wrist = i => { const a = mo.a[i], b = a + mo.h[i], s = k(i); return [mo.x[i] + Math.sin(a) * 18 * s - Math.sin(b) * 106 * s, mo.y[i] - Math.cos(a) * 18 * s + Math.cos(b) * 106 * s]; };
    const hid = i => palm ? T[i] < 6.98 : T[i] > 7.7; // за краем экрана не двигаем
    series(w, i => { const p = wrist(i); return `translate(${f2(p[0])}px,${f2(p[1])}px) rotate(${f2(mo.a[i] * 57.3)}deg) scale(${k(i).toFixed(3)})`; });
    series(shw, i => { const p = wrist(i), l = .45 + mo.z[i] * 1.9; return `translate(${f2(p[0] + L.sh[0] * l * P)}px,${f2(p[1] + L.sh[1] * l * P)}px) rotate(${f2((mo.a[i] + mo.h[i] * .5) * 57.3)}deg) scale(${(k(i) * 1.0).toFixed(3)})`; });
    series(shw, i => f2(1 - .33 * mo.z[i]), 'opacity');
    hand.style.transformOrigin = '0 18px'; series(hand, i => `translateY(18px) rotate(${f2(mo.h[i] * 57.3)}deg) translateY(-18px)`); hand.style.transformOrigin = '0 0';
    sp.toes.forEach((c, j) => {
      const t = TOES[j], sd = [-1, -.38, .38, 1][j], g = el('sp-lay', hand), li = el('sp-lay', g), cg = el('sp-lay', li); cg.append(claw(L)); li.append(c);
      series(g, i => { const g2 = Math.max(0, i - [2, 0, 1, 3][j]), q = mo.sp[g2], u = mo.cu[g2], w = mo.toe[j][i]; return `translate(${f2(t.x + sd * q * 4.5)}px,${f2(t.y - q * (4 - Math.abs(sd) * 2) + u * 9 - w * 4)}px) rotate(${f2(t.r + sd * q * 6.5 + w * 2.4)}deg) scale(${(t.s * (1 + u * .03)).toFixed(3)},${(t.s * (1 - u * .16 + w * .07 + q * .03)).toFixed(3)})`; });
      series(cg, i => `translate(${j < 2 ? -1 : 1}px,${f2(-27 - mo.cl[i] * 7)}px) scale(${j < 2 ? -1 : 1},1)`);
      if (palm) A(li, [{ transform: 'none' }, { transform: 'translateY(3px) scale(1.02,.90)' }, { transform: 'none' }], { duration: 2300, delay: 9500 + [0, 130, 260, 390][j], iterations: Infinity, easing: 'ease-in-out', fill: 'none' });
    });
    hand.append(sp.hand); idle.append(sp.arm);
    A(idle, [{ transform: 'none' }, { transform: palm ? 'translate(-1.5px,-5px) rotate(-.9deg)' : 'translateY(-2px) rotate(.4deg)' }], { duration: palm ? 2100 : 1500, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    return w;
  };
  mkPaw(0, pw); late.push(() => mkPaw(1, pl));
  // камера: медленный наезд отпускает, на ударах — толчок; свет разгорается
  series(cam, i => { const t = T[i], z = 1 + .055 * (1 - EZ.s(clamp(t / 4.9, 0, 1))) + .012 * ss(7.2, 10, t); return `translate(0px,0px) scale(${z.toFixed(4)})`; });
  info = { word: [S.wx, S.wordY - 108 * S.vs, S.wx + S.wordW, S.wordY + 4], rest: S.rest, light: mode, ms: Math.round(performance.now() - T0), full: false };
  if (!born) born = performance.now();
  const rest = () => { late.forEach(f => f()); align(); info.full = true; };
  if (start != null) align();
  if (sync) rest(); else lateT = setTimeout(rest, Math.max(0, 2480 - (performance.now() - born)));
  };
  if (sync || start != null) main(); else lateT = setTimeout(() => requestAnimationFrame(() => { lateT = setTimeout(() => { try { main(); } catch (e) { failed = true; } }, 0); }), 0);
}
let rz = 0, wd = innerWidth, ht = innerHeight; // повернули экран или iPhone уточнил высоту — рисуем заново с того же места
const onSize = () => { clearTimeout(rz); rz = setTimeout(() => { if (innerWidth !== wd || innerHeight > ht + 4) { wd = innerWidth; ht = innerHeight; build(born ? performance.now() - born : null); } }, 200); };
function stop() { clearTimeout(lateT); clearTimeout(rz); removeEventListener('resize', onSize); if (live) live.forEach(a => a.cancel()); live = null; for (const c of document.querySelectorAll('#splash canvas')) c.width = c.height = 0; } // iPhone: отдать память сразу
build(); addEventListener('resize', onSize);
return { get info() { return info; }, get born() { return born; }, get failed() { return failed; }, turn(ms) { spinTo(ms); }, // turn — повернуть клубок как в этот миг (для проверок)
  stop, get live() { return live; } };
