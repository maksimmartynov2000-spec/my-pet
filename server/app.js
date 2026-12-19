// «Buskoved» — сервер приложения (Cloudflare Worker, бесплатный тариф Workers и KV). Вся логика — здесь, вход — worker.js.
// Адрес: https://buskoved.maksimmartynov2000.workers.dev   Выкладка: см. README.md, раздел «Сервер».
//
// Что делает:
//   • хранит общий журнал семьи, чтобы два телефона видели одно и то же (обмен целым журналом,
//     копии объединяются по записям: побеждает более поздняя правка — Core.merge);
//   • раз в 5 минут считает по журналу, какие напоминания пора прислать (Core.notifs — тот же код,
//     что в приложении), и шлёт их на подписанные телефоны (Web Push).
//
// Часы: расписаний cron на бесплатном тарифе пять на весь аккаунт, и они заняты другими приложениями владельца,
// поэтому «раз в 5 минут» делает «будильник» Durable Object (класс Clock в worker.js, тоже бесплатный тариф): сработал —
// разослал — завёл себя снова. Пока ни у одной семьи нет подписок, будильник не заведён; его заводит первая подписка.
//
// Доступ к журналу — по коду семьи (12 знаков, создаётся здесь же, передаётся в заголовке Authorization).
// В хранилище код не лежит — только его хэш. Что лежит в KV:
//   fam:<хэш>   журнал и его отпечаток (rev)        subs:<хэш>  подписки телефонов (до 6)
//   sent:<хэш>  какие напоминания уже отправлены     idx         семьи, у которых есть подписки
//   vapid       ключи сервера для push (создаются сами)        jwt:<служба>  подпись для службы push
//   new:<день>  сколько журналов создано за день (ограничение)
// В репозитории ключей и данных нет.
import Core from './core.js';
import { isSubscription, newVapidKeys, sendPush, vapidJwt } from './webpush.js';

const ORIGINS = ['https://maksimmartynov2000-spec.github.io'];
export const SUBJECT = 'https://buskoved.maksimmartynov2000.workers.dev';
const MAX_DEVICES = 6;
const MAX_BODY = 700_000;          // журнал за много лет — десятки килобайт; больше — это не наше приложение
const NEW_PER_DAY = 30;            // журналов в сутки на весь сервер
export const WINDOW = 30 * 60_000; // напоминание шлём, если его время было не раньше получаса назад
const SENT_KEEP = 3 * 864e5;
const CODE_ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

// ---------- KV ----------
async function getJson(kv, key) {
  const raw = await kv.get(key, 'text');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
const putJson = (kv, key, v, opts) => kv.put(key, JSON.stringify(v), opts);

async function sha(text) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const famKey = (code) => sha('buskoved:' + code);
const revOf = async (canon) => (await sha(canon)).slice(0, 16);
export const isCode = (c) => typeof c === 'string' && c.length === 12 && [...c].every((ch) => CODE_ABC.includes(ch));
function newCode() {
  const a = crypto.getRandomValues(new Uint8Array(12));
  return [...a].map((x) => CODE_ABC[x % 32]).join('');
}

async function vapidKeys(kv) {
  const saved = await getJson(kv, 'vapid');
  if (saved && saved.publicKey && saved.privateJwk) return saved;
  const fresh = await newVapidKeys();
  await putJson(kv, 'vapid', fresh);
  return fresh;
}
// подпись — одна на службу push, обновляется раз в 12 часов (Apple: не чаще раза в час)
async function jwtFor(kv, keys, endpoint, now) {
  const aud = new URL(endpoint).origin;
  const saved = await getJson(kv, 'jwt:' + aud);
  if (saved && saved.exp * 1000 - now > 3600_000) return saved.jwt;
  const exp = Math.floor(now / 1000) + 12 * 3600;
  const jwt = await vapidJwt(keys, aud, exp, SUBJECT);
  await putJson(kv, 'jwt:' + aud, { jwt, exp });
  return jwt;
}

// ---------- рассылка ----------
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
export const payloadOf = (m) => JSON.stringify({ t: cut(m.title, 120), b: cut(m.body, 600), ...(m.badge === undefined ? {} : { n: m.badge }), ...(m.tag ? { g: m.tag } : {}) });
// метка: новое напоминание той же категории заменяет на экране прежнее
export const tagOf = (id) => (id.startsWith('v|') ? 'v' + id.split('|')[1] : id.split('|')[0]).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);

// Отправить сообщение на телефоны семьи (only — только на один). Пропавшие подписки убирает из subs (сохраняет вызывающий).
async function sendAll(kv, subs, msg, now, fetchFn, only) {
  const keys = await vapidKeys(kv);
  let sent = 0, gone = 0, failed = 0;
  for (const [dev, x] of Object.entries(subs)) {
    if (only && dev !== only) continue;
    try {
      const jwt = await jwtFor(kv, keys, x.sub.endpoint, now);
      const r = await sendPush(x.sub, payloadOf(msg), { publicKey: keys.publicKey, jwt }, { ttl: 6 * 3600, urgency: 'high', topic: msg.tag }, fetchFn);
      if (r.gone) { delete subs[dev]; gone++; } else if (r.status >= 200 && r.status < 300) sent++; else failed++;
    } catch { failed++; }
  }
  return { sent, gone, failed };
}

// То, что делается раз в 5 минут; now и fetchFn — снаружи, чтобы проверять.
export async function tick(kv, now, fetchFn) {
  const idx = (await getJson(kv, 'idx')) || [];
  const out = { families: idx.length, sent: 0, failed: 0 };
  let idxChanged = false;
  for (const h of idx.slice()) {
    const subs = await getJson(kv, 'subs:' + h);
    if (!subs || !Object.keys(subs).length) { idx.splice(idx.indexOf(h), 1); idxChanged = true; continue; }
    const fam = await getJson(kv, 'fam:' + h);
    if (!fam || !fam.doc) continue;
    const list = Core.notifs(fam.doc, now - WINDOW, now);
    if (!list.length) continue;
    const sent = (await getJson(kv, 'sent:' + h)) || {};
    const todo = list.filter((x) => !sent[x.id]);
    if (!todo.length) continue;
    const tz = fam.doc.set && Core.validTz(fam.doc.set.tz) ? fam.doc.set.tz : 'UTC';
    const badge = Core.badge(fam.doc, Core.nowIn(tz, now).date);
    let gone = 0;
    for (const m of todo) {
      const r = await sendAll(kv, subs, { title: m.title, body: m.body, badge, tag: tagOf(m.id) }, now, fetchFn);
      out.sent += r.sent; out.failed += r.failed; gone += r.gone;
      if (r.sent || !r.failed) sent[m.id] = now; // не ушло никому из-за сбоя — попробуем в следующий раз
    }
    for (const k of Object.keys(sent)) if (now - sent[k] > SENT_KEEP) delete sent[k];
    await putJson(kv, 'sent:' + h, sent);
    if (gone) await putJson(kv, 'subs:' + h, subs);
  }
  if (idxChanged) await putJson(kv, 'idx', idx);
  return out;
}

// ---------- запросы приложения ----------
function cors(req, extra) {
  const o = req.headers.get('origin');
  const ok = o && (ORIGINS.includes(o) || (extra || []).includes(o));
  return {
    'access-control-allow-origin': ok ? o : ORIGINS[0],
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '86400',
    vary: 'origin',
  };
}
const isDevice = (d) => typeof d === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(d);
const dayOf = (now) => new Date(now).toISOString().slice(0, 10);

// kick — «проверь, что будильник заведён» (после подписки и после правки журнала)
export async function handle(req, kv, now, fetchFn, kick) {
  const url = new URL(req.url), path = url.pathname;
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors(req) } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (req.method === 'GET' && path === '/') return new Response('Buskoved', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (req.method === 'GET' && path === '/v1/push/key') return json(200, { key: (await vapidKeys(kv)).publicKey });
  if (req.method !== 'POST' || !path.startsWith('/v1/')) return json(404, { error: 'not found' });

  if (+(req.headers.get('content-length') || 0) > MAX_BODY) return json(413, { error: 'too large' });
  let body;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return json(413, { error: 'too large' });
    body = text ? JSON.parse(text) : {};
  } catch { return json(400, { error: 'bad json' }); }
  if (!body || typeof body !== 'object') return json(400, { error: 'bad json' });

  if (path === '/v1/new') {
    const key = 'new:' + dayOf(now);
    const n = +(await kv.get(key, 'text')) || 0;
    if (n >= NEW_PER_DAY) return json(429, { error: 'limit' });
    await kv.put(key, String(n + 1), { expirationTtl: 2 * 86400 });
    const code = newCode();
    await putJson(kv, 'fam:' + (await famKey(code)), { rev: '', doc: Core.empty(), at: now });
    return json(200, { code });
  }

  const m = /^Bearer\s+(\S+)$/.exec(req.headers.get('authorization') || '');
  if (!m || !isCode(m[1])) return json(401, { error: 'code' });
  const h = await famKey(m[1]);
  const fam = await getJson(kv, 'fam:' + h);
  if (!fam || !fam.doc) return json(404, { error: 'no such journal' });

  if (path === '/v1/sync') {
    if (body.doc === undefined || body.doc === null) {
      if (fam.rev && body.rev === fam.rev) return json(200, { rev: fam.rev, same: true });
      return json(200, { rev: fam.rev, doc: fam.doc });
    }
    const theirs = Core.clean(body.doc);
    const merged = Core.merge(fam.doc, theirs);
    const canon = Core.canon(merged);
    let rev = fam.rev;
    if (!rev || canon !== Core.canon(fam.doc)) {
      if (canon.length > MAX_BODY) return json(413, { error: 'too large' });
      rev = await revOf(canon);
      await putJson(kv, 'fam:' + h, { rev, doc: merged, at: now });
      if (kick) kick();
    }
    if (canon === Core.canon(Core.merge(Core.empty(), theirs))) return json(200, { rev, same: true });
    return json(200, { rev, doc: merged });
  }

  if (path === '/v1/push/sub' || path === '/v1/push/unsub' || path === '/v1/push/test') {
    if (!isDevice(body.dev)) return json(400, { error: 'device' });
    const subs = (await getJson(kv, 'subs:' + h)) || {};
    if (path === '/v1/push/sub') {
      if (!isSubscription(body.sub)) return json(400, { error: 'subscription' });
      subs[body.dev] = { sub: { endpoint: body.sub.endpoint, keys: { p256dh: body.sub.keys.p256dh, auth: body.sub.keys.auth } }, at: now };
      const ids = Object.keys(subs).sort((a, b) => subs[b].at - subs[a].at);
      for (const id of ids.slice(MAX_DEVICES)) delete subs[id];
      await putJson(kv, 'subs:' + h, subs);
      const idx = (await getJson(kv, 'idx')) || [];
      if (!idx.includes(h)) { idx.push(h); await putJson(kv, 'idx', idx); }
      if (kick) kick();
      return json(200, { ok: true, devices: Object.keys(subs).length });
    }
    if (path === '/v1/push/unsub') {
      if (subs[body.dev]) { delete subs[body.dev]; await putJson(kv, 'subs:' + h, subs); }
      if (!Object.keys(subs).length) {
        const idx = (await getJson(kv, 'idx')) || [];
        if (idx.includes(h)) await putJson(kv, 'idx', idx.filter((x) => x !== h));
      }
      return json(200, { ok: true });
    }
    if (!subs[body.dev]) return json(404, { error: 'not subscribed' });
    const pet = (fam.doc.pet && fam.doc.pet.name || '').trim();
    const r = await sendAll(kv, subs, { title: 'Buskoved', body: 'Уведомления работают.' + (pet ? ' Напомню обо всём, что нужно для ' + pet + '.' : ' Напомню, когда подойдёт срок.'), tag: 'test' }, now, fetchFn, body.dev);
    if (r.gone) await putJson(kv, 'subs:' + h, subs);
    return json(r.sent === 1 ? 200 : 502, { ok: r.sent === 1, ...r });
  }
  return json(404, { error: 'not found' });
}

// ---------- часы (будильник Durable Object; сам класс — в worker.js) ----------
export const STEP = 5 * 60_000;
export const nextAt = (now) => Math.floor(now / STEP) * STEP + STEP + 5000;
// «проверь, что будильник заведён»
export async function clockEnsure(storage, now) {
  if ((await storage.getAlarm()) === null) await storage.setAlarm(nextAt(now));
}
// будильник сработал: разослать и завести снова
export async function clockRing(storage, kv, now, fetchFn) {
  let families = 1;
  try { families = (await tick(kv, now, fetchFn)).families; } catch (e) { console.log('tick', String(e)); }
  if (families > 0) await storage.setAlarm(nextAt(now)); // некому слать — часы стоят до первой подписки
}
