// Запуск: первый экран, обмен с сервером, служебный файл (офлайн и уведомления), тихое самообновление.
const updGet = () => { try { return JSON.parse(sessionStorage.getItem('bkv:upd') || 'null'); } catch (e) { return null; } };
const updPut = (v) => { try { if (v) sessionStorage.setItem('bkv:upd', JSON.stringify(v)); else sessionStorage.removeItem('bkv:upd'); } catch (e) { /* нет хранилища */ } };
const BUILD = (document.querySelector('meta[name="app-build"]') || {}).content || '';
// включилась новая версия — открываемся на том же месте, где человек был
const UPDATED = (() => { const u = updGet(); return u && u.to === BUILD ? u : null; })();
if (UPDATED && UPDATED.view) Object.assign(VIEW, UPDATED.view);
// обновилась в фоне, а сутки уже другие — открываем сегодняшний день (у версии 16 вместо дня — только время обновления)
if (UPDATED && VIEW.tday && (UPDATED.day || Core.localDate(new Date(UPDATED.at || 0))) !== todayStr()) { VIEW.tday = ''; if (TAB === 'today') UPDATED.y = 0; }
render();
if (UPDATED) { document.documentElement.classList.add('arrive'); if (TAB !== 'cal') window.scrollTo(0, UPDATED.y || 0); }
setBadge();
Splash.ready();

// ---------- обмен с сервером и смена дня ----------
// С прошлого раза наступили другие сутки — «Сегодня» открывается на сегодняшнем дне (решение от 24.12.2026); в те же сутки
// просмотренный день остаётся. Открыто окно, набирают текст или листают — ждём, когда человек закончит.
// Сутки — по часам телефона (todayStr), как и весь экран. SEEN — какой день был, когда приложением пользовались.
let SEEN = todayStr(), AWAY = document.visibilityState === 'hidden', newDay = false, newDayT = 0;
function leave() { if (!AWAY) { AWAY = true; SEEN = todayStr(); } }
function openToday() {
  clearTimeout(newDayT);
  if (!newDay) return;
  if (isBusy() || touching()) { newDayT = setTimeout(openToday, 350); return; }
  newDay = false;
  const other = !!VIEW.tday;
  VIEW.tday = '';
  if (other && TAB === 'today') window.scrollTo(0, 0);
  render(); setBadge();
}
function wake() {
  if (AWAY) { AWAY = false; if (started() && todayStr() !== SEEN) newDay = true; }
  SEEN = todayStr();
  if (newDay) { openToday(); Sync.run(); return; }
  if (started() && todayStr() !== DRAWN) { if (!SHEETS.length) afterSwipe(render); setBadge(); } // открыто окно — перерисует closeSheet
  Sync.run();
}
setTimeout(() => { Sync.run(); Push.refresh(); }, 400);
setInterval(() => { if (document.visibilityState === 'visible') wake(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); else leave(); });
window.addEventListener('pagehide', leave);
window.addEventListener('online', () => Sync.run());
window.addEventListener('pageshow', (e) => { if (e.persisted) wake(); });

if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.__noSw) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// ---------- самообновление (решение от 22.12.2026: само и незаметно, без плашек) ----------
// В начале index.html лежит метка сборки <meta name="app-build">, её ставит tools/stamp.py.
// При открытии, при возврате в приложение и раз в 10 минут скачиваем начало свежего index.html (несколько КБ)
// и сравниваем метки. Нашлась новая сборка — служебный файл скачивает её целиком в фоне. Включается она, когда не мешает:
// сразу после заставки, когда закрыли окно, свернули приложение или 20 секунд ничего не трогали.
// Открыто окно или курсор в поле — ждём: недописанное не теряется.
const UPD_ON = !!BUILD && BUILD !== 'dev' && /^https?:$/.test(location.protocol);
const UPD_IDLE = 20000;
let updNew = null, updVer = '', updReady = false, updAt = 0, updBusy = false, updGoing = false, touchedAt = Date.now();
for (const ev of ['pointerdown', 'touchmove', 'scroll', 'keydown']) window.addEventListener(ev, () => { touchedAt = Date.now(); }, { passive: true, capture: true });

function isBusy() {
  const a = document.activeElement;
  if (a && (a.matches('input, textarea, select') || a.isContentEditable)) return true;
  try { return !!window.appBusy() || SLIDING; } catch (e) { return false; }
}
// скачать новую сборку заранее; без служебного файла (первый запуск) скачается при переходе
function updLoad(build) {
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (!sw || typeof MessageChannel !== 'function') return Promise.resolve(true);
  return new Promise((resolve) => {
    const ch = new MessageChannel(), tm = setTimeout(() => resolve(false), 60000);
    ch.port1.onmessage = (e) => { clearTimeout(tm); resolve(!!(e.data && e.data.got === build)); };
    sw.postMessage({ get: build }, [ch.port2]);
  });
}
async function updCheck(force) {
  if (!UPD_ON || updBusy || updGoing || (!force && Date.now() - updAt < 60000) || navigator.onLine === false) return null;
  updBusy = true; updAt = Date.now();
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = setTimeout(() => ctl && ctl.abort(), 9000);
  let found = null;
  try {
    // ?upd=время — чтобы не получить старую копию из кэша браузера или GitHub Pages
    const r = await fetch(location.pathname + '?upd=' + Date.now(), { cache: 'no-store', headers: { Range: 'bytes=0-4095' }, signal: ctl ? ctl.signal : undefined });
    let txt = '';
    if (r.body && r.body.getReader && typeof TextDecoder === 'function') {
      const rd = r.body.getReader(), dec = new TextDecoder();
      while (txt.length < 16384) {
        const x = await rd.read();
        if (x.done) break;
        txt += dec.decode(x.value, { stream: true });
        if (/name="app-version" content="[^"]*"/.test(txt)) break;
      }
      try { rd.cancel(); } catch (e) { /* уже закрыт */ }
    } else txt = (await r.text()).slice(0, 16384);
    const m = (r.ok || r.status === 206) && txt.match(/name="app-build" content="([^"]+)"/);
    if (m && m[1] !== BUILD && m[1] !== 'dev' && !(updReady && updNew === m[1])) {
      const v = txt.match(/name="app-version" content="([^"]+)"/);
      if (await updLoad(m[1])) { updVer = v ? v[1] : ''; found = updNew = m[1]; updReady = true; }
    }
  } catch (e) { /* нет связи — проверим в следующий раз */ }
  clearTimeout(tm); updBusy = false;
  if (updReady) { if (Splash.on) Splash.after(() => updTick(true)); else updTick(document.visibilityState === 'hidden'); }
  return found;
}
// Пора ли включить скачанную версию. now — подходящий миг (закончилась заставка, закрыли окно, свернули приложение).
function updTick(now) {
  if (!updReady || updGoing || Splash.on || isBusy()) return false;
  const tried = updGet();
  // защита от петли: дважды за 10 минут не получилось — подождём следующего запуска
  if (tried && tried.to === updNew && tried.n >= 2 && Date.now() - tried.at < 600000) return false;
  if (!now && Date.now() - touchedAt < UPD_IDLE) return false;
  updGo();
  return true;
}
function updGo() {
  updGoing = true;
  const tried = updGet();
  updPut({ to: updNew, ver: updVer, from: VERSION, at: Date.now(), n: tried && tried.to === updNew ? (tried.n || 0) + 1 : 1, day: newDay ? '-' : AWAY ? SEEN : todayStr(), view: Object.assign({}, VIEW), y: window.scrollY });
  const go = () => location.replace(location.pathname + '?v=' + encodeURIComponent(updNew) + location.hash);
  if (document.visibilityState === 'hidden' || Splash.ending || REDUCED()) go();
  else { document.documentElement.classList.add('leaving'); setTimeout(go, 190); }
  setTimeout(() => { updGoing = false; document.documentElement.classList.remove('leaving'); }, 9000); // не перешли — экран возвращается
}
if (UPD_ON) {
  if (UPDATED) {
    updPut(null);
    setTimeout(() => toast(UPDATED.from && UPDATED.from !== VERSION ? 'Обновлено до версии ' + VERSION : 'Приложение обновлено'), 500);
  }
  // убираем ?v=… из адреса после обновления
  if (/[?&]v=/.test(location.search) && history.replaceState) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* не страшно */ } }
  setTimeout(() => updCheck(true), 1500);
  setInterval(() => { if (document.visibilityState === 'visible') updCheck(); }, 600000);
  setInterval(() => updTick(), 5000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') updCheck(true); else updTick(true); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) updCheck(true); });
  window.addEventListener('online', () => updCheck(true));
}
// для проверок (tools/check.js)
window.__upd = { get build() { return BUILD; }, get on() { return UPD_ON; }, get found() { return updNew; }, get ready() { return updReady; }, check: () => updCheck(true), tick: updTick, busy: isBusy, idle() { touchedAt = 0; } };
