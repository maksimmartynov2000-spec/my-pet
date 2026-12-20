// Каркас интерфейса: вкладки, окна снизу, сообщения, нажатия (data-a) и поля форм (data-f).
let TAB = store.get('tab', 'today');
const VIEW = { month: '', tday: '', hist: 'all', histMax: 60 }; // tday — день, открытый в «Сегодня» ('' — сегодня)
const SCREENS = {};  // имя вкладки → функция, которая возвращает разметку экрана
const ACT = {};      // имя действия (data-a) → обработчик
const TABS = [['today', 'Сегодня', 'paw'], ['cal', 'Календарь', 'calendar'], null, ['hist', 'История', 'list'], ['set', 'Настройки', 'gear']];
const VISIT_CAT = { icon: 'steth', color: 'snow', name: 'Визит к ветеринару' }; // визиты остались только в «Истории» (решение от 20.12.2026)

const badgeHtml = (cat, cls) => '<span class="badge' + (cls ? ' ' + cls : '') + '" style="--c:' + colorOf(cat) + '">' + icon(cat.icon) + '</span>';
const subOf = (x) => [x.what, x.dose].filter(Boolean).map(esc).join(' · ');
const days = (n) => n + ' ' + Core.plural(n, ['день', 'дня', 'дней']);

function render() {
  const app = $('#app'), tabs = $('#tabs');
  if (!started()) {
    tabs.hidden = true;
    app.className = '';
    app.innerHTML = SCREENS.intro();
    return;
  }
  if (!SCREENS[TAB]) TAB = 'today';
  app.className = '';
  app.innerHTML = SCREENS[TAB]();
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
  render();
  window.scrollTo(0, 0);
}
ACT.tab = (el) => {
  const id = el.dataset.id;
  if (id === 'today' && TAB === 'today' && VIEW.tday && VIEW.tday !== todayStr()) { ACT['t-today'](); return; }
  if (id === 'today') VIEW.tday = '';
  if (id === TAB) { window.scrollTo({ top: 0, behavior: REDUCED() ? 'auto' : 'smooth' }); return; }
  if (id === 'cal') VIEW.month = (VIEW.tday || todayStr()).slice(0, 7);
  go(id);
};

// ---------- листание пальцем: дни и недели в «Сегодня», месяцы в «Календаре» ----------
// SWIPES[вкладка] = [зона, …] — первая, в которую попал палец:
//   {area: где можно начать, drag: что едет за пальцем, move(dir): что уезжает при смене (по умолчанию drag),
//    go(dir): перейти (+1 — дальше, −1 — назад), top: после смены — наверх}.
// Последняя зона — главная: её берут кнопки (стрелки, «Сегодня»).
// Экран перерисовывается целиком, поэтому новый кусок въезжает уже новым элементом.
const SWIPES = {};
let SLIDING = false, SWIPED = 0;
const zonesOf = (tab) => [].concat(SWIPES[tab] || []);
const moveSel = (z, dir) => (typeof z.move === 'function' ? z.move(dir) : z.move) || z.drag;
const dragX = (el) => { const m = /translateX\((-?[\d.]+)px\)/.exec(el.style.transform || ''); return m ? +m[1] : 0; };
function slide(dir, go, sel) {
  const zs = zonesOf(TAB), z = zs[zs.length - 1];
  if (!z) { if (go) go(dir); render(); return; }
  const want = sel || moveSel(z, dir), els = [...document.querySelectorAll(want)];
  const apply = () => { if (go) go(dir); else z.go(dir); render(); if (window.scrollY > 0 && z.top) window.scrollTo(0, 0); };
  const done = () => { SLIDING = false; };
  if (!els.length || REDUCED() || !els[0].animate) { els.forEach((el) => { el.style.transform = ''; el.style.opacity = ''; }); apply(); return; }
  SLIDING = true;
  const w = els[0].offsetWidth || window.innerWidth;
  let left = els.length;
  els.forEach((el) => {
    const x0 = dragX(el);
    el.style.transform = ''; el.style.opacity = '';
    const out = el.animate([{ transform: 'translateX(' + x0 + 'px)', opacity: 1 - Math.min(Math.abs(x0) / w, 1) * 0.4 },
      { transform: 'translateX(' + (-dir * w * 0.55) + 'px)', opacity: 0 }], { duration: 170, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' });
    out.onfinish = out.oncancel = () => {
      if (--left) return;
      apply();
      const els2 = [...document.querySelectorAll(want)];
      if (!els2.length) { done(); return; }
      let n = els2.length;
      els2.forEach((el2) => {
        const a = el2.animate([{ transform: 'translateX(' + (dir * w * 0.4) + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2, .8, .25, 1)' });
        a.onfinish = a.oncancel = () => { if (!--n) done(); };
      });
    };
  });
}
(() => {
  let s = null;
  document.addEventListener('touchstart', (e) => {
    s = null;
    if (SLIDING || SHEETS.length || e.touches.length !== 1 || !e.target.closest) return;
    const z = zonesOf(TAB).find((x) => e.target.closest(x.area));
    if (!z) return;
    const els = [...document.querySelectorAll(z.drag)];
    if (!els.length) return;
    const t = e.touches[0];
    s = { x: t.clientX, y: t.clientY, t: Date.now(), dx: 0, mode: 0, z, els };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!s) return;
    const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (!s.mode) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) s.mode = 1;
      else if (Math.abs(dy) > 10) { s = null; return; }
      else return;
    }
    e.preventDefault();
    s.dx = dx;
    const w = s.els[0].offsetWidth || window.innerWidth;
    s.els.forEach((el) => { el.style.transform = 'translateX(' + dx + 'px)'; el.style.opacity = String(1 - Math.min(Math.abs(dx) / w, 1) * 0.4); });
  }, { passive: false });
  const end = (e) => {
    if (!s || s.mode !== 1) { s = null; return; }
    const { els, dx, z } = s, fast = Math.abs(dx) > 30 && Date.now() - s.t < 260, w = window.innerWidth;
    s = null;
    SWIPED = Date.now();
    if (e.type === 'touchend' && (Math.abs(dx) > w * 0.22 || fast)) {
      const dir = dx < 0 ? 1 : -1;
      slide(dir, () => z.go(dir), moveSel(z, dir));
      return;
    }
    els.forEach((el) => {
      if (el.animate && !REDUCED()) el.animate([{ transform: 'translateX(' + dx + 'px)', opacity: el.style.opacity }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2, .8, .25, 1)' });
      el.style.transform = ''; el.style.opacity = '';
    });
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
  if (!SHEETS.length) document.documentElement.classList.remove('lock');
  if (all && SHEETS.length) closeSheet(true);
}
ACT['sheet-close'] = () => closeSheet();
// Окно можно смахнуть вниз за заголовок.
function bindDrag(sh) {
  const head = $('.sheet-h', sh.el), sheet = $('.sheet', sh.el);
  let y0 = null, dy = 0;
  head.addEventListener('touchstart', (e) => { if (e.touches.length === 1 && !e.target.closest('button')) { y0 = e.touches[0].clientY; dy = 0; } }, { passive: true });
  head.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    sh.el.classList.add('drag');
    sheet.style.transform = 'translateY(' + dy + 'px)';
  }, { passive: true });
  const end = () => {
    if (y0 === null) return;
    y0 = null;
    sh.el.classList.remove('drag');
    sheet.style.transform = '';
    if (dy > 90 && SHEETS[SHEETS.length - 1] === sh) closeSheet();
  };
  head.addEventListener('touchend', end);
  head.addEventListener('touchcancel', end);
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
  el.innerHTML = '<span>' + esc(text) + '</span>' + (o && o.undo ? '<button type="button" data-a="undo">Отменить</button>' : '');
  el.classList.add('on');
  clearTimeout(toastTm);
  toastTm = setTimeout(() => el.classList.remove('on'), o && o.undo ? 6000 : (o && o.ms) || 3200);
}
ACT.undo = () => { $('#toast').classList.remove('on'); undoLast(); };

// ---------- нажатия и поля ----------
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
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
