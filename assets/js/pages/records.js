/* Survey records and tree inventory. */
(function () {
  const { esc, num } = App.ui;
  const t = (s, v) => App.t(s, v);
  const store = App.store;
  const PAGE = 12;

  /* =============================================================== Survey records */
  const rs = { q: '', season: null, status: '', surveyor: '', sort: { key: 'updated', dir: 'desc' }, page: 1 };

  /** Field app: the same list, limited to the signed-in surveyor's own surveys. */
  App.pages.mySurveys = opts => App.pages.records(Object.assign({}, opts, { mine: true }));

  App.pages.records = function ({ el, query, mine }) {
    const title = mine ? t('My surveys') : t('Survey Records');
    const me = store.me();
    App.setHeader([{ label: title }]);
    if (rs.season === null) rs.season = store.settings().currentSeason;
    if (query.get('status') !== null) { rs.status = query.get('status'); rs.page = 1; }
    const surveyorFilter = () => (mine ? me.id : rs.surveyor);

    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(title) + '</h1><p class="page-sub">' + esc(mine ? t('Surveys you started or submitted. Drafts can be continued at any time.') : t('All surveys, including drafts that can be continued.')) + '</p></div>' +
      '<div class="page-actions">' + (mine ? '' : '<button class="btn" id="r-export">' + App.icon('download', 'icon-sm') + esc(t('Export CSV')) + '</button>') + '<a class="btn btn-primary" href="#/survey/new">' + App.icon('plus', 'icon-sm') + esc(t('New survey')) + '</a></div></div>' +
      '<div class="panel"><div class="toolbar">' +
        '<div class="search">' + App.icon('search', 'icon-sm') + '<label class="sr-only" for="r-q">' + esc(t('Search surveys')) + '</label><input class="input" id="r-q" type="search" placeholder="' + esc(t('Search by survey ID, farmer or village')) + '" value="' + esc(rs.q) + '"></div>' +
        '<label class="sr-only" for="r-season">' + esc(t('Season')) + '</label><select class="select" id="r-season">' + App.ui.options(store.seasons().map(s => ({ v: s.id, l: App.ui.label(s) })).reverse(), rs.season, t('All seasons')) + '</select>' +
        '<label class="sr-only" for="r-status">' + esc(t('Status')) + '</label><select class="select" id="r-status">' + App.ui.options([{ v: 'draft', l: t('In progress') }, { v: 'correction', l: t('Needs correction') }, { v: 'submitted', l: t('Completed') }, { v: 'checks', l: t('Has data checks') }], rs.status, t('All statuses')) + '</select>' +
        (mine ? '' : '<label class="sr-only" for="r-surveyor">' + esc(t('Surveyor')) + '</label><select class="select" id="r-surveyor">' + App.ui.options(store.users().map(u => ({ v: u.id, l: u.name })), rs.surveyor, t('All surveyors')) + '</select>') +
      '</div><div id="r-table"></div></div>';

    const $ = id => el.querySelector('#' + id);
    function rows() {
      const q = rs.q.trim().toLowerCase();
      const list = store.surveys().map(s => ({ s, f: store.farmer(s.farmerId) || { name: '—', village: '' }, u: store.user(s.surveyorId) || { name: '—' }, p: App.engine.progress(s), q: App.quality.check(s) }))
        .filter(r => (!rs.season || r.s.season === rs.season) && (!rs.status || (rs.status === 'checks' ? r.q.length > 0 : r.s.status === rs.status)) && (!surveyorFilter() || r.s.surveyorId === surveyorFilter()) &&
          (!q || (r.s.id + ' ' + r.f.name + ' ' + r.f.village + ' ' + (r.f.nameGu || '')).toLowerCase().includes(q)));
      return App.ui.sortRows(list, rs.sort, { id: r => r.s.id, farmer: r => r.f.name, season: r => r.s.season, surveyor: r => r.u.name, status: r => r.s.status, progress: r => r.p.pct, updated: r => r.s.updatedAt });
    }
    function draw() {
      const list = rows();
      rs.page = Math.min(rs.page, Math.max(1, Math.ceil(list.length / PAGE)));
      const slice = list.slice((rs.page - 1) * PAGE, rs.page * PAGE);
      if (!list.length) {
        $('r-table').innerHTML = App.ui.empty('clipboardList', t('No surveys match'), rs.status === 'draft' ? t('There are no drafts to continue in this season.') : t('Change the filters or start a new survey.'), '<a class="btn btn-primary" href="#/survey/new">' + esc(t('New survey')) + '</a>');
        return;
      }
      const s = rs.sort;
      $('r-table').innerHTML = '<div class="table-wrap"><table class="data stackable"><thead><tr>' +
        App.ui.th(t('Survey ID'), 'id', s) + App.ui.th(t('Farmer'), 'farmer', s) + App.ui.th(t('Season'), 'season', s) + (mine ? '' : App.ui.th(t('Surveyor'), 'surveyor', s)) +
        App.ui.th(t('Status'), 'status', s) + App.ui.th(t('Progress'), 'progress', s, { num: true }) + App.ui.th(t('Last updated'), 'updated', s) + '<th><span class="sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
        slice.map(r => {
          const sv = r.s;
          const items = [];
          if (sv.status === 'submitted') items.push({ label: t('View report'), icon: 'fileText', href: '#/reports/' + sv.id }, { label: t('View answers'), icon: 'eye', href: '#/survey/' + sv.id + '/review' });
          else items.push({ label: t('Continue survey'), icon: 'play', href: '#/survey/' + sv.id }, { label: t('Review answers'), icon: 'fileCheck', href: '#/survey/' + sv.id + '/review' });
          items.push({ label: t('View farmer'), icon: 'user', href: '#/farmers/' + sv.farmerId });
          if (sv.status !== 'submitted' || App.isAdmin()) items.push('-', { label: t('Delete survey'), icon: 'trash', action: 'delete', id: sv.id, danger: true });
          return '<tr><td class="id-cell" data-label="' + esc(t('Survey ID')) + '"><a href="#/survey/' + sv.id + '">' + esc(sv.id) + '</a></td>' +
            '<td class="cell-title" data-label=""><span class="primary-cell">' + esc(App.ui.fname(r.f)) + '</span><div class="sub">' + esc(r.f.village) + '</div></td>' +
            '<td data-label="' + esc(t('Season')) + '">' + esc(store.seasonLabel(sv.season)) + '</td>' + (mine ? '' : '<td data-label="' + esc(t('Surveyor')) + '">' + esc(r.u.name) + '</td>') +
            '<td data-label="' + esc(t('Status')) + '">' + App.ui.status(sv.status) + App.reviewMark(sv) + (r.q.length ? ' <a class="tag" style="gap:4px;color:var(--warning);background:var(--warning-bg)" href="#/survey/' + sv.id + '/review" title="' + esc(t('{n} answers look unusual', { n: r.q.length })) + '">' + App.icon('alertTriangle', 'icon-xs') + r.q.length + '</a>' : '') + '</td>' +
            '<td class="num" data-label="' + esc(t('Progress')) + '"><div class="row" style="justify-content:flex-end;gap:8px"><div class="progress thin" style="width:60px"><span style="width:' + r.p.pct + '%"></span></div><span style="min-width:34px">' + r.p.pct + '%</span></div></td>' +
            '<td class="nowrap muted" data-label="' + esc(t('Last updated')) + '">' + esc(App.ui.relative(sv.updatedAt)) + '</td>' +
            '<td class="actions" data-label="">' + (sv.status !== 'submitted' ? '<a class="btn btn-sm" href="#/survey/' + sv.id + '">' + esc(t('Continue')) + '</a> ' : '') + App.ui.menu(items, t('Actions for {n}', { n: sv.id })) + '</td></tr>';
        }).join('') + '</tbody></table></div>' + App.ui.pagination(list.length, rs.page, PAGE);
    }
    $('r-q').addEventListener('input', App.ui.debounce(e => { rs.q = e.target.value; rs.page = 1; draw(); }, 150));
    $('r-season').onchange = e => { rs.season = e.target.value; rs.page = 1; draw(); };
    $('r-status').onchange = e => { rs.status = e.target.value; rs.page = 1; draw(); };
    if ($('r-surveyor')) $('r-surveyor').onchange = e => { rs.surveyor = e.target.value; rs.page = 1; draw(); };
    el.addEventListener('click', async e => {
      const sb = e.target.closest('[data-sort]'); if (sb) { App.ui.toggleSort(rs.sort, sb.dataset.sort); draw(); return; }
      const pb = e.target.closest('[data-page]'); if (pb && !pb.disabled) { rs.page = +pb.dataset.page; draw(); return; }
      const del = e.target.closest('[data-action="delete"]');
      if (del) {
        const sv = store.survey(del.dataset.id); const f = store.farmer(sv.farmerId) || {};
        const ok = await App.ui.confirm({ title: t('Delete this survey?'), body: esc(t('Survey {id} for {name} and all of its answers will be permanently deleted.', { id: sv.id, name: f.name || '' })), confirmText: t('Delete survey'), danger: true });
        if (ok) { store.deleteSurvey(sv.id); App.ui.toast(t('Survey deleted.')); draw(); }
      }
    });
    if ($('r-export')) $('r-export').onclick = () => {
      const list = rows();
      App.ui.download('survey-records-' + App.ui.today() + '.csv', App.ui.csv(
        ['Survey ID', 'Farmer ID', 'Farmer', 'Village', 'Season', 'Surveyor', 'Status', 'Progress %', 'Created', 'Last updated', 'Submitted'],
        list.map(r => [r.s.id, r.s.farmerId, r.f.name, r.f.village, store.seasonLabel(r.s.season), r.u.name, r.s.status, r.p.pct, r.s.createdAt, r.s.updatedAt, r.s.submittedAt || ''])), 'text/csv');
      App.ui.toast(t('Exported {n} surveys.', { n: list.length }));
    };
    draw();
  };

  /* =============================================================== Tree inventory */
  const ts = { season: null, species: '', taluka: '', sort: { key: 'stock', dir: 'desc' }, page: 1 };

  App.pages.trees = function ({ el }) {
    App.setHeader([{ label: t('Tree Inventory') }]);
    if (ts.season === null) ts.season = store.settings().currentSeason;
    const speciesOpts = App.Q.TREES.map(x => ({ v: x.v, l: App.ui.label(x) }));

    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(t('Tree Inventory')) + '</h1><p class="page-sub">' + esc(t('Trees recorded in completed surveys, with estimated biomass carbon.')) + '</p></div>' +
      '<div class="page-actions"><button class="btn" id="t-export">' + App.icon('download', 'icon-sm') + esc(t('Export CSV')) + '</button></div></div>' +
      '<div class="panel" style="margin-bottom:16px"><div class="toolbar" style="border-bottom:0">' +
        '<label class="sr-only" for="t-season">' + esc(t('Season')) + '</label><select class="select" id="t-season">' + App.ui.options(store.seasons().map(s => ({ v: s.id, l: App.ui.label(s) })).reverse(), ts.season) + '</select>' +
        '<label class="sr-only" for="t-taluka">' + esc(t('Taluka')) + '</label><select class="select" id="t-taluka">' + App.ui.options(store.talukas().map(x => ({ v: x.en, l: App.ui.label(x) })), ts.taluka, t('All talukas')) + '</select>' +
        '<label class="sr-only" for="t-species">' + esc(t('Species')) + '</label><select class="select" id="t-species">' + App.ui.options(speciesOpts, ts.species, t('All species')) + '</select>' +
      '</div></div><div id="t-body"></div>';

    const $ = id => el.querySelector('#' + id);
    function rows() {
      const out = [];
      store.seasonSurveys(ts.season).filter(s => s.status === 'submitted').forEach(s => {
        const f = store.farmer(s.farmerId); if (!f || (ts.taluka && f.taluka !== ts.taluka)) return;
        const r = store.assess(s);
        r.treeRows.forEach(tr => { if (!ts.species || tr.species === ts.species) out.push({ s, f, tr }); });
      });
      return out;
    }
    function draw() {
      const all = rows();
      const trees = all.reduce((x, r) => x + r.tr.count, 0);
      const stock = all.reduce((x, r) => x + r.tr.stockT, 0);
      const growth = all.reduce((x, r) => x + r.tr.sinkT, 0);
      const baselines = all.filter(r => r.tr.baseline).length;
      const species = new Set(all.map(r => r.tr.species)).size;
      const farms = new Set(all.map(r => r.f.id)).size;
      const list = App.ui.sortRows(all, ts.sort, { farmer: r => r.f.name, species: r => r.tr.species, count: r => r.tr.count, girth: r => r.tr.girth, height: r => r.tr.h, prev: r => r.tr.prevGirth || 0, stock: r => r.tr.stockT, growth: r => r.tr.baseline ? -1e9 : r.tr.sinkT });
      ts.page = Math.min(ts.page, Math.max(1, Math.ceil(list.length / PAGE)));
      const slice = list.slice((ts.page - 1) * PAGE, ts.page * PAGE);
      const sp = App.Q.TREES;
      const spName = v => { const o = sp.find(x => x.v === v); return o ? App.ui.label(o) : v; };

      const bySpecies = {};
      all.forEach(r => { const k = r.tr.species; bySpecies[k] = bySpecies[k] || { n: 0, stock: 0 }; bySpecies[k].n += r.tr.count; bySpecies[k].stock += r.tr.stockT; });
      const spData = Object.keys(bySpecies).map(k => ({ label: spName(k), value: bySpecies[k].n, stock: bySpecies[k].stock })).sort((a, b) => b.value - a.value);
      const s = ts.sort;

      $('t-body').innerHTML =
        '<section class="stat-strip" aria-label="' + esc(t('Tree summary')) + '">' +
          stat(t('Trees recorded'), num(trees), t('on {n} farms', { n: farms })) + stat(t('Species'), num(species), t('distinct species')) +
          stat(t('Standing carbon stock'), num(stock, 1) + '<span class="unit">t CO₂</span>', t('above and below ground')) +
          stat(t('Growth since last visit'), num(growth, 2) + '<span class="unit">t CO₂</span>', baselines ? t('{n} species entries are first-visit baselines', { n: baselines }) : t('change in measured stock')) + '</section>' +
        '<div class="grid grid-3-1 mt-16"><section class="panel">' +
        (list.length ? '<div class="table-wrap"><table class="data stackable"><thead><tr>' + App.ui.th(t('Farmer'), 'farmer', s) + App.ui.th(t('Species'), 'species', s) + App.ui.th(t('Trees'), 'count', s, { num: true }) +
          App.ui.th(t('Girth (cm)'), 'girth', s, { num: true }) + App.ui.th(t('Height (m)'), 'height', s, { num: true }) + App.ui.th(t('Girth last visit'), 'prev', s, { num: true }) + App.ui.th(t('Stock (t CO₂)'), 'stock', s, { num: true }) + App.ui.th(t('Growth (t CO₂)'), 'growth', s, { num: true }) + '</tr></thead><tbody>' +
          slice.map(r => '<tr><td class="cell-title" data-label=""><a class="row-link" href="#/farmers/' + r.f.id + '">' + esc(App.ui.fname(r.f)) + '</a><div class="sub">' + esc(r.f.village + ' · ' + r.s.id) + '</div></td>' +
            '<td data-label="' + esc(t('Species')) + '">' + esc(spName(r.tr.species)) + '</td><td class="num" data-label="' + esc(t('Trees')) + '">' + num(r.tr.count) + '</td>' +
            '<td class="num" data-label="' + esc(t('Girth (cm)')) + '">' + num(r.tr.girth) + '</td><td class="num" data-label="' + esc(t('Height (m)')) + '">' + num(r.tr.h, 1) + '</td>' +
            '<td class="num" data-label="' + esc(t('Girth last visit')) + '">' + (r.tr.prevGirth ? num(r.tr.prevGirth) : '—') + '</td><td class="num" data-label="' + esc(t('Stock (t CO₂)')) + '">' + num(r.tr.stockT, 2) + '</td>' +
            '<td class="num" data-label="' + esc(t('Growth (t CO₂)')) + '">' + (r.tr.baseline ? '<span class="tag">' + esc(t('Baseline')) + '</span>' : num(r.tr.sinkT, 3)) + '</td></tr>').join('') +
          '</tbody></table></div>' + App.ui.pagination(list.length, ts.page, PAGE)
          : App.ui.empty('tree', t('No trees recorded'), t('Trees appear here once surveys with Section 10 answers are submitted for this season.'))) +
        '</section>' +
        App.charts.card({ id: 'species', title: t('Trees by species'), sub: t('Number of trees'), chart: App.charts.hbar(spData, { alt: true, unit: t('trees') }),
          tableHtml: App.charts.table([t('Species'), t('Trees'), 't CO₂'], spData.map(d => [d.label, num(d.value), num(d.stock, 2)])),
          note: t('Growth = change in measured stock of the same tagged trees since the previous visit. Biomass from Chave et al. (2014); wood densities are assumptions to confirm.') }) +
        '</div>';
    }
    function stat(label, value, sub) { return '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value">' + value + '</div><div class="stat-sub">' + esc(sub) + '</div></div>'; }

    $('t-season').onchange = e => { ts.season = e.target.value; ts.page = 1; draw(); };
    $('t-taluka').onchange = e => { ts.taluka = e.target.value; ts.page = 1; draw(); };
    $('t-species').onchange = e => { ts.species = e.target.value; ts.page = 1; draw(); };
    el.addEventListener('click', e => {
      const sb = e.target.closest('[data-sort]'); if (sb) { App.ui.toggleSort(ts.sort, sb.dataset.sort); draw(); return; }
      const pb = e.target.closest('[data-page]'); if (pb && !pb.disabled) { ts.page = +pb.dataset.page; draw(); }
    });
    $('t-export').onclick = () => {
      const list = rows();
      App.ui.download('tree-inventory-' + App.ui.today() + '.csv', App.ui.csv(
        ['Survey ID', 'Farmer ID', 'Farmer', 'Village', 'Taluka', 'Species', 'Placement', 'Trees', 'Tag IDs', 'Girth (cm)', 'DBH (cm)', 'Height (m)', 'Girth last visit (cm)', 'Height last visit (m)', 'Wood density (g/cm3)', 'CO2 per tree (kg)', 'Stock (t CO2)', 'Growth since last visit (t CO2)', 'Planted since last visit', 'Cut since last visit', 'Cut (t CO2)'],
        list.map(r => [r.s.id, r.f.id, r.f.name, r.f.village, r.f.taluka, r.tr.species, r.tr.placement || '', r.tr.count, r.tr.tags, r.tr.girth, r.tr.dbh.toFixed(1), r.tr.h, r.tr.prevGirth === null ? '' : r.tr.prevGirth, r.tr.prevH === null ? '' : r.tr.prevH, r.tr.rho, r.tr.perTreeKg.toFixed(1), r.tr.stockT.toFixed(3), r.tr.baseline ? 'baseline' : r.tr.sinkT.toFixed(4), r.tr.planted, r.tr.cutCount, r.tr.cutT.toFixed(3)])), 'text/csv');
      App.ui.toast(t('Exported {n} tree records.', { n: list.length }));
    };
    draw();
  };
})();
