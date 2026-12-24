// Buskoved — служебный файл (service worker): мгновенное открытие, работа без интернета, тихие обновления и уведомления.
// Страница открывается из сохранённой копии сразу, а свежая тем временем скачивается — для следующего раза.
// Новую версию приложение просит скачать заранее ({get: метка}) и потом открывает её отсюда же (?v=метка) — без ожидания.
// Значки и manifest — из копии. Проверка обновления (?upd=) и сервер приложения сюда не попадают.
const CACHE = 'bkv-v3';
const FILES = ['manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
const PAGE = './', LABEL = /name="app-build" content="([^"]+)"/;

// Скачать свежую страницу мимо всех кэшей и сохранить вместе с её меткой. want — ждём именно эту сборку.
async function loadPage(want) {
  const r = await fetch(PAGE + '?upd=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('page ' + r.status);
  const html = await r.text(), m = html.match(LABEL);
  if (!m || !/<\/html>\s*$/.test(html)) throw new Error('page is not complete'); // оборвалось — прежняя копия остаётся
  if (want && m[1] !== want) return '';
  const c = await caches.open(CACHE);
  await c.put(PAGE, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-build': m[1] } }));
  return m[1];
}
// Копию на телефоне стёрли (целиком или частично) — при открытии с интернетом недостающее докачивается само, открытие не ждёт.
let repairing = null;
async function repair() {
  const c = await caches.open(CACHE);
  const lost = [];
  for (const f of FILES) if (!(await c.match(f))) lost.push(f);
  const jobs = lost.map((f) => c.add(new Request(f, { cache: 'reload' })));
  if (!(await c.match(PAGE))) jobs.push(loadPage());
  await Promise.allSettled(jobs); // нет связи — попробуем при следующем открытии
}
const saved = () => caches.open(CACHE).then((c) => c.match(PAGE));

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all([c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))), loadPage()])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('bkv-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => {
  const want = e.data && e.data.get, port = e.ports && e.ports[0];
  if (!want || !port) return;
  e.waitUntil(saved().then((c) => (c && c.headers.get('x-build') === want ? want : loadPage(want))).then((b) => port.postMessage({ got: b }), () => port.postMessage({ got: '' })));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.searchParams.has('upd')) return;
  if (req.mode === 'navigate') {
    const want = url.searchParams.get('v');
    const answer = saved().then((c) => {
      if (c && (!want || c.headers.get('x-build') === want)) {
        if (!want) e.waitUntil(loadPage().catch(() => {}));
        return c;
      }
      return fetch(req).catch((err) => { if (c) return c; throw err; });
    });
    e.respondWith(answer);
    e.waitUntil(answer.catch(() => {}).then(() => (repairing = repairing || repair().catch(() => {}).then(() => { repairing = null; }))));
    return;
  }
  const name = url.pathname.split('/').pop();
  if (FILES.includes(name)) e.respondWith(caches.match(name).then((c) => c || fetch(req)));
});

// уведомление: {t: заголовок, b: текст, n: цифра на значке, g: метка (новое с той же меткой заменяет старое)}
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { t: 'Buskoved', b: e.data ? e.data.text() : '' }; }
  const jobs = [self.registration.showNotification(d.t || 'Buskoved', { body: d.b || '', tag: d.g || undefined, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: './' } })];
  if (typeof d.n === 'number' && self.navigator && 'setAppBadge' in self.navigator) {
    jobs.push((d.n > 0 ? self.navigator.setAppBadge(d.n) : self.navigator.clearAppBadge()).catch(() => {}));
  }
  e.waitUntil(Promise.all(jobs));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
