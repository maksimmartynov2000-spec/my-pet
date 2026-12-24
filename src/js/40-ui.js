// Каркас интерфейса: вкладки, окна снизу, сообщения, нажатия (data-a) и поля форм (data-f).
let TAB = store.get('tab', 'today');
const VIEW = { month: '', tday: '', hist: 'all', histMax: 60 }; // tday — день, открытый в «Сегодня» ('' — сегодня)
const SCREENS = {};  // имя вкладки → функция, которая возвращает разметку экрана
const ACT = {};      // имя действия (data-a) → обработчик
let DRAWN = '';      // какой был день, когда рисовали экран
const AFTER = [];    // что сделать сразу после перерисовки экрана (плавные переходы)
const TABS = [['today', 'Сегодня', 'paw'], ['cal', 'Календарь', 'calendar'], null, ['hist', 'История', 'list'], ['set', 'Настройки', 'gear']];
const VISIT_CAT = { icon: 'steth', color: 'snow', name: 'Визит к ветеринару' }; // визиты остались только в «Истории» (решение от 20.12.2026)

const badgeHtml = (cat, cls) => '<span class="badge' + (cls ? ' ' + cls : '') + (isPale(colorOf(cat)) ? '' : ' dk') + '" style="--c:' + colorOf(cat) + '">' + icon(cat.icon) + '</span>';
const subOf = (x) => [x.what, x.dose].filter(Boolean).map(esc).join(' · ');
const days = (n) => n + ' ' + Core.plural(n, ['день', 'дня', 'дней']);

function render() {
  const app = $('#app'), tabs = $('#tabs'), strip = $('.hscroll', app), stripX = strip ? strip.scrollLeft : 0;
  if (!started()) {
    tabs.hidden = true;
    app.className = '';
    app.innerHTML = SCREENS.intro();
    return;
  }
  if (!SCREENS[TAB]) TAB = 'today';
  DRAWN = todayStr();
  app.className = '';
  app.innerHTML = SCREENS[TAB]();
  if (stripX && $('.hscroll', app)) $('.hscroll', app).scrollLeft = stripX; // лента фильтров «Истории» остаётся на месте
  for (const f of AFTER) f();
  tabs.hidden = false;
  tabs.innerHTML = TABS.map((t) => (t
    ? '<button type="button" class="tab' + (t[0] === TAB ? ' on' : '') + '" data-a="tab" data-id="' + t[0] + '"' + (t[0] === TAB ? ' aria-current="page"' : '') + '>' + icon(t[2]) + '<span>' + t[1] + '</span></button>'
    : '<button type="button" class="tab-plus" data-a="add" aria-label="Добавить">' + icon('plus') + '</button>')).join('');
}
// Перерисовать после правки. remote — правка пришла с другого телефона: открытую форму не трогаем.
function refresh(remote) {
  render();
  const top = SHEETS[SHEETS.length - 1];
  if (top && top.opts.live && !(remote && top.form)) sheetRender();
}
function go(tab) {
  TAB = tab; store.set('tab', tab);
  if (tab === 'cal') CAL.jump = true; // календарь открывается на нужном месяце, а не с начала листа
  window.scrollTo(0, 0);
  render();
}
ACT.tab = (el) => {
  const id = el.dataset.id;
  if (id === 'today' && TAB === 'today' && VIEW.tday && VIEW.tday !== todayStr()) { ACT['t-today'](); return; }
  if (id === 'today') VIEW.tday = '';
  if (id === TAB && id === 'cal') { ACT['cal-today'](); return; } // лист начинается год назад — возвращаем к сегодня, а не в его начало
  if (id === TAB) { window.scrollTo({ top: 0, behavior: REDUCED() ? 'auto' : 'smooth' }); return; }
  if (id === 'cal') VIEW.month = (VIEW.tday || todayStr()).slice(0, 7);
  go(id);
};

// ---------- листание пальцем: дни и недели в «Сегодня», месяцы в «Календаре» ----------
// Как лента: соседний кусок уже стоит рядом и въезжает вместе с пальцем, отпустили — доезжает с той же скоростью.
// Каждый листаемый блок лежит в .pager (обрезает по бокам); сосед кладётся рядом в тот же .pager на время жеста.
// SWIPES[вкладка] = [зона, …] — первая, в которую попал палец; последняя — главная, её берут кнопки.
// Зона: {area: где можно начать, cur(): что открыто, step(s, dir): соседнее,
//   panes(from, to): [[селектор блока, разметка блока для «to» или null — блок не меняется], …],
//   set(to): открыть, fade: селекторы, которые после смены мягко проявляются}.
const SWIPES = {};
let SLIDING = false, SWIPED = 0;
const zonesOf = (tab) => [].concat(SWIPES[tab] || []);
const mainZone = () => { const z = zonesOf(TAB); return z[z.length - 1]; };
const tx = (el, x) => { el.style.transform = x ? 'translate3d(' + x + 'px,0,0)' : ''; };

// поставить соседей: dirs — {1: состояние справа, −1: слева}; вернуть блоки с соседями
function pgBuild(z, targets) {
  const from = z.cur(), out = [];
  for (const dir of [1, -1]) {
    if (targets[dir] === undefined) continue;
    for (const [sel, html] of z.panes(from, targets[dir])) {
      if (html == null) continue;
      const el = $(sel), pg = el && el.parentNode;
      if (!el || !pg || !pg.classList.contains('pager')) continue;
      let p = out.find((x) => x.el === el);
      if (!p) { p = { el, w: pg.clientWidth, nb: {} }; out.push(p); }
      const t = document.createElement('div');
      t.innerHTML = html;
      const nb = t.firstElementChild;
      nb.removeAttribute('id');
      nb.classList.add('pg-nb');
      nb.setAttribute('aria-hidden', 'true');
      nb.inert = true;
      nb.style.cssText = 'position:absolute;top:' + el.offsetTop + 'px;left:' + (el.offsetLeft + dir * p.w) + 'px;width:' + el.offsetWidth + 'px;margin:0';
      pg.appendChild(nb);
      p.nb[dir] = nb;
    }
  }
  return out;
}
const pgEls = (p) => [p.el, p.nb[1], p.nb[-1]].filter(Boolean);
function pgMove(panes, dx) {
  const dir = dx < 0 ? 1 : -1;
  for (const p of panes) { const x = p.nb[dir] ? dx : 0; pgEls(p).forEach((el) => tx(el, x)); }
}
function pgClear(panes) {
  for (const p of panes) { tx(p.el, 0); if (p.nb[1]) p.nb[1].remove(); if (p.nb[-1]) p.nb[-1].remove(); }
}
// доехать: dir — куда (0 — вернуться на место), dx — где сейчас, v — скорость пальца (px/мс)
function pgFinish(z, panes, dir, to, dx, v) {
  const anim = panes.filter((p) => (dir ? p.nb[dir] : true));
  const W = anim.length ? anim[0].w : window.innerWidth, goal = dir ? -dir * W : 0, dist = Math.abs(goal - dx);
  const anims = [];
  let over = false;
  const commit = () => {
    if (over) return;
    over = true;
    pgClear(panes);
    anims.forEach((a) => { a.onfinish = a.oncancel = null; a.cancel(); }); // иначе конец анимации держал бы блок и он не ехал за пальцем
    if (dir) {
      z.set(to);
      render();
      if (!REDUCED() && z.fade) for (const sel of z.fade) for (const el of document.querySelectorAll(sel)) if (el.animate) el.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
    }
    SLIDING = false;
  };
  if (REDUCED() || !anim.length || !anim[0].el.animate || dist < 1) { commit(); return; }
  SLIDING = true;
  const speed = Math.max(Math.abs(v || 0), 0);
  const ms = Math.round(Math.min(380, Math.max(dir ? 200 : 240, speed > 0.1 ? dist / speed * 1.6 : 320)));
  const easing = speed > 0.1 ? 'cubic-bezier(.25, .8, .35, 1)' : 'cubic-bezier(.4, 0, .2, 1)';
  let left = 0;
  for (const p of panes) {
    const moving = dir ? !!p.nb[dir] : true;
    for (const el of pgEls(p)) {
      const x0 = moving ? dx : 0, x1 = moving ? goal : 0;
      tx(el, 0);
      if (x0 === x1) continue;
      left++;
      const a = el.animate([{ transform: 'translate3d(' + x0 + 'px,0,0)' }, { transform: 'translate3d(' + x1 + 'px,0,0)' }], { duration: ms, easing, fill: 'forwards' });
      anims.push(a);
      a.onfinish = a.oncancel = () => { if (!--left) commit(); };
    }
  }
  if (!left) commit();
}
// листнуть кнопкой: на dir (+1 вперёд, −1 назад), to — куда (по умолчанию соседнее)
function slide(dir, to) {
  const z = mainZone();
  if (!z || SLIDING) return;
  if (to === undefined) to = z.step(z.cur(), dir);
  if (to === z.cur()) return;
  const panes = REDUCED() ? [] : pgBuild(z, { [dir]: to });
  pgFinish(z, panes, dir, to, 0, 0);
}
// Палец ведёт ленту или она доезжает: перерисовка сейчас оборвала бы жест.
let touching = () => false;
const afterSwipe = (fn) => { if (SLIDING || touching()) setTimeout(() => afterSwipe(fn), 350); else fn(); };
(() => {
  let s = null, at = 0;
  touching = () => !!s && Date.now() - at < 3000; // конец касания мог не прийти — ждём не дольше трёх секунд
  document.addEventListener('touchstart', (e) => {
    if (s) pgClear(s.panes); // добавился второй палец — убрать соседей, иначе лента осталась бы сдвинутой
    s = null;
    if (SLIDING || SHEETS.length || e.touches.length !== 1 || !e.target.closest) return;
    const z = zonesOf(TAB).find((x) => e.target.closest(x.area));
    if (!z) return;
    const t = e.touches[0], cur = z.cur();
    at = Date.now();
    s = { x: t.clientX, y: t.clientY, dx: 0, mode: 0, z, pts: [[Date.now(), t.clientX]] };
    // соседей ставим сразу при касании: пока палец сдвинется, они уже готовы — лента не дёргается в начале
    s.to = { 1: z.step(cur, 1), '-1': z.step(cur, -1) };
    s.panes = REDUCED() ? [] : pgBuild(z, s.to);
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!s) return;
    at = Date.now();
    const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (!s.mode) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        s.mode = 1;
        s.x0 = dx; // без рывка: лента начинает с того места, где палец сейчас
      } else if (Math.abs(dy) > 10) { pgClear(s.panes); s = null; return; }
      else return;
    }
    e.preventDefault();
    s.dx = dx - s.x0;
    s.pts.push([Date.now(), t.clientX]);
    if (s.pts.length > 6) s.pts.shift();
    pgMove(s.panes, s.dx);
  }, { passive: false });
  const end = (e) => {
    const g = s;
    s = null;
    if (!g) return;
    if (g.mode !== 1) { pgClear(g.panes); return; }
    SWIPED = Date.now();
    const p0 = g.pts[0], p1 = g.pts[g.pts.length - 1], dt = Math.max(p1[0] - p0[0], 1);
    const v = Date.now() - p1[0] > 90 ? 0 : (p1[1] - p0[1]) / dt; // палец остановился перед тем, как отпустить, — скорости нет
    const W = g.panes.length ? g.panes[0].w : window.innerWidth;
    let dir = 0;
    if (e.type === 'touchend') {
      if (Math.abs(v) > 0.35 && Math.abs(g.dx) > 16) dir = v < 0 ? 1 : -1;
      else if (Math.abs(g.dx) > W * 0.33) dir = g.dx < 0 ? 1 : -1;
    }
    if (dir && (dir === 1 ? g.dx > 0 : g.dx < 0)) dir = 0; // палец повернул назад — остаёмся
    pgFinish(g.z, g.panes, dir, dir ? g.to[dir] : null, g.dx, v);
  };
  document.addEventListener('touchend', end);
  document.addEventListener('touchcancel', end);
})();

// ---------- окна снизу ----------
const SHEETS = [];
function openSheet(opts) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = '<div class="sheet-bg" data-a="sheet-close"></div><div class="sheet' + (opts.full ? ' full' : '') + '" role="dialog" aria-modal="true">'
    + '<div class="sheet-h"><h2></h2><button type="button" class="sheet-x" data-a="sheet-close" aria-label="Закрыть">' + icon('close') + '</button></div>'
    + '<div class="sheet-b"></div></div>';
  $('#sheets').appendChild(wrap);
  const sh = { el: wrap, opts, form: opts.form || null };
  SHEETS.push(sh);
  sheetRender();
  document.documentElement.classList.add('lock');
  wrap.offsetWidth; // чтобы переход начался с закрытого положения
  wrap.classList.add('on');
  bindDrag(sh);
  return sh;
}
function sheetRender() {
  const sh = SHEETS[SHEETS.length - 1];
  if (!sh) return;
  const o = sh.opts, body = $('.sheet-b', sh.el), y = body.scrollTop;
  $('h2', sh.el).textContent = typeof o.title === 'function' ? o.title(sh.form) : o.title;
  const html = o.body(sh.form);
  if (html === null) { closeSheet(); return; } // то, что показывало окно, удалено
  body.innerHTML = html;
  let foot = $('.sheet-f', sh.el);
  const fh = o.foot ? o.foot(sh.form) : '';
  if (fh) {
    if (!foot) { foot = document.createElement('div'); foot.className = 'sheet-f'; $('.sheet', sh.el).appendChild(foot); }
    foot.innerHTML = fh;
  } else if (foot) foot.remove();
  body.scrollTop = y;
}
function closeSheet(all) {
  const sh = SHEETS.pop();
  if (!sh) return;
  if (document.activeElement && sh.el.contains(document.activeElement)) document.activeElement.blur();
  sh.el.classList.remove('on');
  sh.el.style.pointerEvents = 'none';
  setTimeout(() => sh.el.remove(), REDUCED() ? 0 : 340);
  if (sh.opts.onClose) sh.opts.onClose();
  if (!SHEETS.length) {
    document.documentElement.classList.remove('lock');
    if (newDay) setTimeout(openToday, 60); // и человек вернулся в новые сутки
    else if (started() && DRAWN && DRAWN !== todayStr()) render(); // пока окно было открыто, наступил новый день
    setTimeout(() => updTick(true), REDUCED() ? 50 : 400); // ждала новая версия — включится, когда окно уехало
  }
  if (all && SHEETS.length) closeSheet(true);
}
ACT['sheet-close'] = () => closeSheet();
// Окно смахивается вниз — за заголовок или за любое место, если его содержимое прокручено до верха.
// Фон темнеет и светлеет вместе с пальцем; быстрый взмах вниз закрывает и с небольшим ходом.
function bindDrag(sh) {
  const sheet = $('.sheet', sh.el), bg = $('.sheet-bg', sh.el);
  let g = null;
  sheet.addEventListener('touchstart', (e) => {
    g = null;
    if (e.touches.length !== 1 || window.innerWidth >= 700) return;
    const t = e.target, body = $('.sheet-b', sh.el), inHead = !!t.closest('.sheet-h');
    if (!inHead && (t.closest('input, textarea, select, .hscroll') || (body && body.scrollTop > 0))) return;
    g = { y0: e.touches[0].clientY, x0: e.touches[0].clientX, dy: 0, on: false, pts: [[Date.now(), e.touches[0].clientY]], head: inHead };
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (!g) return;
    const y = e.touches[0].clientY, dy = y - g.y0, dx = e.touches[0].clientX - g.x0;
    if (!g.on) {
      if (dy > 8 && dy > Math.abs(dx) * 1.2 && (g.head || $('.sheet-b', sh.el).scrollTop <= 0)) { g.on = true; g.base = dy; sh.el.classList.add('drag'); }
      else if (Math.abs(dx) > 10 || dy < -6) { g = null; return; }
      else return;
    }
    e.preventDefault();
    g.dy = Math.max(0, dy - g.base);
    g.pts.push([Date.now(), y]); if (g.pts.length > 6) g.pts.shift();
    sheet.style.transform = 'translate3d(0,' + g.dy + 'px,0)';
    bg.style.opacity = String(Math.max(0, 1 - g.dy / (sheet.offsetHeight || 600)));
  }, { passive: false });
  const end = () => {
    const d = g;
    g = null;
    if (!d || !d.on) return;
    const p0 = d.pts[0], p1 = d.pts[d.pts.length - 1];
    const v = Date.now() - p1[0] > 90 ? 0 : (p1[1] - p0[1]) / Math.max(p1[0] - p0[0], 1);
    sh.el.classList.remove('drag');
    sheet.style.transform = ''; bg.style.opacity = '';
    if ((d.dy > 110 || (v > 0.45 && d.dy > 24)) && SHEETS[SHEETS.length - 1] === sh) closeSheet();
  };
  sheet.addEventListener('touchend', end);
  sheet.addEventListener('touchcancel', end);
}
// Вопрос с двумя кнопками → true / false.
function ask(o) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (done) return; done = true; resolve(v); };
    ACT['ask-yes'] = () => { fin(true); closeSheet(); };
    ACT['ask-no'] = () => { closeSheet(); };
    openSheet({
      title: o.title,
      body: () => '<p class="lead">' + esc(o.text) + '</p>',
      foot: () => '<button type="button" class="btn wide ' + (o.danger ? 'danger' : 'pri') + '" data-a="ask-yes">' + esc(o.ok) + '</button><button type="button" class="btn wide ghost" data-a="ask-no">' + esc(o.no || 'Отмена') + '</button>',
      onClose: () => fin(false),
    });
  });
}

// ---------- сообщение внизу ----------
let toastTm = 0;
function toast(text, o) {
  const el = $('#toast');
  el.innerHTML = '<span>' + esc(text) + '</span>';
  el.classList.add('on');
  clearTimeout(toastTm);
  toastTm = setTimeout(() => el.classList.remove('on'), (o && o.ms) || 3200);
}

// ---------- нажатия и поля ----------
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled || Date.now() - SWIPED < 350) return; // после свайпа касание не считается
  const fn = ACT[el.dataset.a];
  if (fn) fn(el, e);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && SHEETS.length) closeSheet();
  if (e.key === 'Enter' && e.target.matches && e.target.matches('input[data-enter]')) { e.preventDefault(); e.target.blur(); const fn = ACT[e.target.dataset.enter]; if (fn) fn(e.target, e); }
});
function onField(e) {
  const t = e.target, f = t.dataset && t.dataset.f, sh = SHEETS[SHEETS.length - 1];
  if (!f) return;
  const form = sh && sh.form ? sh.form : INTRO;
  let v = t.type === 'checkbox' ? t.checked : t.value;
  if (t.dataset.i !== undefined) { form[f] = form[f].slice(); form[f][+t.dataset.i] = v; } else form[f] = v;
  if (t.dataset.touch) form[t.dataset.touch] = true;
  if (t.type === 'color') { colorLive(t, form); return; }
  if (f === 'n') { everyLive(t, form); return; }
  if (t.parentNode.classList.contains('dt')) { // свой текст поверх поля даты или времени
    const lab = dtLabel(t.type, v);
    t.parentNode.classList.toggle('empty', !lab);
    t.previousSibling.textContent = lab || t.dataset.ph;
    if (t.dataset.re !== undefined) t.dataset.dirty = '1'; // перерисовать, когда выбор закончен: иначе закрылось бы колесо выбора
    return;
  }
  if (t.dataset.re !== undefined && e.type === 'change' && sh) sheetRender();
}
document.addEventListener('focusout', (e) => {
  const t = e.target, sh = SHEETS[SHEETS.length - 1];
  if (!t.dataset || !t.dataset.dirty || !sh) return;
  setTimeout(() => { if (SHEETS[SHEETS.length - 1] === sh && !document.querySelector('.dt input:focus')) sheetRender(); }, 300);
});
// на компьютере поле даты открывается только по значку — открыть по нажатию в любом месте
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.matches && t.matches('.dt input') && t.showPicker && !matchMedia('(pointer: coarse)').matches) { try { t.showPicker(); } catch (err) { /* не страшно */ } }
});
document.addEventListener('input', onField);
document.addEventListener('change', onField);
const INTRO = { name: '' };

// ---------- кусочки форм ----------
const fInput = (f, val, ph, more) => '<input type="text" data-f="' + f + '" value="' + esc(val) + '" placeholder="' + esc(ph || '') + '" autocomplete="off" autocapitalize="sentences" ' + (more || '') + '>';
// Дата и время: текст рисуем сами («19 декабря», «21:00» — одинаково на любом телефоне, пустое поле не пустое),
// а настоящее поле лежит сверху невидимым — касание открывает родной выбор даты или времени.
const dtLabel = (type, v) => (type === 'time' ? (Core.isTime(v) ? v : '') : Core.isDate(v) ? (v === todayStr() ? 'Сегодня' : Core.dateText(v, todayStr())) : '');
const fDT = (type, f, val, more, ph) => {
  const lab = dtLabel(type, val);
  ph = ph || (type === 'time' ? 'Не указано' : 'Выбрать');
  return '<span class="dt' + (lab ? '' : ' empty') + '"><span class="dt-v">' + (lab || ph) + '</span><input type="' + type + '" data-f="' + f + '" data-ph="' + ph + '" value="' + esc(val) + '" ' + (more || '') + '></span>';
};
const fDate = (f, val, more, ph) => fDT('date', f, val, more, ph);
const fTime = (f, val, more, ph) => fDT('time', f, val, more, ph);
const fSwitch = (f, on, more) => '<span class="sw"><input type="checkbox" data-f="' + f + '"' + (on ? ' checked' : '') + ' ' + (more || '') + '><i></i></span>';
const fSeg = (f, val, list) => '<div class="seg" role="tablist">' + list.map(([v, t]) => '<button type="button" data-a="seg" data-f="' + f + '" data-v="' + v + '" class="' + (v === val ? 'on' : '') + '">' + t + '</button>').join('') + '</div>';
ACT.seg = (el) => { const sh = SHEETS[SHEETS.length - 1]; if (sh && sh.form) { sh.form[el.dataset.f] = el.dataset.v; sheetRender(); } };
// несколько вариантов сразу (за сколько дней напоминать)
const REM_DAYS = [[0, 'В тот же день'], [1, 'За день'], [3, 'За 3 дня'], [7, 'За неделю'], [14, 'За 2 недели']];
const fRemDays = (f, val) => '<div class="picks">' + REM_DAYS.map(([d, t]) => '<button type="button" class="pick' + (val.includes(d) ? ' on' : '') + '" data-a="pickday" data-f="' + f + '" data-v="' + d + '">' + t + '</button>').join('') + '</div>';
ACT.pickday = (el) => {
  const form = SHEETS[SHEETS.length - 1].form, d = +el.dataset.v, f = el.dataset.f;
  const has = form[f].includes(d);
  if (has && form[f].length === 1) return; // хотя бы один день должен остаться
  form[f] = has ? form[f].filter((x) => x !== d) : form[f].concat(d).sort((a, b) => a - b);
  sheetRender();
};

// Занято ли приложение (для самообновления): открыто окно или идёт ввод.
window.appBusy = () => SHEETS.length > 0 || (!started() && !!INTRO.name);
