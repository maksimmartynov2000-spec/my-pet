// Сборка и показ. Сначала — пол (виден сразу), остальное рисуется маленькими порциями, пока он проявляется; движение начинается (born),
// когда готово ВСЁ, — после этого новой работы нет: на кадр уходит доля миллисекунды расчёта и один проход видеочипа.
let live = [], info = null, born = 0, failed = false, stage = null, raf = 0, jobT = 0, held = false, clockMs = 0;
const cut = (a, t) => { const f = clamp(t * 60, 0, a.length - 1), i = Math.min(a.length - 2, f | 0); return a[i] + (a[i + 1] - a[i]) * (f - i); }; // значение ряда в любой миг
function build(start) {
  cancelAnimationFrame(raf); clearTimeout(jobT); if (stage) stage.drop(); live.forEach(a => a.cancel()); live = []; info = null;
  const T0 = performance.now(), again = start != null, sync = REDUCED || again, root = document.getElementById('splash'); if (!again) born = 0; root.innerHTML = '';
  const S = layout(), mode = pickLight(), L = LIGHTS[mode]; L.nd = norm(L.dir); L.name = mode; root.dataset.light = mode;
  const { U, W, H, P, cx } = S, dpr = Math.min(window.devicePixelRatio || 1, 2.4), out = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(4.2e6 / (W * H)));
  const cv = document.createElement('canvas'), size = k => { cv.width = Math.round(W * k); cv.height = Math.round(H * k); }; cv.className = 'sp-cv'; cv.style.height = H + 'px'; size(out); root.append(cv);
  const G = makeGL(cv), { gl } = G, r = rng(4), J = {}; let gone = false, scale = out;
  cv.addEventListener('webglcontextlost', () => { if (!gone) { failed = true; cancelAnimationFrame(raf); } }); // видеопамять отобрали — сразу приложение
  const A = (e, kf, o) => { // подписи и полоса — обычные анимации страницы
    o = Object.assign({ duration: END * 1000, fill: 'both', easing: 'linear' }, o);
    if (REDUCED) { if (o.iterations !== Infinity) { const l = kf[kf.length - 1]; for (const k of ['transform', 'opacity']) if (k in l) e.style[k] = l[k]; } return; }
    const a = e.animate(kf, o); if (again) a.currentTime = start; else a.pause(); live.push(a);
  };
  const f2 = v => v.toFixed(2);
  let m, pw, pl, Ms, cap;
  // ————— один кадр —————
  const blob = (x, y, R, blur, a) => G.disc2(x, y, R, R, L.shC, a, blur / R);
  const HC = [...Array(33)].map((_, i) => yarnTone(L, i / 32 * 1.5 - .5));
  const drawYarn = t => {
    const i = Math.min(m.N - 2, Math.floor(clamp(t * 60, 0, m.N - 1))), u = clamp(t * 60, 0, m.N - 1) - i, x = cut(m.bx, t), y = cut(m.by, t), R = cut(m.R, t) * (1 + .035 * mj((t - TC + .02) / .07) * (1 - mj((t - TREL) / .3)));
    info.ball = seen([x - R, y - R, x + R, y + R]); if (x < -R * 1.4 || x > W + R * 1.4) return;
    const M = u ? M3(rollM((m.bx[i + 1] - m.bx[i]) / m.R[i] * u, (m.by[i + 1] - m.by[i]) / m.R[i] * u), Ms[i]) : Ms[i], [m0, m1, m2, m3, m4, m5, m6, m7, m8] = M;
    const us = G.use(G.ball); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, J.lut); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, J.wound); gl.uniform1i(us.t, 0); gl.uniform1i(us.lut, 1);
    gl.uniformMatrix3fv(us.M, false, [m0, m3, m6, m1, m4, m7, m2, m5, m8]); gl.uniform3fv(us.L, L.nd); gl.uniform3fv(us.rim, L.rim); const rl = Math.hypot(L.rimDir[0], L.rimDir[1]); gl.uniform2f(us.rd, L.rimDir[0] / rl, L.rimDir[1] / rl); gl.uniform1f(us.px, R * scale);
    const e = 1 + 1.5 / (R * scale); G.quad(x - R * e, y - R * e, x + R * e, y + R * e, -e, -e, e, e);
    ln = 0; for (const h of HAIRS) { // ворсинки по краю
      const p = h.p, z = m6 * p[0] + m7 * p[1] + m8 * p[2]; if (z < -.2 || z > .5) continue; const a = m0 * p[0] + m1 * p[1] + m2 * p[2], b = m3 * p[0] + m4 * p[1] + m5 * p[2];
      const c = HC[Math.round(clamp((a * L.nd[0] + b * L.nd[1]) * .6 + .85, 0, 1.5) / 1.5 * 32)], al = .42 * Math.min(1, (z + .2) * 6, (.5 - z) * 5), q = 1 + h.l * .55, e2 = 1 + h.l, X = x + a * q * R - b * h.b * h.l * .3 * R, Y = y + b * q * R + a * h.b * h.l * .3 * R;
      lineSeg(x + a * .97 * R, y + b * .97 * R, X, Y, .36, .3, c, al, al); lineSeg(X, Y, x + (a * e2 - b * h.b * h.l) * R, y + (b * e2 + a * h.b * h.l) * R, .3, .16, c, al, al * .6);
    } if (ln) G.lines(LB, ln);
  };
  const pose = (Q, t) => { const o = { t }; for (const k of ['x', 'y', 'a', 'h', 'z', 'pr', 'cl', 'fx', 'fy', 'tn']) o[k] = cut(Q[k], t); o.sps = Q.sps.map(a => cut(a, t)); o.cus = Q.cus.map(a => cut(a, t)); o.toe = Q.toe.map(a => cut(a, t)); return o; };
  const seen = b => { const c = camera(info.t); return [b[0] * c[2] + c[0], b[1] * c[2] + c[1], b[2] * c[2] + c[0], b[3] * c[2] + c[1]]; }; // где это на экране
  const camera = t => { const z = 1 + .055 * (1 - EZ.s(clamp(t / 4.9, 0, 1))) + .012 * ss(7.2, 10, t); return [W / 2 * (1 - z), H * .38 * (1 - z), z, 0]; };
  const frame = ms => {
    const t = ms / 1000, ready = !!Ms; if (gl.isContextLost()) return; info.t = t;
    const C = camera(t), paw = ready && (t < 7.8 ? [J.paw, pw] : [J.palm, pl]), on = ready && !(t > 6.98 && t < 7.0); let o, B;
    // какая лапа видна: тыльная ушла за край раньше, чем показалась вторая
    if (ready && t >= 6.98) { paw[0] = cut(pw.y, t) < H + 20 * U ? J.paw : J.palm; paw[1] = paw[0] === J.paw ? pw : pl; }
    if (on) { o = pose(paw[1], t); B = paw[0].pose(S, o); info.paw = seen(B); info.side = paw[0] === J.palm ? 'palm' : 'back'; paw[0].load(); }
    const soft = on ? (7 + L.shB * .5) * U * (.55 + 1.5 * o.z) : 0;
    if (on) { // силуэт лапы — в маленькую картинку, из неё — тень
      const Z = J.sil, m0 = 30 * U, x0 = B[0] - 60 * U, x1 = B[2] + 60 * U, y0 = B[1] - m0, y1 = y0 + (x1 - x0) * Z.h / Z.w; o.box = [x0, y0, x1, y1]; const z = Z.w / (x1 - x0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, Z.f); gl.viewport(0, 0, Z.w, Z.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); G.cam = [-x0 * z, -y0 * z, z, 0]; G.res = [Z.w, Z.h]; paw[0].draw(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, cv.width, cv.height); G.cam = C; G.res = [W, H];
    G.sprite2(J.floor, [0, 0, W, H]);
    if (J.leaf) { const s = Math.sin((t - 1.85) / 7.4 * TAU), a = (.1 + .6 * s) / 57.3; G.sprite2(J.leaf, J.leafBox, 1, [0, 0, 1], [Math.cos(a), Math.sin(a), 1 + 4 * s, .5 + 2.5 * s]); }
    if (!ready) return;
    const bx = cut(m.bx, t), by = cut(m.by, t), R = cut(m.R, t), dir = m.dir, k = R / 50;
    { const d = t < TB ? bx : W * 2, c = [1, 0, d]; for (const q of J.word) G.sprite2(q.t, q.box, 1, c); }
    if (t > TB) { const q = Math.min(t, TC), c = [dir[0], dir[1], cut(m.bx, q) * dir[0] + cut(m.by, q) * dir[1]]; for (const w of J.back) G.sprite2(w.t, w.box, 1, c); }
    if (bx > -R * 2 && bx < W + R * 2) { blob(bx + L.sh[0] * .95 * k, by + L.sh[1] * .95 * k, R * .97, L.shB * U * 2.2, L.shA * 1.05); blob(bx, by + k, R, 7 * U, .42); }
    const shade = (l, a, disc) => { const [x0, y0, x1, y1] = o.box, w = x1 - x0, h = y1 - y0, dx = L.sh[0] * l * P, dy = L.sh[1] * l * P, u = G.use(G.shadow); gl.bindTexture(gl.TEXTURE_2D, J.sil.t); gl.uniform4f(u.c, L.shC[0] / 255, L.shC[1] / 255, L.shC[2] / 255, a); gl.uniform2f(u.r, soft / w * (disc ? .6 : 1), soft / h * (disc ? .6 : 1)); gl.uniform3f(u.disc, disc ? disc[0] : 0, disc ? disc[1] : 0, disc ? disc[2] : 0); const e = soft * 1.1, eu = e / w, ev = e / h; G.quad(x0 + dx - e, y0 + dy - e, x1 + dx + e, y1 + dy, -eu, 1 + ev, 1 + eu, 0); };
    if (on) shade(.45 + o.z * 1.9, L.shA * 1.12 * (1 - .33 * Math.min(1, o.z)));
    drawYarn(t);
    if (on && t > TC - .4 && t < TREL + 1) shade(.25 + o.z * 1.2, L.shA * 1.0 * (1 - .4 * Math.min(1, o.z)), [bx, by, R]);
    for (const f of J.puff) { const u = (t - TC) / f.d; if (u <= 0 || u >= 1) continue; const e = 1 - Math.pow(1 - u, 3), a = Math.min(1, u * 14) * (1 - ss(.45, 1, u)), x = S.rest[0] + Math.cos(f.a) * f.l * (.55 + .75 * e), y = S.rest[1] + Math.sin(f.a) * f.l * .8 * (.55 + .75 * e) + 16 * U * u * u; ln = 0; for (const h of f.h) { const c = Math.cos(h[0] + f.w * e), s = Math.sin(h[0] + f.w * e); lineSeg(x, y, x + c * h[1], y + s * h[1], .7, .2, f.c, a * .8, a * .3); } G.lines(LB, ln); }
    if (on) paw[0].draw();
    for (const d of J.mote) { const u = (t / d.p + d.o) % 1, a = .36 * Math.sin(u * Math.PI) * d.k; G.disc2(d.x + d.dx * u + Math.sin(u * 5 + d.o * 9) * 7 * U, d.y + d.dy * u, d.s, d.s, [255, 227, 180], a, .55); }
  };
  // ————— что рисуется заранее: порциями, чтобы ни одна не держала экран —————
  const spr = c => { const box = c.box; return { box, t: G.tex(c) }; };
  let parts = {};
  const jobs = [
    () => { J.leaf = null; const maskK = .25, w = Math.ceil(W * maskK), h = Math.ceil(H * maskK), mk = document.createElement('canvas'); mk.width = w; mk.height = h; const x = mk.getContext('2d'), im = x.createImageData(w, h), wm = winTest(S, L); for (let i = 0; i < w * h; i++) im.data[i * 4 + 3] = wm((i % w + .5) / maskK, ((i / w | 0) + .5) / maskK) * 255; x.putImageData(im, 0, 0);
      const c = softBlob(L, W, H, x => { x.fillStyle = '#000'; const rr = rng(mode === 'day' ? 12 : 31); const ox = cx + L.wo[0] * 393 * U, oy = S.cy + Math.max(-.62, L.wo[1]) * 393 * U; for (let b = 0; b < 5; b++) { let px = ox + (b * 95 - 40) * U + rr() * 40, py = oy + (b % 2 ? 60 : 250) * U, a = -.5 + rr() * 1.1; for (let i = 0; i < 11; i++) { px += Math.cos(a) * 24 * U; py += Math.sin(a) * 24 * U; a += (rr() - .45) * .35; for (const s of [-1, 1]) { x.save(); x.translate(px, py); x.rotate(a + s * (.7 + rr() * .5)); x.beginPath(); x.ellipse(17 * U, 0, (14 + rr() * 8) * U, (5 + rr() * 4) * U, 0, 0, TAU); x.fill(); x.restore(); } } } }, (L.soft + 2) * U, L.leaf);
      const y = c.getContext('2d'), k = c.width / (c.box[2] - c.box[0]); y.setTransform(1, 0, 0, 1, 0, 0); y.globalCompositeOperation = 'destination-in'; y.drawImage(mk, -c.box[0] * k, -c.box[1] * k, W * k, H * k); J.leafBox = c.box; J.leaf = G.tex(c); },
    () => { m = motion(S); }, () => { pw = pawMotion(S, m); }, () => { pl = palmMotion(S, m); },
    () => { const off = [L.sh[0] * .24 * S.ws * 1.4, L.sh[1] * .24 * S.ws * 1.4 + 1]; parts.off = off; J.word = [spr(threadShade(L, m.path.slice(0, m.n1), S.w, 1.5, off))]; },
    () => { J.word.push(spr(drawThread(L, m.path.slice(0, m.n1), S.w, Math.max(12, Math.round(15 * S.ws / .69)), dpr, r))); },
    () => { const q = m.path.slice(m.n1 - 1); J.back = [spr(threadShade(L, q, S.w, 1.5, parts.off)), spr(drawThread(L, q, S.w, Math.max(12, Math.round(15 * S.ws / .69)), dpr, r))]; },
    ...windBall(t => { J.wound = G.tex(t, BN + 2, BN + 2); }),
    () => { const d = new Uint8Array(256 * 4); for (let i = 0; i < 256; i++) { const c = yarnTone(L, i / 127.5 - 1); for (let z = 0; z < 3; z++) d[i * 4 + z] = clamp(c[z], 0, 255); d[i * 4 + 3] = 255; } J.lut = G.tex(d, 256, 1); J.sil = G.target(96, 224); caps(); },
    ...buildPaw(L, P * dpr, 0, q => { J.paw = makePaw(G, q, 0); }), ...buildPaw(L, P * dpr, 1, q => { J.palm = makePaw(G, q, 1); }),
    () => { // пушинки и пылинки в луче; поворот клубка: путь / радиус
      J.puff = [...Array(5)].map((_, i) => ({ a: r() * TAU, l: S.R1 * (1.1 + r() * .7), d: .55 + r() * .3, w: (r() - .5) * 4, c: i % 3 ? shade(L, FUR.light, 0, 0, 1, 1) : yarnTone(L, .6), h: [...Array(5)].map(() => [r() * TAU, (3 + r() * 3) * Math.sqrt(U)]) }));
      J.mote = [...Array(13)].map(() => ({ s: (.7 + r() * 1.2) * Math.sqrt(U), x: W * (.06 + r() * .88), y: H * (.10 + r() * .72), dx: (r() - .4) * 60 * U, dy: -(20 + r() * 60) * U, p: 5.2 + r() * 4.2, o: r(), k: .7 + r() * .9 }));
      const q = [M3(rollM(2.8, 1), rollM(.4, .6))]; for (let i = 0; i < m.N - 1; i++) q.push(M3(rollM((m.bx[i + 1] - m.bx[i]) / m.R[i], (m.by[i + 1] - m.by[i]) / m.R[i]), q[i])); Ms = q;
    },
    () => { for (const t of [4.35, 9]) { frame(t * 1000); gl.finish(); } if (!again) frame(0); }, // разогрев: видеочип заранее собрал всё, что понадобится
  ];
  const caps = () => {
    cap = el('sp-cap', root); cap.style.top = S.capY + 'px'; const fs = clamp(16.5 * U, 16, 25);
    cap.innerHTML = `<div class="sp-sub" style="font-size:${fs}px">Календарь заботы о питомце</div><div class="sp-bar" style="width:${Math.min(210 * U, W * .56) | 0}px;margin-top:${(18 * U) | 0}px"><i></i><div class="sp-run"></div><div class="sp-mini"></div></div><div class="sp-hint" style="font-size:${Math.max(16, fs)}px;margin-top:${(20 * U) | 0}px"><span>Коснитесь, чтобы начать</span></div>`;
    const Q = c => cap.querySelector(c), rise = (e, t) => A(e, [{ opacity: 0, transform: 'translateY(10px)', offset: 0 }, { opacity: 0, transform: 'translateY(10px)', offset: t / END, easing: 'cubic-bezier(.2,.8,.3,1)' }, { opacity: 1, transform: 'none', offset: (t + .55) / END }, { opacity: 1, transform: 'none', offset: 1 }]);
    rise(Q('.sp-sub'), 2.55); rise(Q('.sp-bar'), 2.75); rise(Q('.sp-hint'), 5);
    // полоса загрузки: крошечный клубок катится и оставляет нитку
    const bw = parseInt(Q('.sp-bar').style.width), run = Q('.sp-run'), mini = Q('.sp-mini'), bwid = clamp(4 * U, 4, 6), mr = clamp(8 * U, 8, 12), tp = []; for (let i = 0; i <= bw; i++) tp.push([i, 10]); const [c, x] = canvas(bw, 20, dpr);
    { const q = drawThread(L, tp, bwid, bw + 1, dpr, r); x.drawImage(q, q.box[0], q.box[1], q.width / dpr, q.height / dpr); } const inn = el('sp-in', run); inn.append(c);
    const pr = [[0, .02], [2.2, .22], [4.6, .5], [5.4, .56], [7.4, .80], [9.7, 1], [10, 1]], kf = (f) => { const g = track(pr.map(p => [...p, 's'])); return [...Array(41)].map((_, i) => ({ transform: f(g(i / 4)), offset: i / 40 })); };
    A(run, kf(p => `translateX(${f2((p - 1) * bw)}px)`)); A(inn, kf(p => `translateX(${f2((1 - p) * bw)}px)`));
    const [b, y] = canvas(mr * 2 + 8, mr * 2 + 8, dpr * 1.2); y.translate(mr + 4, mr + 4); drawBall(L, y, mr, rollM(.5, .8), bwid * .72); mini.style.cssText = `left:${-mr - 4}px;top:${10 - mr - 4 - mr * .3}px;width:${mr * 2 + 8}px;height:${mr * 2 + 8}px`; const mi = el('sp-in', mini); mi.append(b);
    A(mini, kf(p => `translateX(${f2(p * bw)}px)`)); A(mi, kf(p => `rotate(${f2(p * bw / mr * 57.3)}deg)`));
  };
  // ————— часы сцены: заминка телефона не «проглатывает» движение, сцена продолжает с того же места —————
  let last = 0, prev = 16, slow = 0;
  const loop = now => {
    if (gone || held) return; raf = requestAnimationFrame(loop);
    const d = last ? now - last : 16; last = now; clockMs += d > 50 && prev < 40 ? 17 : Math.min(d, 120); prev = d;
    slow = d > 40 && d < 200 ? slow + 1 : Math.max(0, slow - 1); if (slow > 14 && scale > .75) { slow = 0; scale = Math.max(.75, scale * .7); size(scale); } // устройство не успевает — рисуем чуть мельче
    frame(clockMs);
  };
  const go = () => {
    parts = null; Object.assign(info, { ms: Math.round(performance.now() - T0), full: true });
    if (!born) born = performance.now(); if (REDUCED) { frame(END * 1000); return; }
    if (!again) { clockMs = 0; live.forEach(a => a.play()); } else clockMs = start; raf = requestAnimationFrame(loop);
  };
  stage = { frame, drop() { gone = true; const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); cv.width = cv.height = 0; }, W, H: H };
  info = { word: [S.wx, S.wordY - 108 * S.vs, S.wx + S.wordW, S.wordY + 4], rest: S.rest, light: mode, ms: 0, full: false };
  J.floor = G.tex(paintFloor(S, L)[0]); frame(0);
  if (!REDUCED && !again) cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800, easing: 'cubic-bezier(.3,0,.4,1)' });
  if (sync) { jobs.forEach(f => f()); go(); return; }
  const ch = new MessageChannel(); ch.port1.onmessage = () => { if (!gone) next(); }; // без паузы в 4 мс, которую браузер добавляет к setTimeout
  // calm — несколько спокойных кадров: видеочип успевает принять все картинки до начала движения
  let n = 0; const next = () => { try { const a = performance.now(); while (n < jobs.length && performance.now() - a < 7) jobs[n++](); if (n < jobs.length) ch.port2.postMessage(0); else { ch.port1.close(); let k = 3; const calm = () => { if (gone) return; if (k--) { frame(0); raf = requestAnimationFrame(calm); } else go(); }; calm(); } } catch (e) { failed = true; } };
  jobT = setTimeout(() => requestAnimationFrame(() => { jobT = setTimeout(next, 0); }), 0); // сначала — пол на экране
}
let rz = 0; // повернули экран — рисуем заново с того же места
const onSize = () => { clearTimeout(rz); rz = setTimeout(() => { if (stage && (innerWidth !== stage.W || innerHeight > stage.H + 4)) try { build(born ? clockMs : null); } catch (e) { failed = true; } }, 200); };
function stop() { cancelAnimationFrame(raf); clearTimeout(jobT); clearTimeout(rz); removeEventListener('resize', onSize); live.forEach(a => a.cancel()); live = []; if (stage) stage.drop(); stage = null; } // iPhone: отдать память сразу
build(); addEventListener('resize', onSize);
return { get info() { return info; }, get born() { return born; }, get failed() { return failed; }, get ms() { return REDUCED ? performance.now() - born : clockMs; }, stop,
  seek(ms) { held = true; clockMs = ms; live.forEach(a => { a.pause(); a.currentTime = ms; }); stage.frame(ms); } }; // seek — показать сцену в этот миг (для проверок)
