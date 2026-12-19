// Экран «Календарь»: месяц (сделанное — точками, запланированное — пунктирным кружком) и выбранный день.
const monthStart = (ym) => ym + '-01';
const monthShift = (ym, n) => Core.addMonths(monthStart(ym), n).slice(0, 7);

SCREENS.cal = () => {
  const today = todayStr();
  if (!VIEW.month) VIEW.month = today.slice(0, 7);
  if (!VIEW.day || VIEW.day.slice(0, 7) !== VIEW.month) VIEW.day = VIEW.month === today.slice(0, 7) ? today : monthStart(VIEW.month);
  const ym = VIEW.month, first = monthStart(ym);
  const lead = Core.weekday(first), len = Core.diff(Core.addMonths(first, 1), first);
  const weeks = Math.ceil((lead + len) / 7);
  const from = Core.addDays(first, -lead), to = Core.addDays(from, weeks * 7 - 1);
  const marks = Core.marks(DOC, IDX, from, to, today);

  let h = '<header class="cal-top"><h1>' + Core.MONTHS[+ym.slice(5) - 1] + ' <small>' + ym.slice(0, 4) + '</small></h1>'
    + (ym !== today.slice(0, 7) ? '<button type="button" class="btn sm" data-a="cal-today">Сегодня</button>' : '')
    + '<button type="button" class="top-btn" data-a="cal-move" data-n="-1" aria-label="Предыдущий месяц">' + icon('chevL') + '</button>'
    + '<button type="button" class="top-btn" data-a="cal-move" data-n="1" aria-label="Следующий месяц">' + icon('chevR') + '</button></header>';
  h += '<div class="cal-wrap"><div class="cal" id="cal"><div class="cal-wd">' + Core.WD_SHORT.map((w, i) => '<span' + (i > 4 ? ' class="we"' : '') + '>' + w + '</span>').join('') + '</div><div class="cal-g">';
  for (let i = 0; i < weeks * 7; i++) {
    const d = Core.addDays(from, i), m = marks[d];
    let cls = 'cd', style = '';
    if (d.slice(0, 7) !== ym) cls += ' out';
    if (d === today) cls += ' now';
    if (d === VIEW.day) cls += ' sel';
    if (m) {
      const plan = m.plan.filter((x) => !x.missed), vis = m.visits.filter((v) => v.date >= today);
      if (plan.length || vis.length) {
        cls += ' plan';
        if (!vis.length && plan.every((x) => !x.real)) cls += ' soft';
        const late = d === today && plan.some((x) => x.real && !x.course && Core.diff(Core.nextDue(x.cat, IDX.last[x.cat.id]), today) < 0);
        style = ' style="--c:' + (late ? COLOR.pink : plan.length ? colorOf(plan[0].cat) : COLOR.snow) + '"';
      }
    }
    h += '<button type="button" class="' + cls + '" data-a="cal-day" data-d="' + d + '"' + style + ' aria-label="' + Core.dayMonth(d) + '"' + (d === VIEW.day ? ' aria-pressed="true"' : '') + '><span class="n">' + +d.slice(8) + '</span>' + dotsHtml(m) + '</button>';
  }
  h += '</div></div><div class="cal-day">' + dayPanel(VIEW.day, marks[VIEW.day], today) + '</div></div>';
  return h;
};

function dayPanel(d, m, today) {
  const n = Core.diff(d, today);
  const rel = n === 0 ? 'сегодня' : n > 0 ? Core.spanText(n) : n === -1 ? 'вчера' : days(-n) + ' назад';
  let h = '<div class="day-h"><h2>' + Core.dateText(d, today) + '</h2><span>' + Core.WD_FULL[Core.weekday(d)] + ' · ' + rel + '</span></div>';
  let list = '';
  if (m) {
    list += m.visits.map((v) => visitTask(v, today)).join('');
    for (const x of m.plan) {
      if (x.course) {
        const taken = IDX.slots[x.cat.id] || {};
        list += Core.slotsOn(x.cat, d).map((slot) => taskHtml({ a: 'cat', id: x.cat.id, cat: x.cat, sub: subOf(x.cat), time: slot.slice(11), go: d <= today ? 'dose' : '', slot, done: !!taken[slot] })).join('');
      } else if (x.real) {
        const dn = Core.diff(Core.nextDue(x.cat, IDX.last[x.cat.id]), today);
        list += taskHtml({ a: 'cat', id: x.cat.id, cat: x.cat, sub: subOf(x.cat), when: dn < 0 ? cap(Core.dueText(dn)) : dn === 0 ? 'Сегодня' : 'Запланировано', late: dn < 0, go: dn <= 0 ? 'done' : '' });
      } else {
        list += taskHtml({ a: 'cat', id: x.cat.id, cat: x.cat, sub: subOf(x.cat), when: 'По графику · ' + Core.schText(x.cat, today) });
      }
    }
    // приёмы курса, отмеченные в день, когда больше нечего отмечать, тоже показываем галочками
    const shown = new Set(m.plan.filter((x) => x.course).map((x) => x.cat.id));
    const doneDoses = m.done.filter((x) => x.rec.slot && !shown.has(x.cat.id));
    list += doneDoses.map((x) => taskHtml({ a: 'cat', id: x.cat.id, cat: x.cat, sub: subOf(x.rec), time: x.rec.slot.slice(11), go: 'dose', slot: x.rec.slot, done: true })).join('');
    const recs = m.done.filter((x) => !x.rec.slot);
    if (list) list = '<div class="tasks">' + list + '</div>';
    if (recs.length) list += '<div class="rows"' + (list ? ' style="margin-top:10px"' : '') + '>' + recs.map((x) => recRow(x.rec, x.cat)).join('') + '</div>';
  }
  h += list || '<div class="mini-empty">На этот день ничего нет</div>';
  h += '<button type="button" class="btn wide" style="margin-top:12px" data-a="add" data-d="' + d + '">' + icon('plus', 'bold') + (n > 0 ? 'Запланировать визит' : 'Добавить запись') + '</button>';
  return h;
}

ACT['cal-day'] = (el) => {
  const d = el.dataset.d;
  VIEW.day = d;
  if (d.slice(0, 7) !== VIEW.month) VIEW.month = d.slice(0, 7);
  render();
};
ACT['cal-move'] = (el) => { VIEW.month = monthShift(VIEW.month, +el.dataset.n); VIEW.day = ''; render(); };
ACT['cal-today'] = () => { VIEW.month = ''; VIEW.day = ''; render(); };

// листать месяцы пальцем
(() => {
  let x0 = null, y0 = 0;
  document.addEventListener('touchstart', (e) => {
    x0 = TAB === 'cal' && !SHEETS.length && e.touches.length === 1 && e.target.closest && e.target.closest('#cal') ? e.touches[0].clientX : null;
    if (x0 !== null) y0 = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) { VIEW.month = monthShift(VIEW.month, dx < 0 ? 1 : -1); VIEW.day = ''; render(); }
  }, { passive: true });
})();
