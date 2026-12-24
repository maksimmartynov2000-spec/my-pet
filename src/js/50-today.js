// Экран «Сегодня»: любой день — листается пальцем влево-вправо; сегодня — итог дня, что сделать, что сделано, что впереди;
// прошлый день — что сделано и что пропущено; будущий — что запланировано.
// Кольцо дня — нитка, которую наматывает клубок: --p — какая доля сделана (0…1), клубок едет на её конце.
function ringHtml(p, inner) {
  return '<div class="ring' + (p > 0.001 && p < 0.999 ? ' part' : p ? ' full' : '') + '" style="--p:' + p.toFixed(4) + '"><i class="ring-g"></i><i class="ring-y"></i><i class="ring-b"><i></i></i>' + inner + '</div>';
}
function dotsHtml(m) {
  if (!m) return '<span class="dots"></span>';
  const seen = new Set(), out = [];
  for (const x of m.done) if (!x.rec.skip && !seen.has(x.cat.id)) { seen.add(x.cat.id); out.push('<i style="--c:' + markColor(x.cat) + '">' + markSvg(markOf(x.cat)) + '</i>'); }
  for (const x of m.plan) if (!x.missed && !seen.has(x.cat.id)) { seen.add(x.cat.id); out.push('<i class="pl" style="--c:' + markColor(x.cat) + '">' + markSvg(markOf(x.cat)) + '</i>'); }
  return '<span class="dots">' + out.slice(0, 3).join('') + '</span>';
}
function weekHtml(d, today) {
  const mon = Core.addDays(d, -Core.weekday(d)), sun = Core.addDays(mon, 6);
  const marks = Core.marks(DOC, IDX, mon, sun, today);
  let h = '<div class="week">';
  for (let i = 0; i < 7; i++) {
    const x = Core.addDays(mon, i);
    h += '<button type="button" class="wd' + (x === today ? ' now' : x < today ? ' past' : '') + (x === d && x !== today ? ' sel' : '') + '" data-a="week-day" data-d="' + x + '" aria-label="' + Core.dayMonth(x) + '"' + (x === d ? ' aria-current="date"' : '') + '><span>' + Core.WD_SHORT[i] + '</span><b>' + +x.slice(8) + '</b>' + dotsHtml(marks[x]) + '</button>';
  }
  return h + '</div>';
}
const shownDay = () => (VIEW.tday && VIEW.tday !== todayStr() ? VIEW.tday : todayStr());
const weekOf = (d) => Core.addDays(d, -Core.weekday(d));
const setDay = (d) => { VIEW.tday = d === todayStr() ? '' : d; };
const showDay = (d) => { const cur = shownDay(); if (d !== cur) slide(d > cur ? 1 : -1, d); };
ACT['week-day'] = (el) => showDay(el.dataset.d);
ACT['t-today'] = () => showDay(todayStr());
// по полосе недели листаются только дни недели (на неделю, тот же день недели), дела ниже мягко сменяются;
// по остальному экрану — на день: дела едут за пальцем, полоса недели — вместе с ними, если неделя другая
SWIPES.today = [
  { area: '.week', cur: shownDay, step: (d, dir) => Core.addDays(d, 7 * dir), set: setDay,
    panes: (f, t) => [['.week', weekHtml(t, todayStr())]], fade: ['.top > div:first-child', '#tswipe'] },
  { area: '#app', cur: shownDay, step: (d, dir) => Core.addDays(d, dir), set: setDay,
    panes: (f, t) => [['#tswipe', '<div class="swipe">' + dayBody(t) + '</div>'], ['.week', weekOf(t) !== weekOf(f) ? weekHtml(t, todayStr()) : null]],
    fade: ['.top > div:first-child'] },
];

// Плавность после перерисовки «Сегодня»: клубок в кольце докатывается от прежнего места,
// дело, которое только что появилось в списке (отметили, сняли отметку), мягко проявляется.
function ringRoll(el, from, to) { // клубок докатывается до нового места, нитка тянется за ним
  const t0 = performance.now(), ms = 700; el.classList.add('part');
  const step = (now) => {
    if (!el.isConnected) return;
    const u = Math.min(1, Math.max(0, (now - t0) / ms)), e = 1 - Math.pow(1 - u, 3);
    el.style.setProperty('--p', (from + (to - from) * e).toFixed(4));
    if (u < 1) requestAnimationFrame(step); else if (to < 0.001 || to > 0.999) el.classList.remove('part');
  };
  step(t0); requestAnimationFrame(step);
}
const TODAY_WAS = { day: '', off: null, keys: null };
AFTER.push(() => {
  const swipe = TAB === 'today' && $('#tswipe');
  if (!swipe) { TODAY_WAS.day = ''; return; }
  const day = shownDay(), same = TODAY_WAS.day === day, fg = $('.ring', swipe);
  const off = fg ? parseFloat(fg.style.getPropertyValue('--p')) : null;
  const items = [...swipe.querySelectorAll('.task, .row')];
  const key = (el) => el.dataset.a + ':' + el.dataset.id + ':' + ($('.go', el) ? $('.go', el).dataset.slot || '' : '') + ':' + (el.closest('section') ? $('h2', el.closest('section')).textContent : '');
  const keys = new Set(items.map(key));
  if (same && !REDUCED()) {
    if (fg && TODAY_WAS.off != null && Math.abs(TODAY_WAS.off - off) > 0.001) ringRoll(fg, TODAY_WAS.off, off);
    if (TODAY_WAS.keys) for (const el of items) if (!TODAY_WAS.keys.has(key(el)) && el.animate) el.animate([{ opacity: 0, transform: 'translate3d(0,8px,0) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .8, .25, 1)' });
  }
  TODAY_WAS.day = day; TODAY_WAS.off = off; TODAY_WAS.keys = keys;
});

// карточка дела с круглой кнопкой-галочкой
function taskHtml(o) {
  return '<div class="task' + (o.late ? ' late-c' : '') + (o.done ? ' is-done' : '') + '" role="button" tabindex="0" data-a="' + o.a + '" data-id="' + o.id + '">'
    + (o.time ? '<span class="time" style="--c:' + colorOf(o.cat) + '">' + o.time + '</span>' : badgeHtml(o.cat))
    + '<span class="task-t"><b>' + esc(o.cat.name) + '</b>' + (o.sub ? '<span class="sub">' + o.sub + '</span>' : '') + (o.when ? '<span class="when' + (o.late ? ' late' : '') + '">' + o.when + '</span>' : '') + '</span>'
    + (o.go ? '<button type="button" class="go' + (o.done ? ' on' : '') + '" data-a="' + o.go + '" data-id="' + o.id + '"' + (o.slot ? ' data-slot="' + o.slot + '"' : '') + (o.d ? ' data-d="' + o.d + '"' : '') + ' aria-label="' + (o.done ? 'Снять отметку' : 'Отметить') + '" aria-pressed="' + (o.done ? 'true' : 'false') + '">' + icon('check') + '</button>' : icon('chevR', 'chev'))
    + '</div>';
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
  const cat = x.cat;
  const sub = x.course ? 'начало курса' : (subOf(cat) || Core.schText(cat, today));
  return '<button type="button" class="row" data-a="cat" data-id="' + cat.id + '">' + badgeHtml(cat, 'sm')
    + '<span class="row-t"><b>' + esc(cat.name) + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span>'
    + '<span class="row-r"><b>' + Core.dateText(x.due, today) + '</b><span>' + Core.spanText(x.n) + '</span></span></button>';
}
// дела выбранного дня (не сегодня): по графику, приёмы курса, отмеченное
function dayLists(d, m, today) {
  let list = '';
  for (const x of m.plan) {
    if (x.course) {
      const taken = IDX.slots[x.cat.id] || {};
      list += Core.slotsOn(x.cat, d).map((slot) => taskHtml({ a: 'cat', id: x.cat.id, cat: x.cat, sub: subOf(x.cat), time: slot.slice(11), go: d <= today ? 'dose' : '', slot, done: !!taken[slot] })).join('');
    } else if (x.real) {
      const dn = Core.diff(Core.nextDue(x.cat, IDX.last[x.cat.id]), today);
      list += taskHtml({ a: 'cat', id: x.cat.id, cat: x.cat, sub: subOf(x.cat), when: dn < 0 ? cap(Core.dueText(dn)) : 'По графику', late: dn < 0, go: d < today ? 'done' : '', d: d < today ? d : '' });
    } else {
      list += taskHtml({ a: 'cat', id: x.cat.id, cat: x.cat, sub: subOf(x.cat), when: 'По графику · ' + Core.schText(x.cat, today) });
    }
  }
  // приёмы курса, отмеченные в день, когда больше нечего отмечать, — тоже галочками
  // (и отмеченные по прежнему расписанию, если время приёмов потом поменяли)
  const shown = new Set(m.plan.filter((x) => x.course).flatMap((x) => Core.slotsOn(x.cat, d).map((sl) => x.cat.id + sl)));
  const kept = new Set(oneDose(m.done.map((x) => x.rec)));
  list += m.done.filter((x) => x.rec.slot && kept.has(x.rec) && !shown.has(x.cat.id + x.rec.slot)).map((x) => taskHtml({ a: 'cat', id: x.cat.id, cat: x.cat, sub: subOf(x.rec), time: x.rec.slot.slice(11), go: 'dose', slot: x.rec.slot, done: true })).join('');
  const recs = m.done.filter((x) => !x.rec.slot);
  return { tasks: list, recs: recs.map((x) => recRow(x.rec, x.cat)).join(''), nRecs: recs.filter((x) => !x.rec.skip).length };
}
function otherDay(d, today) {
  const m = Core.marks(DOC, IDX, d, d, today)[d] || { done: [], plan: [], visits: [] };
  const L = dayLists(d, m, today), n = Core.diff(d, today), past = n < 0;
  const plan = m.plan.reduce((k, x) => k + (x.course ? x.left : 1), 0), doses = oneDose(m.done.map((x) => x.rec)).filter((r) => r.slot).length, done = L.nRecs + doses;
  let ring, title, sub;
  if (past) {
    ring = ringHtml(done ? (plan ? done / (done + plan) : 1) : 0, done ? '<b>' + done + '</b>' : icon('paw'));
    title = done ? 'Сделано ' + done + '\u00a0' + Core.plural(done, ['дело', 'дела', 'дел']) : 'Ничего не отмечено';
    sub = plan ? 'Не отмечено: ' + plan : done ? (n === -1 ? 'Вчера' : cap(days(-n)) + ' назад') : 'Можно добавить запись задним числом';
  } else {
    ring = ringHtml(0, plan ? '<b>' + plan + '</b>' : icon('calendar'));
    title = plan ? 'Запланировано ' + plan + '\u00a0' + Core.plural(plan, ['дело', 'дела', 'дел']) : 'Ничего не запланировано';
    sub = cap(Core.spanText(n));
  }
  let h = '<div class="hero">' + ring + '<div class="hero-t"><b>' + title + '</b><span>' + sub + '</span></div></div>';
  if (L.tasks) h += '<section><div class="sec-h"><h2>' + (past ? 'Было по графику' : 'По графику') + '</h2></div><div class="tasks">' + L.tasks + '</div></section>';
  if (L.recs) h += '<section><div class="sec-h"><h2>Сделано</h2></div><div class="rows">' + L.recs + '</div></section>';
  if (past) h += '<button type="button" class="btn wide" data-a="add" data-d="' + d + '">' + icon('plus', 'bold') + 'Добавить запись</button>';
  return h;
}

// Готовые названия — чтобы первую категорию можно было завести в одно касание.
const PRESETS = [
  { name: 'Прививка', icon: 'syringe', color: 'blue', mode: 'every', n: 1, unit: 'y', remDays: [7, 1, 0] },
  { name: 'От глистов', icon: 'worm', color: 'peach', mode: 'every', n: 3, unit: 'm', remDays: [1, 0] },
  { name: 'От блох и клещей', icon: 'tick', mk: 'flea', color: 'mint', mode: 'every', n: 1, unit: 'm', remDays: [1, 0] },
  { name: 'Лекарство', icon: 'pill', color: 'pink', mode: 'course' },
  { name: 'Мытьё', icon: 'bath', color: 'blue', mode: 'none' },
  { name: 'Когти', icon: 'claw', color: 'lilac', mode: 'every', n: 3, unit: 'w', remDays: [0] },
  { name: 'Вычёсывание', icon: 'comb', color: 'yellow', mode: 'every', n: 1, unit: 'w', remDays: [0] },
  { name: 'Чистка зубов', icon: 'tooth', color: 'snow', mode: 'none' },
  { name: 'Уши', icon: 'ear', color: 'coral', mode: 'none' },
  { name: 'Взвешивание', icon: 'scale', color: 'lilac', mode: 'every', n: 1, unit: 'm', remDays: [0] },
];
const usedNames = () => new Set(Core.cats(DOC).map((c) => c.name.trim().toLowerCase()));
// готовые, которых ещё нет среди своих категорий
const presetChips = (names, act) => PRESETS.map((p, i) => (names.has(p.name.toLowerCase()) ? '' : '<button type="button" class="chip" data-a="' + (act || 'cat-new') + '" data-p="' + i + '">' + badgeHtml(p) + '<span>' + p.name + '</span></button>')).join('');

function petBtn(pet) {
  const ph = store.get('photo', '');
  return '<button type="button" class="top-btn top-pet' + (ph ? ' ph' : '') + '" data-a="pet" aria-label="' + esc(pet || 'Питомец') + '">' + (ph ? '<img src="' + ph + '" alt="">' : icon('cat')) + '</button>';
}
SCREENS.today = () => {
  const today = todayStr(), d = shownDay();
  const pet = (DOC.pet.name || '').trim(), n = Core.diff(d, today);
  const name = n === 0 ? 'Сегодня' : n === 1 ? 'Завтра' : n === -1 ? 'Вчера' : Core.dayMonth(d);
  const eye = Math.abs(n) === 1 ? Core.WD_SHORT[Core.weekday(d)] + ', ' + Core.dateText(d, today) : Core.WD_FULL[Core.weekday(d)] + (n === 0 ? ', ' + Core.dateText(d, today) : d.slice(0, 4) !== today.slice(0, 4) ? ', ' + d.slice(0, 4) : '');
  let h = '<header class="top"><div><div class="eyebrow">' + eye + '</div><h1' + (n ? ' class="dh"' : '') + '>' + name + '</h1></div><div class="top-r">'
    + (n ? '<button type="button" class="btn sm" data-a="t-today">Сегодня</button>' : '') + petBtn(pet) + '</div></header>';
  return h + '<div class="pager">' + weekHtml(d, today) + '</div><div class="pager"><div class="swipe" id="tswipe">' + dayBody(d) + '</div></div>';
};
// что под неделей: дела дня d
function dayBody(d) {
  const today = todayStr(), cats = Core.cats(DOC), pet = (DOC.pet.name || '').trim(), n = Core.diff(d, today);
  if (!cats.length) {
    return '<div class="empty"><div class="art yarn"></div><h3>Начнём с первой категории</h3>'
      + '<p>Что нужно делать для питомца? Выберите из готовых или придумайте свою — всё можно изменить.</p>'
      + '<div class="chips">' + presetChips(new Set()) + '</div>'
      + '<button type="button" class="btn pri wide" data-a="cat-new">' + icon('plus', 'bold') + 'Своя категория</button></div>';
  }
  if (n) return otherDay(d, today);
  const a = Core.agenda(DOC, IDX, today);

  const soon = a.soon.filter((x) => !x.visit);
  const dosesLeft = a.doses.filter((x) => !x.rec).length;
  const left = a.due.length + dosesLeft;
  const nowSlots = new Set(a.doses.map((x) => x.cat.id + x.slot));
  const doneRecs = oneDose(a.done).filter((r) => !r.slot || !nowSlots.has(r.cat + r.slot)); // приёмы по прежнему расписанию — тоже в «Сделано»
  const doneN = doneRecs.filter((r) => !r.skip).length + (a.doses.length - dosesLeft);
  const total = left + doneN;
  let title, sub, ring;
  if (!total) {
    ring = ringHtml(0, icon('paw'));
    title = 'Сегодня всё спокойно';
    const nx = soon[0];
    sub = nx ? 'Ближайшее: ' + esc(nx.cat.name) + ' — ' + Core.spanText(nx.n) : 'Отмечайте здесь всё, что делаете';
  } else if (left) {
    ring = ringHtml(doneN / total, '<b>' + left + '</b>');
    title = 'Осталось ' + left + '\u00a0' + Core.plural(left, ['дело', 'дела', 'дел']);
    const late = a.due.filter((x) => x.n < 0).length;
    sub = doneN ? 'Сделано ' + doneN + ' из ' + total : late ? (late === left ? 'Срок уже прошёл' : late + ' — с прошедшим сроком') : 'Отметьте, когда сделаете';
  } else {
    ring = ringHtml(1, icon('check', 'bold'));
    title = 'Всё сделано';
    sub = pet ? esc(pet) + ' под присмотром' : 'На сегодня больше ничего';
  }
  let c = '<div class="hero">' + ring + '<div class="hero-t"><b>' + title + '</b><span>' + sub + '</span></div></div>';
  c += bannerHtml();

  if (left || a.doses.length) {
    c += '<section><div class="sec-h"><h2>Нужно сделать</h2></div><div class="tasks">' + a.due.map(dueTask).join('') + a.doses.map(doseTask).join('') + '</div></section>';
  }
  if (doneRecs.length) {
    c += '<section><div class="sec-h"><h2>Сделано сегодня</h2></div><div class="rows">' + doneRecs.map((r) => recRow(r, DOC.cats[r.cat])).join('') + '</div></section>';
  }
  if (soon.length) {
    c += '<section><div class="sec-h"><h2>Впереди</h2>' + (soon.length > 5 ? '<button type="button" class="more" data-a="tab" data-id="cal">Календарь</button>' : '') + '</div><div class="rows">'
      + soon.slice(0, 5).map((x) => soonRow(x, today)).join('') + '</div></section>';
  }
  const free = cats.filter((x) => !x.sch || x.sch.t === 'none');
  c += '<section><div class="sec-h"><h2>' + (free.length ? 'По необходимости' : 'Категории') + '</h2></div><div class="chips">'
    + free.map((x) => '<button type="button" class="chip" data-a="cat" data-id="' + x.id + '">' + badgeHtml(x) + '<span>' + esc(x.name) + '</span></button>').join('')
    + '<button type="button" class="chip add" data-a="cat-pick">' + icon('plus') + '<span>Категория</span></button></div></section>';
  return c;
}

// Подсказка сверху: поставить на экран «Домой» или включить напоминания. Закрывается крестиком навсегда.
function bannerHtml() {
  const hasRem = Core.cats(DOC).some((c) => c.rem && c.rem.on && c.sch && c.sch.t !== 'none');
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
  if (el.classList.contains('on')) return; // второе касание подряд — не вторая запись
  el.classList.add('on', 'pop');
  setTimeout(() => markDone(el.dataset.id, el.dataset.d || undefined), REDUCED() ? 0 : 260);
};
ACT.dose = (el) => {
  const on = !el.classList.contains('on');
  el.classList.toggle('on', on);
  if (on) el.classList.add('pop');
  setTimeout(() => toggleDose(el.dataset.id, el.dataset.slot), REDUCED() ? 0 : 220);
};
