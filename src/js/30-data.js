// Данные: журнал на устройстве, правки с отменой, общий журнал семьи (сервер), уведомления.
// Сначала всё пишется на устройство, потом уходит на сервер; без связи правки ждут своей очереди.
const API = window.__api || 'https://buskoved.maksimmartynov2000.workers.dev';

let DOC = Core.clean(store.get('doc', null));
let IDX = Core.index(DOC);
let lastU = 0;
function bumpU() { // правки не должны получать время раньше уже записанных
  for (const x of [DOC.pet, DOC.set]) if (x && x.u > lastU) lastU = x.u;
  for (const k of ['cats', 'recs', 'visits']) for (const x of Object.values(DOC[k])) if (x.u > lastU) lastU = x.u;
}
bumpU();
const DEV = store.get('dev', null) || (() => { const d = newId(12); store.set('dev', d); return d; })();
const stamp = () => (lastU = Math.max(Date.now(), lastU + 1));
const started = () => !!store.get('started', false);

function commit(silent) {
  DOC = Core.clean(DOC); // один и тот же вид записи на всех устройствах и на сервере
  if (!store.set('doc', DOC)) toast('Не получилось сохранить: на телефоне нет места', { ms: 6000 });
  IDX = Core.index(DOC);
  store.set('dirty', true);
  Sync.soon();
  if (!silent) refresh();
  setBadge();
}

// ---------- правки ----------
// Всплывающей строки «Отменить» после правок нет (решение от 21.12.2026: мешала); удаления спрашивают заранее.
function mutate(label, fn) {
  fn(() => {});
  commit();
}
function putCat(cat, label) {
  mutate(label, (touch) => {
    touch('cats', cat.id);
    DOC.cats[cat.id] = Object.assign({}, cat, { u: stamp() });
  });
}
function delCat(id) {
  mutate('Категория удалена', (touch) => {
    touch('cats', id);
    DOC.cats[id] = Object.assign({}, DOC.cats[id], { d: 1, u: stamp() });
  });
}
function putRec(rec, label) {
  mutate(label, (touch) => {
    // Срок был закреплён на день не позже этой отметки, а прошлая отметка — в тот же день: закрепление выполнено, снять его,
    // иначе дело осталось бы «на сегодня» (последняя отметка по дате та же).
    const cat = DOC.cats[rec.cat], isNew = !DOC.recs[rec.id] || DOC.recs[rec.id].d;
    if (isNew && !rec.slot && cat && cat.nx && cat.nx.for === rec.date && cat.nx.date <= rec.date) {
      touch('cats', cat.id);
      const c = Object.assign({}, cat, { u: stamp() });
      delete c.nx;
      DOC.cats[cat.id] = c;
    }
    touch('recs', rec.id);
    DOC.recs[rec.id] = Object.assign({}, rec, { u: stamp() });
  });
}
function delRec(id, label) {
  mutate(label === undefined ? 'Запись удалена' : label, (touch) => {
    touch('recs', id);
    DOC.recs[id] = Object.assign({}, DOC.recs[id], { d: 1, u: stamp() });
  });
}
function putVisit(v, label) {
  mutate(label, (touch) => {
    touch('visits', v.id);
    DOC.visits[v.id] = Object.assign({}, v, { u: stamp() });
  });
}
function delVisit(id) {
  mutate('Визит удалён', (touch) => {
    touch('visits', id);
    DOC.visits[id] = Object.assign({}, DOC.visits[id], { d: 1, u: stamp() });
  });
}
function setPet(patch) {
  DOC.pet = Object.assign({}, DOC.pet, patch, { u: stamp() });
  if (!DOC.set.tz) DOC.set = { tz: deviceTz(), u: stamp() };
  commit();
}
function setTz(tz) {
  DOC.set = { tz, u: stamp() };
  commit();
}

// Отметить «сделано»: обычная категория — запись на день, курс — запись на приём (slot).
function markDone(catId, date, extra) {
  const cat = DOC.cats[catId];
  if (!cat) return null;
  const today = todayStr();
  const rec = Object.assign({ id: newId(), cat: catId, date: date || today, time: (date || today) === today ? nowTime() : '', what: cat.what || '', dose: cat.dose || '', note: '' }, extra || {});
  putRec(rec, (rec.skip ? 'Пропущено: ' : 'Отмечено: ') + cat.name);
  return rec;
}
// «Пропустить»: следующий срок — тот, что идёт за пропущенным. Обычный расчёт (от даты отметки) этого не даёт, если пропускают
// заранее или сильно позже: срок остался бы прежним или перескочил лишний раз. Тогда закрепляем его, как при переносе.
function skipDue(catId) {
  const cat = DOC.cats[catId], today = todayStr(), due = cat && Core.nextDue(cat, IDX.last[catId]);
  if (!due) return;
  const first = due > today ? due : today;
  const next = (Core.occurrences(cat, IDX.last[catId], first, Core.step(first, cat.sch, 2), today)[1] || {}).date;
  markDone(catId, today, { skip: 1, time: '' });
  const c = Object.assign({}, DOC.cats[catId]);
  if (c.nx && c.nx.for === today) delete c.nx;
  if (next && Core.nextDue(c, today) !== next) c.nx = { date: next, for: today };
  if (Core.canon(c) !== Core.canon(DOC.cats[catId])) putCat(c);
}
// Один приём, отмеченный на двух телефонах без связи, — это две записи. Показываем одну, если и время отметки одно; разное — видны обе.
function oneDose(list) {
  const seen = new Set();
  return list.filter((r) => { const k = r.cat + r.slot + '|' + (r.time || ''); return !r.slot || (!seen.has(k) && !!seen.add(k)); });
}
const doseRecs = (catId, slot) => Object.values(DOC.recs).filter((r) => r.cat === catId && r.slot === slot);
// Отметку приёма сняли, а потом с другого телефона пришла вторая, сделанная раньше, — снимаем и её: последнее действие важнее.
// keys — что пришло при обмене. → сняли ли что-нибудь
function dropUnmarked(keys) {
  const seen = new Set();
  let n = 0;
  for (const k of keys) {
    const r = k.startsWith('recs/') && DOC.recs[k.slice(5)];
    if (!r || !r.slot || seen.has(r.cat + r.slot)) continue;
    seen.add(r.cat + r.slot);
    const all = doseRecs(r.cat, r.slot), off = all.reduce((m, x) => (x.d ? Math.max(m, x.u) : m), 0);
    for (const x of all) if (!x.d && x.u < off) { DOC.recs[x.id] = Object.assign({}, x, { d: 1, u: stamp() }); n++; }
  }
  return n > 0;
}
function toggleDose(catId, slot) {
  if ((IDX.slots[catId] || {})[slot]) { // снимаем все отметки этого приёма — и вторую, если её сделали на другом телефоне
    mutate(null, () => { for (const r of doseRecs(catId, slot)) if (!r.d) DOC.recs[r.id] = Object.assign({}, r, { d: 1, u: stamp() }); });
    return false;
  }
  const cat = DOC.cats[catId];
  putRec({ id: newId(), cat: catId, date: slot.slice(0, 10), time: slot.slice(0, 10) === todayStr() ? nowTime() : slot.slice(11), what: cat.what || '', dose: cat.dose || '', note: '', slot }, null);
  return true;
}
function moveDue(catId, date) {
  const cat = DOC.cats[catId];
  if (!cat) return;
  putCat(Object.assign({}, cat, { nx: { date, for: IDX.last[catId] || '' } }), 'Перенесено на ' + Core.dateText(date, todayStr()));
}

// ---------- цифра на значке приложения ----------
function setBadge() {
  try {
    if (!navigator.setAppBadge) return;
    const n = started() ? Core.badge(DOC, todayStr()) : 0;
    if (n > 0) navigator.setAppBadge(n).catch(() => {}); else navigator.clearAppBadge().catch(() => {});
  } catch (e) { /* значок не поддерживается */ }
}

// ---------- сервер ----------
const CODE_ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const codeNorm = (s) => String(s || '').toUpperCase().split('').filter((c) => CODE_ABC.includes(c)).join('').slice(0, 12);
const codeView = (c) => (c ? c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8, 12) : '');
const famCode = () => store.get('fam', '');

async function api(path, body, code, method) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = setTimeout(() => ctl && ctl.abort(), 15000);
  try {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    const c = code === undefined ? famCode() : code;
    if (c) headers.Authorization = 'Bearer ' + c;
    const r = await fetch(API + path, { method: method || 'POST', headers, body: body ? JSON.stringify(body) : undefined, signal: ctl ? ctl.signal : undefined, cache: 'no-store' });
    let data = null;
    try { data = await r.json(); } catch (e) { /* пустой ответ */ }
    return { ok: r.ok, status: r.status, data: data || {} };
  } catch (e) {
    return { ok: false, status: 0, data: {} };
  } finally { clearTimeout(tm); }
}

// Что ещё не отправлено — по порядку правок. Метка отправленного: pushed (время правки) и pushedKey (ключ записи, на которой
// остановились, — у нескольких записей время бывает одно). Большой журнал уходит частями: сервер не берёт запрос больше 700 КБ,
// а повтор после обрыва начинается с метки. Часть, дошедшая дважды, ничего не удваивает: записи объединяются по номеру.
const CH_BYTES = 120000, CH_RECS = 600;
const setMark = (u, key) => { store.set('pushed', u); if (key) store.set('pushedKey', key); else store.del('pushedKey'); };
const afterMark = (x, u, key) => x.u > u || (x.u === u && !!key && x.key > key);
function unsent() {
  const u = store.get('pushed', 0), key = store.get('pushedKey', ''), out = [];
  const add = (k, x) => { const it = { key: k, u: x.u || 0, x }; if (afterMark(it, u, key)) out.push(it); };
  add('pet', DOC.pet); add('set', DOC.set);
  for (const k of ['cats', 'recs', 'visits']) for (const [id, x] of Object.entries(DOC[k])) add(k + '/' + id, x);
  return out.sort((a, b) => a.u - b.u || (a.key < b.key ? -1 : 1));
}
// первая часть неотправленного → {ch — что послать, last — последняя запись, если это ещё не всё}
function nextPart() {
  const list = unsent(), enc = new TextEncoder();
  let n = 0, bytes = 0;
  while (n < list.length && n < CH_RECS) {
    bytes += enc.encode(JSON.stringify(list[n].x)).length + 30;
    if (n && bytes > CH_BYTES) break;
    n++;
  }
  return { ch: Core.pick(DOC, list.slice(0, n).map((x) => x.key)), last: n < list.length ? list[n - 1] : null };
}

const Sync = {
  state: 'idle', // idle | busy
  ok: null,      // true — последний обмен удался, false — нет связи, null — ещё не пробовали
  at: 0,
  timer: 0,
  again: false,
  loops: 0,
  soon() {
    if (!famCode()) return;
    clearTimeout(Sync.timer);
    Sync.timer = setTimeout(() => Sync.run(), 1500);
  },
  // Обмен изменениями (версия 2): отправляем то, что правили после прошлой отправки (метка pushed),
  // получаем то, что появилось на сервере после нашего прошлого обмена (номер seq).
  async run() {
    if (!famCode()) return false;
    if (Sync.state === 'busy') { Sync.again = true; return false; }
    if (navigator.onLine === false) { Sync.ok = false; return false; }
    Sync.state = 'busy';
    const dirty = !!store.get('dirty', false);
    const sentAt = lastU;
    const body = { v: 2, since: store.get('seq', 0) };
    const part = dirty ? nextPart() : null;
    if (part) body.ch = part.ch;
    const res = await api('/v1/sync', body);
    Sync.state = 'idle';
    let changed = false;
    if (res.ok && typeof res.data.seq === 'number') {
      Sync.ok = true; Sync.at = Date.now(); Sync.lost = false;
      const meanwhile = lastU !== sentAt; // пока шёл обмен, здесь что-то изменили
      if (part) { if (part.last) setMark(part.last.u, part.last.key); else setMark(sentAt); }
      let pushAll = false, undone = false;
      if (res.data.ch) {
        const got = Core.cleanPart(res.data.ch);
        // весь журнал сервера: вдруг там нет того, что мы считаем отправленным (сервер начал заново), — отправим всё ещё раз
        if (res.data.full) {
          const u = store.get('pushed', 0), key = store.get('pushedKey', '');
          pushAll = Core.apply(Core.merge(Core.empty(), got), DOC).some((k) => { const i = k.indexOf('/'), x = i < 0 ? DOC[k] : DOC[k.slice(0, i)][k.slice(i + 1)]; return !afterMark({ key: k, u: x.u || 0 }, u, key); });
        }
        const came = Core.apply(DOC, got);
        if (came.length) { bumpU(); undone = !res.data.full && dropUnmarked(came); IDX = Core.index(DOC); bumpU(); store.set('doc', DOC); changed = true; }
      }
      store.set('seq', res.data.seq);
      if (pushAll) setMark(0);
      const more = !!(part && part.last), left = meanwhile || pushAll || more || undone;
      store.set('dirty', left);
      if (left && (meanwhile || more || undone || ++Sync.loops < 4)) Sync.again = true;
      if (!left) Sync.loops = 0;
    } else {
      Sync.ok = res.status === 404 ? null : false;
      if (res.status === 404) Sync.lost = true; // такого кода на сервере нет
    }
    if (changed) Splash.after(() => afterSwipe(() => { refresh(true); setBadge(); })); // идёт заставка — экран под ней перерисуем потом, чтобы она не дёрнулась
    if (Sync.again) { Sync.again = false; Sync.soon(); }
    return res.ok;
  },
  // Создать общий журнал (код семьи). Нужен и для уведомлений: сервер считает напоминания по журналу.
  async create() {
    if (famCode()) return true;
    const res = await api('/v1/new', { dev: DEV }, '');
    if (!res.ok || !res.data.code) return false;
    store.set('fam', res.data.code); store.set('seq', 0); setMark(0); store.set('dirty', true);
    await Sync.run();
    return true;
  },
  // Подключиться к журналу по коду. → 'ok' | 'none' (кода нет) | 'net' (нет связи)
  async join(code, replace) {
    const res = await api('/v1/sync', { v: 2, since: 0 }, code);
    if (res.status === 404 || res.status === 401) return 'none';
    if (!res.ok || !res.data.ch || typeof res.data.seq !== 'number') return 'net';
    const remote = Core.clean(res.data.ch);
    if (remote.pet.name) { DOC.pet.u = 0; DOC.set.u = 0; } // кличка и пояс — из общего журнала
    DOC = replace ? remote : Core.merge(DOC, remote);
    IDX = Core.index(DOC); bumpU();
    store.set('doc', DOC); store.set('fam', code); store.set('seq', res.data.seq); setMark(replace ? lastU : 0); store.set('started', true); // взяли журнал целиком — слать обратно нечего
    store.set('dirty', !replace);
    Sync.ok = true; Sync.at = Date.now(); Sync.lost = false;
    if (!replace) Sync.soon();
    setBadge();
    return 'ok';
  },
};

// ---------- уведомления на этом телефоне ----------
const Push = {
  supported: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  on: () => !!(store.get('push', null) || {}).on && Push.supported() && Notification.permission === 'granted',
  // → 'ok' | 'home' (сначала на экран «Домой») | 'nosupport' | 'denied' | 'net'
  async enable() {
    if (!Push.supported()) return IS_IOS && !IS_STANDALONE() ? 'home' : 'nosupport';
    let perm = Notification.permission;
    if (perm === 'default') { try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; } }
    if (perm !== 'granted') return 'denied';
    if (!(await Sync.create())) return 'net';
    try {
      const key = await api('/v1/push/key', null, undefined, 'GET');
      if (!key.ok || !key.data.key) return 'net';
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(key.data.key) });
      const res = await api('/v1/push/sub', { sub: sub.toJSON(), dev: DEV });
      if (!res.ok) return 'net';
      store.set('push', { on: true, ep: sub.endpoint });
      return 'ok';
    } catch (e) { return 'net'; }
  },
  async disable() {
    const st = store.get('push', null) || {};
    store.set('push', { on: false });
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const ep = (sub && sub.endpoint) || st.ep;
      if (sub) await sub.unsubscribe();
      if (ep) await api('/v1/push/unsub', { endpoint: ep, dev: DEV });
    } catch (e) { /* подписки уже нет */ }
  },
  async test() {
    const st = store.get('push', null) || {};
    const res = await api('/v1/push/test', { endpoint: st.ep, dev: DEV });
    return res.ok;
  },
  // При запуске: подписка могла смениться (iOS иногда выдаёт новую) — сообщим серверу.
  async refresh() {
    if (!Push.on() || !famCode()) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const st = store.get('push', null) || {};
      if (!sub) { store.set('push', { on: false }); refresh(true); return; }
      if (sub.endpoint !== st.ep || Date.now() - (st.at || 0) > 7 * 864e5) {
        const res = await api('/v1/push/sub', { sub: sub.toJSON(), dev: DEV, old: st.ep });
        if (res.ok) store.set('push', { on: true, ep: sub.endpoint, at: Date.now() });
      }
    } catch (e) { /* попробуем в следующий раз */ }
  },
};
function b64uToBytes(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

// ---------- копия в файл и обратно ----------
function exportFile() {
  const name = 'buskoved-' + todayStr() + '.json';
  const text = JSON.stringify({ app: 'buskoved', v: 1, saved: new Date().toISOString(), doc: DOC });
  const blob = new Blob([text], { type: 'application/json' });
  const file = typeof File === 'function' ? new File([blob], name, { type: 'application/json' }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Buskoved — копия данных' }).catch(() => {});
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function parseBackup(text) {
  try {
    const j = JSON.parse(text);
    if (!j || j.app !== 'buskoved' || !j.doc) return null;
    return Core.clean(j.doc);
  } catch (e) { return null; }
}
// Объединяет: из текущего журнала ничего не пропадает, а удалённое, которое есть в копии, возвращается.
function importDoc(doc) {
  store.set('backup', { at: Date.now(), doc: DOC });
  const was = DOC;
  DOC = Core.merge(was, doc);
  bumpU();
  for (const k of ['cats', 'recs', 'visits']) {
    for (const [id, x] of Object.entries(DOC[k])) {
      if (!x.d) continue;
      const a = was[k][id], b = doc[k][id], keep = a && !a.d ? a : b && !b.d ? b : null; // где запись жива — ту и оставляем
      if (keep) DOC[k][id] = Object.assign({}, keep, { u: stamp() });
    }
  }
  const pet = {}; // кличка на новом телефоне введена позже копии — день рождения и заметку всё равно берём из неё
  for (const f of ['name', 'birth', 'note']) if (!DOC.pet[f] && (was.pet[f] || doc.pet[f])) pet[f] = was.pet[f] || doc.pet[f];
  if (Object.keys(pet).length) DOC.pet = Object.assign({}, DOC.pet, pet, { u: stamp() });
  setMark(0); // записи из копии старые — без этого они не ушли бы на второй телефон
  commit();
}
