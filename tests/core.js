// Тесты ядра: даты, сроки, курсы, часовые пояса, напоминания, объединение копий.
// Запуск: node tests/core.js — в конце «Всё прошло».
const C = require('./load.js');
let fails = 0, n = 0;
const eq = (got, want, what) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { fails++; console.log('  ✗ ' + what + '\n      получили ' + a + '\n      ждали    ' + b); } };
const ok = (cond, what) => eq(!!cond, true, what);
const sec = (name) => console.log(name);

sec('Даты');
eq(C.addDays('2026-12-31', 1), '2027-01-01', 'следующий день через год');
eq(C.addDays('2028-03-01', -1), '2028-02-29', 'високосный февраль');
eq(C.diff('2027-01-01', '2026-12-20'), 12, 'разница в днях');
eq(C.addMonths('2026-01-31', 1), '2026-02-28', '31 января + месяц');
eq(C.addMonths('2026-12-15', 3), '2027-03-15', '+3 месяца через год');
eq(C.addMonths('2024-02-29', 12), '2025-02-28', '29 февраля + год');
eq(C.weekday('2026-12-20'), 6, '20.12.2026 — воскресенье');
eq(C.weekday('2026-12-21'), 0, '21.12.2026 — понедельник');
ok(C.isDate('2026-02-28') && !C.isDate('2026-02-30') && !C.isDate('26-2-3'), 'проверка даты');
ok(C.isTime('09:05') && !C.isTime('24:00') && !C.isTime('9:5'), 'проверка времени');

sec('Слова');
eq(C.dueText(0), 'сегодня', 'сегодня');
eq(C.dueText(1), 'завтра', 'завтра');
eq(C.dueText(5), 'через 5 дней', 'через 5 дней');
eq(C.dueText(22), 'через 22 дня', 'через 22 дня');
eq(C.dueText(-1), 'вчера', 'вчера');
eq(C.dueText(-3), 'просрочено на 3 дня', 'просрочено');
eq(C.dueText(-11), 'просрочено на 11 дней', 'просрочено на 11');
eq(C.spanText(92), 'через 3 месяца', 'через 3 месяца');
eq(C.spanText(365), 'через 1 год', 'через год');
eq(C.spanText(61), 'через 2 месяца', 'через 2 месяца');
eq(C.spanText(360), 'через 1 год', 'почти год — год, а не 12 месяцев');
eq(C.spanText(400), 'через 1 год 1 месяц', 'год и месяц');
eq(C.spanText(725), 'через 2 года', 'почти два года — не «через 1 год»');
eq(C.everyText({ n: 1, unit: 'm' }), 'каждый месяц', 'каждый месяц');
eq(C.everyText({ n: 3, unit: 'm' }), 'каждые 3 месяца', 'каждые 3 месяца');
eq(C.everyText({ n: 2, unit: 'w' }), 'каждые 2 недели', 'каждые 2 недели');
eq(C.everyText({ n: 21, unit: 'd' }), 'каждый 21 день', 'каждый 21 день');
eq(C.everyText({ n: 1, unit: 'y' }), 'каждый год', 'каждый год');
eq(C.ageText('2023-10-05', '2026-12-20'), '3 года 2 месяца', 'возраст');
eq(C.ageText('2026-12-01', '2026-12-20'), '19 дней', 'возраст в днях');
eq(C.ageText('2025-12-20', '2026-12-20'), '1 год', 'ровно год');
eq(C.schText({ sch: { t: 'course', start: '2026-12-20', days: 7, times: ['09:00', '15:00', '21:00'] } }, '2026-12-21'), 'курс 7 дней · 3 раза в день', 'курс');
eq(C.schText({ sch: { t: 'course', start: '2026-12-01', days: 7, times: ['09:00'] } }, '2026-12-21'), 'курс завершён 7 декабря', 'курс завершён');
eq(C.schText({ sch: { t: 'none' } }), 'по необходимости', 'без расписания');

sec('Срок «от последнего раза»');
const every = (n, unit, from, start, extra) => Object.assign({ id: 'cat01', name: 'Глисты', sch: { t: 'every', n, unit, from, start }, rem: { on: true, days: [0], time: '10:00', rep: false } }, extra || {});
eq(C.nextDue(every(3, 'm', 'done', '2026-12-25'), undefined), '2026-12-25', 'нет отметок — первый срок');
eq(C.nextDue(every(3, 'm', 'done', '2026-12-25'), '2026-12-27'), '2027-03-27', 'сделали позже — считаем от факта');
eq(C.nextDue(every(3, 'm', 'done', '2026-12-25'), '2026-12-20'), '2027-03-20', 'сделали чуть раньше — тоже от факта');
eq(C.nextDue(every(3, 'm', 'done', '2026-12-25'), '2026-06-01'), '2026-12-25', 'старая отметка задолго до первого срока его не закрывает');
eq(C.nextDue(every(1, 'y', 'done', '2026-03-01'), '2026-03-10'), '2027-03-10', 'раз в год');
eq(C.nextDue(every(10, 'd', 'done', '2026-12-01'), '2026-12-28'), '2027-01-07', 'каждые 10 дней');

sec('Срок «по календарю»');
eq(C.nextDue(every(1, 'm', 'plan', '2026-12-01'), undefined), '2026-12-01', 'нет отметок');
eq(C.nextDue(every(1, 'm', 'plan', '2026-12-01'), '2026-12-03'), '2027-01-01', 'сделали с опозданием — сетка не сдвигается');
eq(C.nextDue(every(1, 'm', 'plan', '2026-12-01'), '2026-12-30'), '2027-02-01', 'сделали за 2 дня до января — закрыт январь');
eq(C.nextDue(every(1, 'm', 'plan', '2026-12-01'), '2026-11-28'), '2027-01-01', 'чуть раньше первого срока — он закрыт');
eq(C.nextDue(every(1, 'm', 'plan', '2026-12-01'), '2026-10-01'), '2026-12-01', 'задолго до первого срока — не закрыт');
eq(C.nextDue(every(2, 'w', 'plan', '2026-12-07'), '2027-06-08'), '2027-06-21', 'каждые 2 недели, далеко от начала');
eq(C.nextDue(every(1, 'm', 'plan', '2026-01-31'), '2026-02-28'), '2026-03-31', 'сетка от 31-го не съезжает на 28-е');

sec('Перенос срока');
const moved = every(3, 'm', 'done', '2026-12-25', { nx: { date: '2027-01-05', for: '' } });
eq(C.nextDue(moved, undefined), '2027-01-05', 'перенос действует, пока нет отметки');
eq(C.nextDue(moved, '2027-01-04'), '2027-04-04', 'после отметки перенос забыт');
const moved2 = every(3, 'm', 'done', '2026-09-01', { nx: { date: '2027-01-10', for: '2026-09-02' } });
eq(C.nextDue(moved2, '2026-09-02'), '2027-01-10', 'перенос после отметки');
eq(C.nextDue(moved2, '2027-01-09'), '2027-04-09', 'новая отметка — перенос забыт');

sec('Прогноз для календаря');
eq(C.occurrences(every(1, 'm', 'done', '2026-12-25'), undefined, '2026-12-01', '2027-03-31', '2026-12-20').map((x) => x.date), ['2026-12-25', '2027-01-25', '2027-02-25', '2027-03-25'], 'ближайший и прогноз');
eq(C.occurrences(every(1, 'm', 'done', '2026-12-10'), undefined, '2026-12-01', '2027-01-31', '2026-12-20'), [{ date: '2026-12-20', real: true }, { date: '2027-01-20', real: false }], 'просроченный стоит на сегодня');
eq(C.occurrences(every(1, 'm', 'plan', '2026-12-10'), undefined, '2026-12-01', '2027-02-28', '2026-12-20').map((x) => x.date), ['2026-12-20', '2027-01-10', '2027-02-10'], 'по календарю: просроченный на сегодня, дальше сетка');
eq(C.occurrences(every(1, 'y', 'done', '2027-06-01'), undefined, '2026-12-01', '2026-12-31', '2026-12-20'), [], 'в этом месяце ничего');
eq(['done', 'plan'].map((f) => C.occurrences(every(1, 'd', f, '2026-12-20'), undefined, '2029-01-01', '2029-01-31', '2026-12-20').length), [31, 31], '«каждый день» виден в календаре и через два года');
eq(C.occurrences({ sch: { t: 'none' } }, undefined, '2026-12-01', '2026-12-31', '2026-12-20'), [], 'без расписания');

sec('Курс');
const course = { id: 'cat02', name: 'Капли', what: 'Капли в глаза', dose: '2 капли', sch: { t: 'course', start: '2026-12-19', days: 3, times: ['21:00', '09:00'] }, rem: { on: true, days: [0], time: '10:00', rep: false } };
eq(C.slotsOn(course, '2026-12-19'), ['2026-12-19T09:00', '2026-12-19T21:00'], 'приёмы по порядку');
eq(C.slotsOn(course, '2026-12-21').length, 2, 'последний день курса');
eq(C.slotsOn(course, '2026-12-22'), [], 'после курса');
eq(C.slotsOn(course, '2026-12-18'), [], 'до курса');
eq(C.slotsOn({ sch: { t: 'course', start: '2026-12-19', days: 0, times: ['08:00'] } }, '2030-01-01').length, 1, 'курс без срока');

sec('Что на сегодня');
const doc = C.empty();
doc.pet = { name: 'Барсик', birth: '', note: '', u: 1 };
doc.set = { tz: 'Asia/Makassar', u: 1 };
doc.cats.cat01 = every(3, 'm', 'done', '2026-12-18', { o: 1, u: 1 });
doc.cats.cat02 = Object.assign({ o: 2, u: 1 }, course);
doc.cats.cat03 = Object.assign(every(1, 'y', 'done', '2027-05-10'), { id: 'cat03', name: 'Прививка', o: 3, u: 1 });
doc.cats.cat04 = { id: 'cat04', name: 'Мытьё', sch: { t: 'none' }, rem: { on: false, days: [0], time: '10:00', rep: false }, o: 4, u: 1 };
doc.cats.cat05 = Object.assign(every(1, 'd', 'done', '2026-12-01'), { id: 'cat05', name: 'Удалённая', d: 1, u: 1 });
doc.recs.rec001 = { id: 'rec001', cat: 'cat02', date: '2026-12-20', time: '09:04', slot: '2026-12-20T09:00', u: 5 };
doc.recs.rec002 = { id: 'rec002', cat: 'cat04', date: '2026-12-20', time: '18:30', what: 'Шампунь', u: 6 };
doc.recs.rec003 = { id: 'rec003', cat: 'cat04', date: '2026-12-02', time: '', u: 2, d: 1 };
doc.visits.vis001 = { id: 'vis001', date: '2026-12-23', time: '15:30', clinic: 'Клиника', reason: 'Осмотр', notes: '', rem: { on: true, days: [1, 0], time: '09:00', rep: false }, u: 3 };
let idx = C.index(doc);
let a = C.agenda(doc, idx, '2026-12-20');
eq(a.due.map((x) => [x.cat.id, x.n]), [['cat01', -2]], 'просроченное');
eq(a.soon.map((x) => [x.cat ? x.cat.id : 'visit', x.n]), [['visit', 3], ['cat03', 141]], 'впереди: визит и прививка');
eq(a.doses.map((x) => [x.time, !!x.rec]), [['09:00', true], ['21:00', false]], 'приёмы на сегодня');
eq(a.courses.map((x) => [x.day, x.days, x.left]), [[2, 3, 1]], 'день курса');
eq(a.done.map((x) => x.id), ['rec001', 'rec002'], 'сделано сегодня — по времени');
eq(C.badge(doc, '2026-12-20'), 2, 'цифра на значке: просроченное и один приём');
ok(!idx.last.cat02, 'приём курса не считается «последним разом»');
eq(idx.last.cat04, '2026-12-20', 'удалённая отметка не в счёт');

sec('Календарь');
const m = C.marks(doc, idx, '2026-12-01', '2026-12-31', '2026-12-20');
eq(m['2026-12-20'].done.length, 2, 'сделанное в клетке дня');
eq(m['2026-12-20'].plan.map((x) => x.cat.id), ['cat01', 'cat02'], 'план на сегодня: просроченное и курс');
eq(m['2026-12-21'].plan.map((x) => [x.cat.id, x.left]), [['cat02', 2]], 'завтра — курс');
eq(m['2026-12-19'].plan.map((x) => [x.cat.id, !!x.missed]), [['cat02', true]], 'вчерашние приёмы пропущены');
eq(m['2026-12-23'].visits.length, 1, 'визит на своём дне');
ok(!m['2026-12-18'], 'просроченный срок не остаётся в прошлом');
{
  // удалили категорию — её записи уходят из календаря и «Сделано», но сами не стираются (вернули категорию — вернулись и они)
  const dd = JSON.parse(JSON.stringify(doc)); for (const c of Object.values(dd.cats)) c.d = 1;
  const di = C.index(dd);
  eq(Object.values(C.marks(dd, di, '2026-12-01', '2026-12-31', '2026-12-20')).filter((x) => x.done.length || x.plan.length).length, 0, 'у удалённых категорий нет значков в календаре');
  eq(C.agenda(dd, di, '2026-12-20').done.length, 0, 'у удалённых категорий нет «Сделано сегодня»');
  eq(C.alive(dd.recs).length, C.alive(doc.recs).length, 'записи удалённой категории не стёрты');
}

sec('Часовые пояса');
eq(C.localToUtc('2026-12-20', '10:00', 'Asia/Makassar'), Date.UTC(2026, 11, 20, 2, 0), 'Бали — UTC+8');
eq(C.localToUtc('2026-07-01', '10:00', 'Europe/Paris'), Date.UTC(2026, 6, 1, 8, 0), 'Париж летом — UTC+2');
eq(C.localToUtc('2026-12-01', '10:00', 'Europe/Paris'), Date.UTC(2026, 11, 1, 9, 0), 'Париж зимой — UTC+1');
eq(C.localToUtc('2026-03-29', '03:30', 'Europe/Paris'), Date.UTC(2026, 2, 29, 1, 30), 'сразу после перевода часов');
eq(C.nowIn('Asia/Makassar', Date.UTC(2026, 11, 19, 17, 5)), { date: '2026-12-20', time: '01:05' }, 'сейчас на Бали');
eq(C.nowIn('America/New_York', Date.UTC(2026, 11, 20, 2, 0)), { date: '2026-12-19', time: '21:00' }, 'сейчас в Нью-Йорке');
ok(C.validTz('Asia/Makassar') && !C.validTz('Mars/Olympus'), 'проверка пояса');

sec('Напоминания');
const at = (date, time) => C.localToUtc(date, time, 'Asia/Makassar');
const day = (date) => C.notifs(doc, at(date, '00:00') - 1, at(date, '23:59')).map((x) => [C.nowIn('Asia/Makassar', x.at).time, x.title, x.body]);
doc.cats.cat01.rem = { on: true, days: [0, 3], time: '10:00', rep: true };
doc.cats.cat01.what = 'Таблетка'; doc.cats.cat01.dose = '1 шт.';
eq(day('2026-12-15'), [['10:00', 'Барсик: Глисты', 'Через 3 дня — 18 декабря · Таблетка, 1 шт.']], 'за 3 дня');
eq(day('2026-12-18').filter((x) => x[1] === 'Барсик: Глисты'), [['10:00', 'Барсик: Глисты', 'Сегодня · Таблетка, 1 шт.']], 'в день срока');
eq(day('2026-12-20'), [['10:00', 'Барсик: Глисты', 'Просрочено на 2 дня · Таблетка, 1 шт.'], ['21:00', 'Барсик: Капли', '21:00 · Капли в глаза, 2 капли']], 'повтор просроченного и неотмеченный приём; отмеченный приём молчит');
eq(day('2026-12-22').map((x) => x[1]), ['Барсик: визит к ветеринару', 'Барсик: Глисты'], 'накануне визита');
eq(day('2026-12-22')[0][2], 'Завтра, 23 декабря · в 15:30 · Клиника', 'текст напоминания о визите');
eq(day('2026-12-23')[0][2], 'Сегодня · в 15:30 · Клиника', 'визит сегодня');
doc.recs.rec004 = { id: 'rec004', cat: 'cat01', date: '2026-12-20', time: '11:00', u: 7 };
eq(day('2026-12-21').filter((x) => x[1] === 'Барсик: Глисты'), [], 'отметили — повторы прекратились');
eq(C.notifs(doc, at('2027-03-20', '00:00'), at('2027-03-20', '23:59')).map((x) => x.body), ['Сегодня · Таблетка, 1 шт.'], 'следующий раз — через 3 месяца от отметки');
doc.cats.cat01.rem.on = false;
eq(C.notifs(doc, at('2027-03-17', '00:00'), at('2027-03-20', '23:59')).length, 0, 'напоминание выключено');
doc.cats.cat01.rem = { on: true, days: [0], time: '10:00', rep: true };
eq(C.notifs(doc, at('2027-03-20', '00:00'), at('2027-06-30', '23:59')).filter((x) => x.id.startsWith('cat01|')).length, 1 + C.REP_DAYS, 'повторы — не дольше месяца');
const ids = C.notifs(doc, at('2027-03-20', '00:00'), at('2027-06-30', '23:59')).map((x) => x.id);
eq(new Set(ids).size, ids.length, 'у каждого напоминания свой номер');
const noName = JSON.parse(JSON.stringify(doc)); noName.pet.name = '';
eq(C.notifs(noName, at('2027-03-20', '00:00'), at('2027-03-20', '23:59'))[0].title, 'Глисты', 'без имени питомца');
const noTz = JSON.parse(JSON.stringify(doc)); noTz.set.tz = 'nope';
eq(C.notifs(noTz, Date.UTC(2027, 2, 20, 0, 0), Date.UTC(2027, 2, 20, 23, 59))[0].at, Date.UTC(2027, 2, 20, 10, 0), 'нет пояса — считаем по UTC');

sec('Объединение копий');
const A = C.empty(), B = C.empty();
A.pet = { name: 'Барсик', birth: '', note: '', u: 10 }; B.pet = { name: 'Барсик Второй', birth: '', note: '', u: 20 };
A.recs.r0001 = { id: 'r0001', cat: 'cat01', date: '2026-12-01', u: 5 };
B.recs.r0001 = { id: 'r0001', cat: 'cat01', date: '2026-12-01', u: 9, d: 1 };
A.recs.r0002 = { id: 'r0002', cat: 'cat01', date: '2026-12-02', u: 5 };
B.recs.r0003 = { id: 'r0003', cat: 'cat01', date: '2026-12-03', u: 5 };
A.cats.cat01 = { id: 'cat01', name: 'Старое имя', u: 3 }; B.cats.cat01 = { id: 'cat01', name: 'Новое имя', u: 4 };
const AB = C.merge(A, B), BA = C.merge(B, A);
eq(C.canon(AB), C.canon(BA), 'порядок объединения не важен');
eq(AB.pet.name, 'Барсик Второй', 'побеждает более поздняя правка');
eq(AB.recs.r0001.d, 1, 'удаление не воскресает');
eq(Object.keys(AB.recs).sort(), ['r0001', 'r0002', 'r0003'], 'записи обоих телефонов на месте');
eq(AB.cats.cat01.name, 'Новое имя', 'категория — по времени правки');
eq(C.canon(C.merge(AB, A)), C.canon(AB), 'повторное объединение ничего не меняет');
const T1 = C.empty(), T2 = C.empty();
T1.recs.r0009 = { id: 'r0009', cat: 'cat01', date: '2026-12-01', note: 'а', u: 5 };
T2.recs.r0009 = { id: 'r0009', cat: 'cat01', date: '2026-12-01', note: 'б', u: 5 };
eq(C.merge(T1, T2).recs.r0009.note, C.merge(T2, T1).recs.r0009.note, 'одинаковое время правки — выбор одинаковый на обоих телефонах');
eq(C.canon({ b: 1, a: [2, { d: 1, c: undefined }] }), '{"a":[2,{"d":1}],"b":1}', 'запись с ключами по алфавиту');

sec('Обмен изменениями');
{
  const D = C.merge(C.empty(), A);
  const S = C.since(D, 5);
  eq([!!S.pet, !!S.set, Object.keys(S.recs), Object.keys(S.cats)], [true, false, [], []], 'с метки 5 — только кличка (у записей правка не позже 5)');
  eq(Object.keys(C.since(D, 0).recs).sort(), ['r0001', 'r0002'], 'с нуля — всё');
  const X = C.merge(C.empty(), A), ch = C.apply(X, C.merge(C.empty(), B));
  eq(C.canon(X), C.canon(AB), 'вложить изменения — то же, что объединить копии');
  eq(ch.sort(), ['cats/cat01', 'pet', 'recs/r0001', 'recs/r0003'], 'возвращает, что изменилось');
  eq(C.apply(X, C.merge(C.empty(), B)), [], 'второй раз ничего не меняется');
  eq(C.apply(X, C.merge(C.empty(), A)), [], 'старые правки не побеждают новые');
  const Y = C.merge(C.empty(), T1);
  C.apply(Y, { recs: { r0009: T2.recs.r0009 } });
  eq(Y.recs.r0009.note, C.merge(T1, T2).recs.r0009.note, 'одинаковое время правки — выбор как при объединении');
  const P = C.pick(AB, ['pet', 'recs/r0003', 'recs/нет', 'zzz/1']);
  eq([P.pet.name, Object.keys(P.recs), P.set], ['Барсик Второй', ['r0003'], undefined], 'кусок журнала по ключам');
  eq(C.keysOf(AB).length, 2 + 1 + 3, 'все ключи журнала');
  const cp = C.cleanPart({ recs: { 'плохо!': {}, r0004: { cat: 'cat01', date: '2026-12-04', u: 7 } } });
  eq([cp.pet, Object.keys(cp.recs), C.partSize(cp)], [undefined, ['r0004'], 1], 'присланный кусок проверяется, кличку без спроса не трогает');
  eq(C.partSize(C.cleanPart('мусор')), 0, 'мусор вместо куска — пусто');
}

sec('Проверка присланного журнала');
const dirty = { pet: { name: 'x'.repeat(100), birth: '2026-13-01', u: -5 }, set: { tz: 'Mars/Olympus' },
  cats: { 'bad id!': { name: 'a' }, cat01: { name: 'Глисты', icon: 'worm', color: 'pink', sch: { t: 'every', n: 3, unit: 'm', start: '2026-12-01', from: 'zzz' }, rem: { on: 1, days: [3, 3, 0, 'x', 99], time: '25:00' }, nx: { date: '2027-01-01', for: 'x' }, extra: 'лишнее' }, cat02: { name: 'Курс', sch: { t: 'course', start: '2026-12-01', days: 5, times: ['09:00', '09:00', 'abc'] } }, cat03: { name: 'Ломаное', sch: { t: 'every', n: 0, unit: 'm', start: '2026-12-01' } }, cat04: { name: 'Юнит', sch: { t: 'every', n: 1, unit: ['d'], start: '2026-12-01' } } },
  recs: { rec01: { cat: 'cat01', date: '2026-12-01', time: '7:00', slot: 'плохо', skip: true }, rec02: { cat: 'cat01', date: 'нет' } },
  visits: { vis01: { date: '2026-12-05', time: '15:30', clinic: 'К' } }, junk: 1 };
const cl = C.clean(dirty);
eq(cl.pet, { name: 'x'.repeat(40), birth: '', note: '', u: 0 }, 'питомец приведён к виду');
eq(cl.set.tz, '', 'неизвестный пояс отброшен');
eq(Object.keys(cl.cats).sort(), ['cat01', 'cat02', 'cat03', 'cat04'], 'категория с плохим номером отброшена');
eq(cl.cats.cat01.sch, { t: 'every', n: 3, unit: 'm', from: 'done', start: '2026-12-01' }, 'расписание приведено к виду');
eq(cl.cats.cat01.rem, { on: true, days: [0, 3], time: '10:00', rep: false }, 'напоминание приведено к виду');
eq(cl.cats.cat01.nx, { date: '2027-01-01', for: '' }, 'перенос приведён к виду');
ok(!('extra' in cl.cats.cat01), 'лишние поля отброшены');
eq(cl.cats.cat02.sch.times, ['09:00'], 'времена курса без повторов и мусора');
eq(cl.cats.cat03.sch, { t: 'none' }, 'ломаное расписание — «по необходимости»');
eq(cl.cats.cat04.sch, { t: 'none' }, 'единица не строкой — «по необходимости»');
eq(Object.keys(cl.recs), ['rec01'], 'запись без даты отброшена');
eq([cl.recs.rec01.time, cl.recs.rec01.slot, cl.recs.rec01.skip], ['', undefined, 1], 'запись приведена к виду');
eq(cl.visits.vis01.rem.on, false, 'визит без напоминания');
eq(C.canon(C.clean(cl)), C.canon(cl), 'повторная проверка ничего не меняет');
eq(C.canon(C.clean(null)), C.canon(C.empty()), 'пустой журнал вместо мусора');
eq(C.canon(C.clean(doc)), C.canon(C.clean(JSON.parse(JSON.stringify(doc)))), 'настоящий журнал проходит проверку');
{ // значок в календаре: сохраняется, мусор отбрасывается, старые категории без него не меняются
  const c0 = { id: 'catMK1', name: 'Мытьё', icon: 'bath', color: 'apricot', sch: { t: 'none' }, u: 5 };
  const ok1 = C.clean({ cats: { catMK1: Object.assign({}, c0, { mk: 'drop' }) } }).cats.catMK1;
  eq(ok1.mk + '|' + ok1.color, 'drop|apricot', 'значок в календаре и новый цвет сохраняются');
  eq(C.clean({ cats: { catMK1: Object.assign({}, c0, { mk: '<b>x</b>' }) } }).cats.catMK1.mk, undefined, 'мусор вместо значка отбрасывается');
  eq('mk' in C.clean({ cats: { catMK1: c0 } }).cats.catMK1, false, 'у старой категории без значка поле не появляется');
  const ok2 = C.clean({ cats: { catMK1: Object.assign({}, c0, { mc: 'azure', color: '#3a7bd5' }) } }).cats.catMK1;
  eq(ok2.mc + '|' + ok2.color, 'azure|#3a7bd5', 'цвет значка и свой цвет (#RRGGBB) сохраняются');
  eq(C.clean({ cats: { catMK1: Object.assign({}, c0, { mc: '#3a7bd5' }) } }).cats.catMK1.mc, '#3a7bd5', 'свой цвет значка сохраняется');
  eq(C.clean({ cats: { catMK1: Object.assign({}, c0, { mc: 'url(x)' }) } }).cats.catMK1.mc, undefined, 'мусор вместо цвета значка отбрасывается');
  eq('mc' in C.clean({ cats: { catMK1: c0 } }).cats.catMK1, false, 'у старой категории цвета значка нет — как у категории');
}

console.log(fails ? `\nНе прошло: ${fails} из ${n}` : `\nВсё прошло (${n} проверок)`);
process.exit(fails ? 1 : 0);
