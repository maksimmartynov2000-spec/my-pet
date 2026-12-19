// Заставка при запуске: рыжая лапка тянется к кружку в календаре и «отмечает» его.
// 10 секунд (и пока приложение не загрузилось); после загрузки и не раньше 5-й секунды — «Коснитесь, чтобы начать»:
// касание сразу открывает приложение, раньше — ничего не делает. Без касания закрывается сама.
// При «уменьшении движения» — сразу последний кадр. После самообновления (?v=) заставки нет.
// Для проверок: ?splash=0 или window.__noSplash — без заставки.
const Splash = (() => {
  const el = $('#splash');
  const MS = 10000, HINT_MS = 5000, MAX_MS = 20000;
  let done = false, ready = false, can = false, after = [];
  const t0 = Date.now();
  const off = !el || document.documentElement.classList.contains('nosplash');

  function layout() { // куда тянется лапка — по настоящему месту кружка на этом экране
    if (done) return;
    const vh = window.innerHeight, mark = $('.sp-mark', el).getBoundingClientRect(), hint = $('.sp-hint', el).getBoundingClientRect();
    const W = Math.round(Math.min(250, Math.max(112, mark.width * 1.32)));
    const H = W * 1400 / 220, top0 = vh - H; // верх лапки, пока она не сдвинута
    const tap = mark.top + mark.height / 2 - W * 0.56;                 // подушечка — в середине кружка
    const rest = Math.max(vh - W * 0.6, hint.bottom + 16);            // выглядывает снизу и не закрывает подписи
    el.style.setProperty('--W', W + 'px');
    el.style.setProperty('--hide', (vh + 12 - top0) + 'px');
    el.style.setProperty('--tap', (tap - top0) + 'px');
    el.style.setProperty('--rest', (rest - top0) + 'px');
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
