// Проверка приложения в настоящем браузере (Chromium, Playwright). Запуск: node tools/check.js   (quick — без iPad и заставки по времени)
// Сервер приложения подменяется местным: та же логика (server/app.js), хранилище — в памяти. Скриншоты — в .work/check/.
//  • вид на iPhone 15 (393×852), маленьком экране (320×568), Android (360×640), iPad стоя и лёжа: все экраны и окна —
//    нет прокрутки вбок, ничего не вылезает за экран, кнопки не меньше 44 px, поля ввода не мельче 16 px, нет ошибок;
//  • сценарии касаниями: знакомство, категория из готовых, отметка и отмена, курс с приёмами, визит, календарь,
//    история, правка и удаление записи, перенос срока, удаление категории, питомец, копия в файл и обратно, перезагрузка;
//  • два телефона: код семьи, подключение по коду, обмен правками, работа без связи, неверный код;
//  • напоминания: что видит человек, когда они недоступны (iPhone без экрана «Домой», запрет в настройках);
//  • заставка: все размеры экрана, касание до 5-й секунды не действует, после — закрывает, сама — через 10 с,
//    «уменьшение движения», нет после самообновления;
//  • самообновление и открытие без интернета.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, '.work', 'check');
// Полная проверка идёт частями одновременно (part=view | flow,small | two,push,upd,off | big | fix | day | splash) — так вдвое быстрее.
const PART = (process.argv.find((a) => a.startsWith('part=')) || '').slice(5);
const part = (key, title) => { if (PART && !PART.split(',').includes(key)) return false; console.log(title + ':'); return true; };
const SITE = path.join(ROOT, '.work', 'site' + (PART ? '-' + PART.split(',')[0] : ''));
const QUICK = process.argv.includes('quick');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(SITE, { recursive: true });
const SRC = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const put = (build, ver) => fs.writeFileSync(path.join(SITE, 'index.html'), SRC.replace(/(name="app-build" content=")[^"]*/, '$1' + build).replace(/(name="app-version" content=")[^"]*/, '$1' + (ver || '1')));
for (const f of ['sw.js', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) fs.copyFileSync(path.join(ROOT, f), path.join(SITE, f));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

let fails = 0, count = 0;
const ok = (cond, what) => { count++; if (!cond) { fails++; console.log('  ✗ ' + what); } return cond; };
const SIZES = [['iphone15', 393, 852], ['small', 320, 568], ['android', 360, 640], ['ipad', 834, 1194], ['ipad-land', 1194, 834]];
const NOW = new Date('2026-12-19T10:30:00+08:00');
const Core_size = (p) => (p.pet ? 1 : 0) + (p.set ? 1 : 0) + ['cats', 'recs', 'visits'].reduce((n, k) => n + Object.keys(p[k] || {}).length, 0);

// вымышленный журнал для снимков
function demo() {
  const u = 1;
  const cat = (id, name, icon, color, sch, extra) => Object.assign({ id, name, icon, color, what: '', dose: '', sch, rem: { on: true, days: [0, 1], time: '10:00', rep: true }, o: +id.slice(-2), u }, extra || {});
  const rec = (id, c, date, time, extra) => Object.assign({ id, cat: c, date, time: time || '', what: '', dose: '', note: '', u }, extra || {});
  const doc = { v: 1, pet: { name: 'Барсик', birth: '2023-04-12', note: '', u }, set: { tz: 'Asia/Makassar', u }, cats: {}, recs: {}, visits: {} };
  for (const c of [
    cat('cat01', 'Прививка', 'syringe', 'blue', { t: 'every', n: 1, unit: 'y', from: 'done', start: '2026-12-28' }, { what: 'Комплексная', dose: '1 доза' }),
    cat('cat02', 'От глистов', 'worm', 'peach', { t: 'every', n: 3, unit: 'm', from: 'done', start: '2026-12-16' }, { what: 'Таблетка', dose: '1 шт.' }),
    cat('cat03', 'От блох и клещей', 'tick', 'mint', { t: 'every', n: 1, unit: 'm', from: 'done', start: '2026-12-19' }, { what: 'Капли на холку' }),
    cat('cat04', 'Лекарство', 'pill', 'pink', { t: 'course', start: '2026-12-17', days: 7, times: ['09:00', '21:00'] }, { what: 'Антибиотик', dose: '½ таблетки' }),
    cat('cat05', 'Мытьё', 'bath', 'blue', { t: 'none' }),
    cat('cat06', 'Когти', 'claw', 'lilac', { t: 'every', n: 3, unit: 'w', from: 'done', start: '2026-12-05' }),
    cat('cat07', 'Вычёсывание', 'comb', 'yellow', { t: 'every', n: 1, unit: 'w', from: 'done', start: '2026-12-14' }),
    cat('cat08', 'Уши', 'ear', 'coral', { t: 'none' }),
  ]) doc.cats[c.id] = c;
  for (const r of [
    rec('rec0001', 'cat06', '2026-12-05', '18:20'), rec('rec0002', 'cat07', '2026-12-14', '19:00'), rec('rec0003', 'cat07', '2026-12-07', '19:10'),
    rec('rec0004', 'cat05', '2026-11-28', '12:00', { note: 'Новый шампунь, перенёс спокойно' }), rec('rec0005', 'cat03', '2026-11-19', '09:30', { what: 'Капли на холку' }),
    rec('rec0006', 'cat04', '2026-12-17', '09:05', { slot: '2026-12-17T09:00' }), rec('rec0007', 'cat04', '2026-12-17', '21:10', { slot: '2026-12-17T21:00' }),
    rec('rec0008', 'cat04', '2026-12-18', '09:02', { slot: '2026-12-18T09:00' }), rec('rec0009', 'cat04', '2026-12-18', '21:00', { slot: '2026-12-18T21:00' }),
    rec('rec0010', 'cat04', '2026-12-19', '09:01', { slot: '2026-12-19T09:00' }), rec('rec0011', 'cat08', '2026-12-19', '08:40'),
    rec('rec0012', 'cat01', '2025-12-28', '11:00', { what: 'Комплексная', dose: '1 доза' }), rec('rec0013', 'cat02', '2026-09-16', '10:00', { what: 'Таблетка', dose: '1 шт.' }),
  ]) doc.recs[r.id] = r;
  doc.visits.vis001 = { id: 'vis001', date: '2026-12-23', time: '15:30', clinic: 'Клиника «Лапа»', reason: 'Осмотр перед прививкой', notes: '', rem: { on: true, days: [0, 1], time: '10:00', rep: false }, u };
  doc.visits.vis002 = { id: 'vis002', date: '2026-11-10', time: '12:00', clinic: 'Клиника «Лапа»', reason: 'Чихает', notes: 'Назначили курс, контроль через месяц', rem: { on: false, days: [0], time: '10:00', rep: false }, u };
  return doc;
}

if (!PART && !process.argv.includes('quick')) {
  const { spawn } = require('child_process');
  Promise.all(['view', 'flow,small', 'two,push,upd,off', 'big', 'fix', 'day', 'splash'].map((x) => new Promise((done) => {
    let out = '';
    const c = spawn(process.execPath, [__filename, 'part=' + x], { env: process.env });
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
    c.on('close', (code) => done({ out, code, n: +(out.match(/из (\d+)\s*$/) || out.match(/\((\d+) проверок\)/) || [])[1] || 0 }));
  }))).then((all) => {
    for (const x of all) console.log(x.out.trim() + '\n');
    const bad = all.some((x) => x.code), n = all.reduce((k, x) => k + x.n, 0);
    console.log(bad ? 'ИТОГ: есть ошибки — см. выше' : `ИТОГ: всё прошло (${n} проверок). Скриншоты — в .work/check/`);
    process.exit(bad ? 1 : 0);
  });
} else (async () => {
  // ----- местный сервер приложения: настоящая логика, хранилище в памяти -----
  const { handle } = await import(pathToFileURL(path.join(ROOT, 'server', 'app.js')).href);
  const kvMap = new Map();
  const kv = { get: async (k) => (kvMap.has(k) ? kvMap.get(k) : null), put: async (k, v) => { kvMap.set(k, String(v)); }, delete: async (k) => { kvMap.delete(k); } };
  let apiDown = false;
  const apiLog = [];
  const api = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    if (apiDown) { req.socket.destroy(); return; }
    if (req.url === '/v1/sync' && req.method === 'POST') apiLog.push(Buffer.concat(chunks).toString());
    const r = await handle(new Request('http://api.test' + req.url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : Buffer.concat(chunks) }), kv, Date.now(), async () => new Response(null, { status: 201 }), () => {});
    const headers = Object.fromEntries(r.headers);
    headers['access-control-allow-origin'] = req.headers.origin || '*';
    res.writeHead(r.status, headers);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  const site = http.createServer((req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html');
    const p = path.join(SITE, name);
    if (!p.startsWith(SITE) || !fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(p));
  });
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  const API = `http://127.0.0.1:${api.address().port}`, URL0 = `http://127.0.0.1:${site.address().port}/`;
  put('2026-01-01·aaaaaaaa');

  const browser = await chromium.launch();
  const errors = [];
  // o: {w, h, doc (журнал заранее), splash, sw, clock, reduced, ua}
  async function open(o) {
    const ctx = await browser.newContext({ viewport: { width: o.w || 393, height: o.h || 852 }, deviceScaleFactor: o.dpr || 1, hasTouch: true, isMobile: (o.w || 393) < 700, colorScheme: 'dark', locale: 'ru-RU', timezoneId: o.tz === null ? undefined : o.tz || 'Asia/Makassar', reducedMotion: o.reduced ? 'reduce' : 'no-preference', userAgent: o.ua, acceptDownloads: true, serviceWorkers: o.sw ? 'allow' : 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });
    if (o.clock) await page.clock.install({ time: NOW });
    await page.addInitScript(([api, doc, splash, sw]) => {
      window.__api = api;
      if (!splash) window.__noSplash = true;
      if (!sw) window.__noSw = true;
      if (doc && !localStorage.getItem('bkv:started')) { localStorage.setItem('bkv:doc', JSON.stringify(doc)); localStorage.setItem('bkv:started', 'true'); }
    }, [API, o.doc || null, !!o.splash, !!o.sw]);
    if (o.nogpu) await page.addInitScript(() => { for (const k of ['drawArrays', 'drawElements']) WebGLRenderingContext.prototype[k] = () => {}; });
    await page.goto(URL0 + (o.query || ''));
    await page.waitForTimeout(o.splash ? 50 : 250);
    return { ctx, page };
  }
  const tap = async (page, sel, wait) => { await page.locator(sel).first().click(); await page.waitForTimeout(wait === undefined ? 420 : wait); };
  const text = (page, sel) => page.locator(sel).first().innerText();
  const has = async (page, sel, t) => (await page.locator(sel).filter({ hasText: t }).count()) > 0;
  const tab = (page, id) => tap(page, `#tabs [data-a="tab"][data-id="${id}"]`, 450);
  // настоящий свайп пальцем (касания через протокол браузера)
  async function swipe(page, x0, y, x1) {
    const c = await page.context().newCDPSession(page), steps = 10;
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
    for (let i = 1; i <= steps; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y }] }); await page.waitForTimeout(16); }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(800);
    await c.detach();
  }
  // палец ведёт, но ещё не отпущен: что видно посреди жеста
  async function midDrag(page, x0, y, x1, look) {
    const c = await page.context().newCDPSession(page), steps = 8;
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
    for (let i = 1; i <= steps; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y }] }); await page.waitForTimeout(16); }
    await page.waitForTimeout(150);
    const r = await page.evaluate('(() => { const moved = ' + moved.toString() + '; return (' + look.toString() + ')(); })()');
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(800);
    await c.detach();
    return r;
  }
  const moved = (sel) => { const el = document.querySelector(sel); return !!el && /translate/.test(el.style.transform); };
  const h1 = (page) => text(page, '#app h1');
  const weekY = async (page) => { const b = await page.locator('.week').boundingBox(); return Math.round(b.y + b.height / 2); };
  const shownD = (page) => page.evaluate(() => shownDay());
  // маленькая картинка для проверки фото (PNG 2×3)
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
  const closeAll = async (page) => { for (let i = 0; i < 4 && (await page.locator('.sheet-wrap.on').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(380); } };

  // что не так с видом: прокрутка вбок, вылезло за экран, мелкие кнопки и поля
  async function audit(page, label) {
    const r = await page.evaluate(() => {
      const W = window.innerWidth, H = window.innerHeight, out = [];
      if (document.documentElement.scrollWidth > W + 1) out.push('прокрутка вбок ' + document.documentElement.scrollWidth);
      const top = document.querySelector('.sheet-wrap.on:last-child') || document.body;
      const vis = (el) => { const s = getComputedStyle(el); return el.getClientRects().length && s.visibility !== 'hidden' && s.display !== 'none'; };
      for (const el of top.querySelectorAll('button, [role="button"], input, select, textarea, h1, h2, h3, b, span, p')) {
        if (!vis(el) || el.closest('.hscroll')) continue;
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        if (b.left < -1 || b.right > W + 1) out.push('за краем: ' + (el.className || el.tagName) + ' «' + (el.textContent || '').trim().slice(0, 24) + '» ' + Math.round(b.left) + '…' + Math.round(b.right));
      }
      for (const el of top.querySelectorAll('.btn, .tab, .tab-plus, .go, .chip, .row, .sheet-x, .top-btn, .wd, .gcat, .seg button, .task, .pet-card, .pick:not(.rm)')) {
        if (!vis(el)) continue;
        const b = el.getBoundingClientRect();
        if (b.height < (el.matches('.pick') ? 40 : 43.5)) out.push('низкая кнопка ' + Math.round(b.height) + ': ' + el.className + ' «' + (el.textContent || '').trim().slice(0, 20) + '»');
      }
      for (const el of top.querySelectorAll('input:not([type="checkbox"]), textarea, select')) {
        if (vis(el) && parseFloat(getComputedStyle(el).fontSize) < 16) out.push('мелкое поле ' + (el.dataset.f || ''));
      }
      for (const el of top.querySelectorAll('h1, h2, h3, b, span, p, button, label, small, div')) {
        if (!vis(el) || el.closest('.tab')) continue;
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (own && parseFloat(getComputedStyle(el).fontSize) < 12) out.push('мелкий текст «' + el.textContent.trim().slice(0, 20) + '»');
      }
      // текст не должен обрезаться внутри кнопок нижнего меню и плиток
      for (const el of document.querySelectorAll('.tab span, .btn.tile, .seg button')) {
        if (vis(el) && el.scrollWidth > el.clientWidth + 1) out.push('не помещается «' + el.textContent.trim() + '»');
      }
      return out;
    });
    ok(r.length === 0, label + ': ' + [...new Set(r)].slice(0, 6).join('; '));
  }
  const shot = (page, name, full) => page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: !!full });

  // ================= вид =================
  if (part('view', 'Вид на разных экранах')) for (const [name, w, h] of QUICK ? SIZES.slice(0, 2) : SIZES) {
    const { ctx, page } = await open({ w, h, doc: demo(), clock: true, dpr: name === 'iphone15' ? 2 : 1 });
    await audit(page, name + ' «Сегодня»'); await shot(page, name + '-today'); await shot(page, name + '-today-full', true);
    ok(await page.evaluate(() => { const b = document.querySelector('#backdrop'), r = b.getBoundingClientRect(), cs = getComputedStyle(b); return r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight && cs.position === 'fixed' && /^url\("data:image/.test(cs.backgroundImage) && parseFloat(cs.backgroundSize) >= innerWidth - 1; }), name + ': пол с тёплым светом — во весь экран');
    await tab(page, 'cal'); await tap(page, '[data-a="cal-mode"][data-id="y"]', 400); await audit(page, name + ' «Календарь», вид «Год»'); await shot(page, name + '-cal-year');
    await tap(page, '[data-a="cal-mode"][data-id="m"]', 400); await audit(page, name + ' «Календарь»'); await shot(page, name + '-cal');
    ok(await page.locator('.cd').count() >= 35 && await page.locator('.cd.now').count() === 1 && await page.locator('.cd.plan').count() >= 5, name + ': в календаре месяц, сегодня и запланированные дни');
    ok(await page.evaluate(() => { const a = getComputedStyle(document.querySelector('#backdrop')), b = getComputedStyle(document.querySelector('.cal-head'), '::before'); return a.backgroundImage === b.backgroundImage && a.backgroundSize === b.backgroundSize && document.querySelector('.cal-head').getBoundingClientRect().top === 0; }), name + ': шапка календаря — тот же пол, без шва');
    ok(await page.locator('.cal-day').count() === 0, name + ': под календарём нет списка дня');
    ok(await page.evaluate(() => {
      const now = todayStr().slice(0, 7), sec = document.querySelector('.cal-m[data-m="' + now + '"]'), hd = document.querySelector('.cal-head').getBoundingClientRect();
      return document.querySelectorAll('.cal-m').length >= 24 && Math.abs(sec.getBoundingClientRect().top - hd.bottom) < 8;
    }), name + ': календарь — сплошной лист месяцев, открывается на текущем месяце под шапкой');
    await tap(page, '.cd[data-d="2026-12-21"]', 300);
    ok(await page.evaluate(() => TAB === 'today') && await h1(page) === '21 декабря' && await has(page, '#tswipe .task', 'Вычёсывание'), name + ': касание дня в календаре открывает его в «Сегодня»');
    ok(await page.evaluate(() => { const e = document.querySelector('#app h1'), r = e.getBoundingClientRect(), b = document.querySelector('.top-r').getBoundingClientRect(); return r.height < parseFloat(getComputedStyle(e).fontSize) * 1.6 && r.right <= b.left + 1; }), name + ': дата в шапке — в одну строку и не наезжает на кнопки');
    await audit(page, name + ' будущий день'); await shot(page, name + '-day-next');
    await tap(page, '[data-a="t-today"]', 700);
    ok(await h1(page) === 'Сегодня', name + ': кнопка «Сегодня» возвращает к сегодняшнему дню');
    await tap(page, '.wd[data-d="2026-12-17"]', 700);
    ok(await h1(page) === '17 декабря' && await has(page, '.hero', 'Сделано'), name + ': касание дня в неделе — прошлый день, что сделано');
    await audit(page, name + ' прошлый день'); await shot(page, name + '-day-past');
    await tab(page, 'today');
    ok(await h1(page) === 'Сегодня', name + ': вкладка «Сегодня» возвращает к сегодняшнему дню');
    await tab(page, 'hist'); await audit(page, name + ' «История»'); await shot(page, name + '-hist', true);
    await tab(page, 'set'); await audit(page, name + ' «Настройки»'); await shot(page, name + '-set', true);
    await tab(page, 'today');
    await tap(page, '.task[data-id="cat02"]'); await audit(page, name + ' окно категории'); await shot(page, name + '-cat');
    await tap(page, '.sheet-wrap.on [data-a="cat-edit"]'); await audit(page, name + ' редактор категории'); await shot(page, name + '-catedit');
    await tap(page, '.sheet-wrap.on:last-child .badge.lg'); await audit(page, name + ' выбор значка'); await shot(page, name + '-icons');
    await tap(page, '.sheet-wrap.on:last-child [data-a="set-icon"][data-v="worm"]', 200);
    await page.locator('.sheet-wrap.on:last-child .sheet-b').evaluate((el) => { el.scrollTop = el.scrollHeight; }); await page.waitForTimeout(150);
    await audit(page, name + ' редактор категории, низ'); await shot(page, name + '-catedit2');
    await closeAll(page);
    await tap(page, '.task[data-id="cat04"]'); await audit(page, name + ' окно курса'); await shot(page, name + '-course');
    await tap(page, '.sheet-wrap.on [data-a="cat-edit"]');
    await page.locator('.sheet-wrap.on:last-child .sheet-b').evaluate((el) => { el.scrollTop = el.scrollHeight; }); await page.waitForTimeout(150);
    await audit(page, name + ' редактор курса'); await shot(page, name + '-courseedit');
    await closeAll(page);
    await tap(page, '.tab-plus'); await audit(page, name + ' «Добавить»'); await shot(page, name + '-add');
    ok(await page.locator('.sheet-wrap.on [data-a="add-visit"]').count() === 0 && await has(page, '.sheet-wrap.on .chip', 'Взвешивание'), name + ': в «+» нет визита, есть готовые категории');
    await closeAll(page);
    await tap(page, '.chip.add[data-a="cat-pick"]'); await audit(page, name + ' новая категория'); await shot(page, name + '-catpick');
    await closeAll(page);
    await tap(page, '.sheet-wrap, .rows [data-a="rec"]'); await audit(page, name + ' запись'); await shot(page, name + '-rec');
    await closeAll(page);
    await tap(page, '[data-a="pet"]'); await audit(page, name + ' питомец'); await shot(page, name + '-pet');
    await closeAll(page);
    await tab(page, 'set'); await tap(page, '[data-a="set-more"]'); await tap(page, '[data-a="share"]'); await audit(page, name + ' журнал на двоих'); await shot(page, name + '-share');
    await closeAll(page);
    await ctx.close();
    const e = await open({ w, h, clock: true });
    await audit(e.page, name + ' знакомство'); await shot(e.page, name + '-intro');
    await e.page.fill('.intro input', 'Барсик'); await tap(e.page, '[data-a="intro-go"]');
    await audit(e.page, name + ' пустой «Сегодня»'); await shot(e.page, name + '-empty', true);
    await tab(e.page, 'hist'); await audit(e.page, name + ' пустая «История»'); await shot(e.page, name + '-hist-empty');
    await tab(e.page, 'cal'); await audit(e.page, name + ' пустой «Календарь»');
    await e.ctx.close();
  }

  // ================= сценарии =================
  if (part('flow', 'Сценарии')) {
    const { ctx, page } = await open({});
    const today = await page.evaluate(() => todayStr());
    ok(await page.locator('.intro').count() === 1 && await page.locator('#tabs').isHidden(), 'первый запуск — знакомство, нижнего меню нет');
    await page.fill('.intro input', 'Барсик');
    await tap(page, '[data-a="intro-go"]');
    ok(await has(page, '.empty', 'Начнём с первой категории') && await page.locator('#tabs').isVisible() && await page.locator('.empty .art.yarn').count() === 1, 'после знакомства — «Сегодня» с готовыми названиями');
    ok(await page.evaluate(() => DOC.pet.name === 'Барсик' && DOC.set.tz === 'Asia/Makassar'), 'кличка и часовой пояс записаны');
    // пустой «Сегодня» тоже листается: по экрану — на день, по неделе — на неделю
    await swipe(page, 330, 560, 60);
    ok(await h1(page) === 'Завтра' && await has(page, '.empty', 'Начнём с первой категории'), 'пустой «Сегодня»: свайп по экрану — завтрашний день');
    await swipe(page, 340, await weekY(page), 50);
    ok(await shownD(page) === await page.evaluate(() => Core.addDays(todayStr(), 8)), 'пустой «Сегодня»: свайп по неделе — через неделю, тот же день недели');
    await tap(page, '[data-a="t-today"]', 700);
    ok(await h1(page) === 'Сегодня', 'после листания «Сегодня» возвращает');

    await tap(page, '.empty .chip:has-text("От глистов")');
    ok(await page.inputValue('.sheet-wrap.on [data-f="name"]') === 'От глистов' && await page.inputValue('.sheet-wrap.on [data-f="n"]') === '3', 'готовая категория открывается в редакторе с подставленным графиком');
    await page.fill('.sheet-wrap.on [data-f="what"]', 'Таблетка');
    ok(await page.locator('.sheet-wrap.on .colors .color[data-v]').count() >= 40 && await page.locator('.sheet-wrap.on .colors .color.own input[type="color"]').count() === 1 && await page.locator('.sheet-wrap.on .mkb').count() >= 20, 'в редакторе — 40+ цветов, свой цвет и простые значки для календаря');
    ok(await page.locator('.sheet-wrap.on .mkb').count() === 35 && await page.locator('.sheet-wrap.on .mkb[data-v="flea"]').count() === 1 && await page.locator('.sheet-wrap.on .mkb[data-v="diamond"]').count() === 0, 'в выборе 35 значков календаря: блоха есть, ромба нет');
    ok(await page.evaluate(() => markOf({ icon: 'flea' }) === 'flea' && markOf({ icon: 'tick', mk: 'diamond' }) === 'diamond' && PRESETS.find((p) => p.name === 'От блох и клещей').mk === 'flea'), 'большой значок подставляет маленький, старый значок категории сохраняется, у «От блох» — блоха');
    ok(await page.locator('.sheet-wrap.on [data-f="mcSame"]').isChecked() && await page.locator('.sheet-wrap.on .colors').count() === 1, 'цвет значка — как у категории, пока не выбран свой');
    await tap(page, '.sheet-wrap.on [data-a="set-color"][data-v="sage"]', 200);
    await tap(page, '.sheet-wrap.on [data-a="set-mark"][data-v="drop"]', 200);
    ok(await page.locator('.sheet-wrap.on .mkb.on[data-v="drop"]').count() === 1 && await page.locator('.sheet-wrap.on .color.on[data-v="sage"]').count() === 1, 'цвет и значок для календаря выбираются');
    await tap(page, '.sheet-wrap.on .sw:has([data-f="mcSame"])', 300);
    ok(await page.locator('.sheet-wrap.on .colors').count() === 2 && await page.locator('.sheet-wrap.on .colors[data-cf="mc"] .color.on[data-v="sage"]').count() === 1, 'выключили «Как у категории» — появились цвета значка, выбран цвет категории');
    await tap(page, '.sheet-wrap.on [data-a="set-color"][data-f="mc"][data-v="azure"]', 200);
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.sheet-wrap.on .marks')).getPropertyValue('--c').trim().toLowerCase() === '#79b5f0'), 'значки в редакторе окрасились выбранным цветом значка');
    await page.locator('.sheet-wrap.on .colors[data-cf="color"] input[type="color"]').fill('#3a7bd5');
    await page.waitForTimeout(200);
    ok(await page.locator('.sheet-wrap.on .colors[data-cf="color"] .color.own.on').count() === 1 && await page.locator('.sheet-wrap.on .colors[data-cf="color"] .color.on[data-v]').count() === 0
      && await page.evaluate(() => getComputedStyle(document.querySelector('.sheet-wrap.on .look .badge')).getPropertyValue('--c').trim().toLowerCase() === '#3a7bd5'), 'свой цвет категории выбирается из палитры, значок категории сразу перекрашен');
    await tap(page, '[data-a="cat-save"]');
    ok(await has(page, '.tasks .task', 'От глистов') && await has(page, '.hero', 'Осталось 1 дело'), 'новая категория со сроком сегодня — в «Нужно сделать»');
    ok(await page.evaluate(() => { const c = Core.cats(DOC)[0], i = document.querySelector('.week .dots i'); return c.mk === 'drop' && c.color === '#3a7bd5' && c.mc === 'azure' && !!i && i.style.getPropertyValue('--c').toLowerCase() === '#79b5f0' && !!i.querySelector('.mk'); }), 'категория запомнила значок, свой цвет и цвет значка; значок под днём — цветом значка');
    await tap(page, '.tab-plus');
    ok(await has(page, '.sheet-wrap.on .chip', 'Прививка') && !(await has(page, '.sheet-wrap.on .chip', 'От глистов')), 'после первой категории готовые не пропали: в «+» — те, которых ещё нет');
    await closeAll(page);
    await tap(page, '.chip.add[data-a="cat-pick"]');
    ok(await has(page, '.sheet-wrap.on .chip', 'Мытьё'), '«+ Категория» на «Сегодня» предлагает готовые');
    await closeAll(page);
    ok(await page.evaluate(() => { const c = Core.cats(DOC)[0]; return c.rem.on && c.rem.days.join() === '0,1' && c.sch.t === 'every' && c.sch.unit === 'm'; }), 'категория записана с расписанием и напоминанием');

    await tap(page, '.task .go', 700);
    ok(!(await has(page, '#toast.on', 'Отмечено')) && await page.locator('#toast [data-a="undo"]').count() === 0 && await has(page, '.hero', 'Всё сделано'), 'галочка — без всплывающей строки «Отменить», итог дня «Всё сделано»');
    await page.waitForTimeout(500);
    ok(await page.evaluate(() => { const r = document.querySelector('.ring'); return r.classList.contains('full') && !r.classList.contains('part') && +r.style.getPropertyValue('--p') === 1; }), 'клубок докатился: нитка замкнула кольцо дня');
    ok(await page.evaluate(() => COLORS.every((c) => /class="badge( sm)?( dk)?"/.test(badgeHtml({ color: c[0], icon: 'pill' }))) && isPale('#FFD173') && !isPale('#8E5F48')), 'на тёмных цветах значок категории кремовый, на светлых — тёмный');
    const due3 = await page.evaluate(() => Core.dateText(Core.addMonths(todayStr(), 3), todayStr()));
    ok(await has(page, 'section:has-text("Впереди") .row', due3), 'следующий срок — через 3 месяца (' + due3 + ')');
    ok(await has(page, 'section:has-text("Сделано сегодня") .row', 'От глистов'), 'отметка видна в «Сделано сегодня»');

    // курс
    await tap(page, '.tab-plus'); await tap(page, '[data-a="add-cat"]');
    await page.fill('.sheet-wrap.on [data-f="name"]', 'Лекарство');
    await tap(page, '.sheet-wrap.on .seg [data-v="course"]', 200);
    await page.fill('.sheet-wrap.on [data-f="days"]', '5');
    await tap(page, '[data-a="time-add"]', 200);
    ok(await page.locator('.sheet-wrap.on .pick.rm').count() === 2, 'в курсе можно добавить второе время приёма');
    await tap(page, '[data-a="cat-save"]');
    ok(await page.locator('.tasks .task .time').count() === 2, 'приёмы курса на сегодня — в «Нужно сделать»');
    await tap(page, '.tasks .task:has(.time) .go', 500);
    ok(await page.locator('.tasks .go.on').count() === 1 && await page.evaluate(() => Core.alive(DOC.recs).filter((r) => r.slot).length === 1), 'приём отмечается галочкой');
    await tap(page, '.tasks .go.on', 500);
    ok(await page.evaluate(() => Core.alive(DOC.recs).filter((r) => r.slot).length === 0), 'повторное касание снимает отметку приёма');
    await tap(page, '.tasks .task:has(.time) .go', 500);

    // визитов больше нет
    await tap(page, '.tab-plus');
    ok(await page.locator('.sheet-wrap.on [data-a="add-visit"]').count() === 0, 'в «+» визита к ветеринару нет');
    await closeAll(page);

    // листание дней пальцем
    await swipe(page, 330, 520, 60);
    ok(await h1(page) === 'Завтра', 'свайп влево — завтрашний день');
    await swipe(page, 60, 520, 330); await swipe(page, 60, 520, 330);
    ok(await h1(page) === 'Вчера', 'свайп вправо — назад, вчерашний день');
    await swipe(page, 200, 520, 170);
    ok(await h1(page) === 'Вчера', 'короткое движение день не меняет');
    // посреди жеста: по дню — дела едут, рядом виден соседний день; по неделе — едут только дни недели
    const midDay = await midDrag(page, 330, 520, 200, () => ({ body: moved('#tswipe'), nb: document.querySelectorAll('.pager > .swipe.pg-nb').length, top: moved('.top') }));
    ok(midDay.body && midDay.nb >= 1 && !midDay.top, 'свайп по дню: дела едут за пальцем, рядом соседний день, шапка на месте');
    ok(await h1(page) === 'Вчера', 'не дотянули — день остался прежним');
    const midWeek = await midDrag(page, 330, await weekY(page), 200, () => ({ week: moved('.week:not(.pg-nb)'), body: moved('#tswipe'), nb: document.querySelectorAll('.week.pg-nb').length }));
    ok(midWeek.week && !midWeek.body && midWeek.nb >= 1, 'свайп по неделе: едут только дни недели, дела на месте');
    ok(await page.locator('.pg-nb').count() === 0, 'после жеста соседей не остаётся');
    // полоса недели: свайп — на неделю вперёд и назад, тот же день недели, касание дня после свайпа не срабатывает
    const wd0 = await page.evaluate(() => [...document.querySelectorAll('.wd')].map((b) => b.dataset.d).join());
    await swipe(page, 340, await weekY(page), 50);
    ok(await shownD(page) === await page.evaluate(() => Core.addDays(todayStr(), 6)) && await page.evaluate((w) => [...document.querySelectorAll('.wd')].map((b) => b.dataset.d).join() !== w, wd0), 'свайп по неделе влево — следующая неделя');
    await swipe(page, 50, await weekY(page), 340);
    ok(await h1(page) === 'Вчера' && await page.evaluate((w) => [...document.querySelectorAll('.wd')].map((b) => b.dataset.d).join() === w, wd0), 'свайп по неделе вправо — обратно');
    await swipe(page, 150, await weekY(page), 130);
    ok(await h1(page) === 'Вчера', 'короткое движение по неделе ничего не меняет');
    // запись задним числом на прошлом дне
    const yest = await page.evaluate(() => Core.addDays(todayStr(), -1));
    await tap(page, '#tswipe [data-a="add"]'); await tap(page, '.gcat:has-text("От глистов")');
    ok(await page.inputValue('.sheet-wrap.on [data-f="date"]') === yest, 'запись с прошлого дня — на этот день');
    await page.fill('.sheet-wrap.on [data-f="note"]', 'Дали с кормом');
    await tap(page, '[data-a="rec-save"]');
    ok(await has(page, '#tswipe .row', 'Дали с кормом'), 'запись задним числом видна в этом дне');
    await tab(page, 'today');
    ok(await h1(page) === 'Сегодня', 'касание вкладки «Сегодня» возвращает к сегодняшнему дню');

    // календарь — сплошной лист сверху вниз
    await tab(page, 'cal');
    ok(await page.locator('.cd.now').count() === 1 && await page.evaluate(() => VIEW.month === todayStr().slice(0, 7)), 'календарь открывается на текущем месяце');
    ok(await page.evaluate(() => { const m = Core.addMonths(todayStr(), 3).slice(0, 7); return document.querySelectorAll('.cal-m[data-m="' + m + '"] .cd.plan').length >= 1; }), 'ниже в листе виден следующий срок через три месяца');
    await swipe(page, 330, 400, 60);
    ok(await page.evaluate(() => VIEW.month === todayStr().slice(0, 7) && !document.querySelector('.pg-nb')), 'свайп вбок календарь не листает');
    { // настоящая прокрутка пальцем: лист едет вверх, шапка с днями недели остаётся сверху
      const c = await page.context().newCDPSession(page);
      const y0 = await page.evaluate(() => window.scrollY);
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 650 }] });
      for (let i = 1; i <= 12; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 650 - i * 40 }] }); await page.waitForTimeout(16); }
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(400); await c.detach();
      ok(await page.evaluate((y) => window.scrollY > y + 200 && Math.abs(document.querySelector('.cal-head').getBoundingClientRect().top) < 1, y0), 'лист прокручивается пальцем, шапка закреплена сверху');
    }
    const head0 = await page.evaluate(() => { const r = document.querySelector('.cal-head').getBoundingClientRect(), g = document.querySelector('.seg').getBoundingClientRect(); return [r.height, g.left, g.width].join(); });
    await page.evaluate(() => { const s = document.querySelector('.cal-m[data-m="' + Core.addMonths(todayStr(), 14).slice(0, 7) + '"]'); window.scrollTo(0, calTopOf(s) + 10); });
    await page.waitForTimeout(400);
    ok(await page.locator('.cal-back.on').isVisible() && await page.evaluate(() => VIEW.month === Core.addMonths(todayStr(), 14).slice(0, 7)), 'ушли от сегодняшнего месяца — поверх листа «К сегодняшнему дню»');
    ok(await page.evaluate((h) => { const r = document.querySelector('.cal-head').getBoundingClientRect(), g = document.querySelector('.seg').getBoundingClientRect(); return [r.height, g.left, g.width].join() === h; }, head0), 'шапка при прокрутке не меняется — ничего не дёргается');
    const n0 = await page.locator('.cal-m').count();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(300);
    ok(await page.locator('.cal-m').count() > n0, 'лист сам дописывается вниз');
    await tap(page, '.cal-back.on', 1500);
    ok(await page.evaluate(() => { const sec = document.querySelector('.cal-m[data-m="' + todayStr().slice(0, 7) + '"]'), hd = document.querySelector('.cal-head').getBoundingClientRect(); return Math.abs(sec.getBoundingClientRect().top - hd.bottom) < 8; }) && await page.locator('.cal-back.on').count() === 0, '«К сегодняшнему дню» плавно возвращает и прячется');
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
    ok(await page.evaluate(() => window.scrollY > 300), 'лист сам дописывается вверх и остаётся на месте');
    // вид «Год» — открывается на годе того месяца, что был сверху
    if (await page.locator('.cal-back.on').count()) await tap(page, '.cal-back.on', 1500);
    await tap(page, '[data-a="cal-mode"][data-id="y"]', 500);
    ok(await page.evaluate(() => { const y = todayStr().slice(0, 4), sec = document.querySelector('.cal-y[data-m="' + y + '-01"]'), cur = document.querySelector('.ym.cur').getBoundingClientRect();
      return document.querySelectorAll('.cal-y').length >= 2 && sec.querySelectorAll('.ym').length === 12 && document.querySelectorAll('.mg i.now').length === 1 && cur.top >= 0 && cur.bottom <= window.innerHeight; }), 'вид «Год»: годы по 12 месяцев, сегодняшний месяц на виду');
    ok(await page.evaluate(() => document.querySelectorAll('.mg i.plan').length >= 3), 'в виде «Год» видны запланированные дни');
    const nextM = await page.evaluate(() => Core.addMonths(todayStr(), 3).slice(0, 7));
    await tap(page, `.ym[data-m="${nextM}"]`, 500);
    ok(await page.evaluate((m) => store.get('calmode') === 'm' && Math.abs(document.querySelector('.cal-m[data-m="' + m + '"]').getBoundingClientRect().top - document.querySelector('.cal-head').getBoundingClientRect().bottom) < 8, nextM), 'касание месяца в виде «Год» открывает его в виде «Месяц»');
    if (yest.slice(0, 7) === today.slice(0, 7)) {
      await tap(page, `.cd[data-d="${yest}"]`, 300);
      ok(await h1(page) === 'Вчера' && await has(page, '#tswipe .row', 'Дали с кормом'), 'касание дня в календаре открывает его в «Сегодня»');
      await tab(page, 'today');
    }

    // история
    await tab(page, 'hist');
    ok(await page.locator('.hday').count() >= 1 && await has(page, '.hday', 'От глистов') && await has(page, '.hday', 'приём'), 'история: записи и приёмы курса по дням');
    await tap(page, '.hscroll .chip:has-text("Лекарство")', 200);
    ok(!(await has(page, '.hday', 'От глистов')) && await has(page, '.hday', 'Лекарство'), 'история: отбор по категории');
    await tap(page, '.hscroll .chip:has-text("Все")', 200);
    // правка и удаление записи
    await tap(page, '.hday [data-a="rec"]');
    await page.fill('.sheet-wrap.on [data-f="dose"]', '1 шт.');
    await tap(page, '[data-a="rec-save"]');
    ok(await has(page, '.hday', '1 шт.'), 'запись правится');
    const nRec = await page.evaluate(() => Core.alive(DOC.recs).length);
    await tap(page, '.hday [data-a="rec"]'); await tap(page, '[data-a="rec-del"]');
    ok(await has(page, '.sheet-wrap.on:last-child', 'Удалить запись?'), 'перед удалением записи — вопрос');
    await tap(page, '[data-a="ask-no"]', 400);
    ok(await page.evaluate(() => Core.alive(DOC.recs).length) === nRec && await page.locator('.sheet-wrap.on').count() === 1, '«Отмена» — запись на месте, окно записи открыто');
    const delId = await page.evaluate(() => topForm().id);
    await tap(page, '[data-a="rec-del"]'); await tap(page, '[data-a="ask-yes"]', 500);
    ok(await page.evaluate(() => Core.alive(DOC.recs).length) === nRec - 1 && await page.locator('.sheet-wrap.on').count() === 0 && !(await has(page, '#toast.on', 'Запись удалена')), 'запись удаляется, без всплывающей строки');
    await page.evaluate((id) => { const r = Object.assign({}, DOC.recs[id]); delete r.d; putRec(r); }, delId); // вернуть для следующих проверок
    // запись в будущем не принимается
    await tap(page, '.hday [data-a="rec"]');
    await page.fill('.sheet-wrap.on [data-f="date"]', await page.evaluate(() => Core.addDays(todayStr(), 2)));
    await tap(page, '[data-a="rec-save"]', 300);
    ok(await page.locator('.sheet-wrap.on').count() === 1 && await has(page, '#toast.on', 'уже сделано'), 'запись на будущий день не сохраняется');
    await closeAll(page);

    // перезагрузка
    await page.reload(); await page.waitForTimeout(300);
    ok(await page.evaluate(() => Core.cats(DOC).length === 2 && TAB === 'hist'), 'после перезагрузки всё на месте, открыта та же вкладка');

    // перенос срока и пропуск
    await tab(page, 'today');
    await tap(page, 'section:has-text("Впереди") .row:has-text("От глистов")');
    ok(await has(page, '.sheet-wrap.on', 'Следующий раз'), 'окно категории показывает следующий срок');
    await tap(page, '.sheet-wrap.on [data-a="move"]'); await tap(page, '[data-a="move-q"][data-n="7"]');
    const moved = await page.evaluate(() => Core.nextDue(Core.cats(DOC)[0], IDX.last[Core.cats(DOC)[0].id]));
    ok(moved === await page.evaluate(() => Core.addDays(todayStr(), 7)) && !(await has(page, '#toast.on', 'Перенесено')), 'перенос ставит срок через неделю, без всплывающей строки');
    await tap(page, 'section:has-text("Впереди") .row:has-text("От глистов")');
    await tap(page, '.sheet-wrap.on [data-a="cat-edit"]');
    await page.fill('.sheet-wrap.on [data-f="name"]', 'Глистогонное');
    await page.fill('.sheet-wrap.on [data-f="start"]', today); await page.locator('.sheet-wrap.on [data-f="start"]').dispatchEvent('change');
    await tap(page, '[data-a="cat-save"]');
    await closeAll(page);
    ok(await has(page, '.tasks .task', 'Глистогонное'), 'правка категории: новое название и срок «сегодня»');
    await tap(page, '.tasks .task:has-text("Глистогонное")'); await tap(page, '.sheet-wrap.on [data-a="skip"]', 500);
    ok(await page.evaluate(() => Core.alive(DOC.recs).some((r) => r.skip)) && !(await has(page, '.tasks .task', 'Глистогонное')), '«Пропустить» сдвигает срок и помечает пропуск');
    await page.evaluate(() => { for (const r of Core.alive(DOC.recs)) if (r.skip) delRec(r.id); }); // убрать пропуск для следующих проверок

    // удаление категории
    await tab(page, 'set');
    await tap(page, '.rows [data-a="cat-edit"]:has-text("Лекарство")'); await tap(page, '[data-a="cat-del"]');
    ok(await has(page, '.sheet-wrap.on:last-child', 'Удалить «Лекарство»?'), 'перед удалением категории — вопрос');
    await tap(page, '[data-a="ask-yes"]', 500);
    ok(await page.evaluate(() => Core.cats(DOC).length === 1) && await page.locator('.sheet-wrap.on').count() === 0, 'категория удалена');
    ok(await page.locator('#toast [data-a="undo"]').count() === 0, 'после удаления — без «Отменить»');
    await tab(page, 'cal');
    ok(await page.evaluate(() => { const dead = Object.values(DOC.cats).filter((c) => c.d); const want = new Set(Object.values(Core.marks(DOC, IDX, '2000-01-01', '2099-12-31', todayStr())).flatMap((m) => m.done.concat(m.plan)).map((x) => x.cat.id));
      return Core.alive(DOC.recs).some((r) => dead.some((c) => c.id === r.cat)) && dead.every((c) => !want.has(c.id) && ![...document.querySelectorAll('.cd .dots')].some((x) => x.innerHTML.includes(markSvg(markOf(c))))); }), 'значки удалённой категории пропали из календаря');
    await tab(page, 'set');
    await page.evaluate(() => { const c = Object.values(DOC.cats).find((x) => x.d); const x = Object.assign({}, c); delete x.d; putCat(x); }); // вернуть для следующих проверок
    ok(await page.evaluate(() => Core.cats(DOC).length === 2), 'категория возвращена для следующих проверок');

    // питомец
    await tap(page, '.pet-card');
    await page.fill('.sheet-wrap.on [data-f="birth"]', await page.evaluate(() => Core.addMonths(todayStr(), -14)));
    await page.setInputFiles('.sheet-wrap.on input[data-photo]', { name: 'cat.png', mimeType: 'image/png', buffer: PNG }); await page.waitForTimeout(400);
    ok(await page.evaluate(() => /^data:image\/jpeg/.test(store.get('photo', ''))) && await page.locator('.sheet-wrap.on .pet-ava img').count() === 1, 'фото питомца выбирается и хранится на телефоне');
    ok(await page.evaluate(() => !JSON.stringify(DOC).includes('data:image')), 'фото не попадает в общий журнал');
    await tap(page, '[data-a="pet-save"]');
    ok(await has(page, '.pet-card', '1 год 2 месяца') && await page.locator('.pet-card img').count() === 1, 'возраст питомца считается по дню рождения, фото — в карточке');
    await tab(page, 'today');
    ok(await page.locator('.top-pet img').count() === 1, 'фото — в кружке на «Сегодня»');
    await tap(page, '[data-a="pet"]'); await shot(page, 'pet-photo'); await tap(page, '[data-a="photo-del"]', 300);
    ok(await page.evaluate(() => !store.get('photo', '')) && await page.locator('.sheet-wrap.on .pet-ava img').count() === 0, 'фото можно убрать');
    await closeAll(page); await tab(page, 'set');
    ok(await has(page, '.foot', 'версия 1'), 'в настройках — номер версии числом');

    // «Общий доступ» и «Данные» не на виду — в окне «Ещё» внизу настроек
    ok(!(await has(page, '#app h2', 'Общий доступ')) && !(await has(page, '#app h2', 'Данные')) && await page.locator('#app [data-a="share"], #app [data-a="export"]').count() === 0, 'в настройках нет разделов «Общий доступ» и «Данные»');
    await tap(page, '[data-a="set-more"]');
    ok(await has(page, '.sheet-wrap.on', 'Журнал на двоих') && await has(page, '.sheet-wrap.on', 'Сохранить копию'), 'журнал на двоих и копия — в окне «Ещё»');
    { // окно смахивается вниз пальцем за содержимое
      const bx = await page.locator('.sheet-wrap.on .sheet').boundingBox(), c = await page.context().newCDPSession(page), x = bx.x + bx.width / 2, y = bx.y + 90;
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= 10; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + i * 22 }] }); await page.waitForTimeout(16); }
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(500); await c.detach();
      ok(await page.locator('.sheet-wrap.on').count() === 0, 'окно смахивается вниз пальцем');
      await tap(page, '[data-a="set-more"]');
    }
    // копия в файл и обратно
    const dl = page.waitForEvent('download');
    await tap(page, '[data-a="export"]', 100);
    const file = path.join(OUT, 'backup.json');
    await (await dl).saveAs(file);
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    ok(saved.app === 'buskoved' && Object.keys(saved.doc.cats).length === 2, 'копия данных сохраняется файлом');
    await page.evaluate(() => { for (const id of Object.keys(DOC.cats)) delCat(id); });
    const fc = page.waitForEvent('filechooser');
    await tap(page, '[data-a="import"]', 100);
    await (await fc).setFiles(file);
    await page.waitForTimeout(500);
    ok(await has(page, '.sheet-wrap.on', 'категорий — 2'), 'перед восстановлением показано, что в файле');
    await tap(page, '[data-a="ask-yes"]', 500);
    ok(await page.evaluate(() => Core.alive(DOC.recs).length > 0 && !!store.get('backup')), 'восстановление добавляет записи и сохраняет прежние отдельной копией');
    ok(await page.evaluate(() => window.appBusy() === false), 'окна закрыты — приложение «не занято»');
    await ctx.close();
  }

  // ================= мелочи, найденные при проверке 22.12.2026 =================
  if (part('small', 'Мелочи')) {
    const { ctx, page } = await open({ doc: demo(), clock: true });
    const nRecs = () => page.evaluate(() => Core.alive(DOC.recs).length);
    const due = (id) => page.evaluate((x) => Core.nextDue(DOC.cats[x], IDX.last[x]), id);
    // двойное касание галочки — одна запись
    let n0 = await nRecs();
    await page.evaluate(() => { const b = document.querySelector('.task[data-id="cat02"] .go'); b.click(); b.click(); }); await page.waitForTimeout(700);
    ok(await nRecs() === n0 + 1, 'двойное касание галочки — одна запись, а не две');
    // «Пропустить» заранее: следующий срок — за пропущенным, пропуск не выглядит сделанным
    await page.evaluate(() => sheetCat('cat01')); await page.waitForTimeout(400);
    await tap(page, '.sheet-wrap.on [data-a="skip"]', 500);
    ok(await due('cat01') === '2027-12-28', 'пропустили срок 28 декабря заранее — следующий через год от него');
    ok(await page.evaluate(() => !dotsHtml(Core.marks(DOC, IDX, todayStr(), todayStr(), todayStr())[todayStr()]).includes(markSvg(markOf(DOC.cats.cat01)))), 'пропуск не отмечен в календаре как сделанное');
    await page.evaluate(() => sheetCat('cat01')); await page.waitForTimeout(400);
    ok(await has(page, '.sheet-wrap.on .detail-head', 'в прошлый раз 28 декабря 2025'), 'пропуск не считается «прошлым разом»');
    await closeAll(page);
    await page.evaluate(() => putCat({ id: 'cat20', name: 'По графику', icon: 'paw', color: 'pink', what: '', dose: '', sch: { t: 'every', n: 1, unit: 'w', from: 'plan', start: '2026-12-24' }, rem: { on: false, days: [0], time: '10:00', rep: false }, o: 20 }));
    await page.evaluate(() => { markDone('cat20', '2026-12-17'); ACT.skip({ dataset: { id: 'cat20' } }); }); await page.waitForTimeout(400);
    ok(await due('cat20') === '2026-12-31', '«строго по календарю»: пропуск сдвигает срок на следующую дату графика');
    await page.evaluate(() => { const r = Core.alive(DOC.recs).find((x) => x.cat === 'cat20' && x.skip); delRec(r.id); });
    ok(await due('cat20') === '2026-12-24', 'удалили пропуск — срок вернулся');
    // число «каждые N» → сразу «Сохранить»: одно нажатие, слова и дата обновляются на ходу
    await page.evaluate(() => sheetCatEdit('cat07')); await page.waitForTimeout(400);
    await page.locator('.sheet-wrap.on [data-f="n"]').click(); await page.keyboard.press('Control+A'); await page.keyboard.type('5');
    ok(await has(page, '.sheet-wrap.on .frow label', 'Каждые') && await page.locator('.sheet-wrap.on select[data-f="unit"] option:checked').innerText() === 'недель' && await page.inputValue('.sheet-wrap.on [data-f="start"]') === '2027-01-18', '«каждые 5 недель»: слова и ближайшая дата меняются, пока вводят число');
    const sv = await page.locator('.sheet-wrap.on [data-a="cat-save"]').boundingBox();
    await page.mouse.click(sv.x + sv.width / 2, sv.y + sv.height / 2, { delay: 60 }); await page.waitForTimeout(500);
    ok(await page.evaluate(() => DOC.cats.cat07.sch.n === 5) && await page.locator('.sheet-wrap.on').count() === 0, 'после ввода числа «Сохранить» срабатывает с первого раза');
    // шапка другого дня — в одну строку
    await page.evaluate(() => { VIEW.tday = '2026-12-18'; go('today'); }); await page.waitForTimeout(300);
    ok(await page.evaluate(() => { const e = document.querySelector('.eyebrow').getBoundingClientRect(), b = document.querySelector('.top-r').getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(document.querySelector('.eyebrow')); const t = r.getBoundingClientRect(); return e.height < 26 && t.right <= b.left; }), '«Вчера»: день недели и дата — в одну строку и не под кнопкой');
    await shot(page, 'yesterday');
    // второй палец посреди листания не оставляет лишнего
    { const c = await page.context().newCDPSession(page);
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 500, id: 1 }] });
      for (let i = 1; i <= 4; i++) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300 - i * 20, y: 500, id: 1 }] });
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 220, y: 500, id: 1 }, { x: 100, y: 600, id: 2 }] });
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(600); await c.detach();
      ok(await page.locator('.pg-nb').count() === 0 && await page.evaluate(() => !document.querySelector('#tswipe').style.transform), 'второй палец во время листания — экран не остаётся сдвинутым'); }
    // повторное касание «Календарь» — к сегодня, а не в начало листа
    await tab(page, 'cal'); await page.evaluate(() => window.scrollBy(0, 2500)); await page.waitForTimeout(300);
    await tab(page, 'cal'); await page.waitForTimeout(1200);
    ok(await page.evaluate(() => { const r = document.querySelector('.cd.now').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }), 'повторное касание «Календарь» возвращает к сегодняшнему дню');
    // окно было открыто, когда наступил новый день
    await tab(page, 'today'); await page.evaluate(() => sheetCat('cat05')); await page.waitForTimeout(300);
    await page.clock.setSystemTime(new Date('2026-12-20T08:00:00+08:00')); await page.evaluate(() => wake());
    await closeAll(page);
    ok(await has(page, '.eyebrow', '20 декабря'), 'наступил новый день при открытом окне — закрыли, экран уже сегодняшний');
    // копия возвращает удалённое, а живое не удаляет
    ok(await page.evaluate(() => {
      const copy = JSON.parse(JSON.stringify(DOC)); copy.pet.birth = '2023-04-12'; copy.pet.note = 'Заметка'; copy.cats.cat08.d = 1; copy.cats.cat08.u = Date.now() + 1e7;
      delCat('cat02'); DOC.pet = { name: 'Барсик', birth: '', note: '', u: Date.now() + 2e7 }; store.set('pushed', 5);
      importDoc(copy);
      return !DOC.cats.cat02.d && !DOC.cats.cat08.d && DOC.pet.birth === '2023-04-12' && DOC.pet.note === 'Заметка' && store.get('pushed') === 0;
    }), 'восстановление из копии возвращает удалённую категорию, не удаляет живую, берёт день рождения и отправит всё на второй телефон');
    await ctx.close();
  }

  // ================= два телефона =================
  if (part('two', 'Два телефона')) {
    const A = await open({ doc: demo(), clock: true }), B = await open({ clock: true });
    await tab(A.page, 'set'); await tap(A.page, '[data-a="set-more"]'); await tap(A.page, '[data-a="share"]'); await tap(A.page, '[data-a="fam-new"]', 1200);
    const code = (await text(A.page, '.code-box b')).trim();
    ok(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test(code), 'первый телефон получил код семьи');
    ok(await A.page.evaluate(() => store.get('dirty') === false && store.get('seq') > 0), 'журнал первого телефона ушёл на сервер');
    await audit(A.page, 'окно с кодом'); await shot(A.page, 'share-code');
    await closeAll(A.page);

    await tap(B.page, '[data-a="intro-code"]');
    await B.page.fill('.code-inp', 'ABCD-EFGH-2345'); await tap(B.page, '[data-a="fam-join"]', 900);
    ok(await has(B.page, '#toast.on', 'Такого кода нет'), 'неверный код — понятное сообщение');
    await B.page.fill('.code-inp', code.toLowerCase().replace(/-/g, ' ')); await tap(B.page, '[data-a="fam-join"]', 1200);
    ok(await B.page.evaluate(() => DOC.pet.name === 'Барсик' && Core.cats(DOC).length === 8 && TAB === 'today'), 'второй телефон по коду получил весь журнал');
    ok(await has(B.page, '.tasks .task', 'От глистов'), 'на втором телефоне те же дела');

    await tap(B.page, '.task[data-id="cat02"] .go', 2600);
    await A.page.evaluate(() => Sync.run()); await A.page.waitForTimeout(600);
    await tab(A.page, 'today');
    ok(!(await has(A.page, '.tasks .task', 'От глистов')) && await has(A.page, 'section:has-text("Сделано сегодня")', 'От глистов'), 'отметка со второго телефона видна на первом');

    apiDown = true;
    await tap(A.page, '.task[data-id="cat03"] .go', 2600);
    ok(await A.page.evaluate(() => store.get('dirty') === true && Sync.ok === false), 'без связи правка остаётся на телефоне и ждёт');
    await tab(A.page, 'set'); await tap(A.page, '[data-a="set-more"]');
    ok(await has(A.page, '.sheet-wrap.on .rows', 'Нет связи'), 'в «Настройки → Ещё» сказано, что связи нет');
    await closeAll(A.page);
    apiDown = false;
    await A.page.evaluate(() => Sync.run()); await A.page.waitForTimeout(700);
    ok(await A.page.evaluate(() => store.get('dirty') === false), 'связь вернулась — правка ушла');
    await B.page.evaluate(() => Sync.run()); await B.page.waitForTimeout(600);
    ok(await B.page.evaluate(() => Core.alive(DOC.recs).some((r) => r.cat === 'cat03' && r.date === '2026-12-19')), 'и дошла до второго телефона');
    ok(await A.page.evaluate(() => Core.canon(DOC)) === await B.page.evaluate(() => Core.canon(DOC)), 'журналы на двух телефонах совпадают');
    apiLog.length = 0;
    await A.page.evaluate(() => Sync.run()); await A.page.waitForTimeout(400);
    ok(apiLog.length === 1 && !JSON.parse(apiLog[0]).ch && JSON.parse(apiLog[0]).v === 2, 'без правок телефон шлёт только номер, а не журнал');
    await A.page.evaluate(() => markDone('cat07')); await A.page.waitForTimeout(2600);
    const sent = apiLog.map((t) => JSON.parse(t)).filter((b) => b.ch);
    ok(sent.length === 1 && Core_size(sent[0].ch) === 1 && sent[0].ch.recs, 'одна отметка — уходит одна запись (' + (sent[0] ? Core_size(sent[0].ch) : 0) + ')');
    await B.page.evaluate(() => Sync.run()); await B.page.waitForTimeout(500);
    // оба поправили разное одновременно — ничего не теряется
    await A.page.evaluate(() => markDone('cat05')); await B.page.evaluate(() => markDone('cat08'));
    await A.page.waitForTimeout(2200);
    await A.page.evaluate(() => Sync.run()); await B.page.evaluate(() => Sync.run()); await A.page.waitForTimeout(500); await A.page.evaluate(() => Sync.run()); await A.page.waitForTimeout(500);
    ok(await A.page.evaluate(() => Core.canon(DOC)) === await B.page.evaluate(() => Core.canon(DOC)) && await A.page.evaluate(() => IDX.last.cat05 === '2026-12-19' && IDX.last.cat08 === '2026-12-19'), 'одновременные правки с двух телефонов объединились');
    ok(![...kvMap.keys(), ...kvMap.values()].some((x) => x.includes(code.replace(/-/g, ''))), 'на сервере код семьи не хранится');
    // отключить телефон
    await tab(B.page, 'set'); await tap(B.page, '[data-a="set-more"]'); await tap(B.page, '[data-a="share"]'); await tap(B.page, '[data-a="fam-leave"]'); await tap(B.page, '[data-a="ask-yes"]', 600);
    ok(await B.page.evaluate(() => !famCode() && Core.cats(DOC).length === 8), 'телефон отключается от журнала, записи на нём остаются');
    await A.ctx.close(); await B.ctx.close();
  }

  // ================= исправления версии 16 =================
  if (part('fix', 'Исправления версии 16')) {
    // один приём отметили на двух телефонах без связи
    const A = await open({ doc: demo(), clock: true }), B = await open({ clock: true });
    await A.page.evaluate(() => Sync.create()); await A.page.waitForTimeout(300);
    const code = await A.page.evaluate(() => famCode());
    await B.page.evaluate(async (c) => { await Sync.join(c, true); go('today'); }, code);
    const swap = async () => { for (let i = 0; i < 2; i++) for (const x of [A, B]) { await x.page.evaluate(() => Sync.run()); await x.page.waitForTimeout(250); } await A.page.waitForTimeout(1900); for (const x of [A, B, A]) { await x.page.evaluate(() => Sync.run()); await x.page.waitForTimeout(250); } };
    const SL = '2026-12-19T21:00';
    const both = async (f, a) => [await A.page.evaluate(f, a), await B.page.evaluate(f, a)];
    const live = (s) => Core.alive(DOC.recs).filter((r) => r.slot === s).length;
    const lit = (s) => { VIEW.hist = 'all'; TAB = 'today'; VIEW.tday = ''; render(); return document.querySelector('.go[data-slot="' + s + '"]').classList.contains('on'); };
    const hist = (d) => { TAB = 'hist'; render(); return [...document.querySelectorAll('.hday')].filter((x) => +x.querySelector('.hday-d b').textContent === d).flatMap((x) => [...x.querySelectorAll('.row')]).map((x) => x.innerText).filter((x) => /приём/.test(x)).join(); };
    const setTime = (x, t) => x.page.clock.setSystemTime(new Date('2026-12-19T' + t + ':00+08:00'));
    const mark = async (ta, tb) => { apiDown = true; await setTime(A, ta); await setTime(B, tb); await both((s) => toggleDose('cat04', s), SL); apiDown = false; await swap(); };
    await mark('21:02', '21:02');
    ok((await both(live, SL)).join() === '2,2', 'обе записи остались в журнале');
    ok((await both(hist, 19)).every((t) => /2 приёма: 09:00, 21:00$/.test(t.trim())), 'приём, отмеченный на обоих телефонах, в «Истории» один раз');
    await A.page.evaluate((s) => toggleDose('cat04', s), SL);
    ok(await A.page.evaluate(lit, SL) === false, 'отметка снимается одним касанием');
    await swap();
    ok((await both(lit, SL)).join() === 'false,false' && (await both(live, SL)).join() === '0,0', 'снятая отметка снята на обоих телефонах и не вернулась после обмена');
    await mark('21:04', '21:30');
    ok((await both(hist, 19)).every((t) => /3 приёма: 09:00, 21:00, 21:00$/.test(t.trim())), 'отметили в разное время — видны обе');
    await B.page.evaluate((s) => toggleDose('cat04', s), SL); await swap();
    ok((await both(live, SL)).join() === '0,0', 'и обе снимаются одним касанием');
    // первый отметил и снял без связи, второй отметил раньше, чем первый снял
    apiDown = true;
    await setTime(A, '21:40'); await setTime(B, '21:41'); await both((s) => toggleDose('cat04', s), SL);
    await setTime(A, '21:45'); await A.page.evaluate((s) => toggleDose('cat04', s), SL);
    apiDown = false; await swap();
    ok((await both(lit, SL)).join() === 'false,false', 'сняли после чужой отметки — она не возвращается');
    await setTime(B, '21:50'); await B.page.evaluate((s) => toggleDose('cat04', s), SL); await swap();
    ok((await both(lit, SL)).join() === 'true,true', 'отметили заново — отметка держится на обоих');
    ok(await A.page.evaluate(() => Core.canon(DOC)) === await B.page.evaluate(() => Core.canon(DOC)), 'журналы совпадают');

    // правка со второго телефона посреди свайпа
    await A.page.evaluate(() => { TAB = 'today'; VIEW.tday = ''; render(); window.scrollTo(0, 0); });
    const y = await A.page.evaluate(() => { const r = document.querySelector('#tswipe .hero').getBoundingClientRect(); return Math.round(r.top + r.height / 2); });
    const c = await A.ctx.newCDPSession(A.page), touch = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await B.page.evaluate(() => { markDone('cat05'); return Sync.run(); }); await B.page.waitForTimeout(300);
    await touch('touchStart', 320); for (let i = 1; i <= 5; i++) await touch('touchMove', 320 - i * 15);
    await A.page.evaluate(() => Sync.run()); await A.page.waitForTimeout(200);
    const mid = await A.page.evaluate(moved, '#tswipe');
    for (let i = 6; i <= 14; i++) await touch('touchMove', 320 - i * 15);
    await touch('touchEnd'); await A.page.waitForTimeout(1500);
    ok(mid && await A.page.evaluate(() => shownDay() === '2026-12-20'), 'пришла правка посреди свайпа — день всё равно листается');
    await A.page.evaluate(() => showDay(todayStr())); await A.page.waitForTimeout(900);
    ok(await has(A.page, 'section:has-text("Сделано сегодня")', 'Мытьё'), 'и сама правка видна');
    await A.ctx.close(); await B.ctx.close();

    // «в прошлый раз» после перелёта: запись сделана на Бали 19 декабря вечером
    const fly = demo(); fly.recs.rec0099 = { id: 'rec0099', cat: 'cat05', date: '2026-12-19', time: '10:00', what: '', dose: '', note: '', u: 5 };
    for (const [tz, want, what] of [['Asia/Makassar', 'В прошлый раз — 19 декабря', 'на Бали'], ['America/Los_Angeles', 'В прошлый раз — 19 декабря', 'на западе ещё 18-е'], ['Pacific/Kiritimati', 'В прошлый раз — 19 декабря', 'на востоке тот же день'], ['Pacific/Kiritimati', 'В прошлый раз — 19 декабря, 1 день назад', 'на востоке уже 20-е', 6]]) {
      const F = await open({ doc: fly, clock: true, tz });
      if (tz.startsWith('Pacific')) { await F.page.clock.setSystemTime(new Date(Date.parse(want.includes('назад') ? '2026-12-20T09:00:00+14:00' : '2026-12-19T23:00:00+14:00'))); }
      await F.page.evaluate(() => sheetCat('cat05'));
      const got = await text(F.page, '.sheet-wrap.on .when');
      ok(got === want, 'после перелёта «в прошлый раз» (' + what + '): ' + got);
      await F.ctx.close();
    }

    // поворот экрана в календаре
    for (const [n, w, h] of [['iPhone', 393, 852], ['iPad', 834, 1194]]) for (const mode of ['m', 'y']) {
      const R = await open({ doc: demo(), clock: true, w, h }), p = R.page;
      await tab(p, 'cal'); if (mode === 'y') await tap(p, '[data-a="cal-mode"][data-id="y"]', 500);
      const want = mode === 'y' ? '2026-01' : '2026-05';
      await p.evaluate((m) => calScrollTo(m), want); await p.waitForTimeout(300);
      const top = () => p.evaluate(() => calSecs().find((s) => s.getBoundingClientRect().bottom > calHeadH() + 20).dataset.m);
      const seen = [await top()];
      for (const [a, b] of [[h, w], [w, h], [h, w], [w, h]]) { await p.setViewportSize({ width: a, height: b }); await p.waitForTimeout(350); seen.push(await top()); }
      ok(seen.every((x) => x === want), n + ', вид «' + (mode === 'y' ? 'Год' : 'Месяц') + '»: поворот туда и обратно — то же место (' + seen.join(', ') + ')');
      await R.ctx.close();
    }

    // календарь: лист целиком, а дни — только рядом с экраном; место под остальные — точно той же высоты
    for (const [n, w, h] of SIZES.concat([['iphone15-land', 852, 393]])) for (const mode of ['m', 'y']) {
      const K = await open({ doc: demo(), clock: true, w, h }), p = K.page;
      await tab(p, 'cal'); if (mode === 'y') await tap(p, '[data-a="cal-mode"][data-id="y"]', 300);
      const r = await p.evaluate(async (mode) => {
        const secs = calSecs(), frame = () => new Promise((z) => requestAnimationFrame(() => requestAnimationFrame(z)));
        const waits = secs.filter((s) => s.dataset.wait).length, hs = secs.map((s) => s.offsetHeight), H0 = document.documentElement.scrollHeight;
        // листаем вверх и вниз рывками по две трети экрана: на экране нет пустых месяцев, а сам лист не сдвигается
        let blank = 0, jump = 0;
        for (const dir of [-1, 1]) for (let i = 0; i < 14; i++) {
          const mark = calSecs().find((s) => s.getBoundingClientRect().bottom > innerHeight / 2), t0 = mark.getBoundingClientRect().top, y0 = scrollY, step = Math.max(-y0, dir * innerHeight * 0.66), from = CAL.from;
          scrollBy(0, step); await frame();
          if (calSecs().some((s) => { const b = s.getBoundingClientRect(); return s.dataset.wait && b.bottom > 0 && b.top < innerHeight; })) blank++;
          if (from === CAL.from && Math.abs(mark.getBoundingClientRect().top - (t0 - (scrollY - y0))) > 1) jump++;
        }
        if (typeof calFill === 'function') calSecs().forEach(calFill);
        return { waits, n: secs.length, same: secs.every((s, i) => s.offsetHeight === hs[i]), blank, jump, cells: mode === 'y' ? document.querySelectorAll('.md').length : document.querySelectorAll('[data-a="cal-day"]').length, days: calSecs().reduce((k, s) => k + (mode === 'y' ? Core.diff((+s.dataset.m.slice(0, 4) + 1) + '-01-01', s.dataset.m + '-01') : Core.diff(Core.addMonths(s.dataset.m + '-01', 1), s.dataset.m + '-01')), 0) };
      }, mode);
      ok((mode === 'y' ? r.waits >= 0 : r.waits > r.n / 2) && r.same && !r.blank && !r.jump && r.cells === r.days, n + ', календарь «' + (mode === 'y' ? 'Год' : 'Месяц') + '»: открывается без лишней работы, при прокрутке нет пустых месяцев и сдвигов ' + JSON.stringify(r));
      await K.ctx.close();
    }

    // лента фильтров «Истории»
    const H = await open({ doc: demo(), clock: true });
    await tab(H.page, 'hist');
    await H.page.locator('.hscroll .chip').last().click(); await H.page.waitForTimeout(200);
    ok(await H.page.evaluate(() => { const r = document.querySelector('.hscroll .on').getBoundingClientRect(); return document.querySelector('.hscroll').scrollLeft > 50 && r.left >= 0 && r.right <= innerWidth + 1; }), '«История»: выбранный фильтр остаётся на виду, лента не прыгает');
    await H.ctx.close();
  }

  // ================= новые сутки — «Сегодня» на сегодняшнем дне (версия 17) =================
  if (part('day', 'Новые сутки')) {
    const BALI = 'Asia/Makassar', LA = 'America/Los_Angeles', EAST = 'Pacific/Kiritimati';
    // телефон, у которого можно менять часы, пояс и сворачивать приложение
    async function phone(iso, tz) {
      const X = await open({ doc: demo(), clock: true, tz: null }), p = X.page, c = await X.ctx.newCDPSession(p);
      const zone = (z) => c.send('Emulation.setTimezoneOverride', { timezoneId: z });
      const vis = (v) => p.evaluate((s) => { Object.defineProperty(document, 'visibilityState', { value: s, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
      const at = (t) => p.clock.setSystemTime(new Date(t));
      await zone(tz || BALI); await at(iso); await p.evaluate(() => { go('today'); }); await vis('hidden'); await vis('visible'); await p.waitForTimeout(100);
      return { ctx: X.ctx, page: p, c, zone, vis, at, day: () => p.evaluate(() => shownDay() + ' ' + document.querySelector('#app h1').textContent),
        look: async (d) => { await p.evaluate((x) => { VIEW.tday = x; render(); }, d); }, away: async (t, z) => { await vis('hidden'); if (z) await zone(z); await at(t); await vis('visible'); await p.waitForTimeout(150); } };
    }
    let P = await phone('2026-12-19T10:00:00+08:00');
    await P.look('2026-12-18'); await P.page.evaluate(() => window.scrollTo(0, 40));
    const y0 = await P.page.evaluate(() => window.scrollY);
    await P.away('2026-12-19T22:00:00+08:00');
    ok(await P.day() === '2026-12-18 Вчера' && await P.page.evaluate(() => window.scrollY) === y0, 'вернулись в те же сутки — просмотренный день и место на экране прежние');
    await P.away('2026-12-22T09:00:00+08:00');
    ok(await P.day() === '2026-12-22 Сегодня' && await P.page.evaluate(() => window.scrollY) === 0, 'вернулись через три дня — открыт сегодняшний день: ' + await P.day());
    await P.look('2026-12-25'); await P.away('2026-12-23T00:05:00+08:00');
    ok(await P.day() === '2026-12-23 Сегодня', 'смотрели будущий день, вернулись после полуночи — сегодняшний');
    // возвращение, при котором часы приложения сработали раньше события
    await P.look('2026-12-20'); await P.vis('hidden'); await P.at('2026-12-24T09:00:00+08:00');
    await P.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); wake(); document.dispatchEvent(new Event('visibilitychange')); });
    ok(await P.day() === '2026-12-24 Сегодня', 'проверка по часам опередила событие возврата — всё равно сегодняшний');
    await P.page.evaluate(() => go('cal')); await P.page.evaluate(() => { VIEW.tday = '2026-12-20'; render(); }); await P.away('2026-12-25T09:00:00+08:00');
    ok(await P.page.evaluate(() => TAB === 'cal' && !VIEW.tday && document.querySelector('.cd.now').dataset.d === '2026-12-25'), 'был открыт календарь — он и остаётся, сегодняшний день в нём новый');
    await P.ctx.close();

    // полночь при открытом приложении
    P = await phone('2026-12-19T23:59:20+08:00');
    await P.page.clock.runFor(70000);
    ok(await P.day() === '2026-12-20 Сегодня', 'полночь при открытом приложении — «Сегодня» перешло на новый день');
    await P.look('2026-12-17'); await P.at('2026-12-20T23:59:20+08:00'); await P.page.clock.runFor(70000);
    ok((await P.day()).startsWith('2026-12-17'), 'смотрят другой день, и наступила полночь — день из-под рук не уходит');
    await P.ctx.close();

    // открыто окно с заметкой
    P = await phone('2026-12-19T10:00:00+08:00');
    await P.look('2026-12-18'); await P.page.evaluate(() => ACT.rec({ dataset: { id: 'rec0009' } })); await P.page.waitForTimeout(400);
    await P.page.fill('.sheet-wrap.on [data-f="note"]', 'пишу заметку');
    await P.away('2026-12-21T09:00:00+08:00'); await P.page.clock.runFor(2000);
    ok((await P.day()).startsWith('2026-12-18') && await P.page.inputValue('.sheet-wrap.on [data-f="note"]') === 'пишу заметку', 'открыто окно — набранная заметка и день под ним на месте');
    await P.page.locator('.sheet-wrap.on [data-a="rec-save"]').click(); await P.page.clock.runFor(1000); await P.page.waitForTimeout(100);
    ok(await P.day() === '2026-12-21 Сегодня' && await P.page.evaluate(() => DOC.recs.rec0009.note === 'пишу заметку' && DOC.recs.rec0009.date === '2026-12-18'), 'сохранили — заметка в своей записи, открылся сегодняшний день');
    // начатый жест
    await P.look('2026-12-18');
    const y = await P.page.evaluate(() => { const r = document.querySelector('#tswipe .hero').getBoundingClientRect(); return Math.round(r.top + r.height / 2); });
    const touch = (type, x) => P.c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await P.vis('hidden'); await P.at('2026-12-22T09:00:00+08:00');
    await touch('touchStart', 320); for (let i = 1; i <= 5; i++) await touch('touchMove', 320 - i * 15);
    await P.vis('visible'); await P.page.waitForTimeout(100);
    ok(await P.page.evaluate(moved, '#tswipe') && await P.page.evaluate(() => shownDay()) === '2026-12-18', 'начатый жест не обрывается');
    for (let i = 6; i <= 14; i++) await touch('touchMove', 320 - i * 15);
    await touch('touchEnd'); await P.page.waitForTimeout(700); await P.page.clock.runFor(1000); await P.page.waitForTimeout(100);
    ok(await P.day() === '2026-12-22 Сегодня', 'жест закончился — открылся сегодняшний день: ' + await P.day());
    await P.ctx.close();

    // перелёты
    P = await phone('2026-12-19T20:00:00+08:00');
    await P.look('2026-12-17'); await P.away('2026-12-19T21:00:00+08:00', EAST);
    ok(await P.day() === '2026-12-20 Сегодня', 'перелёт на восток, там уже 20-е — открыт сегодняшний день');
    await P.look('2026-12-17'); await P.away('2026-12-20T03:00:00+08:00');
    ok((await P.day()).startsWith('2026-12-17'), 'там же, те же сутки — просмотренный день остаётся');
    await P.zone(BALI); await P.at('2026-12-19T08:00:00+08:00'); await P.vis('hidden'); await P.vis('visible'); await P.look('2026-12-16');
    await P.away('2026-12-19T10:00:00+08:00', LA);
    ok(await P.day() === '2026-12-18 Сегодня', 'перелёт на запад, там ещё 18-е — открыт сегодняшний день: ' + await P.day());
    await P.look('2026-12-16'); await P.away('2026-12-19T12:00:00+08:00');
    ok((await P.day()).startsWith('2026-12-16'), 'на западе те же сутки — просмотренный день остаётся');
    await P.ctx.close();

    // обновление в фоне: сутки те же и другие
    for (const [back, want, what] of [['2026-12-19T12:00:00+08:00', '2026-12-18', 'те же сутки — тот же день'], ['2026-12-21T12:00:00+08:00', '2026-12-21', 'новые сутки — сегодняшний день']]) {
      const U = await open({ doc: demo(), clock: true }), p = U.page;
      await p.evaluate(() => { VIEW.tday = '2026-12-18'; render(); window.scrollTo(0, 40); }); const y1 = await p.evaluate(() => window.scrollY);
      await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      await p.clock.setSystemTime(new Date(back));
      put('2026-01-09·iiiiiiii', '9');
      await p.evaluate(() => { window.__upd.check(); });
      const came = await p.waitForFunction(() => window.__upd && window.__upd.build === '2026-01-09·iiiiiiii', null, { timeout: 6000 }).then(() => true, () => false);
      await p.waitForTimeout(300);
      const r = await p.evaluate(() => [shownDay(), window.scrollY]);
      ok(came && r[0] === want && r[1] === (want === '2026-12-18' ? y1 : 0), 'обновилось в фоне, ' + what + ' (' + r.join(', ') + ')');
      await U.ctx.close(); put('2026-01-01·aaaaaaaa');
    }
  }

  // ================= большой журнал: обмен частями (версия 16) =================
  if (part('big', 'Большой журнал')) {
    const N = 5000, big = demo();
    for (let i = 0; i < N; i++) { const id = 'big' + String(i).padStart(6, '0'), d = new Date(Date.UTC(2026, 11, 19) - Math.floor(i / 4) * 864e5).toISOString().slice(0, 10); big.recs[id] = { id, cat: 'cat05', date: d, time: '12:00', what: 'Шампунь для чувствительной кожи', dose: '1 колпачок', note: '', u: 1000 + Math.floor(i / 3) }; } // время правки у соседних — одно
    const total = Object.keys(big.recs).length;
    const same = async (a, b) => await a.evaluate(() => Core.canon(DOC)) === await b.evaluate(() => Core.canon(DOC));
    const idle = (p, ms) => p.waitForFunction(() => Sync.ok === true && store.get('dirty') === false && Sync.state === 'idle', null, { timeout: ms || 40000 }).then(() => true, () => false);
    const A = await open({ doc: big });
    apiLog.length = 0;
    await A.page.evaluate(() => Sync.create());
    await A.page.waitForTimeout(2200);
    apiDown = true; await A.page.waitForTimeout(3300); // связь пропала посередине
    const half = await A.page.evaluate(() => ({ dirty: store.get('dirty'), ok: Sync.ok, code: famCode() }));
    const onServer = async () => (await A.page.evaluate(([c]) => api('/v1/sync', { v: 2, since: 0 }, c), [half.code])).data.ch;
    apiDown = false;
    const n1 = Object.keys((await onServer()).recs).length;
    ok(half.dirty === true && half.ok === false && n1 > 0 && n1 < total, 'связь пропала посередине — часть на сервере (' + n1 + ' из ' + total + '), остальное ждёт');
    await A.page.reload(); // и приложение закрыли
    ok(await idle(A.page), 'связь вернулась — остаток дошёл сам');
    const sent = apiLog.map((t) => JSON.parse(t)).filter((b) => b.ch).reduce((n, b) => n + Object.keys(b.ch.recs || {}).length, 0);
    const srv = await onServer(), first = Object.keys((JSON.parse(apiLog.find((t) => JSON.parse(t).ch)).ch || {}).recs || {}).length;
    ok(Object.keys(srv.recs).length === total && Object.keys(srv.cats).length === 8 && srv.pet.name === 'Барсик', 'на сервере весь журнал, без пропусков и повторов');
    ok(sent <= total + 700, 'досылается только остаток (ушло записей ' + sent + ')');
    ok(apiLog.every((t) => Buffer.byteLength(t) < 200000), 'каждая часть небольшая');
    const B = await open({});
    ok(await B.page.evaluate((c) => Sync.join(c, true), half.code) === 'ok' && await same(A.page, B.page), 'второй телефон получил весь журнал');
    apiLog.length = 0;
    await B.page.evaluate(() => markDone('cat08'));
    await B.page.waitForTimeout(2400);
    const b1 = apiLog.map((t) => JSON.parse(t)).filter((b) => b.ch);
    ok(await idle(B.page, 5000) && b1.length === 1 && Core_size(b1[0].ch) === 1, 'первая отметка после подключения — уходит одна запись, а не весь журнал');
    // телефон с прежней версией: шлёт изменения одним куском и получает всё новое
    const old = await A.page.evaluate(([c]) => api('/v1/sync', { v: 2, since: 1, ch: { cats: {}, visits: {}, recs: { oldphone01: { id: 'oldphone01', cat: 'cat08', date: '2026-12-18', time: '08:00', what: '', dose: '', note: '', u: Date.now() } } } }, c), [half.code]);
    ok(old.ok && first + Object.keys(old.data.ch.recs).length === total + 2, 'телефон с прежней версией получает все части');
    await A.page.evaluate(() => Sync.run()); await B.page.evaluate(() => Sync.run()); await A.page.waitForTimeout(700);
    ok(await A.page.evaluate(() => !!DOC.recs.oldphone01) && await same(A.page, B.page), 'и его запись доходит до обоих, журналы совпадают');
    await A.ctx.close(); await B.ctx.close();
  }

  // ================= напоминания =================
  if (part('push', 'Напоминания')) {
    const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const I = await open({ doc: demo(), clock: true, ua: IPHONE });
    await I.page.evaluate(() => { delete window.PushManager; });
    ok(await has(I.page, '.banner', 'Добавьте на экран «Домой»'), 'iPhone в Safari: подсказка добавить на экран «Домой»');
    await shot(I.page, 'banner-home');
    await tap(I.page, '.banner');
    ok(await has(I.page, '.sheet-wrap.on', 'На экран „Домой“') && await I.page.locator('.step').count() === 3, 'по касанию — три шага, как добавить');
    await audit(I.page, 'как включить на iPhone'); await shot(I.page, 'push-help');
    await closeAll(I.page);
    await tap(I.page, '.banner .x', 250);
    ok(await I.page.locator('.banner').count() === 0, 'подсказка закрывается крестиком');
    await I.page.reload(); await I.page.waitForTimeout(250);
    ok(await I.page.locator('.banner').count() === 0, 'и больше не появляется');
    await I.ctx.close();
    const D = await open({ doc: demo(), clock: true });
    await tab(D.page, 'set');
    await tap(D.page, '[data-a="push-toggle"]', 700);
    ok(await has(D.page, '#toast.on', 'Уведомления запрещены') || await has(D.page, '#toast.on', 'не умеет'), 'уведомления запрещены — сказано, где разрешить');
    await D.ctx.close();
  }

  // ================= заставка =================
  if (part('splash', 'Заставка')) {
  const geom = (page) => page.evaluate(() => {
    const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
    const I = window.SplashScene.info, q = (b) => (b ? { l: b[0], t: b[1], r: b[2], b: b[3] } : null), hint = document.querySelector('.sp-hint'), hs = getComputedStyle(hint), sub = getComputedStyle(document.querySelector('.sp-sub'));
    return { W: innerWidth, H: innerHeight, word: q(I.word), sub: r('.sp-sub'), bar: r('.sp-bar'), hint: r('.sp-hint'), cv: r('.sp-cv'), ball: q(I.ball), paw: q(I.paw), side: I.side, full: I.full, light: I.light,
      subPx: parseFloat(sub.fontSize), hintPx: parseFloat(hs.fontSize), hintOp: hs.visibility === 'hidden' ? 0 : +hs.opacity, subOp: +sub.opacity };
  });
  const LIGHT = { iphone15: 'morning', 'ipad-land': 'night' };
  for (const [name, w, h] of QUICK ? SIZES.slice(0, 1) : SIZES) {
    const { ctx, page } = await open({ w, h, splash: true, doc: demo(), dpr: name === 'iphone15' ? 2 : 1, query: '?light=' + (LIGHT[name] || 'day') });
    await page.waitForFunction(() => window.SplashScene.born, null, { timeout: 8000, polling: 20 }); // отсчёт — от начала движения
    const t0 = Date.now(), at = (t) => page.waitForFunction((v) => window.SplashScene.ms >= v, t, { timeout: 20000, polling: 20 }); // по часам самой сцены
    await at(1200); await shot(page, 'splash-' + name + '-roll');
    await at(4600); // лапка накрыла клубок
    let g = await geom(page);
    ok(g.full && g.side === 'back' && g.ball.r > g.paw.l && g.ball.l < g.paw.r && g.ball.b > g.paw.t && g.paw.t < g.ball.b - (g.ball.b - g.ball.t) * 0.4, name + ': лапка накрыла клубок');
    ok(g.hintOp < 0.05, name + ': до 5-й секунды «Коснитесь, чтобы начать» не видно');
    await page.mouse.click(w / 2, h / 2); await page.waitForTimeout(100);
    ok(await page.locator('#splash:not(.out)').count() === 1, name + ': касание до 5-й секунды заставку не закрывает');
    await shot(page, 'splash-' + name + '-catch');
    await at(9000);
    g = await geom(page);
    const inside = ['word', 'sub', 'bar', 'hint'].every((k) => g[k].l >= 0 && g[k].r <= g.W + 0.5 && g[k].t >= 0 && g[k].b <= g.H);
    const order = g.word.b <= g.sub.t + 1 && g.sub.b <= g.bar.t + 1 && g.bar.b <= g.hint.t + 1 && g.hint.b < g.ball.t && g.side === 'palm' && g.hint.b < g.paw.t && g.paw.l > 0 && g.cv.b >= g.H && g.cv.w === g.W;
    ok(inside && order, name + ': заставка — всё на экране, ничего не перекрывается');
    ok(Math.abs((g.word.l + g.word.r) / 2 - g.W / 2) < 3 && Math.abs((g.sub.l + g.sub.r) / 2 - g.W / 2) < 2, name + ': название и подпись по центру');
    ok(g.sub.h < g.subPx * 1.8 && g.subPx >= 15 && g.hintPx >= 16 && g.subOp > 0.95 && g.hintOp > 0.85, name + ': подпись в одну строку и читаемая, подсказка видна');
    await shot(page, 'splash-' + name + '-end');
    if (name === 'iphone15' || name === 'ipad-land') {
      await page.waitForFunction(() => !document.querySelector('#splash'), null, { timeout: 5000 }).catch(() => {});
      const dt = Date.now() - t0;
      ok(await page.locator('#splash').count() === 0 && dt > 9700 && dt < 14000, name + ': без касания заставка закрылась сама через 10 с (' + (dt / 1000).toFixed(1) + ')');
      ok(await page.locator('#tabs').isVisible(), name + ': под заставкой — готовое приложение');
    } else {
      await page.mouse.click(w / 2, h / 2); await page.waitForTimeout(700);
      ok(await page.locator('#splash').count() === 0, name + ': касание после подсказки сразу открывает приложение');
    }
    await ctx.close();
  }
  { // движение по кадрам: клубок только замедляется, крутится ровно на пройденный путь и ни в один миг не темнеет; лапа — живая и без рывков
    const P = await open({ splash: true, doc: demo(), query: '?light=day' });
    await P.page.waitForFunction(() => window.SplashScene.born, null, { timeout: 8000 });
    const m = await P.page.evaluate(() => {
      const cv = document.querySelector('.sp-cv'), gl = cv.getContext('webgl'), k = cv.width / innerWidth, x = [], bad = [], still = [], paw = [], size = []; let prev = null;
      for (let i = 0; i < 600; i++) {
        window.SplashScene.seek(i * 1000 / 60); const I = window.SplashScene.info, b = I.ball, R = (b[2] - b[0]) / 2, X = (b[0] + b[2]) / 2, Y = (b[1] + b[3]) / 2; x.push([X, Y]); paw.push(I.side === 'back' ? [(I.paw[0] + I.paw[2]) / 2, I.paw[1]] : null); size.push(I.side + (I.paw[2] - I.paw[0]).toFixed(1));
        if (i % 4 || i > 250 || X < R * 0.3 || X > innerWidth - R * 0.3) { prev = null; continue; }
        const n = Math.floor(R * 0.5 * k), d = new Uint8Array(n * n * 4); gl.readPixels(Math.round(X * k - n / 2), Math.round(cv.height - Y * k - n / 2), n, n, gl.RGBA, gl.UNSIGNED_BYTE, d); let sum = 0, dark = 0, diff = 0;
        for (let q = 0; q < d.length; q += 4) { const y = d[q] * 0.3 + d[q + 1] * 0.59 + d[q + 2] * 0.11; sum += y; if (y < 40) dark++; if (prev && prev.length === d.length) diff += Math.abs(d[q] - prev[q]); }
        if (sum / (n * n) < 95 || dark / (n * n) > 0.02) bad.push(i); if (prev && prev.length === d.length && diff / (n * n) < 6) still.push(i); prev = d;
      }
      const v = (q) => q.slice(1).map((p, i) => (p && q[i] ? Math.hypot(p[0] - q[i][0], p[1] - q[i][1]) * 60 : 0));
      return { bad, still, v: v(x), p: v(paw), alive: new Set(size.slice(60, 400)).size, err: gl.getError() };
    });
    const mean = (a, b) => m.v.slice(a, b).reduce((s, q) => s + q, 0) / (b - a);
    const first = [24, 48, 72, 96, 120].map((i) => mean(i, i + 20)), second = [188, 204, 220, 236].map((i) => mean(i, i + 12));
    ok(first.every((q, i) => !i || q < first[i - 1]) && second.every((q, i) => !i || q < second[i - 1]) && second[3] > 20, 'клубок катится и плавно замедляется (' + first.map(Math.round).join(', ') + ' · ' + second.map(Math.round).join(', ') + ' px/с)');
    ok(!m.bad.length, 'клубок ни разу не темнеет и не пропадает' + (m.bad.length ? ' (сбой на кадрах ' + m.bad.slice(0, 5) + ')' : ''));
    ok(!m.still.length, 'пока катится, крутится без остановок' + (m.still.length ? ' (стоит на кадрах ' + m.still.slice(0, 5) + ')' : ''));
    const jerk = Math.max(...m.p.slice(1, 400).map((q, i) => Math.abs(q - m.p[i])));
    ok(jerk < 700, 'лапка движется без рывков (' + Math.round(jerk) + ')');
    ok(m.alive > 150, 'пальцы живые: кисть меняет форму почти в каждом кадре (' + m.alive + ')');
    ok(m.v.slice(480, 595).every((q) => q < 14), 'под конец клубок лежит спокойно');
    ok(m.err === 0, 'видеочип рисует без ошибок');
    await P.ctx.close();
  }
  { // плавность: после начала движения — ни одной долгой работы, кадр считается за доли миллисекунды
    const P = await open({ splash: true, doc: demo(), query: '?light=day', nogpu: true }); // видеочипа здесь нет, его подменяет процессор — для замера расчётов отрисовку выключаем
    await P.page.evaluate(() => { window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); });
    await P.page.waitForFunction(() => window.SplashScene.ms > 9500, null, { timeout: 25000 });
    const m = await P.page.evaluate(() => ({ long: window.__long.filter((x) => x[0] > window.SplashScene.born).map((x) => Math.round(x[1])), n: document.querySelectorAll('#splash canvas').length }));
    ok(m.long.every((x) => x < 120), 'во время движения ничего не держит экран' + (m.long.length ? ' (' + m.long + ' мс)' : ''));
    ok(m.n === 3, 'вся картина — на одном холсте (ещё два маленьких — полоса загрузки)');
    await P.ctx.close();
  }
  {
    const T = await open({ splash: true, doc: demo(), query: '?light=day' });
    await T.page.waitForFunction(() => window.SplashScene.ms > 1200, null, { timeout: 9000 }); await T.page.setViewportSize({ width: 852, height: 393 }); await T.page.waitForFunction(() => window.SplashScene.info && window.SplashScene.info.word[2] > 500, null, { timeout: 6000 }).catch(() => {});
    await T.page.waitForTimeout(300); const g = await geom(T.page);
    ok(g.W === 852 && g.word.l >= 0 && g.word.r <= 852 && await T.page.evaluate(() => { const S = window.SplashScene; return S.ms > 1300 && S.ms < 4500 && !S.failed; }), 'повернули телефон — сцена перерисована и продолжается с того же места');
    await T.page.waitForFunction(() => window.SplashScene.ms > 5700, null, { timeout: 15000 }); { const q = await geom(T.page); ok(q.hint.b < q.ball.t && q.hintOp > 0.8, 'телефон боком: подсказка не перекрыта клубком'); }
    await T.page.waitForFunction(() => document.querySelector('#splash.can'), null, { timeout: 15000 }); await T.page.mouse.click(200, 200); await T.page.waitForTimeout(700);
    ok(await T.page.locator('#splash').count() === 0, 'и после поворота закрывается касанием');
    const X = await open({ splash: true, doc: demo() });
    await X.page.waitForFunction(() => window.SplashScene.ms > 300, null, { timeout: 9000 }); await X.page.evaluate(() => document.querySelector('.sp-cv').getContext('webgl').getExtension('WEBGL_lose_context').loseContext()); await X.page.waitForTimeout(900);
    ok(await X.page.locator('#splash').count() === 0, 'телефон отобрал видеопамять — сразу приложение, без чёрного экрана');
    await X.ctx.close(); await T.ctx.close();
  }
  { // свет по времени суток
    const L = await open({ splash: true, reduced: true, doc: demo() });
    const want = await L.page.evaluate(() => { const h = new Date().getHours(); return h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 18 ? 'day' : 'night'; });
    await L.page.waitForFunction(() => window.SplashScene.info && window.SplashScene.info.full); await L.page.waitForTimeout(200);
    const g = await geom(L.page);
    ok(g.light === want, 'свет — по времени суток (' + g.light + ')');
    ok(await L.page.locator('#splash.still').count() === 1 && g.full && g.subOp === 1 && g.side === 'palm' && g.paw.t < g.H && g.paw.t > g.hint.b && await L.page.evaluate(() => !document.getAnimations().length), '«уменьшение движения»: сразу последний кадр');
    await shot(L.page, 'splash-reduced');
    await L.ctx.close();
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } }), page = await ctx.newPage();
    await page.addInitScript((api) => { window.__api = api; window.__noSw = true; HTMLCanvasElement.prototype.getContext = () => null; }, API);
    await page.goto(URL0); await page.waitForTimeout(500);
    ok(await page.locator('#splash').count() === 0, 'сцена не нарисовалась — приложение открывается сразу, без заставки');
    await ctx.close();
    const c2 = await browser.newContext({ viewport: { width: 393, height: 852 } }), p2 = await c2.newPage();
    await p2.addInitScript((api) => { window.__api = api; window.__noSw = true; CanvasRenderingContext2D.prototype.quadraticCurveTo = () => { throw new Error('x'); }; }, API);
    await p2.goto(URL0); await p2.waitForTimeout(2500);
    ok(await p2.locator('#splash').count() === 0, 'сбой посреди рисования — тоже сразу приложение');
    await c2.close();
    const V = await open({ splash: true, doc: demo(), query: '?v=2026-01-01·aaaaaaaa' });
    ok(await V.page.locator('#splash').count() === 0, 'после самообновления (?v=) заставки нет');
    await V.ctx.close();
  }
  }

  // ================= самообновление =================
  if (part('upd', 'Самообновление')) {
    const { ctx, page } = await open({ doc: demo() });
    await page.waitForTimeout(2000);
    const at = (b) => page.waitForFunction((x) => window.__upd && window.__upd.build === x, b, { timeout: 6000 }).then(() => true, () => false);
    const build = () => page.evaluate(() => window.__upd.build);
    ok(await page.evaluate(() => window.__upd.on && window.__upd.found === null), 'та же сборка — ничего не происходит');
    put('2026-01-02·bbbbbbbb', '2');
    await tap(page, '.wd[data-d="' + await page.evaluate(() => Core.addDays(Core.addDays(todayStr(), -Core.weekday(todayStr())), Core.weekday(todayStr()) ? 0 : 1)) + '"]', 700);
    const day = await page.evaluate(() => { window.scrollTo(0, 60); return [shownDay(), window.scrollY]; });
    await page.evaluate(() => window.__upd.check()); await page.waitForTimeout(900);
    ok(await build() === '2026-01-01·aaaaaaaa' && await page.evaluate(() => window.__upd.ready), 'новая сборка есть, но человек только что трогал экран — не мешаем');
    await page.evaluate(() => { window.__upd.idle(); window.__upd.tick(); });
    ok(await at('2026-01-02·bbbbbbbb'), 'никто не трогает экран — обновилось само');
    await page.waitForTimeout(700);
    ok(!/[?&]v=/.test(page.url()) && await has(page, '#toast', 'Обновлено до версии 2'), 'адрес чистый, сказано «Обновлено до версии 2»');
    ok(await page.evaluate(() => [shownDay(), window.scrollY]).then((x) => x.join() === day.join()), 'после обновления — тот же день и то же место на экране');
    await tab(page, 'today');
    await tap(page, '.task[data-id="cat02"]'); await tap(page, '.sheet-wrap.on [data-a="cat-edit"]');
    await page.fill('.sheet-wrap.on [data-f="what"]', 'пишу');
    put('2026-01-03·cccccccc', '3');
    await page.evaluate(() => window.__upd.check()); await page.evaluate(() => { window.__upd.idle(); window.__upd.tick(); window.__upd.tick(true); }); await page.waitForTimeout(700);
    ok(await build() === '2026-01-02·bbbbbbbb' && await page.inputValue('.sheet-wrap.on [data-f="what"]') === 'пишу', 'открыто окно — не перезагрузилось, набранное на месте');
    ok(await page.locator('#updbar').count() === 0 && !(await has(page, 'body', 'Вышла версия')), 'никаких плашек про обновление');
    await closeAll(page);
    ok(await at('2026-01-03·cccccccc') && await page.evaluate(() => Core.cats(DOC).length === 8), 'окно закрыли — новая версия включилась сама, журнал на месте');
    await page.waitForTimeout(500);
    put('2026-01-04·dddddddd', '4');
    await page.evaluate(() => window.__upd.check()); await page.waitForTimeout(300);
    ok(await build() === '2026-01-03·cccccccc', 'новая сборка ждёт, пока на экран смотрят');
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    ok(await at('2026-01-04·dddddddd'), 'приложение свернули — новая версия включилась');
    await ctx.close();
    // со служебным файлом: новая версия скачивается заранее и включается даже без связи; открытие — сразу из копии
    put('2026-01-05·eeeeeeee', '5');
    const W = await open({ doc: demo(), sw: true }), wp = W.page;
    const atW = (b) => wp.waitForFunction((x) => window.__upd && window.__upd.build === x, b, { timeout: 6000 }).then(() => true, () => false);
    await wp.evaluate(() => navigator.serviceWorker.ready); await wp.waitForTimeout(700); await wp.reload(); await wp.waitForTimeout(400);
    put('2026-01-06·ffffffff', '6');
    await tap(wp, '.task[data-id="cat02"]');
    await wp.evaluate(() => window.__upd.check()); await wp.waitForTimeout(500);
    ok(await wp.evaluate(() => window.__upd.ready), 'новая версия скачалась в фоне, пока открыто окно');
    await W.ctx.setOffline(true);
    await closeAll(wp);
    ok(await atW('2026-01-06·ffffffff'), 'связи уже нет, а скачанная версия включилась');
    await wp.waitForTimeout(500);
    await W.ctx.setOffline(false);
    put('2026-01-07·gggggggg', '7');
    await wp.reload(); await wp.waitForTimeout(700);
    ok(await wp.evaluate(() => window.__upd.build) === '2026-01-06·ffffffff', 'запуск — сразу из копии на телефоне, не дожидаясь сети');
    await wp.reload(); await wp.waitForTimeout(400);
    ok(await wp.evaluate(() => window.__upd.build) === '2026-01-07·gggggggg', 'следующий запуск — уже новая версия');
    await W.ctx.close();
    // обновление нашлось во время заставки — включается, пока она ещё на экране
    const Z = await open({ doc: demo(), splash: true, nogpu: true });
    put('2026-01-08·hhhhhhhh', '8');
    await Z.page.evaluate(() => { window.__upd.check(); }); await Z.page.waitForTimeout(500);
    ok(await Z.page.evaluate(() => window.__splash.on && window.__upd.ready && window.__upd.build === '2026-01-07·gggggggg'), 'обновление во время заставки не мешает ей');
    await Z.page.evaluate(() => { window.__splash.finish(); });
    ok(await Z.page.waitForFunction(() => window.__upd && window.__upd.build === '2026-01-08·hhhhhhhh', null, { timeout: 6000 }).then(() => true, () => false) && await Z.page.locator('#splash').count() === 0, 'заставка закончилась — открылась уже новая версия, без второй заставки');
    await Z.ctx.close();
    put('2026-01-01·aaaaaaaa');
  }

  // ================= без интернета =================
  if (part('off', 'Без интернета')) {
    // копию приложения стёрли (версия 16): при открытии с интернетом докачивается сама
    for (const what of ['page', 'all', 'icon']) {
      const X = await open({ doc: demo(), sw: true });
      const kept = () => X.page.evaluate(async () => (await (await caches.open('bkv-v3')).keys()).length);
      await X.page.waitForFunction(() => navigator.serviceWorker.controller); await X.page.waitForTimeout(500);
      const full = await kept();
      await X.page.evaluate(async (w) => { if (w === 'all') await caches.delete('bkv-v3'); else await (await caches.open('bkv-v3')).delete(w === 'page' ? './' : 'icon-192.png'); }, what);
      await X.page.reload(); await X.page.waitForTimeout(900);
      const now = await kept();
      await X.ctx.setOffline(true);
      await X.page.reload().catch(() => {}); await X.page.waitForTimeout(400);
      ok(full === 6 && now === 6 && await X.page.locator('#tabs').isVisible().catch(() => false), 'стёрли из копии: ' + what + ' — одно открытие с интернетом, и снова работает без него (файлов ' + now + ')');
      await X.ctx.close();
    }
    const { ctx, page } = await open({ doc: demo(), sw: true });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(800);
    await page.reload(); await page.waitForTimeout(500);
    await ctx.setOffline(true);
    await page.reload().catch(() => {}); await page.waitForTimeout(600);
    ok(await page.locator('#tabs').isVisible().catch(() => false) && await has(page, '.tasks .task', 'От глистов'), 'без интернета приложение открывается и показывает журнал');
    await tap(page, '.task[data-id="cat02"] .go', 700);
    ok(await page.evaluate(() => Core.alive(DOC.recs).some((r) => r.cat === 'cat02' && r.date === todayStr())), 'без интернета отметки сохраняются');
    await ctx.close();
  }

  ok(errors.length === 0, 'ошибки в браузере: ' + [...new Set(errors)].slice(0, 5).join(' | '));
  await browser.close();
  api.close(); site.close();
  console.log(fails ? `\nНе прошло: ${fails} из ${count}` : `\nВсё прошло (${count} проверок). Скриншоты — в .work/check/`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
