// Окна: категория, запись, редактор категории, визит к ветеринару, питомец, «Добавить».
const topForm = () => (SHEETS[SHEETS.length - 1] || {}).form;

// ---------- категория: что с ней сейчас и что можно сделать ----------
function sheetCat(id) {
  openSheet({ live: true, title: '', body: () => catBody(id) });
}
ACT.cat = (el) => sheetCat(el.dataset.id);
function catBody(id) {
  const cat = DOC.cats[id];
  if (!cat || cat.d) return null;
  const today = todayStr(), s = cat.sch || { t: 'none' }, last = IDX.last[id];
  const tile = (a, ic, text) => '<button type="button" class="btn tile" data-a="' + a + '" data-id="' + id + '">' + icon(ic) + text + '</button>';
  const recs = Core.alive(DOC.recs).filter((r) => r.cat === id && !r.slot).sort((a, b) => (a.date + (a.time || '') > b.date + (b.time || '') ? -1 : 1));
  const did = (recs.find((r) => !r.skip) || {}).date; // пропуск — не «прошлый раз»
  let when = '', main = '', tiles = '';
  if (s.t === 'every') {
    const due = Core.nextDue(cat, last), n = Core.diff(due, today);
    when = n < 0 ? '<div class="when late">' + cap(Core.dueText(n)) + ' · срок был ' + Core.dateText(due, today) + '</div>'
      : n === 0 ? '<div class="when late">Срок — сегодня</div>'
        : '<div class="when">Следующий раз — ' + Core.dateText(due, today) + ', ' + Core.spanText(n) + '</div>';
    main = '<button type="button" class="btn pri wide" data-a="done-close" data-id="' + id + '">' + icon('check', 'bold') + 'Отметить сегодня</button>';
    tiles = tile('rec-new', 'calendar', 'Другой день') + tile('move', 'move', 'Перенести') + tile('skip', 'skip', 'Пропустить') + tile('cat-edit', 'edit', 'Изменить');
  } else if (s.t === 'course') {
    if (Core.inCourse(s, today)) {
      const taken = IDX.slots[id] || {}, day = Core.diff(today, s.start) + 1;
      when = '<div class="when">' + (s.days ? 'День ' + day + ' из ' + s.days : 'Идёт ' + days(day)) + '</div>';
      main = '<div class="tasks">' + Core.slotsOn(cat, today).map((slot) => taskHtml({ a: 'noop', id, cat, time: slot.slice(11), sub: subOf(cat), go: 'dose', slot, done: !!taken[slot] })).join('') + '</div>';
      tiles = tile('rec-new', 'plus', 'Запись') + tile('course-end', 'check', 'Завершить') + tile('cat-edit', 'edit', 'Изменить');
    } else {
      when = '<div class="when">' + (s.start > today ? 'Начало — ' + Core.dateText(s.start, today) + ', ' + Core.spanText(Core.diff(s.start, today)) : 'Курс завершён ' + Core.dateText(Core.courseEnd(s), today)) + '</div>';
      main = s.start > today ? '' : '<button type="button" class="btn pri wide" data-a="course-new" data-id="' + id + '">' + icon('repeat') + 'Начать новый курс</button>';
      tiles = tile('rec-new', 'plus', 'Запись') + tile('cat-edit', 'edit', 'Изменить');
    }
  } else {
    when = did ? '<div class="when">В прошлый раз — ' + Core.dateText(did, today) + (did === today ? '' : ', ' + days(Core.diff(today, did)) + ' назад') + '</div>' : '';
    main = '<button type="button" class="btn pri wide" data-a="done-close" data-id="' + id + '">' + icon('check', 'bold') + 'Отметить сегодня</button>';
    tiles = tile('rec-new', 'calendar', 'Другой день') + tile('cat-edit', 'edit', 'Изменить');
  }
  let h = '<div class="detail-head">' + badgeHtml(cat, 'lg') + '<h3>' + esc(cat.name) + '</h3>'
    + (subOf(cat) ? '<div class="sub">' + subOf(cat) + '</div>' : '')
    + '<div class="sub muted">' + cap(Core.schText(cat, today)) + (s.t === 'every' && did ? ' · в прошлый раз ' + Core.dateText(did, today) : '') + '</div>' + when + '</div>';
  h += main + '<div class="btn-row' + (tiles.split('class="btn tile"').length > 4 ? ' four' : '') + '" style="margin-top:' + (main ? 10 : 0) + 'px">' + tiles + '</div>';
  if (recs.length) {
    h += '<div class="sec-h" style="margin-top:24px"><h2>Последние записи</h2>' + (recs.length > 4 ? '<button type="button" class="more" data-a="cat-hist" data-id="' + id + '">Все</button>' : '') + '</div>'
      + '<div class="rows">' + recs.slice(0, 4).map((r) => recRow(r, cat, true)).join('') + '</div>';
  }
  return h;
}
ACT.noop = () => {};
ACT['done-close'] = (el) => { closeSheet(true); markDone(el.dataset.id); };
ACT.skip = (el) => { closeSheet(true); skipDue(el.dataset.id); };
ACT['cat-hist'] = (el) => { closeSheet(true); VIEW.hist = el.dataset.id; VIEW.histMax = 60; go('hist'); };
ACT['course-end'] = async (el) => {
  const cat = DOC.cats[el.dataset.id], today = todayStr();
  if (!(await ask({ title: 'Завершить курс?', text: 'Сегодняшний день станет последним. Отметки останутся в истории.', ok: 'Завершить' }))) return;
  putCat(Object.assign({}, cat, { sch: Object.assign({}, cat.sch, { days: Core.diff(today, cat.sch.start) + 1 }) }), 'Курс завершён');
};
ACT['course-new'] = (el) => sheetCatEdit(el.dataset.id, null, true);

// перенести ближайший срок
ACT.move = (el) => {
  const id = el.dataset.id, today = todayStr(), grid = ((DOC.cats[id] || {}).sch || {}).from === 'plan';
  const quick = [[1, 'Завтра'], [3, 'Через 3 дня'], [7, 'Через неделю'], [14, 'Через 2 недели']];
  openSheet({
    title: 'Перенести',
    form: { date: Core.addDays(today, 1), id },
    body: (f) => '<p class="lead">' + (grid ? 'Сдвинется только ближайший срок, остальные останутся по графику.' : 'Ближайший срок сдвинется, остальные посчитаются от него.') + '</p><div class="chips" style="margin-bottom:14px">'
      + quick.map(([n, t]) => '<button type="button" class="chip txt" data-a="move-q" data-n="' + n + '"><span>' + t + '</span></button>').join('') + '</div>'
      + '<div class="fgroup"><div class="frow"><label>Или на дату</label>' + fDate('date', f.date, 'min="' + today + '"') + '</div></div>',
    foot: () => '<button type="button" class="btn pri wide" data-a="move-ok">Перенести</button>',
  });
};
ACT['move-q'] = (el) => { const f = topForm(); closeSheet(true); moveDue(f.id, Core.addDays(todayStr(), +el.dataset.n)); };
ACT['move-ok'] = () => {
  const f = topForm();
  if (!Core.isDate(f.date)) { toast('Выберите дату'); return; }
  if (f.date < todayStr()) { toast('Перенести можно на сегодня или позже'); return; }
  closeSheet(true); moveDue(f.id, f.date);
};

// ---------- запись ----------
function sheetRec(form) {
  openSheet({
    title: form.isNew ? 'Новая запись' : 'Запись',
    form,
    body: (f) => {
      const cat = DOC.cats[f.cat];
      if (!cat) return null;
      return '<div class="look">' + badgeHtml(cat) + '<div class="row-t"><b style="font-size:19px">' + esc(cat.name) + '</b>' + (f.slot ? '<span>Приём в ' + f.slot.slice(11) + '</span>' : f.skip ? '<span>Пропуск</span>' : '') + '</div></div>'
        + '<div class="fgroup"><div class="frow"><label>Дата</label>' + fDate('date', f.date, 'max="' + todayStr() + '"') + '</div>'
        + '<div class="frow"><label>Время</label>' + fTime('time', f.time) + '</div></div>'
        + '<div class="fgroup"><div class="frow"><label>Что именно</label>' + fInput('what', f.what, 'Препарат, средство') + '</div>'
        + '<div class="frow"><label>Доза</label>' + fInput('dose', f.dose, 'Сколько') + '</div></div>'
        + '<textarea class="inp" data-f="note" placeholder="Заметка: как прошло, на что обратить внимание" maxlength="1000">' + esc(f.note) + '</textarea>';
    },
    foot: (f) => '<button type="button" class="btn pri wide" data-a="rec-save">' + (f.isNew ? 'Сохранить' : 'Готово') + '</button>' + (f.isNew ? '' : '<button type="button" class="btn wide danger" data-a="rec-del">Удалить запись</button>'),
  });
}
ACT.rec = (el) => { const r = DOC.recs[el.dataset.id]; if (r && !r.d) sheetRec(Object.assign({ what: '', dose: '', note: '', time: '' }, r)); };
ACT['rec-new'] = (el) => {
  const cat = DOC.cats[el.dataset.id], today = todayStr();
  let date = el.dataset.d || today;
  if (date > today) date = today;
  sheetRec({ isNew: true, id: newId(), cat: cat.id, date, time: date === today ? nowTime() : '', what: cat.what || '', dose: cat.dose || '', note: '' });
};
ACT['rec-save'] = () => {
  const f = topForm(), today = todayStr();
  if (!Core.isDate(f.date)) { toast('Выберите дату'); return; }
  if (f.date > today) { toast('Запись — это то, что уже сделано. Выберите сегодня или день раньше'); return; }
  const rec = { id: f.id, cat: f.cat, date: f.date, time: Core.isTime(f.time) ? f.time : '', what: f.what.trim(), dose: f.dose.trim(), note: f.note.trim() };
  if (f.slot && f.slot.slice(0, 10) === f.date) rec.slot = f.slot; // перенесли на другой день — это уже не тот приём
  if (f.skip) rec.skip = 1;
  const isNew = f.isNew, name = DOC.cats[f.cat].name;
  closeSheet(true);
  putRec(rec, isNew ? 'Отмечено: ' + name : null);
};
ACT['rec-del'] = async () => {
  const f = topForm();
  if (!(await ask({ title: 'Удалить запись?', text: 'Она исчезнет из истории и календаря.', ok: 'Удалить', danger: true }))) return;
  closeSheet(true); delRec(f.id);
};

// ---------- «Добавить»: свои категории и готовые, которых ещё нет ----------
ACT.add = (el) => {
  const today = todayStr();
  let d = el.dataset.d || (TAB === 'today' && VIEW.tday ? VIEW.tday : today);
  if (d > today) d = today; // запись — только о сделанном
  const cats = Core.cats(DOC);
  openSheet({
    title: d === today ? 'Что сделали?' : Core.dateText(d, today),
    body: () => {
      const sug = presetChips(usedNames(), 'add-preset');
      return (cats.length ? '<div class="grid-cats">' + cats.map((c) => '<button type="button" class="gcat" data-a="add-rec" data-id="' + c.id + '" data-d="' + d + '">' + badgeHtml(c) + '<span>' + esc(c.name) + '</span></button>').join('') + '</div>' : '')
        + (sug ? '<div class="sub-h">' + (cats.length ? 'Ещё можно добавить' : 'Готовые категории') + '</div><div class="chips">' + sug + '</div>' : '')
        + '<div class="rows" style="margin-top:16px"><button type="button" class="row" data-a="add-cat"><span class="badge sm ghost" style="--c:' + COLOR.pink + '">' + icon('plus') + '</span><span class="row-t"><b>Своя категория</b><span>Прививки, таблетки, мытьё — что угодно</span></span>' + icon('chevR', 'chev') + '</button></div>';
    },
  });
};
ACT['add-rec'] = (el) => { closeSheet(); ACT['rec-new'](el); };
ACT['add-cat'] = () => { closeSheet(); sheetCatEdit(null, null); };
ACT['add-preset'] = (el) => { closeSheet(); sheetCatEdit(null, PRESETS[+el.dataset.p]); };
// «+ Категория» на экране «Сегодня»: готовые, которых ещё нет, или своя
ACT['cat-pick'] = () => {
  const sug = presetChips(usedNames(), 'add-preset');
  if (!sug) { sheetCatEdit(null, null); return; }
  openSheet({
    title: 'Новая категория',
    body: () => '<div class="sub-h">Готовые</div><div class="chips">' + presetChips(usedNames(), 'add-preset') + '</div>'
      + '<div class="rows" style="margin-top:16px"><button type="button" class="row" data-a="add-cat"><span class="badge sm ghost" style="--c:' + COLOR.pink + '">' + icon('plus') + '</span><span class="row-t"><b>Своя категория</b><span>Название, значок и график — свои</span></span>' + icon('chevR', 'chev') + '</button></div>',
  });
};

// ---------- редактор категории ----------
const UNIT_WORDS = { d: ['день', 'дня', 'дней'], w: ['неделю', 'недели', 'недель'], m: ['месяц', 'месяца', 'месяцев'], y: ['год', 'года', 'лет'] };
function sheetCatEdit(id, preset, restart) {
  const today = todayStr(), cat = id ? DOC.cats[id] : null, s = (cat && cat.sch) || {}, p = preset || {};
  const rem = (cat && cat.rem) || { on: true, days: p.remDays || [1, 0], time: '10:00', rep: true };
  const form = {
    id: cat ? cat.id : newId(), isNew: !cat,
    name: cat ? cat.name : p.name || '', icon: cat ? cat.icon : p.icon || 'paw', color: cat ? cat.color : p.color || 'pink', mk: cat ? cat.mk || '' : p.mk || '', mc: cat ? cat.mc || '' : '', mcSame: !(cat && colorVal(cat.mc)),
    what: cat ? cat.what || '' : '', dose: cat ? cat.dose || '' : '',
    mode: cat ? s.t || 'none' : p.mode || 'every',
    n: String(s.t === 'every' ? s.n : p.n || 1), unit: s.t === 'every' ? s.unit : p.unit || 'm', from: s.t === 'every' ? s.from : 'done',
    start: s.t === 'every' ? Core.nextDue(cat, IDX.last[cat.id]) : today, startTouched: false,
    cstart: s.t === 'course' && !restart ? s.start : today, forever: s.t === 'course' ? !s.days : false, days: String(s.t === 'course' && s.days ? s.days : 7),
    times: s.t === 'course' ? s.times.slice() : ['09:00'],
    remOn: !!rem.on, remTime: rem.time || '10:00', remDays: (rem.days || [0]).slice(), rep: !!rem.rep,
    pick: false,
  };
  openSheet({ title: cat ? 'Категория' : 'Новая категория', full: true, form, body: catEditBody, foot: (f) => '<button type="button" class="btn pri wide" data-a="cat-save">Сохранить</button>' + (f.isNew ? '' : '<button type="button" class="btn wide danger" data-a="cat-del">Удалить категорию</button>') });
}
ACT['cat-new'] = (el) => sheetCatEdit(null, el.dataset.p !== undefined ? PRESETS[+el.dataset.p] : null);
ACT['cat-edit'] = (el) => sheetCatEdit(el.dataset.id);

const everyWord = (u, n) => Core.plural(n, u === 'w' ? ['Каждую', 'Каждые', 'Каждые'] : ['Каждый', 'Каждые', 'Каждые']);
const nextStart = (f, old, n) => Core.nextDue({ sch: { t: 'every', n, unit: f.unit, from: f.from, start: old.sch.start }, nx: old.nx }, IDX.last[f.id]);
function catEditBody(f) {
  const c = colorVal(f.color) || COLOR.pink, mcol = f.mcSame ? c : colorVal(f.mc) || c, n = Math.max(1, parseInt(f.n, 10) || 1);
  const old = f.isNew ? null : DOC.cats[f.id];
  if (old && old.sch && old.sch.t === 'every' && !f.startTouched && f.mode === 'every') { // дату не трогали — показываем, какой она станет
    f.start = nextStart(f, old, n);
  }
  let h = '<div class="look"><button type="button" class="badge lg" style="--c:' + c + '" data-a="icon-toggle" aria-label="Выбрать значок">' + icon(f.icon) + '</button>'
    + '<input class="inp" type="text" data-f="name" value="' + esc(f.name) + '" placeholder="Название" maxlength="60" autocomplete="off" autocapitalize="sentences"></div>';
  h += '<div class="fl">Цвет</div><div class="fgroup">' + colorGrid('color', f.color) + '</div>';
  const mk = markOf({ mk: f.mk, icon: f.icon });
  h += '<div class="fl">Значок в календаре</div><div class="fgroup"><div class="marks" style="--c:' + mcol + '">' + (MARK_PICK.includes(mk) ? MARK_PICK : MARK_PICK.concat(mk)).map((k) => '<button type="button" class="mkb' + (k === mk ? ' on' : '') + '" data-a="set-mark" data-v="' + k + '" aria-label="' + MARKS[k][0] + '"' + (k === mk ? ' aria-pressed="true"' : '') + '>' + markSvg(k) + '</button>').join('') + '</div></div>';
  h += '<div class="fl">Цвет значка</div><div class="fgroup"><div class="frow"><label>Как у категории</label>' + fSwitch('mcSame', f.mcSame, 'data-re') + '</div>'
    + (f.mcSame ? '' : colorGrid('mc', f.mc || f.color)) + '</div>';
  if (f.pick) {
    h += '<div class="icon-grid" style="--c:' + c + ';margin-bottom:16px">' + ICON_PICK.map((k) => '<button type="button" class="' + (k === f.icon ? 'on' : '') + '" data-a="set-icon" data-v="' + k + '" aria-label="Значок">' + icon(k) + '</button>').join('') + '</div>';
  } else {
    h += '<button type="button" class="btn sm ghost" style="margin:-6px 0 6px" data-a="icon-toggle">Выбрать другой значок</button>';
  }
  h += '<div class="fl">Что именно</div><div class="fgroup"><div class="frow"><label>Средство</label>' + fInput('what', f.what, 'Название, если есть', 'maxlength="120"') + '</div>'
    + '<div class="frow"><label>Доза</label>' + fInput('dose', f.dose, 'Например, 1 таблетка', 'maxlength="60"') + '</div></div>';
  h += '<div class="fl">Как часто</div>' + fSeg('mode', f.mode, [['every', 'Регулярно'], ['course', 'Курс'], ['none', 'Когда нужно']]);
  if (f.mode === 'every') {
    h += '<div class="fgroup"><div class="frow"><label>' + everyWord(f.unit, n) + '</label>'
      + '<input type="number" class="num" data-f="n" value="' + esc(f.n) + '" min="1" max="999" inputmode="numeric" aria-label="Сколько">'
      + '<span class="sel" style="flex:none"><select data-f="unit" data-re aria-label="Единица">' + ['d', 'w', 'm', 'y'].map((u) => '<option value="' + u + '"' + (u === f.unit ? ' selected' : '') + '>' + Core.plural(n, UNIT_WORDS[u]) + '</option>').join('') + '</select></span></div>'
      + '<div class="frow"><label>' + (f.isNew ? 'Первый раз' : 'Ближайший раз') + '</label>' + fDate('start', f.start, 'data-touch="startTouched"') + '</div>'
      + '<div class="frow"><label>Отсчёт</label><span class="sel"><select data-f="from" data-re><option value="done"' + (f.from === 'done' ? ' selected' : '') + '>от дня, когда сделали</option><option value="plan"' + (f.from === 'plan' ? ' selected' : '') + '>строго по календарю</option></select></span></div></div>'
      + '<p class="fhint">' + (f.from === 'done' ? 'Сделали позже или раньше срока — следующий раз сдвинется вместе с ним.' : 'Даты идут по графику и не сдвигаются, даже если сделали позже.') + '</p>';
  } else if (f.mode === 'course') {
    h += '<div class="fgroup"><div class="frow"><label>Начало</label>' + fDate('cstart', f.cstart) + '</div>'
      + '<div class="frow"><label>Без срока</label>' + fSwitch('forever', f.forever, 'data-re') + '</div>'
      + (f.forever ? '' : '<div class="frow"><label>Сколько дней</label><input type="number" class="num" data-f="days" value="' + esc(f.days) + '" min="1" max="3660" inputmode="numeric"></div>') + '</div>'
      + '<div class="fl">Время приёмов</div><div class="fgroup"><div class="picks">'
      + f.times.map((t, i) => '<span class="pick rm">' + fTime('times', t, 'data-i="' + i + '" aria-label="Время приёма"', '--:--') + (f.times.length > 1 ? '<button type="button" data-a="time-del" data-i="' + i + '" aria-label="Убрать">' + icon('close') + '</button>' : '') + '</span>').join('')
      + (f.times.length < 8 ? '<button type="button" class="pick plus" data-a="time-add">+ Время</button>' : '') + '</div></div>';
  } else {
    h += '<p class="fhint" style="margin-top:0">Без графика: просто отмечайте, когда сделали, — приложение покажет, сколько прошло с прошлого раза.</p>';
  }
  if (f.mode !== 'none') {
    h += '<div class="fl">Напоминание</div><div class="fgroup"><div class="frow"><label>Напоминать</label>' + fSwitch('remOn', f.remOn, 'data-re') + '</div>';
    if (f.remOn && f.mode === 'every') {
      h += '<div class="frow"><label>Во сколько</label>' + fTime('remTime', f.remTime) + '</div>' + fRemDays('remDays', f.remDays)
        + '<div class="frow"><label>Повторять, пока не отмечено</label>' + fSwitch('rep', f.rep) + '</div>';
    }
    h += '</div>';
    if (f.remOn && f.mode === 'course') h += '<p class="fhint">Напоминание придёт в час каждого приёма.</p>';
    if (f.remOn && !Push.on()) h += '<p class="fhint">Чтобы напоминания приходили, включите их в «Настройках» — на каждом телефоне отдельно.</p>';
  }
  return h;
}
// число в «Каждые N…» меняется — обновить слова и дату на месте: полная перерисовка съела бы нажатие на «Сохранить»
function everyLive(t, f) {
  const sh = t.closest('.sheet-wrap'), n = Math.max(1, parseInt(f.n, 10) || 1), old = f.isNew ? null : DOC.cats[f.id];
  const row = t.closest('.frow'), sel = sh && $('select[data-f="unit"]', sh), inp = sh && $('input[data-f="start"]', sh);
  if (!row || !sel || !inp) return;
  $('label', row).textContent = everyWord(f.unit, n);
  for (const o of sel.options) o.textContent = Core.plural(n, UNIT_WORDS[o.value]);
  if (old && old.sch && old.sch.t === 'every' && !f.startTouched) {
    f.start = nextStart(f, old, n);
    inp.value = f.start || '';
    inp.previousSibling.textContent = dtLabel('date', f.start) || inp.dataset.ph;
  }
}
ACT['icon-toggle'] = () => { const f = topForm(); f.pick = !f.pick; sheetRender(); };
ACT['set-icon'] = (el) => { const f = topForm(); if (!f.mk || f.mk === MARK_BY_ICON[f.icon]) f.mk = ''; /* значок календаря шёл за большим — пусть идёт и дальше */ f.icon = el.dataset.v; f.pick = false; sheetRender(); $('.sheet-b', SHEETS[SHEETS.length - 1].el).scrollTop = 0; };
// сетка цветов: готовые и последний — свой, из палитры телефона (родное поле лежит сверху невидимым)
function colorGrid(field, val) {
  const own = !COLOR[val] && colorVal(val), hex = own || '#FF9A52';
  return '<div class="colors" data-cf="' + field + '">' + COLORS.map(([k, v, n]) => '<button type="button" class="color' + (k === val ? ' on' : '') + '" style="--c:' + v + '" data-a="set-color" data-f="' + field + '" data-v="' + k + '" aria-label="' + n + '"' + (k === val ? ' aria-pressed="true"' : '') + '></button>').join('')
    + '<label class="color own' + (own ? ' on' : '') + '" style="--c:' + hex + '"><input type="color" data-f="' + field + '" value="' + hex.toLowerCase() + '" aria-label="Свой цвет"></label></div>';
}
ACT['set-color'] = (el) => { topForm()[el.dataset.f || 'color'] = el.dataset.v; sheetRender(); };
// свой цвет: перерисовываем только то, что от него зависит, — иначе на iPhone закрылось бы окно выбора цвета
function colorLive(t, f) {
  const v = t.value, grid = t.closest('.colors'), lab = t.parentNode, sh = t.closest('.sheet-wrap');
  if (!grid || !sh) return;
  for (const b of grid.querySelectorAll('.color.on')) { b.classList.remove('on'); b.removeAttribute('aria-pressed'); }
  lab.classList.add('on'); lab.style.setProperty('--c', v);
  if (t.dataset.f === 'color') { const b = $('.look .badge', sh); if (b) b.style.setProperty('--c', v); }
  if (t.dataset.f === 'mc' || f.mcSame) { const m = $('.marks', sh); if (m) m.style.setProperty('--c', v); }
}
ACT['set-mark'] = (el) => { topForm().mk = el.dataset.v; sheetRender(); };
ACT['time-add'] = () => {
  const f = topForm(), last = f.times[f.times.length - 1] || '09:00';
  const hh = Math.min(23, (+last.slice(0, 2) || 9) + (f.times.length === 1 ? 12 : 4));
  f.times = f.times.concat(Core.pad(hh) + ':' + (last.slice(3, 5) || '00'));
  sheetRender();
};
ACT['time-del'] = (el) => { const f = topForm(); f.times = f.times.filter((_, i) => i !== +el.dataset.i); sheetRender(); };
ACT['cat-save'] = () => {
  const f = topForm(), old = f.isNew ? null : DOC.cats[f.id];
  const name = f.name.trim();
  if (!name) { toast('Назовите категорию'); const i = $('.sheet-wrap:last-child [data-f="name"]'); if (i) i.focus(); return; }
  let sch = { t: 'none' };
  if (f.mode === 'every') {
    const n = parseInt(f.n, 10);
    if (!(n >= 1 && n <= 999)) { toast('Укажите, как часто повторять'); return; }
    if (!Core.isDate(f.start)) { toast('Выберите дату первого раза'); return; }
    const keep = old && old.sch && old.sch.t === 'every' && !f.startTouched;
    sch = { t: 'every', n, unit: f.unit, from: f.from === 'plan' ? 'plan' : 'done', start: keep ? old.sch.start : f.start };
  } else if (f.mode === 'course') {
    const times = [...new Set(f.times.filter(Core.isTime))].sort();
    const d = f.forever ? 0 : parseInt(f.days, 10);
    if (!Core.isDate(f.cstart)) { toast('Выберите день начала'); return; }
    if (!times.length) { toast('Добавьте время приёма'); return; }
    if (!f.forever && !(d >= 1 && d <= 3660)) { toast('Укажите, сколько дней длится курс'); return; }
    sch = { t: 'course', start: f.cstart, days: d, times };
  }
  const cat = {
    id: f.id, name, icon: f.icon, color: colorVal(f.color) ? f.color : 'pink', what: f.what.trim(), dose: f.dose.trim(), sch,
    mk: MARKS[f.mk] ? f.mk : markOf({ icon: f.icon }), // значок в календаре сохраняется: потом не зависит от большого значка
    mc: f.mcSame ? '' : colorVal(f.mc) ? f.mc : f.color, // свой цвет значка; пусто — как у категории
    rem: { on: f.mode !== 'none' && f.remOn, days: f.remDays.length ? f.remDays : [0], time: Core.isTime(f.remTime) ? f.remTime : '10:00', rep: f.rep },
    o: old ? old.o : Core.cats(DOC).reduce((m, c) => Math.max(m, c.o || 0), 0) + 1,
  };
  if (sch.t === 'every') {
    const last = IDX.last[f.id];
    const wasEvery = old && old.sch && old.sch.t === 'every';
    if (f.startTouched || !wasEvery) { if (Core.nextDue(cat, last) !== f.start) cat.nx = { date: f.start, for: last || '' }; } else if (old.nx) cat.nx = old.nx;
  }
  const isNew = f.isNew;
  closeSheet(isNew);
  putCat(cat, isNew ? 'Добавлено: ' + name : null);
  if (!isNew) toast('Сохранено');
};
ACT['cat-del'] = async () => {
  const f = topForm();
  if (!(await ask({ title: 'Удалить «' + f.name + '»?', text: 'Категория и её записи исчезнут из календаря и истории.', ok: 'Удалить', danger: true }))) return;
  closeSheet(true);
  delCat(f.id);
};

// ---------- визит к ветеринару: новых больше не заводим, прежние открываются из «Истории» ----------
function sheetVisit(id, date) {
  const v = id ? DOC.visits[id] : null, rem = (v && v.rem) || { on: true, days: [1, 0], time: '10:00' };
  const form = v ? { id, isNew: false, date: v.date, time: v.time || '', clinic: v.clinic || '', reason: v.reason || '', notes: v.notes || '', remOn: !!rem.on, remTime: rem.time, remDays: rem.days.slice() }
    : { id: newId(), isNew: true, date: date || todayStr(), time: '', clinic: '', reason: '', notes: '', remOn: true, remTime: '10:00', remDays: [1, 0] };
  openSheet({
    title: 'Визит к ветеринару', full: true, form,
    body: (f) => {
      const past = Core.isDate(f.date) && f.date < todayStr();
      return '<div class="fgroup"><div class="frow"><label>Дата</label>' + fDate('date', f.date, 'data-re') + '</div><div class="frow"><label>Время</label>' + fTime('time', f.time) + '</div></div>'
        + '<div class="fgroup"><div class="frow"><label>Клиника</label>' + fInput('clinic', f.clinic, 'Клиника или врач', 'maxlength="120"') + '</div>'
        + '<div class="frow"><label>Причина</label>' + fInput('reason', f.reason, 'Осмотр, прививка…', 'maxlength="200"') + '</div></div>'
        + '<textarea class="inp" data-f="notes" placeholder="' + (past ? 'Что сказал врач, назначения' : 'Заметки: что спросить, что взять с собой') + '" maxlength="4000">' + esc(f.notes) + '</textarea>'
        + (past ? '' : '<div class="fl">Напоминание</div><div class="fgroup"><div class="frow"><label>Напоминать</label>' + fSwitch('remOn', f.remOn, 'data-re') + '</div>'
          + (f.remOn ? '<div class="frow"><label>Во сколько</label>' + fTime('remTime', f.remTime) + '</div>' + fRemDays('remDays', f.remDays) : '') + '</div>');
    },
    foot: (f) => '<button type="button" class="btn pri wide" data-a="visit-save">' + (f.isNew ? 'Сохранить' : 'Готово') + '</button>' + (f.isNew ? '' : '<button type="button" class="btn wide danger" data-a="visit-del">Удалить визит</button>'),
  });
}
ACT.visit = (el) => { const v = DOC.visits[el.dataset.id]; if (v && !v.d) sheetVisit(v.id); };
ACT['visit-save'] = () => {
  const f = topForm();
  if (!Core.isDate(f.date)) { toast('Выберите дату'); return; }
  const isNew = f.isNew;
  closeSheet(true);
  putVisit({ id: f.id, date: f.date, time: Core.isTime(f.time) ? f.time : '', clinic: f.clinic.trim(), reason: f.reason.trim(), notes: f.notes.trim(), rem: { on: f.remOn, days: f.remDays, time: Core.isTime(f.remTime) ? f.remTime : '10:00', rep: false } },
    isNew ? 'Визит — ' + Core.dateText(f.date, todayStr()) : null);
};
ACT['visit-del'] = async () => {
  const f = topForm();
  if (!(await ask({ title: 'Удалить визит?', text: 'Он исчезнет из истории.', ok: 'Удалить', danger: true }))) return;
  closeSheet(true);
  delVisit(f.id);
};

// ---------- питомец ----------
// Фото хранится только на этом телефоне (решение от 20.12.2026): уменьшенное, квадратом по середине.
const PHOTO_PX = 360;
function petAva(cls) {
  const ph = store.get('photo', '');
  return '<span class="pet-ava' + (ph ? ' ph' : '') + (cls ? ' ' + cls : '') + '">' + (ph ? '<img src="' + ph + '" alt="">' : icon('cat')) + '</span>';
}
function loadPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h);
      if (!side) { reject(new Error('empty')); return; }
      const c = document.createElement('canvas');
      c.width = c.height = Math.min(PHOTO_PX, side);
      c.getContext('2d').drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad')); };
    img.src = url;
  });
}
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.matches || !t.matches('input[data-photo]') || !t.files || !t.files[0]) return;
  loadPhoto(t.files[0]).then((u) => {
    if (!store.set('photo', u)) { toast('Не получилось сохранить фото — места на телефоне мало'); return; }
    sheetRender(); render();
  }).catch(() => toast('Это фото не открылось. Попробуйте другое'));
  t.value = '';
});
ACT['photo-del'] = () => { store.del('photo'); sheetRender(); render(); };
ACT.pet = () => {
  openSheet({
    title: 'Питомец',
    form: { name: DOC.pet.name || '', birth: DOC.pet.birth || '', note: DOC.pet.note || '' },
    body: (f) => '<div class="look"><label class="ava-pick" aria-label="Выбрать фото">' + petAva() + '<span class="ava-cam">' + icon('camera') + '</span><input type="file" accept="image/*" data-photo></label>'
      + '<input class="inp" type="text" data-f="name" value="' + esc(f.name) + '" placeholder="Кличка" maxlength="40" autocomplete="off" autocapitalize="words"></div>'
      + (store.get('photo', '') ? '<button type="button" class="sheet-link ph-del" data-a="photo-del">Убрать фото</button>' : '<p class="ph-tip">Коснитесь кружка, чтобы поставить фото. Оно хранится только на этом телефоне.</p>')
      + '<div class="fgroup"><div class="frow"><label>День рождения</label>' + fDate('birth', f.birth, 'max="' + todayStr() + '"') + '</div></div>'
      + '<textarea class="inp" data-f="note" placeholder="Особенности: вес, аллергии, номер чипа, корм" maxlength="2000">' + esc(f.note) + '</textarea>',
    foot: () => '<button type="button" class="btn pri wide" data-a="pet-save">Готово</button>',
  });
};
ACT['pet-save'] = () => {
  const f = topForm();
  closeSheet(true);
  setPet({ name: f.name.trim(), birth: Core.isDate(f.birth) ? f.birth : '', note: f.note.trim() });
};
