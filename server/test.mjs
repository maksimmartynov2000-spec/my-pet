// Проверка сервера без Cloudflare: хранилище и службы push подменяются. Запуск: node server/test.mjs
import { webcrypto } from 'node:crypto';
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const { handle, tick, isCode, tagOf, WINDOW, clockEnsure, clockRing, STEP, nextAt, serial, famName } = await import('./app.js');
const { default: Core } = await import('./core.js');
const { b64uEncode } = await import('./webpush.js');

let fails = 0, n = 0;
const ok = (c, what) => { n++; if (!c) { fails++; console.log('  ✗ ' + what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ' — получили ' + JSON.stringify(a) + ', ждали ' + JSON.stringify(b));

function fakeKv() {
  const m = new Map();
  const st = { reads: 0, writes: 0 };
  return { m, st, async get(k) { st.reads++; return m.has(k) ? m.get(k) : null; }, async put(k, v) { st.writes++; m.set(k, String(v)); }, async delete(k) { m.delete(k); } };
}
const ORIGIN = 'https://maksimmartynov2000-spec.github.io';
const pushed = [];
let pushStatus = 201;
const fetchFn = async (url, init) => { pushed.push({ url, init }); return new Response(null, { status: pushStatus }); };
let kicks = 0;
const call = (kv, now, method, path, body, code, origin) => handle(new Request('https://x.test' + path, {
  method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(code ? { authorization: 'Bearer ' + code } : {}), origin: origin || ORIGIN }, body: body ? JSON.stringify(body) : undefined,
}), kv, now, fetchFn, () => { kicks++; });
async function sub(tail) { // настоящие ключи подписки — чтобы шифрование отработало по-настоящему
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  return { endpoint: 'https://web.push.apple.com/' + tail, keys: { p256dh: b64uEncode(pub), auth: b64uEncode(crypto.getRandomValues(new Uint8Array(16))) } };
}
const T0 = Date.parse('2026-12-19T02:00:00Z'); // 10:00 по Бали
const kv = fakeKv();

console.log('Журнал семьи:');
let r = await call(kv, T0, 'POST', '/v1/new', { dev: 'devAAAAAA' });
const { code } = await r.json();
ok(r.status === 200 && isCode(code), 'создаётся код из 12 знаков');
ok(![...kv.m.keys()].some((k) => k.includes(code)) && ![...kv.m.values()].some((v) => v.includes(code)), 'сам код в хранилище не лежит');
r = await call(kv, T0, 'OPTIONS', '/v1/sync');
ok(r.status === 204 && r.headers.get('access-control-allow-origin') === ORIGIN && /authorization/.test(r.headers.get('access-control-allow-headers')), 'CORS: сайт приложения разрешён');
r = await call(kv, T0, 'POST', '/v1/sync', { rev: '' }, code, 'https://evil.example');
ok(r.headers.get('access-control-allow-origin') === ORIGIN, 'CORS: чужому сайту ответ не открыт');
r = await call(kv, T0, 'POST', '/v1/sync', { rev: '' });
eq(r.status, 401, 'без кода — отказ');
r = await call(kv, T0, 'POST', '/v1/sync', { rev: '' }, 'ABCD');
eq(r.status, 401, 'код не того вида — отказ');
r = await call(kv, T0, 'POST', '/v1/sync', { rev: '' }, '222222222222');
eq(r.status, 404, 'незнакомый код — «такого журнала нет»');

const docA = Core.empty();
docA.pet = { name: 'Барсик', birth: '', note: '', u: 10 };
docA.set = { tz: 'Asia/Makassar', u: 10 };
docA.cats.cat01 = { id: 'cat01', name: 'От глистов', icon: 'worm', color: 'peach', what: 'Таблетка', dose: '', sch: { t: 'every', n: 3, unit: 'm', from: 'done', start: '2026-12-19' }, rem: { on: true, days: [0, 1], time: '10:00', rep: true }, o: 1, u: 10 };
r = await call(kv, T0, 'POST', '/v1/sync', { rev: '', doc: docA }, code);
let j = await r.json();
ok(r.status === 200 && j.same === true && j.rev, 'первый телефон отправил журнал — сервер принял как есть');
const rev1 = j.rev;
r = await call(kv, T0, 'POST', '/v1/sync', { rev: rev1 }, code);
j = await r.json();
ok(j.same === true && !j.doc, 'ничего не менялось — журнал заново не присылается');
r = await call(kv, T0, 'POST', '/v1/sync', { rev: '' }, code);
j = await r.json();
ok(j.doc && j.doc.pet.name === 'Барсик' && j.doc.cats.cat01.name === 'От глистов', 'второй телефон по коду получает журнал');
const docB = Core.clean(j.doc);
docB.recs.rec00001 = { id: 'rec00001', cat: 'cat01', date: '2026-12-19', time: '10:05', what: 'Таблетка', dose: '', note: '', u: 20 };
r = await call(kv, T0, 'POST', '/v1/sync', { rev: j.rev, doc: docB }, code);
j = await r.json();
ok(j.same === true && j.rev !== rev1, 'второй телефон добавил запись — отпечаток журнала сменился');
docA.cats.cat02 = { id: 'cat02', name: 'Мытьё', icon: 'bath', color: 'blue', what: '', dose: '', sch: { t: 'none' }, rem: { on: false, days: [0], time: '10:00', rep: false }, o: 2, u: 30 };
r = await call(kv, T0, 'POST', '/v1/sync', { rev: rev1, doc: docA }, code);
j = await r.json();
ok(j.doc && j.doc.recs.rec00001 && j.doc.cats.cat02, 'первый телефон прислал своё и получил объединённый журнал: обе правки на месте');
r = await call(kv, T0, 'POST', '/v1/sync', { rev: j.rev, doc: { cats: { 'x y': { name: 1 } }, recs: 'мусор', pet: { name: 'Барсик'.repeat(100), u: 5 } } }, code);
j = await r.json();
ok(r.status === 200 && j.doc.pet.name === 'Барсик' && Object.keys(j.doc.cats).length === 2, 'мусор в запросе журнал не портит');
r = await call(kv, T0, 'POST', '/v1/sync', { rev: '', doc: { pet: { name: 'x'.repeat(800_000) } } }, code);
eq(r.status, 413, 'слишком большой запрос — отказ');
r = await handle(new Request('https://x.test/v1/sync', { method: 'POST', headers: { authorization: 'Bearer ' + code, origin: ORIGIN }, body: '{не json' }), kv, T0, fetchFn);
eq(r.status, 400, 'не JSON — отказ');
// удаление (надгробие) побеждает более старую копию
const docC = Core.clean(j.doc);
docC.recs.rec00001 = { ...docC.recs.rec00001, d: 1, u: 40 };
await call(kv, T0, 'POST', '/v1/sync', { rev: '', doc: docC }, code);
r = await call(kv, T0, 'POST', '/v1/sync', { rev: '', doc: docB }, code);
j = await r.json();
ok(j.doc && j.doc.recs.rec00001.d === 1, 'удалённая запись не воскресает от старой копии');

console.log('Обмен изменениями (версия 2):');
{
  const kv5 = fakeKv();
  const c5 = (await (await call(kv5, T0, 'POST', '/v1/new', {})).json()).code;
  const sync = async (body) => { const r = await call(kv5, T0, 'POST', '/v1/sync', { v: 2, ...body }, c5); return { status: r.status, ...(await r.json()) }; };
  let x = await sync({ since: 0 });
  ok(x.seq === 0 && x.full && x.ch.pet.name === '', 'новый журнал: номер 0, присылается целиком (пустой)');
  x = await sync({ since: 0, ch: docA });
  ok(x.seq === 1 && x.full && x.ch.cats.cat01.name === 'От глистов', 'первый телефон отправил журнал — номер 1');
  x = await sync({ since: 1 });
  ok(x.seq === 1 && !x.ch, 'ничего нового — в ответе только номер');
  x = await sync({ since: 0 });
  ok(x.full && x.ch.pet.name === 'Барсик', 'второй телефон получает журнал целиком');
  const recB = { id: 'rec00002', cat: 'cat01', date: '2026-12-19', time: '11:00', what: '', dose: '', note: 'с кормом', u: 50 };
  x = await sync({ since: 1, ch: { recs: { rec00002: recB } } });
  ok(x.seq === 2 && !x.full && Core.partSize(x.ch) === 1 && x.ch.recs.rec00002, 'второй телефон прислал одну запись — получил назад только её');
  x = await sync({ since: 1 });
  ok(Core.partSize(x.ch) === 1 && x.ch.recs.rec00002.note === 'с кормом' && x.seq === 2, 'первый телефон получает только новую запись');
  x = await sync({ since: 1, ch: { recs: { rec00002: { ...recB, note: 'старая', u: 40 } } } });
  ok(x.seq === 2 && x.ch.recs.rec00002.note === 'с кормом', 'старая правка не побеждает и номер не растёт');
  x = await sync({ since: 2, ch: { pet: docA.pet } });
  ok(x.seq === 2 && !x.ch, 'прислали то же самое — ничего не записывается');
  x = await sync({ since: 99 });
  ok(x.full && x.seq === 2, 'номер больше, чем на сервере, — журнал целиком');
  x = await sync({ since: 2, ch: { recs: 'мусор', cats: { 'x y': {} }, pet: 'нет' } });
  ok(x.status === 200 && x.seq === 2, 'мусор в изменениях журнал не портит');
  // старый журнал (версия 1, без номеров) и старый телефон
  const h5 = [...kv5.m.keys()].find((k) => k.startsWith('fam:'));
  const old = JSON.parse(kv5.m.get(h5));
  delete old.seq; delete old.sq; old.rev = 'abcdef';
  kv5.m.set(h5, JSON.stringify(old));
  x = await sync({ since: 2 });
  ok(x.full && x.seq === 1 && x.ch.recs.rec00002, 'журнал версии 1 нумеруется заново и присылается целиком');
  let r5 = await call(kv5, T0, 'POST', '/v1/sync', { rev: 'abcdef' }, c5);
  ok((await r5.json()).same === true, 'телефон версии 1: ничего не менялось — «то же самое»');
  const docOld = Core.clean(x.ch);
  docOld.recs.rec00003 = { ...recB, id: 'rec00003', u: 60 };
  r5 = await call(kv5, T0, 'POST', '/v1/sync', { rev: 'abcdef', doc: docOld }, c5);
  const j5 = await r5.json();
  ok(j5.same === true && j5.rev === 's2', 'телефон версии 1 отправил весь журнал — сервер понял, что нового');
  x = await sync({ since: 1 });
  ok(Core.partSize(x.ch) === 1 && x.ch.recs.rec00003, 'и телефон версии 2 получил только эту запись');
  // большой журнал: обмен без изменений не разбирает весь журнал заново
  const big = Core.clean(x.ch); const seqNow = x.seq;
  for (let i = 0; i < 3000; i++) big.recs['r' + String(i).padStart(6, '0')] = { id: 'r' + String(i).padStart(6, '0'), cat: 'cat01', date: '2025-01-01', time: '10:00', what: 'Таблетка', dose: '1 шт.', note: '', u: 100 + i };
  x = await sync({ since: seqNow, ch: big });
  ok(x.status === 200 && Core.partSize(x.ch) === 3000, '3000 записей за раз принимаются');
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) await sync({ since: x.seq, ch: { recs: { rec00002: { ...recB, note: 'n' + i, u: 1000 + i } } } });
  const ms = (performance.now() - t0) / 20;
  console.log('    (обмен одной правкой при 3000 записей: ' + ms.toFixed(1) + ' мс на этой машине вместе с проверкой ответа)');
  ok(ms < 20, 'обмен одной правкой при большом журнале — быстрый');
}
{
  // очередь семьи: два телефона одновременно — обе правки на месте
  const slow = fakeKv(); const g = slow.get, p = slow.put;
  slow.get = async (k) => { const v = await g(k); await new Promise((r) => setTimeout(r, 5)); return v; };
  slow.put = async (k, v) => { await new Promise((r) => setTimeout(r, 5)); return p(k, v); };
  const c6 = (await (await call(slow, T0, 'POST', '/v1/new', {})).json()).code;
  const one = (id, u) => handle(new Request('https://x.test/v1/sync', { method: 'POST', headers: { authorization: 'Bearer ' + c6, origin: ORIGIN }, body: JSON.stringify({ v: 2, since: 0, ch: { recs: { [id]: { id, cat: 'cat01', date: '2026-12-19', u } } } }) }), slow, T0, fetchFn);
  const run = serial();
  await Promise.all([run(() => one('rec0000a', 1)), run(() => one('rec0000b', 2)), run(() => one('rec0000c', 3))]);
  const fam6 = JSON.parse([...slow.m.entries()].find(([k]) => k.startsWith('fam:'))[1]);
  eq(Object.keys(fam6.doc.recs).sort(), ['rec0000a', 'rec0000b', 'rec0000c'], 'одновременные правки по очереди — ни одна не потерялась');
  eq(fam6.seq, 3, 'у каждой — свой номер');
  let order = [];
  await Promise.all([run(async () => { await new Promise((r) => setTimeout(r, 20)); order.push(1); throw new Error('x'); }).catch(() => {}), run(async () => { order.push(2); })]);
  eq(order, [1, 2], 'очередь не ломается, если дело упало');
  const nm = await famName(new Request('https://x.test/', { headers: { authorization: 'Bearer ' + c6 } }));
  ok(/^[0-9a-f]{64}$/.test(nm) && !nm.includes(c6) && (await famName(new Request('https://x.test/'))) === null, 'имя очереди — хэш кода, без кода — нет очереди');
}

console.log('Подписки и напоминания:');
r = await call(kv, T0, 'GET', '/v1/push/key');
j = await r.json();
ok(r.status === 200 && typeof j.key === 'string' && j.key.length > 80, 'сервер выдаёт открытый ключ для подписки');
r = await call(kv, T0, 'POST', '/v1/push/sub', { dev: 'devAAAAAA', sub: { endpoint: 'https://evil.example/x', keys: { p256dh: 'a', auth: 'b' } } }, code);
eq(r.status, 400, 'подписка не от Apple/Google/Mozilla — отказ');
r = await call(kv, T0, 'POST', '/v1/push/sub', { dev: 'devAAAAAA', sub: await sub('one') }, code);
eq(r.status, 200, 'подписка первого телефона принята');
r = await call(kv, T0, 'POST', '/v1/push/sub', { dev: 'devBBBBBB', sub: await sub('two') }, code);
j = await r.json();
eq(j.devices, 2, 'подписка второго телефона принята');
pushed.length = 0;
r = await call(kv, T0, 'POST', '/v1/push/test', { dev: 'devBBBBBB' }, code);
ok(r.status === 200 && pushed.length === 1 && pushed[0].url.endsWith('/two'), 'пробное уведомление уходит только на свой телефон');
ok(/^vapid t=.+, k=.+/.test(pushed[0].init.headers.authorization) && pushed[0].init.headers['content-encoding'] === 'aes128gcm' && pushed[0].init.body.length > 60, 'уведомление зашифровано и подписано');

// запись rec00001 удалена → «От глистов» ждёт срока 19 декабря, напоминание в 10:00 по Бали (за день — 18-го)
pushed.length = 0;
let t = await tick(kv, T0 - 3600_000, fetchFn);
eq(pushed.length, 0, 'за час до времени напоминания — тишина');
t = await tick(kv, T0 + 60_000, fetchFn);
ok(pushed.length === 2 && t.sent === 2, 'в 10:01 напоминание ушло на оба телефона');
t = await tick(kv, T0 + 6 * 60_000, fetchFn);
eq(pushed.length, 2, 'через 5 минут то же напоминание второй раз не уходит');
// отметили «сделано» — завтрашнего повтора нет
const docD = Core.clean(JSON.parse(kv.m.get([...kv.m.keys()].find((k) => k.startsWith('fam:')))).doc);
const day = 864e5;
pushed.length = 0;
t = await tick(kv, T0 + day + 60_000, fetchFn);
eq(pushed.length, 2, 'не отметили — на следующий день приходит «просрочено»');
docD.recs.rec00002 = { id: 'rec00002', cat: 'cat01', date: '2026-12-20', time: '', what: '', dose: '', note: '', u: 50 };
await call(kv, T0 + day + 120_000, 'POST', '/v1/sync', { rev: '', doc: docD }, code);
pushed.length = 0;
t = await tick(kv, T0 + 2 * day + 60_000, fetchFn);
eq(pushed.length, 0, 'отметили — повторов больше нет');
// служба push ответила «подписки нет» — телефон забываем
docD.visits.vis00001 = { id: 'vis00001', date: '2026-12-25', time: '15:30', clinic: 'Клиника', reason: '', notes: '', rem: { on: true, days: [0], time: '09:00', rep: false }, u: 60 };
await call(kv, T0, 'POST', '/v1/sync', { rev: '', doc: docD }, code);
pushStatus = 410; pushed.length = 0;
const tv = Date.parse('2026-12-25T01:01:00Z');
await tick(kv, tv, fetchFn);
const subsKey = [...kv.m.keys()].find((k) => k.startsWith('subs:'));
eq(Object.keys(JSON.parse(kv.m.get(subsKey))).length, 0, 'пропавшие подписки убраны');
pushStatus = 201;
const before = kv.st.reads;
await tick(kv, tv + 300_000, fetchFn);
ok(kv.st.reads - before <= 2 && JSON.parse(kv.m.get('idx')).length === 0, 'семья без подписок больше не проверяется');
r = await call(kv, T0, 'POST', '/v1/push/sub', { dev: 'devAAAAAA', sub: await sub('one') }, code);
r = await call(kv, T0, 'POST', '/v1/push/unsub', { dev: 'devAAAAAA' }, code);
ok(r.status === 200 && JSON.parse(kv.m.get('idx')).length === 0, 'отписка убирает телефон');
r = await call(kv, T0, 'POST', '/v1/push/test', { dev: 'devAAAAAA' }, code);
eq(r.status, 404, 'пробное без подписки — отказ');
eq(tagOf('cat01|2026-12-19|0'), 'cat01', 'метка уведомления — категория');
eq(tagOf('v|vis00001|2026-12-25|0'), 'vvis00001', 'метка уведомления — визит');
ok(WINDOW >= 10 * 60_000, 'окно рассылки шире промежутка между проверками');

console.log('Часы:');
ok(kicks >= 3, 'подписка и правки журнала проверяют, что будильник заведён');
ok(nextAt(T0) > T0 && nextAt(T0) - T0 <= STEP + 5000 && WINDOW > STEP * 2, 'следующий раз — в пределах 5 минут, окно рассылки с запасом');
{
  let alarm = null, sets = 0;
  const storage = { getAlarm: async () => alarm, setAlarm: async (t) => { alarm = t; sets++; } };
  const kv3 = fakeKv();
  await clockEnsure(storage, T0);
  ok(alarm !== null && sets === 1, 'будильник заводится');
  await clockEnsure(storage, T0);
  eq(sets, 1, 'заведённый будильник второй раз не заводится');
  alarm = null;
  await clockRing(storage, kv3, T0, fetchFn);
  ok(alarm === null, 'подписок нет — часы останавливаются');
  await kv3.put('idx', JSON.stringify(['abc']));
  await kv3.put('subs:abc', JSON.stringify({ devAAAAAA: { sub: await sub('x'), at: 1 } }));
  await clockRing(storage, kv3, T0, fetchFn);
  ok(alarm !== null, 'подписки есть — будильник заводит себя снова');
}

console.log('Ограничения:');
const kv2 = fakeKv();
let last = 200;
for (let i = 0; i < 40; i++) last = (await call(kv2, T0, 'POST', '/v1/new', {})).status;
eq(last, 429, 'журналов в сутки — не больше положенного');
r = await call(kv2, T0, 'GET', '/v1/nothing');
eq(r.status, 404, 'неизвестный адрес — 404');

console.log(fails ? `\nНе прошло: ${fails} из ${n}` : `\nВсё прошло (${n} проверок)`);
process.exit(fails ? 1 : 0);
