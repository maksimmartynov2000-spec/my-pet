// Экран «Сегодня»: неделя, итог дня, что сделать, что сделано, что впереди.
const RING_C = 2 * Math.PI * 27;
function ringHtml(p, inner) {
  return '<div class="ring"><svg viewBox="0 0 64 64"><defs><linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9CCBFF"/><stop offset="1" stop-color="#FFA9C4"/></linearGradient></defs>'
    + '<circle class="bgc" cx="32" cy="32" r="27"/><circle class="fgc" cx="32" cy="32" r="27" stroke-dasharray="' + RING_C.toFixed(1) + '" stroke-dashoffset="' + (RING_C * (1 - p)).toFixed(1) + '"/></svg>' + inner + '</div>';
}
function dotsHtml(m) {
  if (!m) return '<span class="dots"></span>';
  const seen = new Set(), out = [];
  for (const x of m.done) if (!seen.has(x.cat.id)) { seen.add(x.cat.id); out.push('<i style="--c:' + colorOf(x.cat) + '"></i>'); }
  for (const x of m.plan) if (!x.missed && !seen.has(x.cat.id)) { seen.add(x.cat.id); out.push('<i class="pl" style="--c:' + colorOf(x.cat) + '"></i>'); }
  for (const v of m.visits) out.push('<i class="' + (v.date >= todayStr() ? 'pl' : '') + '" style="--c:' + COLOR.snow + '"></i>');
  return '<span class="dots">' + out.slice(0, 4).join('') + '</span>';
}
function weekHtml(today) {
  const mon = Core.addDays(today, -Core.weekday(today)), sun = Core.addDays(mon, 6);
  const marks = Core.marks(DOC, IDX, mon, sun, today);
  let h = '<div class="week">';
  for (let i = 0; i < 7; i++) {
    const d = Core.addDays(mon, i);
    h += '<button type="button" class="wd' + (d === today ? ' now' : d < today ? ' past' : '') + '" data-a="week-day" data-d="' + d + '" aria-label="' + Core.dayMonth(d) + '"><span>' + Core.WD_SHORT[i] + '</span><b>' + +d.slice(8) + '</b>' + dotsHtml(marks[d]) + '</button>';
  }
  return h + '</div>';
}
ACT['week-day'] = (el) => { VIEW.month = el.dataset.d.slice(0, 7); VIEW.day = el.dataset.d; go('cal'); };

// карточка дела с круглой кнопкой-галочкой
function taskHtml(o) {
  return '<div class="task' + (o.late ? ' late-c' : '') + (o.done ? ' is-done' : '') + '" role="button" tabindex="0" data-a="' + o.a + '" data-id="' + o.id + '">'
    + (o.time ? '<span class="time" style="--c:' + colorOf(o.cat) + '">' + o.time + '</span>' : badgeHtml(o.cat))
    + '<span class="task-t"><b>' + esc(o.cat.name) + '</b>' + (o.sub ? '<span class="sub">' + o.sub + '</span>' : '') + (o.when ? '<span class="when' + (o.late ? ' late' : '') + '">' + o.when + '</span>' : '') + '</span>'
    + (o.go ? '<button type="button" class="go' + (o.done ? ' on' : '') + '" data-a="' + o.go + '" data-id="' + o.id + '"' + (o.slot ? ' data-slot="' + o.slot + '"' : '') + ' aria-label="' + (o.done ? 'Снять отметку' : 'Отметить') + '" aria-pressed="' + (o.done ? 'true' : 'false') + '">' + icon('check') + '</button>' : icon('chevR', 'chev'))
    + '</div>';
}
function visitTask(v, today) {
  const n = Core.diff(v.date, today);
  const when = (n === 0 ? 'Сегодня' : cap(Core.dueText(n))) + (v.time ? ' в ' + v.time : '');
  return taskHtml({ a: 'visit', id: v.id, cat: VISIT_CAT, sub: [v.clinic, v.reason].filter(Boolean).map(esc).join(' · '), when });
}
function dueTask(x) {
  return taskHtml({ a: 'cat', id: x.cat.id, cat: x.cat, sub: subOf(x.cat), when: x.n === 0 ? 'Сегодня' : cap(Core.dueText(x.n)), late: x.n < 0, go: 'done' });
}
function doseTask(x) {
  return taskHtml({ a: 'cat', id: x.cat.id, cat: x.cat, sub: subOf(x.cat), time: x.time, go: 'dose', slot: x.slot, done: !!x.rec });
}
function recRow(r, cat, withDate) {
  const right = withDate ? '<b>' + Core.dateText(r.date, todayStr()) + '</b>' + (r.time ? '<span>' + r.time + '</span>' : '') : (r.time ? '<b>' + r.time + '</b>' : '');
  return '<button type="button" class="row" data-a="rec" data-id="' + r.id + '">' + badgeHtml(cat, 'sm')
    + '<span class="row-t"><b>' + esc(cat.name) + (r.skip ? '<i class="tag">пропуск</i>' : '') + '</b>' + (subOf(r) ? '<span>' + subOf(r) + '</span>' : '') + (r.note ? '<span class="note-t">' + esc(r.note) + '</span>' : '') + '</span>'
    + (right ? '<span class="row-r">' + right + '</span>' : '') + '</button>';
}
function soonRow(x, today) {
  const cat = x.visit ? VISIT_CAT : x.cat;
  const sub = x.visit ? [x.visit.time, x.visit.clinic].filter(Boolean).map(esc).join(' · ') : x.course ? 'начало курса' : (subOf(cat) || Core.schText(cat, today));
  return '<button type="button" class="row" data-a="' + (x.visit ? 'visit' : 'cat') + '" data-id="' + (x.visit ? x.visit.id : cat.id) + '">' + badgeHtml(cat, 'sm')
    + '<span class="row-t"><b>' + esc(cat.name) + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span>'
    + '<span class="row-r"><b>' + Core.dateText(x.due, today) + '</b><span>' + Core.spanText(x.n) + '</span></span></button>';
}

// Готовые названия — чтобы первую категорию можно было завести в одно касание.
const PRESETS = [
  { name: 'Прививка', icon: 'syringe', color: 'blue', mode: 'every', n: 1, unit: 'y', remDays: [7, 1, 0] },
  { name: 'От глистов', icon: 'worm', color: 'peach', mode: 'every', n: 3, unit: 'm', remDays: [1, 0] },
  { name: 'От блох и клещей', icon: 'tick', color: 'mint', mode: 'every', n: 1, unit: 'm', remDays: [1, 0] },
  { name: 'Лекарство', icon: 'pill', color: 'pink', mode: 'course' },
  { name: 'Мытьё', icon: 'bath', color: 'blue', mode: 'none' },
  { name: 'Когти', icon: 'claw', color: 'lilac', mode: 'every', n: 3, unit: 'w', remDays: [0] },
  { name: 'Вычёсывание', icon: 'comb', color: 'yellow', mode: 'every', n: 1, unit: 'w', remDays: [0] },
  { name: 'Чистка зубов', icon: 'tooth', color: 'snow', mode: 'none' },
  { name: 'Уши', icon: 'ear', color: 'coral', mode: 'none' },
  { name: 'Взвешивание', icon: 'scale', color: 'lilac', mode: 'every', n: 1, unit: 'm', remDays: [0] },
];
const presetChips = (names) => PRESETS.map((p, i) => (names.has(p.name.toLowerCase()) ? '' : '<button type="button" class="chip" data-a="cat-new" data-p="' + i + '">' + badgeHtml(p) + '<span>' + p.name + '</span></button>')).join('');

SCREENS.today = () => {
  const today = todayStr(), a = Core.agenda(DOC, IDX, today), cats = Core.cats(DOC);
  const pet = (DOC.pet.name || '').trim();
  let h = '<header class="top"><div><div class="eyebrow">' + Core.WD_FULL[Core.weekday(today)] + ', ' + Core.dayMonth(today) + '</div><h1>Сегодня</h1></div>'
    + '<button type="button" class="top-btn top-pet" data-a="pet" aria-label="' + esc(pet || 'Питомец') + '">' + icon('cat') + '</button></header>';
  h += weekHtml(today);

  const visitsAll = Core.alive(DOC.visits);
  if (!cats.length && !visitsAll.length) {
    return h + '<div class="empty"><div class="art">' + icon('paw') + '</div><h3>Начнём с первой категории</h3>'
      + '<p>Что нужно делать для ' + (pet ? esc(pet) : 'питомца') + '? Выберите из готовых или придумайте свою — всё можно изменить.</p>'
      + '<div class="chips">' + presetChips(new Set()) + '</div>'
      + '<button type="button" class="btn pri wide" data-a="cat-new">' + icon('plus', 'bold') + 'Своя категория</button></div>';
  }

  const dosesLeft = a.doses.filter((x) => !x.rec).length;
  const left = a.due.length + dosesLeft;
  const doneRecs = a.done.filter((r) => !r.slot);
  const doneN = doneRecs.filter((r) => !r.skip).length + (a.doses.length - dosesLeft);
  const total = left + doneN;
  let title, sub, ring;
  if (!total) {
    ring = ringHtml(0, icon('paw'));
    title = a.visits.length ? 'Сегодня визит к врачу' : 'Сегодня всё спокойно';
    const nx = a.soon[0];
    sub = nx ? 'Ближайшее: ' + esc(nx.visit ? 'визит к ветеринару' : nx.cat.name) + ' — ' + Core.spanText(nx.n) : 'Отмечайте здесь всё, что делаете';
  } else if (left) {
    ring = ringHtml(doneN / total, '<b>' + left + '</b>');
    title = 'Осталось ' + left + ' ' + Core.plural(left, ['дело', 'дела', 'дел']);
    const late = a.due.filter((x) => x.n < 0).length;
    sub = doneN ? 'Сделано ' + doneN + ' из ' + total : late ? (late === left ? 'Срок уже прошёл' : late + ' — с прошедшим сроком') : 'Отметьте, когда сделаете';
  } else {
    ring = ringHtml(1, icon('check', 'bold'));
    title = 'Всё сделано';
    sub = pet ? esc(pet) + ' под присмотром' : 'На сегодня больше ничего';
  }
  h += '<div class="hero">' + ring + '<div class="hero-t"><b>' + title + '</b><span>' + sub + '</span></div></div>';
  h += bannerHtml();

  if (left || a.visits.length || a.doses.length) {
    h += '<section><div class="sec-h"><h2>Нужно сделать</h2></div><div class="tasks">'
      + a.visits.map((v) => visitTask(v, today)).join('') + a.due.map(dueTask).join('') + a.doses.map(doseTask).join('') + '</div></section>';
  }
  if (doneRecs.length) {
    h += '<section><div class="sec-h"><h2>Сделано сегодня</h2></div><div class="rows">' + doneRecs.map((r) => recRow(r, DOC.cats[r.cat])).join('') + '</div></section>';
  }
  if (a.soon.length) {
    h += '<section><div class="sec-h"><h2>Впереди</h2>' + (a.soon.length > 5 ? '<button type="button" class="more" data-a="tab" data-id="cal">Календарь</button>' : '') + '</div><div class="rows">'
      + a.soon.slice(0, 5).map((x) => soonRow(x, today)).join('') + '</div></section>';
  }
  const free = cats.filter((c) => !c.sch || c.sch.t === 'none');
  h += '<section><div class="sec-h"><h2>' + (free.length ? 'По необходимости' : 'Категории') + '</h2></div><div class="chips">'
    + free.map((c) => '<button type="button" class="chip" data-a="cat" data-id="' + c.id + '">' + badgeHtml(c) + '<span>' + esc(c.name) + '</span></button>').join('')
    + '<button type="button" class="chip add" data-a="cat-new">' + icon('plus') + '<span>Категория</span></button></div></section>';
  return h;
};

// Подсказка сверху: поставить на экран «Домой» или включить напоминания. Закрывается крестиком навсегда.
function bannerHtml() {
  const hasRem = Core.cats(DOC).some((c) => c.rem && c.rem.on && c.sch && c.sch.t !== 'none') || Core.alive(DOC.visits).some((v) => v.rem && v.rem.on);
  if (!hasRem || Push.on()) return '';
  if (IS_IOS && !IS_STANDALONE()) {
    if (store.get('hint-home', false)) return '';
    return '<div class="banner" role="button" tabindex="0" data-a="push-help"><span class="set-ic">' + icon('addHome') + '</span><span class="row-t"><b>Добавьте на экран «Домой»</b><span>Тогда будут приходить напоминания</span></span><button type="button" class="x" data-a="hint-x" data-id="hint-home" aria-label="Скрыть">' + icon('close') + '</button></div>';
  }
  if (!Push.supported() || store.get('hint-push', false) || Notification.permission === 'denied') return '';
  return '<div class="banner" role="button" tabindex="0" data-a="push-on"><span class="set-ic" style="--c:' + COLOR.pink + '">' + icon('bell') + '</span><span class="row-t"><b>Включить напоминания</b><span>На этом телефоне они пока выключены</span></span><button type="button" class="x" data-a="hint-x" data-id="hint-push" aria-label="Скрыть">' + icon('close') + '</button></div>';
}
ACT['hint-x'] = (el) => { store.set(el.dataset.id, true); render(); };

ACT.done = (el) => {
  el.classList.add('on', 'pop');
  setTimeout(() => markDone(el.dataset.id), REDUCED() ? 0 : 260);
};
ACT.dose = (el) => {
  const on = !el.classList.contains('on');
  el.classList.toggle('on', on);
  if (on) el.classList.add('pop');
  setTimeout(() => toggleDose(el.dataset.id, el.dataset.slot), REDUCED() ? 0 : 220);
};
