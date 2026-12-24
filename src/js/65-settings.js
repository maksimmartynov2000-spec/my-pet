// Экран «Настройки»: питомец, категории, напоминания на этом телефоне, журнал на двоих, копия данных. И знакомство при первом запуске.
const VERSION = (document.querySelector('meta[name="app-version"]') || {}).content || '1';
const setRow = (o) => '<button type="button" class="row" data-a="' + o.a + '"' + (o.id ? ' data-id="' + o.id + '"' : '') + '><span class="set-ic" style="--c:' + (o.c || COLOR.blue) + '">' + icon(o.ic) + '</span>'
  + '<span class="row-t"><b>' + o.title + '</b>' + (o.sub ? '<span>' + o.sub + '</span>' : '') + '</span>' + (o.right || icon('chevR', 'chev')) + '</button>';

SCREENS.set = () => {
  const today = todayStr(), cats = Core.cats(DOC), pet = (DOC.pet.name || '').trim();
  const age = Core.ageText(DOC.pet.birth, today);
  let h = '<header class="top"><div><h1>Настройки</h1></div></header>';
  h += '<button type="button" class="pet-card" data-a="pet">' + petAva() + '<span class="row-t"><b>' + (pet ? esc(pet) : 'Питомец') + '</b><span>' + (age || 'Кличка, день рождения, особенности') + '</span></span>' + icon('chevR', 'chev') + '</button>';

  h += '<section><div class="sec-h"><h2>Категории</h2></div><div class="rows">'
    + cats.map((c) => '<button type="button" class="row" data-a="cat-edit" data-id="' + c.id + '">' + badgeHtml(c, 'sm') + '<span class="row-t"><b>' + esc(c.name) + '</b><span>' + cap(Core.schText(c, today)) + (c.rem && c.rem.on && c.sch.t !== 'none' ? '' : c.sch.t !== 'none' ? ' · без напоминания' : '') + '</span></span>' + icon('chevR', 'chev') + '</button>').join('')
    + '<button type="button" class="row" data-a="cat-new"><span class="badge sm ghost" style="--c:' + COLOR.blue + '">' + icon('plus') + '</span><span class="row-t"><b style="color:var(--blue)">Добавить категорию</b></span></button></div></section>';

  const on = Push.on();
  const denied = Push.supported() && Notification.permission === 'denied';
  const pushSub = on ? 'Включены' : IS_IOS && !IS_STANDALONE() ? 'Сначала добавьте приложение на экран «Домой»' : denied ? 'Запрещены в настройках телефона' : !Push.supported() ? 'Этот браузер их не поддерживает' : 'Выключены';
  h += '<section><div class="sec-h"><h2>Напоминания</h2></div><div class="rows set">'
    + setRow({ a: 'push-toggle', ic: 'bell', c: COLOR.pink, title: 'На этом телефоне', sub: pushSub, right: '<span class="sw"><input type="checkbox" tabindex="-1" style="pointer-events:none"' + (on ? ' checked' : '') + ' aria-label="Напоминания"><i></i></span>' })
    + (on ? setRow({ a: 'push-test', ic: 'sparkle', c: COLOR.lilac, title: 'Прислать пробное', sub: 'Проверить, что уведомления доходят' }) : '')
    + (DOC.set.tz && deviceTz() && DOC.set.tz !== deviceTz() ? setRow({ a: 'tz-fix', ic: 'clock', c: COLOR.peach, title: 'Вы в другом часовом поясе', sub: 'Перевести напоминания на время этого телефона' }) : '')
    + '</div><p class="fhint" style="margin-top:10px">Когда и за сколько дней напоминать — настраивается в каждой категории. Включаются напоминания на каждом телефоне отдельно.</p></section>';

  // журнал на двоих и копии нужны редко — тихой строкой внизу, в окне «Ещё» (решение от 20.12.2026)
  h += '<button type="button" class="more-link" data-a="set-more">Журнал на двоих и копия данных' + icon('chevR') + '</button>';
  h += '<p class="foot">Buskoved · версия ' + esc(VERSION) + '</p>';
  return h;
};

// ---------- напоминания ----------
function pushResult(r) {
  if (r === 'ok') { toast('Напоминания включены'); refresh(); return; }
  if (r === 'home') { sheetPushHelp(); return; }
  if (r === 'denied') { toast('Уведомления запрещены. Разрешите их в настройках телефона: Уведомления → Buskoved', { ms: 6000 }); refresh(); return; }
  if (r === 'nosupport') { toast('Этот браузер не умеет присылать уведомления'); return; }
  toast('Не получилось связаться с сервером. Проверьте интернет и попробуйте ещё раз', { ms: 5000 });
}
let pushBusy = false;
ACT['push-on'] = async () => {
  if (pushBusy) return;
  pushBusy = true;
  const r = await Push.enable();
  pushBusy = false;
  pushResult(r);
};
ACT['push-toggle'] = async () => {
  if (pushBusy) return;
  if (Push.on()) { await Push.disable(); toast('Напоминания на этом телефоне выключены'); refresh(); return; }
  ACT['push-on']();
};
ACT['push-test'] = async () => {
  toast('Отправляю…');
  toast((await Push.test()) ? 'Отправлено. Уведомление придёт через несколько секунд' : 'Не получилось отправить. Проверьте интернет', { ms: 4500 });
};
ACT['tz-fix'] = () => { setTz(deviceTz()); toast('Напоминания теперь по времени этого телефона'); };
function sheetPushHelp() {
  openSheet({
    title: 'Напоминания на iPhone',
    body: () => '<p class="lead">Уведомления приходят только приложению с экрана «Домой». Это делается один раз:</p><div class="steps">'
      + '<div class="step"><i>1</i><p>Откройте эту страницу в Safari и нажмите «Поделиться»</p>' + icon('shareIos') + '</div>'
      + '<div class="step"><i>2</i><p>Выберите «На экран „Домой“»</p>' + icon('addHome') + '</div>'
      + '<div class="step"><i>3</i><p>Откройте Buskoved с экрана «Домой» и включите напоминания в «Настройках»</p>' + icon('bell') + '</div></div>',
    foot: () => '<button type="button" class="btn pri wide" data-a="sheet-close">Понятно</button>',
  });
}
ACT['push-help'] = sheetPushHelp;

// ---------- «Ещё»: журнал на двоих и копия данных ----------
ACT['set-more'] = () => {
  openSheet({
    title: 'Ещё', live: true,
    body: () => {
      const fam = famCode();
      return '<div class="rows set">'
        + setRow({ a: 'share', ic: 'users', c: COLOR.mint, title: 'Журнал на двоих', sub: fam ? (Sync.ok === false ? 'Нет связи — изменения отправятся позже' : 'Подключён') : 'Вести записи с двух телефонов' })
        + '</div><div class="rows set" style="margin-top:14px">'
        + setRow({ a: 'export', ic: 'download', c: COLOR.snow, title: 'Сохранить копию', sub: 'Все записи одним файлом' })
        + setRow({ a: 'import', ic: 'upload', c: COLOR.snow, title: 'Восстановить из копии', sub: 'Записи из файла добавятся к текущим' })
        + '</div>';
    },
  });
};

// ---------- журнал на двоих ----------
ACT.share = () => {
  openSheet({
    title: 'Журнал на двоих', live: true,
    form: { code: '', join: false, busy: false },
    body: (f) => {
      const fam = famCode();
      if (fam) {
        return '<p class="lead">Всё, что отметит один, сразу увидит другой. Чтобы подключить второй телефон, откройте на нём Buskoved и введите этот код.</p>'
          + '<div class="code-box"><b>' + codeView(fam) + '</b><span>' + (Sync.ok === false ? 'Нет связи — изменения отправятся позже' : 'Код знаете только вы — не публикуйте его') + '</span></div>'
          + '<div class="btn-row"><button type="button" class="btn" data-a="code-copy">' + icon('copy') + 'Скопировать</button>' + (navigator.share ? '<button type="button" class="btn" data-a="code-send">' + icon('shareIos') + 'Отправить</button>' : '') + '</div>'
          + '<button type="button" class="btn wide ghost" style="margin-top:14px;color:var(--muted)" data-a="fam-leave">Отключить этот телефон</button>';
      }
      if (f.join) {
        return '<p class="lead">Введите код с первого телефона: «Настройки» → «Журнал на двоих и копия данных».</p>'
          + '<input class="inp big code-inp" type="text" data-f="code" value="' + esc(f.code) + '" placeholder="XXXX-XXXX-XXXX" maxlength="20" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" data-enter="fam-join">'
          + '<button type="button" class="btn pri wide" style="margin-top:12px" data-a="fam-join"' + (f.busy ? ' disabled' : '') + '>' + (f.busy ? 'Подключаю…' : 'Подключиться') + '</button>';
      }
      return '<p class="lead">Ведите записи вдвоём: всё, что отметит один, сразу увидит другой. Журнал хранится на вашем сервере и открывается только по коду.</p>'
        + '<button type="button" class="btn pri wide" data-a="fam-new"' + (f.busy ? ' disabled' : '') + '>' + (f.busy ? 'Создаю…' : 'Получить код для второго телефона') + '</button>'
        + '<button type="button" class="btn wide" style="margin-top:8px" data-a="fam-have">У меня есть код</button>';
    },
  });
};
ACT['fam-have'] = () => { topForm().join = true; sheetRender(); const i = $('.sheet-wrap:last-child .code-inp'); if (i) i.focus(); };
ACT['fam-new'] = async () => {
  const f = topForm();
  f.busy = true; sheetRender();
  const ok = await Sync.create();
  f.busy = false;
  if (!ok) toast('Не получилось связаться с сервером. Проверьте интернет и попробуйте ещё раз', { ms: 5000 });
  refresh();
};
async function joinByCode(raw, f) {
  const code = codeNorm(raw);
  if (code.length !== 12) { toast('В коде 12 знаков — проверьте, всё ли введено'); return false; }
  f.busy = true;
  const hasOwn = Core.cats(DOC).length || Core.alive(DOC.recs).length || Core.alive(DOC.visits).length;
  const r = await Sync.join(code, !hasOwn);
  f.busy = false;
  if (r === 'none') { toast('Такого кода нет. Проверьте его на первом телефоне'); return false; }
  if (r !== 'ok') { toast('Не получилось связаться с сервером. Проверьте интернет и попробуйте ещё раз', { ms: 5000 }); return false; }
  return true;
}
ACT['fam-join'] = async () => {
  const f = topForm();
  if (f.busy) return;
  const p = joinByCode(f.code, f);
  sheetRender();
  const ok = await p;
  if (ok) { closeSheet(true); go('today'); toast('Готово — журнал общий'); } else if (SHEETS.length) sheetRender();
};
ACT['code-copy'] = async () => {
  const code = codeView(famCode());
  try { await navigator.clipboard.writeText(code); toast('Код скопирован'); } catch (e) { toast('Код: ' + code, { ms: 8000 }); }
};
ACT['code-send'] = () => { navigator.share({ text: 'Код для Buskoved: ' + codeView(famCode()) }).catch(() => {}); };
ACT['fam-leave'] = async () => {
  if (!(await ask({ title: 'Отключить этот телефон?', text: 'Записи останутся на телефоне, но перестанут обмениваться с другим. Напоминания здесь выключатся. Подключиться снова можно по тому же коду.', ok: 'Отключить', danger: true }))) return;
  if (Push.on()) await Push.disable();
  store.del('fam'); store.del('seq'); store.del('pushed'); store.del('pushedKey'); store.set('dirty', false);
  Sync.ok = null;
  refresh();
  toast('Телефон отключён от общего журнала');
};

// ---------- копия данных ----------
ACT.export = () => exportFile();
ACT.import = () => {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.style.display = 'none';
  document.body.appendChild(inp); // на iPhone поле вне страницы может не сообщить о выборе файла
  inp.addEventListener('cancel', () => inp.remove());
  inp.addEventListener('change', async () => {
    inp.remove();
    const file = inp.files && inp.files[0];
    if (!file) return;
    const doc = parseBackup(await file.text());
    if (!doc) { toast('Это не копия Buskoved'); return; }
    const n = Core.alive(doc.recs).length, c = Core.cats(doc).length, v = Core.alive(doc.visits).length;
    const ok = await ask({ title: 'Восстановить из копии?', text: 'В файле: категорий — ' + c + ', записей — ' + n + (v ? ', визитов — ' + v : '') + '. Они добавятся к тому, что есть сейчас, удалённые вернутся; ничего не удалится.', ok: 'Восстановить' });
    if (ok) { closeSheet(true); importDoc(doc); toast('Готово — записи из копии добавлены'); }
  });
  inp.click();
};

// ---------- знакомство ----------
SCREENS.intro = () => '<div class="intro fade-in"><div class="art"><img src="icon-512.png" alt=""></div><h1>Buskoved</h1>'
  + '<p class="lead">Прививки, таблетки, мытьё и любой уход — в одном календаре. Ничего не забудется.</p>'
  + '<div class="stack"><input class="inp big" type="text" data-f="name" value="' + esc(INTRO.name) + '" placeholder="Как зовут питомца?" maxlength="40" autocomplete="off" autocapitalize="words" data-enter="intro-go">'
  + '<button type="button" class="btn pri wide" data-a="intro-go">Начать</button>'
  + '<button type="button" class="btn wide ghost" data-a="intro-code">У меня есть код</button></div></div>';
ACT['intro-go'] = () => {
  store.set('started', true);
  setPet({ name: INTRO.name.trim() });
  INTRO.name = '';
  go('today');
};
ACT['intro-code'] = () => {
  openSheet({
    title: 'Подключиться к журналу',
    form: { code: '', busy: false },
    body: (f) => '<p class="lead">Введите код с первого телефона: «Настройки» → «Журнал на двоих и копия данных».</p>'
      + '<input class="inp big code-inp" type="text" data-f="code" value="' + esc(f.code) + '" placeholder="XXXX-XXXX-XXXX" maxlength="20" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" data-enter="fam-join">'
      + '<button type="button" class="btn pri wide" style="margin-top:12px" data-a="fam-join"' + (f.busy ? ' disabled' : '') + '>' + (f.busy ? 'Подключаю…' : 'Подключиться') + '</button>',
  });
  const i = $('.sheet-wrap:last-child .code-inp'); if (i) i.focus();
};
