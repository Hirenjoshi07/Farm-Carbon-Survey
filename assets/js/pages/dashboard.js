/* Dashboard — the few numbers that matter, recent work, and calm overviews. */
(function () {
  const { esc, num } = App.ui;
  const t = (s, v) => App.t(s, v);
  const store = App.store;

  /** Aggregates for a season's submitted surveys. */
  App.seasonTotals = function (seasonId, filter) {
    const subs = store.seasonSurveys(seasonId).filter(s => s.status === 'submitted' && (!filter || filter(s)));
    const groups = {}; App.calc.GROUPS.forEach(g => { groups[g.key] = 0; });
    let emissions = 0, trees = 0, soil = 0, ha = 0, vigha = 0;
    subs.forEach(s => {
      const r = store.assess(s);
      App.calc.byGroup(r).forEach(g => { groups[g.key] += g.tCO2e; });
      emissions += r.emissionsT; trees += r.treeSinkT; soil += r.soil.sinkT; ha += r.haCult || 0; vigha += r.cultV || 0;
    });
    return { count: subs.length, surveys: subs, groups, emissions, trees, soil, sinks: trees + soil, net: emissions - trees - soil, ha, vigha };
  };

  App.pages.dashboard = function ({ el }) {
    const me = store.me();
    const season = store.currentSeason();
    const settings = store.settings();
    App.setHeader([{ label: t('Dashboard') }]);

    const seasonSurveys = store.seasonSurveys();
    const by = st => seasonSurveys.filter(s => s.status === st).length;
    const submitted = by('submitted'), drafts = by('draft'), corr = by('correction');
    const farmers = store.farmers();
    const notStarted = farmers.filter(f => !seasonSurveys.some(s => s.farmerId === f.id)).length;
    const totals = App.seasonTotals();
    const waiting = App.awaitingReview().length;

    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const firstName = me.name.replace(/^Dr\.?\s+/, '').split(' ')[0];

    // ---- Stat strip
    const stats = '<section class="stat-strip" aria-label="' + esc(t('Key figures')) + '">' +
      stat(t('Total farmers'), num(farmers.length), t('{n} talukas', { n: new Set(farmers.map(f => f.taluka)).size })) +
      stat(t('Surveys completed'), num(submitted), t('Target {n} this season', { n: settings.target })) +
      stat(t('Surveys pending'), num(drafts + corr), t('{a} in progress · {b} need correction', { a: drafts, b: corr })) +
      stat(t('Total area surveyed'), num(totals.ha, 1) + '<span class="unit">ha</span>', t('{v} vigha cultivated · completed surveys', { v: num(totals.vigha, 1) }), true) +
      '</section>';

    // ---- Recent activity (table, not cards)
    const recent = store.surveys().slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 7);
    const recentRows = recent.map(s => {
      const f = store.farmer(s.farmerId) || {}; const u = store.user(s.surveyorId) || {};
      const p = App.engine.progress(s);
      return '<tr>' +
        '<td class="cell-title" data-label=""><a class="row-link" href="#/survey/' + s.id + '">' + esc(App.ui.fname(f)) + '</a><div class="sub">' + esc(s.id) + ' · ' + esc(f.village || '') + '</div></td>' +
        '<td data-label="' + esc(t('Surveyor')) + '">' + esc(u.name || '—') + '</td>' +
        '<td data-label="' + esc(t('Status')) + '">' + App.ui.status(s.status) + (s.status === 'draft' ? ' <span class="meta">' + p.pct + '%</span>' : '') + '</td>' +
        '<td data-label="' + esc(t('Updated')) + '" class="nowrap muted">' + esc(App.ui.relative(s.updatedAt)) + '</td></tr>';
    }).join('');
    const recentPanel = '<section class="panel" aria-labelledby="recent-t"><div class="panel-head"><div><h2 class="section-title" id="recent-t">' + esc(t('Recent survey activity')) + '</h2></div><a class="btn btn-ghost btn-sm" href="#/records">' + esc(t('View all records')) + App.icon('chevronRight', 'icon-sm') + '</a></div>' +
      (recent.length ? '<div class="table-wrap"><table class="data stackable"><thead><tr><th>' + esc(t('Farmer')) + '</th><th>' + esc(t('Surveyor')) + '</th><th>' + esc(t('Status')) + '</th><th>' + esc(t('Updated')) + '</th></tr></thead><tbody>' + recentRows + '</tbody></table></div>'
        : App.ui.empty('clipboardList', t('No surveys yet'), t('Surveys you start will appear here.'), '<a class="btn btn-primary" href="#/survey/new">' + esc(t('Create new survey')) + '</a>')) + '</section>';

    // ---- Surveys by taluka
    const talukas = store.talukas().map(tk => {
      const fs = farmers.filter(f => f.taluka === tk.en);
      const done = seasonSurveys.filter(s => s.status === 'submitted' && fs.some(f => f.id === s.farmerId)).length;
      return { label: App.ui.label(tk), value: done, total: fs.length };
    }).filter(x => x.total).sort((a, b) => b.value - a.value);
    const talukaCard = App.charts.card({
      id: 'taluka', title: t('Surveys by taluka'), sub: t('Completed this season'),
      chart: App.charts.hbar(talukas.map(x => ({ label: x.label, value: x.value, display: x.value + ' / ' + x.total, tip: x.label + ': ' + t('{a} of {b} farmers surveyed', { a: x.value, b: x.total }) }))),
      tableHtml: App.charts.table([t('Taluka'), t('Completed'), t('Farmers')], talukas.map(x => [x.label, x.value, x.total]))
    });

    // ---- Seasonal progress
    const seasons = store.seasons();
    const colData = seasons.map(s => ({ label: App.ui.label(s), value: store.seasonSurveys(s.id).filter(x => x.status === 'submitted').length, current: s.id === season.id }));
    const pct = Math.min(100, Math.round(submitted / Math.max(1, settings.target) * 100));
    const progressExtra = '<div style="margin-bottom:18px"><div class="row" style="justify-content:space-between;font-size:13px;margin-bottom:6px"><span>' + esc(App.ui.label(season)) + ' — ' + esc(t('{a} of {b} target', { a: submitted, b: settings.target })) + '</span><strong class="num">' + pct + '%</strong></div>' +
      '<div class="progress" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + esc(t('Season target progress')) + '"><span style="width:' + pct + '%"></span></div>' +
      '<div class="legend-list" style="margin-top:12px">' +
      li(t('Completed'), submitted, 'var(--success)') + li(t('In progress'), drafts, 'var(--info)') + li(t('Needs correction'), corr, 'var(--warning-line)') + li(t('Not started'), notStarted, '#C5CCC6') + '</div></div>';
    const progressCard = App.charts.card({
      id: 'seasonal', title: t('Seasonal survey progress'), sub: t('Completed surveys per season'),
      extra: progressExtra, chart: App.charts.columns(colData, { unit: t('surveys') }),
      tableHtml: App.charts.table([t('Season'), t('Completed surveys')], colData.map(c => [c.label, c.value]))
    });

    // ---- Emissions overview
    const groupData = App.calc.GROUPS.map(g => ({ label: App.ui.label(g), value: totals.groups[g.key] })).sort((a, b) => b.value - a.value);
    const emisCard = App.charts.card({
      id: 'emis', title: t('Carbon emissions overview'), sub: t('By source · completed surveys this season'),
      extra: '<div class="chart-headline"><span class="v num">' + num(totals.emissions, 1) + '</span><span class="u">t CO₂e ' + esc(t('this season')) + '</span><span class="u">· ' + (totals.ha ? num(totals.emissions / totals.ha, 2) : '—') + ' t CO₂e/ha</span></div>',
      chart: App.charts.hbar(groupData.map(d => ({ ...d, display: num(d.value, 1) })), { unit: 't CO₂e' }),
      tableHtml: App.charts.table([t('Source'), 't CO₂e'], groupData.map(d => [d.label, num(d.value, 2)]))
    });

    // ---- Sink overview
    const sinkData = [{ label: t('Tree growth since last visit'), value: totals.trees }, { label: t('Soil carbon change'), value: totals.soil }];
    const sinkCard = App.charts.card({
      id: 'sink', title: t('Carbon sink overview'), sub: t('Removals · completed surveys this season'),
      extra: '<div class="chart-headline"><span class="v num">' + num(totals.sinks, 1) + '</span><span class="u">t CO₂ ' + esc(t('this season')) + '</span></div>',
      chart: App.charts.hbar(sinkData.map(d => ({ ...d, display: num(d.value, 1) })), { alt: true, unit: 't CO₂' }) +
        '<div style="margin-top:16px">' +
        '<div class="balance-line"><span>' + esc(t('Emissions')) + '</span><strong>' + num(totals.emissions, 1) + ' t</strong></div>' +
        '<div class="balance-line"><span>' + esc(t('Removals')) + '</span><strong>− ' + num(totals.sinks, 1) + ' t</strong></div>' +
        '<div class="balance-line" style="font-weight:600"><span>' + esc(t('Net carbon balance')) + '</span><strong>' + num(totals.net, 1) + ' t CO₂e</strong></div></div>',
      tableHtml: App.charts.table([t('Sink'), 't CO₂'], sinkData.map(d => [d.label, num(d.value, 2)])),
      note: t('Tree removals are the change in measured stock since each farm\'s previous visit; first visits are a baseline. Soil change follows IPCC stock-change factors.')
    });

    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(t(greet)) + ', ' + esc(firstName) + '</h1>' +
      '<p class="page-sub">' + esc(App.ui.label(season)) + ' · ' + esc(t('{a} of {b} farmers surveyed', { a: submitted, b: farmers.length })) + '</p></div>' +
      '<div class="page-actions"><a class="btn" href="#/records?status=checks">' + App.icon('alertTriangle', 'icon-sm') + esc(t('Surveys with data checks')) + '</a><a class="btn btn-primary" href="#/review">' + App.icon('fileCheck', 'icon-sm') + esc(t('Review queue')) + (waiting ? ' <span class="count-pill" style="background:#fff;color:var(--primary)">' + waiting + '</span>' : '') + '</a></div></div>' +
      (store.db.demo ? '<div class="notice info" style="margin-bottom:16px">' + App.icon('info', 'icon-sm') + '<span>' + esc(t('Showing demonstration data. Clear it in Settings → Data management before fieldwork begins.')) + '</span></div>' : '') +
      stats +
      '<div class="grid grid-3-1 mt-16">' + recentPanel + talukaCard + '</div>' +
      '<div class="grid grid-3 mt-16">' + progressCard + emisCard + sinkCard + '</div>';

    function stat(label, value, sub, raw) {
      return '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value">' + (raw ? value : esc(value)) + '</div><div class="stat-sub">' + esc(sub) + '</div></div>';
    }
    function li(label, v, color) { return '<div class="li"><span class="legend-swatch" style="background:' + color + '"></span><span>' + esc(label) + '</span><span class="v">' + v + '</span></div>'; }
  };
})();
