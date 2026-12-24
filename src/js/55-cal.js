// Экран «Календарь» (решение от 20.12.2026): один сплошной лист, прокручивается сверху вниз, как обычная страница.
// Два вида — переключатель «Месяц / Год» сверху: месяцы подряд (сделанное — точками, запланированное — пунктирным кружком)
// или годы подряд по 12 маленьких месяцев. Шапка закреплена и во время прокрутки не меняется — ничего не дёргается.
// Ушли от сегодняшнего дня — поверх листа появляется «К сегодняшнему дню». Касание дня — этот день в «Сегодня»,
// касание месяца в виде «Год» — этот месяц в виде «Месяц». Лист дописывается сам: вниз — на год, вверх — на год.
const monthStart = (ym) => ym + '-01';
const monthShift = (ym, n) => Core.addMonths(monthStart(ym), n).slice(0, 7);
const CAL = { from: '', to: '', jump: true, tops: [], raf: 0, away: null, w: 0, at: null, idle: 0, moved: 0 }; // from/to — первый и последний месяц листа
const CAL_BACK = 12, CAL_AHEAD = 18, CAL_MORE = 12;
const calMin = () => monthShift(todayStr().slice(0, 7), -120); // не дальше 10 лет назад
const calMode = () => (store.get('calmode', 'm') === 'y' ? 'y' : 'm');

function calRange() {
  const now = todayStr().slice(0, 7), want = VIEW.month || now;
  let from = monthShift(now, -CAL_BACK), to = monthShift(now, CAL_AHEAD);
  const first = Object.keys(IDX.byDate || {}).sort()[0];
  if (first && first.slice(0, 7) < from) from = first.slice(0, 7) < calMin() ? calMin() : first.slice(0, 7);
  if (want < from) from = want;
  if (want > to) to = monthShift(want, 6);
  if (!CAL.from || from < CAL.from) CAL.from = from;
  if (!CAL.to || to > CAL.to) CAL.to = to;
  if (calMode() === 'y') { CAL.from = CAL.from.slice(0, 4) + '-01'; CAL.to = CAL.to.slice(0, 4) + '-12'; } // в виде «Год» — целые годы
}
const wdRow = () => '<div class="cal-wd">' + Core.WD_SHORT.map((w, i) => '<span' + (i > 4 ? ' class="we"' : '') + '>' + w + '</span>').join('') + '</div>';

SCREENS.cal = () => {
  const now = todayStr().slice(0, 7), y = calMode() === 'y';
  if (!VIEW.month) VIEW.month = now;
  calRange();
  return '<div class="cal-head' + (y ? ' yr' : '') + '"><div class="seg" role="tablist">'
    + '<button type="button" role="tab" data-a="cal-mode" data-id="m" aria-selected="' + !y + '">Месяц</button>'
    + '<button type="button" role="tab" data-a="cal-mode" data-id="y" aria-selected="' + y + '">Год</button><i class="seg-t"></i></div>'
    + (y ? '' : wdRow()) + '<button type="button" class="cal-back" data-a="cal-today" tabindex="-1" aria-hidden="true">' + icon('chevR') + '<span>К сегодняшнему дню</span></button></div>'
    + '<div class="cal' + (y ? ' yr' : '') + '" id="cal">' + (y ? calYears(CAL.from, CAL.to) : calMonths(CAL.from, CAL.to)) + '</div>';
};
// что запланировано на день: класс и цвет
function calPlan(d, m, today) {
  const plan = m ? m.plan.filter((x) => !x.missed) : [];
  if (!plan.length) return { cls: '', style: '' };
  const late = d === today && plan.some((x) => x.real && !x.course && Core.diff(Core.nextDue(x.cat, IDX.last[x.cat.id]), today) < 0);
  return { cls: ' plan' + (plan.every((x) => !x.real) ? ' soft' : ''), style: ' style="--c:' + (late ? COLOR.coral : markColor(plan[0].cat)) + '"' };
}
const lastOf = (ym) => Core.addDays(Core.addMonths(monthStart(ym), 1), -1);
// Лист — целиком сразу, но дни рисуются только у месяцев рядом с экраном, у остальных — пустые строки точно той же высоты
// (версия 16: с большой историей календарь открывался секунду). Прокрутили — calNear дорисовывает заранее, ничего не сдвигая.
const CAL_ROW = '<span class="cd blank" style="grid-column:1/-1"><span class="n"></span><span class="dots"></span></span>';
const CAL_ROW_Y = '<i style="grid-column:1/-1"></i>';
// месяцы с fromM по toM включительно, крупно
function calMonths(fromM, toM) {
  const now = todayStr().slice(0, 7);
  let h = '';
  for (let ym = fromM; ym <= toM; ym = monthShift(ym, 1)) {
    const first = monthStart(ym), lead = Core.weekday(first), len = Core.diff(Core.addMonths(first, 1), first);
    h += '<section class="cal-m" data-wait="1" data-m="' + ym + '"><h2 class="cal-mh' + (ym === now ? ' cur' : '') + '">' + Core.MONTHS[+ym.slice(5) - 1]
      + (ym.slice(0, 4) !== now.slice(0, 4) ? ' <small>' + ym.slice(0, 4) + '</small>' : '') + '</h2><div class="cal-g">' + CAL_ROW.repeat(Math.ceil((lead + len) / 7)) + '</div></section>';
  }
  return h;
}
// дни одного месяца
function monthDays(ym) {
  const today = todayStr(), open = shownDay(), first = monthStart(ym), lead = Core.weekday(first), last = lastOf(ym), len = Core.diff(last, first) + 1;
  const marks = Core.marks(DOC, IDX, first, last, today);
  let h = '';
  for (let i = 0; i < lead; i++) h += '<span class="cd blank"></span>';
  for (let i = 0; i < len; i++) {
    const d = Core.addDays(first, i), m = marks[d], p = calPlan(d, m, today);
    const cls = 'cd' + (d === today ? ' now' : '') + (d === open && d !== today ? ' sel' : '') + p.cls;
    h += '<button type="button" class="' + cls + '" data-a="cal-day" data-d="' + d + '"' + p.style + ' aria-label="' + Core.dayMonth(d) + '"><span class="n">' + (i + 1) + '</span>' + dotsHtml(m) + '</button>';
  }
  return h;
}
// годы целиком: по 12 маленьких месяцев
function calYears(fromM, toM) {
  const now = todayStr().slice(0, 7);
  let h = '';
  for (let y = +fromM.slice(0, 4); y <= +toM.slice(0, 4); y++) {
    h += '<section class="cal-y" data-wait="1" data-m="' + y + '-01"><h2 class="cal-yh' + (y === +now.slice(0, 4) ? ' cur' : '') + '">' + y + '</h2><div class="cal-yg">';
    for (let mo = 1; mo <= 12; mo++) {
      const ym = y + '-' + String(mo).padStart(2, '0');
      h += '<button type="button" class="ym' + (ym === now ? ' cur' : '') + '" data-a="cal-month" data-m="' + ym + '" aria-label="' + Core.MONTHS[mo - 1] + ' ' + y + '"><b>' + Core.MONTHS[mo - 1] + '</b><span class="mg">' + CAL_ROW_Y.repeat(6) + '</span></button>'; // всегда 6 недель: месяцы одной высоты
    }
    h += '</div></section>';
  }
  return h;
}
// числа 12 маленьких месяцев года y → [разметка каждого]
function yearDays(y) {
  const today = todayStr(), marks = Core.marks(DOC, IDX, y + '-01-01', y + '-12-31', today), out = [];
  for (let mo = 1; mo <= 12; mo++) {
    const first = y + '-' + String(mo).padStart(2, '0') + '-01', lead = Core.weekday(first), len = Core.diff(Core.addMonths(first, 1), first);
    let h = '';
    for (let i = 0; i < lead; i++) h += '<i></i>';
    for (let i = 0; i < len; i++) {
      const d = Core.addDays(first, i), m = marks[d], p = calPlan(d, m, today), dn = m && m.done.find((x) => !x.rec.skip);
      h += '<i class="' + ('md' + (d === today ? ' now' : '') + p.cls + (dn ? ' done' : '')) + '"' + (p.style || (dn ? ' style="--c:' + markColor(dn.cat) + '"' : '')) + '>' + (i + 1) + '</i>';
    }
    for (let i = lead + len; i < 42; i++) h += '<i></i>';
    out.push(h);
  }
  return out;
}
// нарисовать дни в куске листа (месяц или год), если их там ещё нет
function calFill(sec) {
  if (!sec.dataset.wait) return;
  delete sec.dataset.wait;
  if (sec.matches('.cal-m')) $('.cal-g', sec).innerHTML = monthDays(sec.dataset.m);
  else { const all = yearDays(sec.dataset.m.slice(0, 4)); $$('.mg', sec).forEach((el, i) => { el.innerHTML = all[i]; }); }
}
// дни — у всего, что на экране и на экран выше и ниже; остальное, что недалеко, — потом, по куску, пока лист не трогают
function calNear() {
  const y = window.scrollY, H = window.innerHeight, far = calMode() === 'y' ? H : H * 1.2;
  for (const t of CAL.tops) if (t[0] + t[2] > y - far && t[0] < y + H + far) calFill(t[3]);
  CAL.moved = Date.now();
  if (!CAL.idle) CAL.idle = setTimeout(calIdle, 400);
}
function calIdle() {
  CAL.idle = 0;
  if (TAB !== 'cal') return;
  if (Date.now() - CAL.moved < 350) { CAL.idle = setTimeout(calIdle, 200); return; }
  const y = window.scrollY, H = window.innerHeight, gap = (t) => (t[0] > y ? t[0] - y - H : y - t[0] - t[2]);
  const next = CAL.tops.filter((t) => t[3].dataset.wait && gap(t) < H * 6).sort((a, b) => gap(a) - gap(b))[0];
  if (next) { calFill(next[3]); CAL.idle = setTimeout(calIdle, 60); }
}

// где на странице начинается кусок (с поправкой на закреплённую шапку)
const calHeadH = () => { const hd = $('.cal-head'); return hd ? hd.offsetHeight : 0; };
const calTopOf = (sec) => sec.getBoundingClientRect().top + window.scrollY - calHeadH() + 2;
const calSecs = () => [...document.querySelectorAll('.cal-m, .cal-y')];
function calMeasure() { CAL.w = window.innerWidth; CAL.tops = calSecs().map((s) => [calTopOf(s), s.dataset.m, s.offsetHeight, s]); }
// какой месяц сейчас сверху; виден ли сегодняшний — если нет, появляется «К сегодняшнему дню»
function calTrack() {
  CAL.raf = 0;
  if (TAB !== 'cal' || !CAL.tops.length) return;
  if (CAL.w !== window.innerWidth) calKeep(); // экран повернули
  const y = window.scrollY + 1, H = window.innerHeight, yr = calMode() === 'y';
  let m = CAL.tops[0][1];
  for (const [t, ym] of CAL.tops) { if (t <= y) m = ym; else break; }
  VIEW.month = yr ? (VIEW.month.slice(0, 4) === m.slice(0, 4) ? VIEW.month : m) : m;
  const sec = CAL.tops.find((x) => x[1] === m);
  CAL.at = [m, Math.max(0, Math.min(1, (window.scrollY - sec[0]) / sec[2]))];
  const now = todayStr().slice(0, 7), key = yr ? now.slice(0, 4) + '-01' : now;
  const cur = CAL.tops.find((x) => x[1] === key);
  let away = 0; // 0 — сегодня видно, 1 — сегодня выше, −1 — ниже
  if (cur) { const top = cur[0], bot = top + cur[2]; if (bot < y + 40) away = 1; else if (top > y + H - calHeadH() - 160) away = -1; }
  if (away !== CAL.away) {
    CAL.away = away;
    const b = $('.cal-back');
    if (b) { b.classList.toggle('on', !!away); b.classList.toggle('up', away === 1); b.tabIndex = away ? 0 : -1; b.setAttribute('aria-hidden', away ? 'false' : 'true'); }
  }
  calGrow();
  calNear();
}
// Экран повернули — месяцы стали другой высоты: возвращаемся к тому же месяцу и тому же месту в нём.
function calKeep() {
  calMeasure();
  const t = CAL.at && CAL.tops.find((x) => x[1] === CAL.at[0]);
  if (t) window.scrollTo(0, Math.max(0, t[0] + t[2] * CAL.at[1]));
}
// дописать лист, когда до края осталось меньше полутора экранов
function calGrow() {
  const cal = $('#cal');
  if (!cal) return;
  const H = window.innerHeight, docH = document.documentElement.scrollHeight, yr = calMode() === 'y';
  const part = (a, b) => (yr ? calYears(a, b) : calMonths(a, b));
  if (window.scrollY + H > docH - H * 1.5) {
    const from = monthShift(CAL.to, 1);
    CAL.to = monthShift(CAL.to, CAL_MORE);
    cal.insertAdjacentHTML('beforeend', part(from, CAL.to));
    calMeasure();
  } else if (window.scrollY < H * 0.6 && CAL.from > calMin()) {
    const to = monthShift(CAL.from, -1);
    CAL.from = monthShift(CAL.from, -CAL_MORE);
    if (CAL.from < calMin()) CAL.from = yr ? calMin().slice(0, 4) + '-01' : calMin();
    const h0 = document.documentElement.scrollHeight;
    cal.insertAdjacentHTML('afterbegin', part(CAL.from, to));
    window.scrollBy(0, document.documentElement.scrollHeight - h0); // лист вырос сверху — остаёмся на том же месте
    calMeasure();
  }
}
// показать месяц ym сверху: сразу (при открытии) или плавно (кнопка «К сегодняшнему дню»)
function calScrollTo(ym, smooth) {
  const key = calMode() === 'y' ? ym.slice(0, 4) + '-01' : ym, sec = $('#cal [data-m="' + key + '"]');
  if (!sec || !sec.matches('.cal-m, .cal-y')) return;
  let top = calTopOf(sec);
  if (calMode() === 'y' && ym === todayStr().slice(0, 7)) { // в виде «Год» — чтобы сегодняшний месяц был на виду
    const cell = $('.ym[data-m="' + ym + '"]');
    if (cell) top = Math.max(top, cell.getBoundingClientRect().top + window.scrollY - calHeadH() - 70);
  }
  window.scrollTo({ top: Math.max(0, top), behavior: smooth && !REDUCED() ? 'smooth' : 'auto' });
}
AFTER.push(() => {
  if (TAB !== 'cal') { CAL.from = ''; CAL.to = ''; CAL.jump = true; CAL.away = null; return; }
  calMeasure();
  if (CAL.jump) { CAL.jump = false; calScrollTo(VIEW.month); calMeasure(); }
  CAL.away = null;
  calTrack();
});
window.addEventListener('scroll', () => { if (TAB === 'cal' && !CAL.raf) CAL.raf = requestAnimationFrame(calTrack); }, { passive: true });
window.addEventListener('resize', () => { if (TAB === 'cal') { if (CAL.w === window.innerWidth) calMeasure(); calTrack(); } });

ACT['cal-day'] = (el) => {
  const d = el.dataset.d;
  VIEW.tday = d === todayStr() ? '' : d;
  go('today');
};
// сменить вид, не теряя места: тот же месяц (или его год) сверху; лист мягко проявляется
function calSwitch(mode, ym) {
  if (ym) VIEW.month = ym;
  store.set('calmode', mode);
  CAL.from = ''; CAL.to = ''; CAL.jump = true;
  render();
  const c = $('#cal');
  if (c && c.animate && !REDUCED()) c.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2, .8, .25, 1)' });
}
ACT['cal-mode'] = (el) => { if (el.dataset.id !== calMode()) calSwitch(el.dataset.id); };
ACT['cal-month'] = (el) => calSwitch('m', el.dataset.m);
ACT['cal-today'] = () => {
  const now = todayStr().slice(0, 7);
  const key = calMode() === 'y' ? now.slice(0, 4) + '-01' : now;
  if (!$('#cal [data-m="' + key + '"]')) { VIEW.month = now; CAL.from = ''; CAL.to = ''; CAL.jump = true; render(); return; }
  calScrollTo(now, true);
};
