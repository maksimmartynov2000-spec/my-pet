// Экран «Календарь»: месяц (сделанное — точками, запланированное — пунктирным кружком). Касание дня открывает его в «Сегодня».
// Месяцы листаются пальцем и стрелками: месяц едет за пальцем.
const monthStart = (ym) => ym + '-01';
const monthShift = (ym, n) => Core.addMonths(monthStart(ym), n).slice(0, 7);

SCREENS.cal = () => {
  const today = todayStr();
  if (!VIEW.month) VIEW.month = today.slice(0, 7);
  const ym = VIEW.month, first = monthStart(ym), open = shownDay();
  const lead = Core.weekday(first), len = Core.diff(Core.addMonths(first, 1), first);
  const weeks = Math.ceil((lead + len) / 7);
  const from = Core.addDays(first, -lead), to = Core.addDays(from, weeks * 7 - 1);
  const marks = Core.marks(DOC, IDX, from, to, today);

  let h = '<header class="cal-top"><h1>' + Core.MONTHS[+ym.slice(5) - 1] + ' <small>' + ym.slice(0, 4) + '</small></h1>'
    + (ym !== today.slice(0, 7) ? '<button type="button" class="btn sm" data-a="cal-today">Сегодня</button>' : '')
    + '<button type="button" class="top-btn" data-a="cal-move" data-n="-1" aria-label="Предыдущий месяц">' + icon('chevL') + '</button>'
    + '<button type="button" class="top-btn" data-a="cal-move" data-n="1" aria-label="Следующий месяц">' + icon('chevR') + '</button></header>';
  h += '<div class="cal-box"><div class="cal" id="cal"><div class="cal-wd">' + Core.WD_SHORT.map((w, i) => '<span' + (i > 4 ? ' class="we"' : '') + '>' + w + '</span>').join('') + '</div><div class="cal-g">';
  for (let i = 0; i < weeks * 7; i++) {
    const d = Core.addDays(from, i), m = marks[d];
    let cls = 'cd', style = '';
    if (d.slice(0, 7) !== ym) cls += ' out';
    if (d === today) cls += ' now';
    if (d === open && d !== today) cls += ' sel';
    if (m) {
      const plan = m.plan.filter((x) => !x.missed);
      if (plan.length) {
        cls += ' plan';
        if (plan.every((x) => !x.real)) cls += ' soft';
        const late = d === today && plan.some((x) => x.real && !x.course && Core.diff(Core.nextDue(x.cat, IDX.last[x.cat.id]), today) < 0);
        style = ' style="--c:' + (late ? COLOR.coral : colorOf(plan[0].cat)) + '"';
      }
    }
    h += '<button type="button" class="' + cls + '" data-a="cal-day" data-d="' + d + '"' + style + ' aria-label="' + Core.dayMonth(d) + '"><span class="n">' + +d.slice(8) + '</span>' + dotsHtml(m) + '</button>';
  }
  h += '</div></div><p class="cal-tip">Коснитесь дня, чтобы открыть его</p></div>';
  return h;
};

ACT['cal-day'] = (el) => {
  const d = el.dataset.d;
  VIEW.tday = d === todayStr() ? '' : d;
  go('today');
};
ACT['cal-move'] = (el) => slide(+el.dataset.n);
ACT['cal-today'] = () => { const now = todayStr().slice(0, 7); slide(VIEW.month < now ? 1 : -1, () => { VIEW.month = now; }); };
SWIPES.cal = { area: '#cal', move: '#cal', go: (dir) => { VIEW.month = monthShift(VIEW.month, dir); } };
