// Собирается из src/js/10-core.js (python3 tools/build.py) — руками не править.
// Ядро: даты, сроки категорий, курсы, напоминания, объединение копий журнала.
// Этот файл работает и в приложении, и на сервере (tools/build.py кладёт копию в server/core.js),
// поэтому здесь нет ни DOM, ни хранилища — только расчёты. Любая правка — с тестом в tests/core.js.
//
// Журнал (doc): { v, pet: {name, birth, note, u}, set: {tz, u},
//   cats:   { id: {id, name, icon, color, mk, mc, what, dose, sch, rem, nx, o, u, d} },  mk — значок в календаре, mc — его цвет (ключ или #RRGGBB; нет — как у категории)
//   recs:   { id: {id, cat, date, time, what, dose, note, slot, skip, u, d} },
//   visits: { id: {id, date, time, clinic, reason, notes, rem, u, d} } }
// Даты — строки «ГГГГ-ММ-ДД» по местному времени семьи, время — «ЧЧ:ММ». u — когда меняли (мс), d — удалено.
// sch: {t:'none'} | {t:'every', n, unit:'d|w|m|y', from:'done|plan', start} | {t:'course', start, days (0 — без срока), times:[…]}
// rem: {on, days:[за сколько дней], time, rep (повторять каждый день, пока не отмечено)}
// nx:  {date, for} — перенос ближайшего срока; действует, пока последняя отметка — та же (for).
const Core = (() => {
  'use strict';
  const pad = (n) => String(n).padStart(2, '0');
  const DAY = 864e5;

  // ---------- даты ----------
  const toDay = (s) => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / DAY);
  const fromDay = (n) => { const d = new Date(n * DAY); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
  const addDays = (s, n) => fromDay(toDay(s) + n);
  const diff = (a, b) => toDay(a) - toDay(b);
  const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromDay(toDay(s)) === s;
  const isTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const weekday = (s) => (new Date(toDay(s) * DAY).getUTCDay() + 6) % 7; // 0 — понедельник
  function addMonths(s, n) {
    let y = +s.slice(0, 4), m = +s.slice(5, 7) - 1 + n;
    const d = +s.slice(8, 10);
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return y + '-' + pad(m + 1) + '-' + pad(Math.min(d, last));
  }
  const localDate = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const localTime = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());

  // ---------- часовой пояс (только Intl, без таблиц) ----------
  const fmts = {};
  function parts(tz, ms) {
    const f = fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    const o = {};
    for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
    return o;
  }
  function validTz(tz) { try { parts(tz, 0); return true; } catch (e) { return false; } }
  function tzOffset(tz, ms) { // минут восточнее UTC в этот момент
    const p = parts(tz, ms);
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
  }
  function localToUtc(date, time, tz) { // момент, когда в поясе tz на часах date time
    const naive = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), +time.slice(0, 2), +time.slice(3, 5));
    let t = naive - tzOffset(tz, naive) * 60000;
    const off2 = tzOffset(tz, t);
    if (naive - off2 * 60000 !== t) t = naive - off2 * 60000;
    return t;
  }
  function nowIn(tz, ms) {
    const p = parts(tz, ms);
    return { date: p.year + '-' + p.month + '-' + p.day, time: pad(+p.hour % 24) + ':' + p.minute };
  }

  // ---------- слова ----------
  const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const WD_SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  const WD_FULL = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
  const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b > 1 && b < 5 ? f[1] : f[2]; };
  const UNITS = { d: ['день', 'дня', 'дней'], w: ['неделю', 'недели', 'недель'], m: ['месяц', 'месяца', 'месяцев'], y: ['год', 'года', 'лет'] };
  const dayMonth = (s) => +s.slice(8, 10) + ' ' + MONTHS_GEN[+s.slice(5, 7) - 1];
  function dateText(s, today) { // «25 декабря», с годом — если год другой
    return dayMonth(s) + (today && s.slice(0, 4) !== today.slice(0, 4) ? ' ' + s.slice(0, 4) : '');
  }
  function dueText(n) { // n — через сколько дней срок (отрицательное — просрочено)
    if (n === 0) return 'сегодня';
    if (n === 1) return 'завтра';
    if (n === -1) return 'вчера';
    if (n > 0) return 'через ' + n + ' ' + plural(n, ['день', 'дня', 'дней']);
    return 'просрочено на ' + -n + ' ' + plural(n, ['день', 'дня', 'дней']);
  }
  function spanText(n) { // длинные сроки — месяцами и годами: «через 3 месяца»
    if (n < 60) return dueText(n);
    const all = Math.round(n / 30.44), y = Math.floor(all / 12), m = all % 12;
    return 'через ' + [y ? y + ' ' + plural(y, UNITS.y) : '', m ? m + ' ' + plural(m, UNITS.m) : ''].filter(Boolean).join(' ');
  }
  function everyText(sch) {
    const n = sch.n, u = sch.unit;
    if (n === 1) return u === 'd' ? 'каждый день' : u === 'w' ? 'каждую неделю' : u === 'm' ? 'каждый месяц' : 'каждый год';
    const lead = u === 'w' ? plural(n, ['каждую', 'каждые', 'каждые']) : plural(n, ['каждый', 'каждые', 'каждые']);
    return lead + ' ' + n + ' ' + plural(n, UNITS[u]);
  }
  function schText(cat, today) {
    const s = cat.sch || { t: 'none' };
    if (s.t === 'every') return everyText(s);
    if (s.t === 'course') {
      const k = s.times.length;
      const per = k === 1 ? 'раз в день' : k + ' ' + plural(k, ['раз', 'раза', 'раз']) + ' в день';
      if (!s.days) return 'постоянно · ' + per;
      const end = addDays(s.start, s.days - 1);
      if (today && diff(today, end) > 0) return 'курс завершён ' + dateText(end, today);
      return 'курс ' + s.days + ' ' + plural(s.days, ['день', 'дня', 'дней']) + ' · ' + per;
    }
    return 'по необходимости';
  }
  function ageText(birth, today) {
    if (!isDate(birth) || diff(today, birth) < 0) return '';
    let y = +today.slice(0, 4) - +birth.slice(0, 4), m = +today.slice(5, 7) - +birth.slice(5, 7);
    if (+today.slice(8, 10) < +birth.slice(8, 10)) m--;
    if (m < 0) { y--; m += 12; }
    if (y === 0 && m === 0) { const d = diff(today, birth); return d + ' ' + plural(d, ['день', 'дня', 'дней']); }
    const ys = y ? y + ' ' + plural(y, ['год', 'года', 'лет']) : '';
    const ms = m ? m + ' ' + plural(m, ['месяц', 'месяца', 'месяцев']) : '';
    return (ys + ' ' + ms).trim();
  }

  // ---------- журнал ----------
  const empty = () => ({ v: 1, pet: { name: '', birth: '', note: '', u: 0 }, set: { tz: '', u: 0 }, cats: {}, recs: {}, visits: {} });
  const alive = (map) => Object.values(map || {}).filter((x) => x && !x.d);
  const sortCats = (list) => list.sort((a, b) => (a.o || 0) - (b.o || 0) || (a.id < b.id ? -1 : 1));
  const cats = (doc) => sortCats(alive(doc.cats));

  // Указатель: последняя отметка каждой категории, отметки по дням, отмеченные приёмы курсов.
  function index(doc) {
    const last = {}, byDate = {}, slots = {};
    for (const r of Object.values(doc.recs || {})) {
      if (!r || r.d) continue;
      const c = (doc.cats || {})[r.cat];
      if (!c || c.d) continue; // категорию удалили — её записи нигде не показываем (в журнале они остаются)
      (byDate[r.date] || (byDate[r.date] = [])).push(r);
      if (r.slot) { (slots[r.cat] || (slots[r.cat] = {}))[r.slot] = r; continue; }
      if (!last[r.cat] || r.date > last[r.cat]) last[r.cat] = r.date;
    }
    for (const k in byDate) byDate[k].sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : (a.u || 0) - (b.u || 0));
    return { last, byDate, slots };
  }

  // ---------- сроки «регулярной» категории ----------
  function step(s, sch, k) {
    const n = sch.n * k;
    return sch.unit === 'd' ? addDays(s, n) : sch.unit === 'w' ? addDays(s, 7 * n) : sch.unit === 'm' ? addMonths(s, n) : addMonths(s, 12 * n);
  }
  const halfStep = (sch) => diff(step(sch.start, sch, 1), sch.start) / 2;
  // номер срока сетки (start + k·шаг), ближайшего к дате
  function nearestK(sch, date) {
    const len = diff(step(sch.start, sch, 1), sch.start) || 1;
    let k = Math.max(0, Math.round(diff(date, sch.start) / len) - 2), best = k, bd = Infinity;
    for (let i = 0; i < 6; i++, k++) {
      const dd = Math.abs(diff(step(sch.start, sch, k), date));
      if (dd < bd) { bd = dd; best = k; }
    }
    return best;
  }
  // Ближайший срок: {due, base} или null. last — дата последней отметки (или пропуска).
  function nextDue(cat, last) {
    const s = cat.sch;
    if (!s || s.t !== 'every' || !isDate(s.start) || !(s.n > 0)) return null;
    let due;
    const covers = last && diff(last, s.start) >= -halfStep(s); // отметка «закрывает» первый срок, если она не сильно раньше него
    if (!covers) due = s.start;
    else if (s.from === 'plan') due = step(s.start, s, nearestK(s, last) + 1);
    else due = step(last, s, 1);
    if (cat.nx && isDate(cat.nx.date) && cat.nx.for === (last || '')) due = cat.nx.date;
    return due;
  }
  // Сроки категории в промежутке [from, to] для календаря: первый — ближайший (просроченный стоит на сегодня), дальше — прогноз.
  function occurrences(cat, last, from, to, today) {
    const s = cat.sch, out = [];
    const due = nextDue(cat, last);
    if (!due) return out;
    const first = diff(due, today) < 0 ? today : due;
    if (first >= from && first <= to) out.push({ date: first, real: true });
    if (s.from === 'plan') {
      let k = nearestK(s, first);
      while (step(s.start, s, k) <= first) k++;
      for (let i = 0; i < 6000; i++, k++) {
        const g = step(s.start, s, k);
        if (g > to) break;
        if (g >= from) out.push({ date: g, real: false });
      }
    } else {
      for (let k = 1; k < 6000; k++) { // «каждый день» — и на годы вперёд: лист календаря дописывается без конца
        const g = step(first, s, k);
        if (g > to) break;
        if (g >= from) out.push({ date: g, real: false });
      }
    }
    return out;
  }

  // ---------- курс ----------
  const courseEnd = (sch) => (sch.days ? addDays(sch.start, sch.days - 1) : '9999-12-31');
  const inCourse = (sch, date) => sch && sch.t === 'course' && isDate(sch.start) && date >= sch.start && date <= courseEnd(sch);
  const slotsOn = (cat, date) => (inCourse(cat.sch, date) ? cat.sch.times.slice().sort().map((t) => date + 'T' + t) : []);

  // ---------- что на сегодня и впереди ----------
  function agenda(doc, idx, today) {
    const due = [], soon = [], doses = [], visits = [], courses = [];
    for (const cat of cats(doc)) {
      const s = cat.sch || {};
      if (s.t === 'every') {
        const d = nextDue(cat, idx.last[cat.id]);
        if (!d) continue;
        const n = diff(d, today);
        (n <= 0 ? due : soon).push({ cat, due: d, n });
      } else if (s.t === 'course' && isDate(s.start)) {
        if (inCourse(s, today)) {
          const taken = idx.slots[cat.id] || {};
          const list = slotsOn(cat, today).map((slot) => ({ cat, slot, time: slot.slice(11), rec: taken[slot] || null }));
          doses.push(...list);
          courses.push({ cat, day: diff(today, s.start) + 1, days: s.days || 0, left: list.filter((x) => !x.rec).length });
        } else if (s.start > today) soon.push({ cat, due: s.start, n: diff(s.start, today), course: true });
      }
    }
    for (const v of alive(doc.visits)) {
      const n = diff(v.date, today);
      if (n === 0) visits.push(v); else if (n > 0) soon.push({ visit: v, due: v.date, n });
    }
    due.sort((a, b) => a.n - b.n);
    soon.sort((a, b) => a.n - b.n);
    doses.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
    visits.sort((a, b) => ((a.time || '') < (b.time || '') ? -1 : 1));
    const done = (idx.byDate[today] || []).filter((r) => doc.cats[r.cat]);
    return { due, soon, doses, visits, courses, done };
  }
  // цифра на значке: сколько дел просрочено или на сегодня
  function badge(doc, today) {
    const a = agenda(doc, index(doc), today);
    return a.due.length + a.visits.length + a.doses.filter((x) => !x.rec).length;
  }

  // Отметки для календаря в промежутке [from, to]: по дням — сделанное, план, визиты.
  function marks(doc, idx, from, to, today) {
    const out = {};
    const at = (d) => out[d] || (out[d] = { done: [], plan: [], visits: [] });
    for (let d = from; d <= to; d = addDays(d, 1)) {
      for (const r of idx.byDate[d] || []) { const c = doc.cats[r.cat]; if (c) at(d).done.push({ rec: r, cat: c }); }
    }
    for (const cat of cats(doc)) {
      const s = cat.sch || {};
      if (s.t === 'every') {
        for (const o of occurrences(cat, idx.last[cat.id], from, to, today)) at(o.date).plan.push({ cat, real: o.real });
      } else if (s.t === 'course' && isDate(s.start)) {
        const a = s.start > from ? s.start : from, end = courseEnd(s), b = end < to ? end : to;
        const taken = idx.slots[cat.id] || {};
        for (let d = a; d <= b; d = addDays(d, 1)) {
          const sl = slotsOn(cat, d), left = sl.filter((x) => !taken[x]).length;
          if (d >= today && left) at(d).plan.push({ cat, real: d === today, course: true, left, total: sl.length });
          else if (d < today && left) at(d).plan.push({ cat, missed: true, course: true, left, total: sl.length });
        }
      }
    }
    for (const v of alive(doc.visits)) if (v.date >= from && v.date <= to) at(v.date).visits.push(v);
    return out;
  }

  // ---------- напоминания: что должно прийти в промежутке (fromMs, toMs] ----------
  const REP_DAYS = 30; // «повторять, пока не отмечено» — не дольше месяца
  function notifs(doc, fromMs, toMs) {
    const tz = doc.set && validTz(doc.set.tz) ? doc.set.tz : 'UTC';
    const idx = index(doc), out = [];
    const today = nowIn(tz, toMs).date;
    const pet = (doc.pet && doc.pet.name || '').trim();
    const head = (name) => (pet ? pet + ': ' : '') + name;
    const push = (id, date, time, title, body) => {
      if (!isDate(date) || !isTime(time)) return;
      const at = localToUtc(date, time, tz);
      if (at > fromMs && at <= toMs) out.push({ id, at, title, body });
    };
    const before = (off, date, extra) => (off === 0 ? 'Сегодня' : off === 1 ? 'Завтра, ' + dayMonth(date) : 'Через ' + off + ' ' + plural(off, ['день', 'дня', 'дней']) + ' — ' + dayMonth(date)) + (extra ? ' · ' + extra : '');
    for (const cat of cats(doc)) {
      const rem = cat.rem, s = cat.sch || {};
      if (!rem || !rem.on) continue;
      const what = [cat.what, cat.dose].filter(Boolean).join(', ');
      if (s.t === 'every') {
        const due = nextDue(cat, idx.last[cat.id]);
        if (!due) continue;
        for (const off of rem.days || [0]) push(cat.id + '|' + due + '|' + off, addDays(due, -off), rem.time, head(cat.name), before(off, due, what));
        if (rem.rep) {
          for (let k = 1; k <= REP_DAYS; k++) push(cat.id + '|' + due + '|r' + k, addDays(due, k), rem.time, head(cat.name), 'Просрочено на ' + k + ' ' + plural(k, ['день', 'дня', 'дней']) + (what ? ' · ' + what : ''));
        }
      } else if (s.t === 'course') {
        const taken = idx.slots[cat.id] || {};
        for (let i = -1; i <= 1; i++) {
          const d = addDays(today, i);
          for (const slot of slotsOn(cat, d)) if (!taken[slot]) push(cat.id + '|' + slot, d, slot.slice(11), head(cat.name), slot.slice(11) + (what ? ' · ' + what : ''));
        }
      }
    }
    for (const v of alive(doc.visits)) {
      const rem = v.rem;
      if (!rem || !rem.on || !isDate(v.date)) continue;
      const extra = [v.time ? 'в ' + v.time : '', v.clinic || ''].filter(Boolean).join(' · ');
      for (const off of rem.days || [0]) push('v|' + v.id + '|' + v.date + '|' + off, addDays(v.date, -off), rem.time, head('визит к ветеринару'), before(off, v.date, extra));
    }
    out.sort((a, b) => a.at - b.at);
    return out;
  }

  // ---------- объединение двух копий журнала ----------
  function canon(x) { // запись с ключами по алфавиту — одинаковая на всех устройствах
    if (x === null || typeof x !== 'object') return JSON.stringify(x === undefined ? null : x);
    if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
    return '{' + Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  }
  function newer(a, b) { // у кого правка позже; при равенстве — по записи, чтобы на всех устройствах выбор совпал
    if (!a) return b;
    if (!b) return a;
    const ua = a.u || 0, ub = b.u || 0;
    if (ua !== ub) return ua > ub ? a : b;
    return canon(a) >= canon(b) ? a : b;
  }
  function merge(a, b) {
    const out = empty();
    out.pet = newer(a.pet, b.pet) || out.pet;
    out.set = newer(a.set, b.set) || out.set;
    for (const key of ['cats', 'recs', 'visits']) {
      const A = a[key] || {}, B = b[key] || {};
      for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) out[key][id] = newer(A[id], B[id]);
    }
    return out;
  }
  // ---------- обмен изменениями (версия 2): только то, что поменялось, а не весь журнал ----------
  const PARTS = ['cats', 'recs', 'visits'];
  // всё, что правили позже метки mark (метка — время правки, u)
  function since(doc, mark) {
    const out = { cats: {}, recs: {}, visits: {} };
    if ((doc.pet.u || 0) > mark) out.pet = doc.pet;
    if ((doc.set.u || 0) > mark) out.set = doc.set;
    for (const k of PARTS) for (const [id, x] of Object.entries(doc[k])) if ((x.u || 0) > mark) out[k][id] = x;
    return out;
  }
  // вложить кусок в журнал (меняет doc): побеждает более поздняя правка, как в merge. → ключи того, что изменилось
  function apply(doc, part) {
    const ch = [];
    for (const k of ['pet', 'set']) if (part[k]) { const w = newer(doc[k], part[k]); if (w !== doc[k]) { doc[k] = w; ch.push(k); } }
    for (const k of PARTS) for (const [id, x] of Object.entries(part[k] || {})) { const w = newer(doc[k][id], x); if (w !== doc[k][id]) { doc[k][id] = w; ch.push(k + '/' + id); } }
    return ch;
  }
  // кусок журнала по ключам вида 'pet', 'recs/<id>'
  function pick(doc, keys) {
    const out = { cats: {}, recs: {}, visits: {} };
    for (const key of keys) {
      const i = key.indexOf('/');
      if (i < 0) { if (key === 'pet' || key === 'set') out[key] = doc[key]; } else { const k = key.slice(0, i), id = key.slice(i + 1); if (PARTS.includes(k) && doc[k][id]) out[k][id] = doc[k][id]; }
    }
    return out;
  }
  const keysOf = (doc) => ['pet', 'set', ...PARTS.flatMap((k) => Object.keys(doc[k]).map((id) => k + '/' + id))];
  // очистить пришедший кусок (как clean, но без кусков, которых не прислали)
  function cleanPart(p) {
    if (!p || typeof p !== 'object') return { cats: {}, recs: {}, visits: {} };
    const c = clean(p), out = { cats: c.cats, recs: c.recs, visits: c.visits };
    if (p.pet && typeof p.pet === 'object') out.pet = c.pet;
    if (p.set && typeof p.set === 'object') out.set = c.set;
    return out;
  }
  const partSize = (p) => (p.pet ? 1 : 0) + (p.set ? 1 : 0) + PARTS.reduce((n, k) => n + Object.keys(p[k] || {}).length, 0);

  // Привести пришедший журнал к правильному виду (сервер не доверяет тому, что прислали).
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const num = (v) => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const idOk = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{4,24}$/.test(s);
  function cleanRem(r) {
    if (!r || typeof r !== 'object') return { on: false, days: [0], time: '10:00', rep: false };
    const days = Array.isArray(r.days) ? [...new Set(r.days.map(num).filter((x) => x <= 60))].sort((x, y) => x - y).slice(0, 6) : [0];
    return { on: !!r.on, days: days.length ? days : [0], time: isTime(r.time) ? r.time : '10:00', rep: !!r.rep };
  }
  function cleanSch(s) {
    if (s && s.t === 'every' && isDate(s.start) && num(s.n) >= 1 && ['d', 'w', 'm', 'y'].includes(s.unit)) {
      return { t: 'every', n: Math.min(num(s.n), 999), unit: s.unit, from: s.from === 'plan' ? 'plan' : 'done', start: s.start };
    }
    if (s && s.t === 'course' && isDate(s.start) && Array.isArray(s.times)) {
      const times = [...new Set(s.times.filter(isTime))].sort().slice(0, 8);
      if (times.length) return { t: 'course', start: s.start, days: Math.min(num(s.days), 3660), times };
    }
    return { t: 'none' };
  }
  function clean(doc) {
    const out = empty();
    if (!doc || typeof doc !== 'object') return out;
    const p = doc.pet || {}, st = doc.set || {};
    out.pet = { name: str(p.name, 40), birth: isDate(p.birth) ? p.birth : '', note: str(p.note, 2000), u: num(p.u) };
    out.set = { tz: typeof st.tz === 'string' && validTz(st.tz) ? st.tz : '', u: num(st.u) };
    for (const [id, c] of Object.entries(doc.cats || {})) {
      if (!idOk(id) || !c || typeof c !== 'object') continue;
      const x = { id, name: str(c.name, 60), icon: str(c.icon, 24), color: str(c.color, 12), what: str(c.what, 120), dose: str(c.dose, 60), sch: cleanSch(c.sch), rem: cleanRem(c.rem), o: num(c.o), u: num(c.u) };
      if (typeof c.mk === 'string' && /^[a-z]{2,12}$/.test(c.mk)) x.mk = c.mk;
      if (typeof c.mc === 'string' && /^([a-z]{2,12}|#[0-9a-fA-F]{6})$/.test(c.mc)) x.mc = c.mc; // значок в календаре (с 20.12.2026)
      if (c.nx && isDate(c.nx.date)) x.nx = { date: c.nx.date, for: isDate(c.nx.for) ? c.nx.for : '' };
      if (c.d) x.d = 1;
      out.cats[id] = x;
    }
    for (const [id, r] of Object.entries(doc.recs || {})) {
      if (!idOk(id) || !r || typeof r !== 'object' || !isDate(r.date) || !idOk(r.cat)) continue;
      const x = { id, cat: r.cat, date: r.date, time: isTime(r.time) ? r.time : '', what: str(r.what, 120), dose: str(r.dose, 60), note: str(r.note, 1000), u: num(r.u) };
      if (typeof r.slot === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(r.slot)) x.slot = r.slot;
      if (r.skip) x.skip = 1;
      if (r.d) x.d = 1;
      out.recs[id] = x;
    }
    for (const [id, v] of Object.entries(doc.visits || {})) {
      if (!idOk(id) || !v || typeof v !== 'object' || !isDate(v.date)) continue;
      const x = { id, date: v.date, time: isTime(v.time) ? v.time : '', clinic: str(v.clinic, 120), reason: str(v.reason, 200), notes: str(v.notes, 4000), rem: cleanRem(v.rem), u: num(v.u) };
      if (v.d) x.d = 1;
      out.visits[id] = x;
    }
    return out;
  }

  return {
    pad, toDay, fromDay, addDays, addMonths, diff, isDate, isTime, weekday, localDate, localTime,
    validTz, tzOffset, localToUtc, nowIn,
    MONTHS, MONTHS_GEN, WD_SHORT, WD_FULL, plural, dayMonth, dateText, dueText, spanText, everyText, schText, ageText,
    empty, alive, cats, index, step, nextDue, occurrences, courseEnd, inCourse, slotsOn, agenda, badge, marks,
    notifs, REP_DAYS, canon, merge, clean, since, apply, pick, keysOf, cleanPart, partSize,
  };
})();
export default Core;
