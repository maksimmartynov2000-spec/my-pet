// Заставка при запуске: рыжая лапка, как кошка лапой по стеклу, подходит из глубины экрана, дважды касается
// кружка и оставляет в нём след, потом соскальзывает вниз и выглядывает из-под края.
// 10 секунд (и пока приложение не загрузилось); после загрузки и не раньше 5-й секунды — «Коснитесь, чтобы начать»:
// касание сразу открывает приложение, раньше — ничего не делает. Без касания закрывается сама.
// При «уменьшении движения» — сразу последний кадр. После самообновления (?v=) заставки нет.
// Для проверок: ?splash=0 или window.__noSplash — без заставки.
const Splash = (() => {
  const el = $('#splash');
  const MS = 10000, HINT_MS = 5000, MAX_MS = 20000;
  const PAD = 0.48; // середина пальцев и подушечки — доля ширины лапки от её верха
  let done = false, ready = false, can = false, after = [];
  const t0 = Date.now();
  const off = !el || document.documentElement.classList.contains('nosplash');

  function layout() { // где лапка касается кружка и где потом выглядывает — по настоящим местам на этом экране
    if (done) return;
    const vh = window.innerHeight, mark = $('.sp-mark', el).getBoundingClientRect(), hint = $('.sp-hint', el).getBoundingClientRect();
    const W = Math.round(Math.min(220, Math.max(104, mark.width * 1.15)));
    const tap = mark.top + mark.height / 2 - W * PAD;          // середина лапки — в середине кружка
    const rest = Math.max(vh - W * 0.6, hint.bottom + 16);     // выглядывает снизу и не закрывает подписи
    el.style.setProperty('--W', W + 'px');
    el.style.setProperty('--tap', tap + 'px');
    el.style.setProperty('--rest', rest + 'px');
  }
  function finish() {
    if (done) return;
    done = true;
    window.removeEventListener('resize', layout);
    el.classList.add('out');
    setTimeout(() => el.remove(), REDUCED() ? 0 : 500);
    const list = after; after = [];
    for (const fn of list) { try { fn(); } catch (e) { /* не мешаем запуску */ } }
  }
  function tick() {
    if (done) return;
    const t = Date.now() - t0;
    if (ready && t >= HINT_MS && !can) { can = true; el.classList.add('can'); }
    if ((ready && t >= MS) || t >= MAX_MS) { finish(); return; }
    setTimeout(tick, 100);
  }
  if (off) {
    done = true;
    if (el) el.remove();
  } else {
    layout();
    window.addEventListener('resize', layout);
    el.classList.add(REDUCED() ? 'still' : 'run');
    el.addEventListener('click', () => { if (can) finish(); });
    document.addEventListener('keydown', (e) => { if (!done && can && (e.key === 'Enter' || e.key === ' ')) finish(); });
    tick();
  }
  return {
    get on() { return !done; },
    get can() { return can; },
    ready() { ready = true; },
    after(fn) { if (done) fn(); else after.push(fn); },
    finish,
  };
})();
window.__splash = Splash;
