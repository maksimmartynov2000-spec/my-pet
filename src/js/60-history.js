// Экран «История»: всё сделанное списком по месяцам, с отбором по категории.
SCREENS.hist = () => {
  const today = todayStr(), cats = Core.cats(DOC);
  const visits = Core.alive(DOC.visits); // визиты больше не заводятся, прежние — здесь, и прошедшие, и будущие
  if (VIEW.hist !== 'all' && VIEW.hist !== 'visits' && !(DOC.cats[VIEW.hist] && !DOC.cats[VIEW.hist].d)) VIEW.hist = 'all';
  if (VIEW.hist === 'visits' && !visits.length) VIEW.hist = 'all'; // удалили последний визит
  let h = '<header class="top"><div><h1>История</h1></div></header>';
  const chip = (id, name, on) => '<button type="button" class="chip txt' + (on ? ' on' : '') + '" data-a="hist-f" data-id="' + id + '"><span>' + esc(name) + '</span></button>';
  if (cats.length) {
    h += '<div class="hscroll">' + chip('all', 'Все', VIEW.hist === 'all') + cats.map((c) => chip(c.id, c.name, VIEW.hist === c.id)).join('') + (visits.length ? chip('visits', 'Визиты', VIEW.hist === 'visits') : '') + '</div>';
  }
  // по дням: записи, приёмы курса одной строкой, визиты
  const byDay = {};
  const at = (d) => byDay[d] || (byDay[d] = { recs: [], doses: {}, visits: [] });
  if (VIEW.hist !== 'visits') {
    for (const r of Core.alive(DOC.recs)) {
      const c = DOC.cats[r.cat];
      if (!c || c.d || (VIEW.hist !== 'all' && VIEW.hist !== r.cat)) continue;
      if (r.slot) (at(r.date).doses[r.cat] || (at(r.date).doses[r.cat] = [])).push(r); else at(r.date).recs.push(r);
    }
  }
  if (VIEW.hist === 'all' || VIEW.hist === 'visits') for (const v of visits) at(v.date).visits.push(v);
  const dates = Object.keys(byDay).sort().reverse();
  if (!dates.length) {
    return h + '<div class="empty"><div class="art">' + icon('list') + '</div><h3>Пока пусто</h3><p style="margin:0">Здесь появится всё, что вы отметите: когда, что и сколько.</p></div>';
  }
  let month = '', shown = 0;
  for (const d of dates) {
    if (shown >= VIEW.histMax) { h += '<button type="button" class="btn wide" style="margin-top:8px" data-a="hist-more">Показать ещё</button>'; break; }
    const ym = d.slice(0, 7), x = byDay[d];
    if (ym !== month) { month = ym; h += '<div class="mon">' + Core.MONTHS[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4) + '</div>'; }
    let rows = x.visits.map((v) => '<button type="button" class="row" data-a="visit" data-id="' + v.id + '">' + badgeHtml(VISIT_CAT, 'sm') + '<span class="row-t"><b>Визит к ветеринару</b>'
      + ([v.clinic, v.reason].filter(Boolean).length ? '<span>' + [v.clinic, v.reason].filter(Boolean).map(esc).join(' · ') + '</span>' : '') + (v.notes ? '<span class="note-t">' + esc(v.notes) + '</span>' : '') + '</span>' + (v.time ? '<span class="row-r"><b>' + v.time + '</b></span>' : '') + '</button>').join('');
    x.recs.sort((a, b) => ((a.time || '99') < (b.time || '99') ? -1 : 1));
    rows += x.recs.map((r) => recRow(r, DOC.cats[r.cat])).join('');
    for (const [cid, all] of Object.entries(x.doses)) {
      const c = DOC.cats[cid], list = oneDose(all);
      list.sort((a, b) => (a.slot < b.slot ? -1 : 1));
      rows += '<button type="button" class="row" data-a="cat" data-id="' + cid + '">' + badgeHtml(c, 'sm') + '<span class="row-t"><b>' + esc(c.name) + '</b><span>' + list.length + ' ' + Core.plural(list.length, ['приём', 'приёма', 'приёмов']) + ': ' + list.map((r) => r.slot.slice(11)).join(', ') + '</span></span></button>';
    }
    shown += x.recs.length + x.visits.length + Object.keys(x.doses).length;
    h += '<div class="hday"><div class="hday-d"><span>' + Core.WD_SHORT[Core.weekday(d)] + '</span><b>' + +d.slice(8) + '</b></div><div class="rows">' + rows + '</div></div>';
  }
  return h;
};
ACT['hist-f'] = (el) => { VIEW.hist = el.dataset.id; VIEW.histMax = 60; render(); };
ACT['hist-more'] = () => { VIEW.histMax += 120; render(); };
