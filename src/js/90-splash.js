// Заставка при запуске: клубок вкатывается, катится по полу и оставляет за собой слово «Buskoved», возвращается —
// и рыжая лапка накрывает его. Здесь — только время и касание, сама сцена — в src/splash/ (рисуется до этого скрипта).
// 10 секунд (и пока приложение не загрузилось); после загрузки и не раньше 5-й секунды — «Коснитесь, чтобы начать»:
// касание сразу открывает приложение, раньше — ничего не делает. Без касания закрывается сама.
// При «уменьшении движения» — сразу последний кадр. После самообновления (?v=) заставки нет.
// Для проверок: ?splash=0 или window.__noSplash — без заставки.
const Splash = (() => {
  const el = $('#splash'), scene = window.SplashScene;
  const MS = 10000, HINT_MS = 5000, MAX_MS = 20000;
  let done = false, ready = false, can = false, ending = false, after = [];
  const t0 = Date.now();
  const off = !el || document.documentElement.classList.contains('nosplash');

  function finish() {
    if (done) return;
    done = true;
    const list = after; after = []; ending = true;
    let hold = false; // включается новая версия — последний кадр остаётся на экране, пока она открывается
    for (const fn of list) { try { if (fn() === true) hold = true; } catch (e) { /* не мешаем запуску */ } }
    ending = false;
    const out = () => { // сначала отложенная работа, потом — плавное исчезание
      el.classList.add('out');
      setTimeout(() => { if (scene) scene.stop(); el.remove(); }, REDUCED() ? 0 : 500);
    };
    if (hold) setTimeout(out, 5000); else out();
  }
  function tick() {
    if (done) return;
    if (scene && scene.failed) { finish(); return; } // не нарисовалась — сразу приложение
    const all = Date.now() - t0, t = !scene ? all : scene.born ? scene.ms : 0; // время — по часам самой сцены
    if (ready && t >= HINT_MS && !can) { can = true; el.classList.add('can'); }
    if ((ready && t >= MS) || all >= MAX_MS) { finish(); return; }
    setTimeout(tick, 100);
  }
  if (off) {
    done = true;
    if (el) el.remove();
  } else {
    if (REDUCED()) el.classList.add('still');
    el.addEventListener('click', () => { if (can) finish(); });
    document.addEventListener('keydown', (e) => { if (!done && can && (e.key === 'Enter' || e.key === ' ')) finish(); });
    tick();
  }
  return {
    get on() { return !done; },
    get can() { return can; },
    get ending() { return ending; },
    ready() { ready = true; },
    after(fn) { if (done) fn(); else after.push(fn); },
    finish,
  };
})();
window.__splash = Splash;
