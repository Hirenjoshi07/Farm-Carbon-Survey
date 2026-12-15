/* Emission reports (list + printable report) and analytics. */
(function () {
  const { esc, num } = App.ui;
  const t = (s, v) => App.t(s, v);
  const store = App.store;
  const PAGE = 12;
  const L = o => App.ui.label(o);
  const optName = (list, v) => { const o = list.find(x => x.v === v); return o ? L(o) : (v || '—'); };

  /* =============================================================== Report list */
  const st = { season: null, taluka: '', q: '', sort: { key: 'date', dir: 'desc' }, page: 1 };
  App.pages.reports = function ({ el }) {
    App.setHeader([{ label: t('Emission Reports') }]);
    if (st.season === null) st.season = store.settings().currentSeason;
    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(t('Emission Reports')) + '</h1><p class="page-sub">' + esc(t('Farm-level greenhouse gas and carbon sink reports for completed surveys.')) + '</p></div>' +
      '<div class="page-actions"><button class="btn" id="rp-export">' + App.icon('download', 'icon-sm') + esc(t('Export summary CSV')) + '</button></div></div>' +
      '<div class="panel"><div class="toolbar">' +
        '<div class="search">' + App.icon('search', 'icon-sm') + '<label class="sr-only" for="rp-q">' + esc(t('Search reports')) + '</label><input class="input" id="rp-q" type="search" placeholder="' + esc(t('Search by farmer, village or report number')) + '" value="' + esc(st.q) + '"></div>' +
        '<label class="sr-only" for="rp-season">' + esc(t('Season')) + '</label><select class="select" id="rp-season">' + App.ui.options(store.seasons().map(s => ({ v: s.id, l: L(s) })).reverse(), st.season, t('All seasons')) + '</select>' +
        '<label class="sr-only" for="rp-taluka">' + esc(t('Taluka')) + '</label><select class="select" id="rp-taluka">' + App.ui.options(store.talukas().map(x => ({ v: x.en, l: L(x) })), st.taluka, t('All talukas')) + '</select>' +
      '</div><div id="rp-table"></div></div>';
    const $ = id => el.querySelector('#' + id);
    function rows() {
      const q = st.q.trim().toLowerCase();
      const list = store.surveys().filter(s => s.status === 'submitted' && (!st.season || s.season === st.season)).map(s => ({ s, f: store.farmer(s.farmerId) || { name: '—', village: '', taluka: '' }, r: store.assess(s) }))
        .filter(x => (!st.taluka || x.f.taluka === st.taluka) && (!q || (x.s.id + ' ' + x.f.name + ' ' + x.f.village).toLowerCase().includes(q)));
      return App.ui.sortRows(list, st.sort, { id: x => x.s.id, farmer: x => x.f.name, date: x => x.s.answers.A3 || x.s.submittedAt, em: x => x.r.emissionsT, sink: x => x.r.sinksT, net: x => x.r.netT, ha: x => x.r.intensity });
    }
    function draw() {
      const list = rows();
      st.page = Math.min(st.page, Math.max(1, Math.ceil(list.length / PAGE)));
      const slice = list.slice((st.page - 1) * PAGE, st.page * PAGE);
      if (!list.length) { $('rp-table').innerHTML = App.ui.empty('fileText', t('No reports for this selection'), t('Reports are generated automatically when a survey is submitted.'), '<a class="btn" href="#/records?status=draft">' + esc(t('See surveys in progress')) + '</a>'); return; }
      const s = st.sort;
      $('rp-table').innerHTML = '<div class="table-wrap"><table class="data stackable"><thead><tr>' + App.ui.th(t('Report no.'), 'id', s) + App.ui.th(t('Farmer'), 'farmer', s) + '<th>' + esc(t('Season')) + '</th>' + App.ui.th(t('Survey date'), 'date', s) +
        App.ui.th(t('Emissions') + ' (t CO₂e)', 'em', s, { num: true }) + App.ui.th(t('Removals') + ' (t CO₂)', 'sink', s, { num: true }) + App.ui.th(t('Net') + ' (t CO₂e)', 'net', s, { num: true }) + App.ui.th('t CO₂e / ha', 'ha', s, { num: true }) + '<th><span class="sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
        slice.map(x => '<tr><td class="id-cell" data-label="' + esc(t('Report no.')) + '">' + esc(x.s.id) + '</td><td class="cell-title" data-label=""><a class="row-link" href="#/reports/' + x.s.id + '">' + esc(App.ui.fname(x.f)) + '</a><div class="sub">' + esc(x.f.village + ', ' + store.talukaLabel(x.f.taluka)) + '</div></td>' +
          '<td data-label="' + esc(t('Season')) + '">' + esc(store.seasonLabel(x.s.season)) + '</td><td data-label="' + esc(t('Survey date')) + '" class="nowrap">' + esc(App.ui.date(x.s.answers.A3)) + '</td>' +
          '<td class="num" data-label="' + esc(t('Emissions')) + '">' + num(x.r.emissionsT, 2) + '</td><td class="num" data-label="' + esc(t('Removals')) + '">' + num(x.r.sinksT, 2) + '</td>' +
          '<td class="num" data-label="' + esc(t('Net')) + '"><strong>' + num(x.r.netT, 2) + '</strong></td><td class="num" data-label="t CO₂e / ha">' + (x.r.intensity === null ? '—' : num(x.r.intensity, 2)) + '</td>' +
          '<td class="actions" data-label=""><a class="btn btn-sm" href="#/reports/' + x.s.id + '">' + esc(t('View report')) + '</a></td></tr>').join('') +
        '</tbody></table></div>' + App.ui.pagination(list.length, st.page, PAGE);
    }
    $('rp-q').addEventListener('input', App.ui.debounce(e => { st.q = e.target.value; st.page = 1; draw(); }, 150));
    $('rp-season').onchange = e => { st.season = e.target.value; st.page = 1; draw(); };
    $('rp-taluka').onchange = e => { st.taluka = e.target.value; st.page = 1; draw(); };
    el.addEventListener('click', e => {
      const sb = e.target.closest('[data-sort]'); if (sb) { App.ui.toggleSort(st.sort, sb.dataset.sort); draw(); return; }
      const pb = e.target.closest('[data-page]'); if (pb && !pb.disabled) { st.page = +pb.dataset.page; draw(); }
    });
    $('rp-export').onclick = () => {
      const list = rows();
      const groups = App.calc.GROUPS;
      App.ui.download('emission-summary-' + App.ui.today() + '.csv', App.ui.csv(
        ['Report no.', 'Farmer ID', 'Farmer', 'Village', 'Taluka', 'Season', 'Visit date', 'Cultivated (ha)'].concat(groups.map(g => g.en + ' (t CO2e)'), ['Total emissions (t CO2e)', 'Tree growth (t CO2)', 'Soil change (t CO2)', 'Net balance (t CO2e)', 't CO2e/ha cultivated', 'Solar avoided (t CO2, not subtracted)']),
        list.map(x => { const bg = App.calc.byGroup(x.r); return [x.s.id, x.f.id, x.f.name, x.f.village, x.f.taluka, store.seasonLabel(x.s.season), x.s.answers.A3, x.r.haCult.toFixed(3)].concat(bg.map(g => g.tCO2e.toFixed(4)), [x.r.emissionsT.toFixed(4), x.r.treeSinkT.toFixed(4), x.r.soil.sinkT.toFixed(4), x.r.netT.toFixed(4), x.r.intensity === null ? '' : x.r.intensity.toFixed(4), x.r.cobenefits.solarAvoidedT.toFixed(4)]); })), 'text/csv');
      App.ui.toast(t('Exported {n} report summaries.', { n: list.length }));
    };
    draw();
  };

  /* =============================================================== Single report */
  App.pages.report = function ({ el, params }) {
    const s = store.survey(params[0]);
    if (!s) { App.setHeader([{ label: t('Emission Reports'), href: '#/reports' }, { label: t('Not found') }]); el.innerHTML = '<div class="panel">' + App.ui.empty('fileText', t('Report not found'), t('The survey may have been deleted.'), '<a class="btn" href="#/reports">' + esc(t('Back to reports')) + '</a>') + '</div>'; return; }
    App.setHeader([{ label: t('Emission Reports'), href: '#/reports' }, { label: s.id }]);
    const f = store.farmer(s.farmerId) || { name: '—' };
    const u = store.user(s.answers.A2 || s.surveyorId) || store.user(s.surveyorId) || {};
    const a = s.answers;
    const r = store.assess(s);
    const set = store.settings();
    const fx = r.factors;
    const Q = App.Q, E = App.engine;
    const d2 = v => num(v, 2), d3 = v => num(v, 3);
    const quality = App.quality.check(s);
    const season = store.season(s.season) || { en: s.season };
    const en = (list, v) => { const o = (list || []).find(x => x.v === v); return o ? o.en : (v || '—'); };
    const fmtEn = id => { const q = Q.byId[id]; if (!q || !E.isAnswered(q, a[id])) return '—'; const lang = App.i18n.lang; App.i18n.lang = 'en'; const v = E.format(q, a[id], a, s); App.i18n.lang = lang; return v; };

    el.innerHTML = s.status !== 'submitted'
      ? '<div class="notice warning" style="max-width:900px;margin:0 auto 16px">' + App.icon('alertTriangle', 'icon-sm') + '<span>' + esc(t('This survey has not been submitted. The report below is a provisional preview based on the answers saved so far.')) + ' <a href="#/survey/' + s.id + '">' + esc(t('Open survey')) + '</a></span></div>' : '';

    const farmPt = a.A7 && a.A7.farm;
    const gps = farmPt && farmPt.lat ? Number(farmPt.lat).toFixed(5) + ' N, ' + Number(farmPt.lon).toFixed(5) + ' E' : '—';
    const balanceWord = r.netT >= 0 ? 'net source' : 'net sink';
    const top = r.sources.slice().sort((x, y) => y.tCO2e - x.tCO2e)[0];

    if (!r.consent) {
      el.innerHTML += reportShell('<section><h2><span class="n">1</span>Consent not given</h2><p>The respondent did not consent to give information (A10). No farm data was collected and no emissions are calculated for this visit.</p>' +
        '<div class="table-wrap"><table class="data kv"><tbody>' + mrow('Farmer', f.name, 'Farmer ID', f.id) + mrow('Visit date', App.ui.date(a.A3), 'Surveyor', u.name || '—') + '</tbody></table></div></section>');
      wire(); return;
    }

    const cropRows = r.cropRows.map(c => '<tr><td>' + esc(en(Q.CROPS, c.crop)) + '</td><td class="num nowrap">' + num(c.areaV, 1) + ' / ' + d2(c.areaHa) + '</td><td>' + esc(en(Q.byId.C3.options, c.irrigation)) + '</td><td class="num">' + (c.yieldMan === null ? '—' : num(c.yieldMan, 1)) + '</td><td class="num">' + (c.prodT === null ? '—' : d2(c.prodT)) + '</td><td class="num">' + num(c.nKg, 1) + '</td><td class="num">' + d3(c.fertT) + '</td><td class="num">' + (c.crop === 'paddy' ? d3(c.paddyT) : '—') + '</td><td class="num"><strong>' + d3(c.totalT) + '</strong></td><td class="num">' + (c.kgPerT === null ? '—' : num(c.kgPerT, 0)) + '</td></tr>').join('');
    const cropTot = r.cropRows.reduce((o, c) => ({ v: o.v + c.areaV, h: o.h + c.areaHa, n: o.n + c.nKg, f: o.f + c.fertT, p: o.p + c.paddyT, t: o.t + c.totalT }), { v: 0, h: 0, n: 0, f: 0, p: 0, t: 0 });
    const groups = App.calc.GROUPS;
    const srcRows = groups.map(g => {
      const items = r.sources.filter(x => x.group === g.key && (x.tCO2e > 0 || x.activity > 0));
      if (!items.length) return '';
      return '<tr><td colspan="4" style="background:#F6F8F6;font-weight:600;font-size:12px">' + esc(g.en) + '</td></tr>' + items.map(x => '<tr><td>' + esc(x.label) + '</td><td class="num">' + num(x.activity, x.activity < 10 ? 2 : 0) + ' <span class="muted">' + esc(x.actUnit) + '</span></td><td style="font-size:12px">' + esc(x.formula) + '</td><td class="num"><strong>' + d3(x.tCO2e) + '</strong></td></tr>').join('');
    }).join('');
    const treeRows = r.treeRows.map(x => '<tr><td>' + esc(en(Q.TREES, x.species)) + '</td><td class="num">' + num(x.count) + '</td><td>' + esc(x.tags || '—') + '</td><td class="num">' + num(x.girth, 1) + '</td><td class="num">' + num(x.h, 1) + '</td><td class="num">' + (x.prevGirth === null ? '—' : num(x.prevGirth, 1) + ' / ' + num(x.prevH, 1)) + '</td><td class="num">' + num(x.rho, 2) + '</td><td class="num">' + num(x.perTreeKg, 1) + '</td><td class="num">' + d3(x.stockT) + '</td><td class="num">' + (x.baseline ? 'baseline' : d3(x.sinkT)) + '</td></tr>').join('');
    const soil = r.soil;
    const factorsUsed = App.calc.FACTOR_META.filter(m => {
      if (m.group === 'Paddy') return r.cropRows.some(c => c.crop === 'paddy');
      if (m.group === 'Crop residue') return a.G1 === 'burnt';
      if (m.group === 'Livestock') return r.livestockRows.length > 0;
      if (m.key.startsWith('RHO_')) return r.treeRows.some(x => 'RHO_' + String(x.species).toUpperCase() === m.key);
      if (m.key.startsWith('SOC_REF_')) return m.key === 'SOC_REF_' + String(a.B5 || 'mixed').toUpperCase();
      return true;
    });

    const body =
      '<div class="summary-grid">' +
        '<div><div class="k">Total emissions</div><div class="v">' + d2(r.emissionsT) + ' <small>t CO₂e</small></div></div>' +
        '<div><div class="k">Total removals</div><div class="v">' + d2(r.sinksT) + ' <small>t CO₂</small></div></div>' +
        '<div><div class="k">Net carbon balance</div><div class="v">' + d2(r.netT) + ' <small>t CO₂e</small></div></div>' +
        '<div><div class="k">Per hectare cultivated</div><div class="v">' + (r.intensity === null ? '—' : d2(r.intensity)) + ' <small>t CO₂e/ha</small></div></div>' +
      '</div><p class="note">All figures are for the ' + esc(season.en) + ' season (' + r.days + ' days), unless stated.</p>' +

      '<section><h2><span class="n">1</span>Farm and visit details</h2><div class="table-wrap"><table class="data kv"><tbody>' +
        mrow('Farmer', f.name + (f.nameGu ? ' (' + f.nameGu + ')' : ''), 'Farmer ID', f.id) +
        mrow('Village', a.A6 || f.village, 'Taluka / District', (a.A5 || f.taluka || '') + ' / ' + (f.district || 'Mehsana')) +
        mrow('Respondent', fmtEn('A8'), 'Respondent type', fmtEn('A9')) +
        mrow('Land owned', num(r.totalV, 1) + ' vigha (' + d2(r.totalHa) + ' ha)', 'Cultivated this season', num(r.cultV, 1) + ' vigha (' + d2(r.haCult) + ' ha)') +
        mrow('Soil type', fmtEn('B5'), 'Land-use change', fmtEn('B6')) +
        mrow('Farm location', gps, 'Water source', fmtEn('E1')) +
        mrow('Visit date', App.ui.date(a.A3), 'Surveyor', u.name || '—') +
        mrow('Previous visit', r.prevVisit || 'None (baseline visit)', 'Area conversion', '1 vigha = ' + fx.VIGHA_HA + ' ha') +
      '</tbody></table></div></section>' +

      '<section><h2><span class="n">2</span>Crop-wise summary</h2>' +
        (r.cropRows.length ? '<div class="table-wrap"><table class="data"><thead><tr><th>Crop</th><th class="num">Area (vigha / ha)</th><th>Irrigation</th><th class="num">Yield (man/vigha)</th><th class="num">Production (t)</th><th class="num">N applied (kg)</th><th class="num">Fertiliser & manure (t CO₂e)</th><th class="num">Paddy CH₄ (t CO₂e)</th><th class="num">Total (t CO₂e)</th><th class="num">kg CO₂e / t produce</th></tr></thead><tbody>' + cropRows + '</tbody>' +
          '<tfoot><tr><td>Total</td><td class="num nowrap">' + num(cropTot.v, 1) + ' / ' + d2(cropTot.h) + '</td><td colspan="3"></td><td class="num">' + num(cropTot.n, 1) + '</td><td class="num">' + d3(cropTot.f) + '</td><td class="num">' + d3(cropTot.p) + '</td><td class="num">' + d3(cropTot.t) + '</td><td></td></tr></tfoot></table></div>' +
          '<p class="note">Production = yield (man/vigha) × 20 kg × area. Energy, machinery, livestock and household energy are reported at farm level in Section 3.</p>' : '<p>No crops recorded this season.</p>') + '</section>' +

      '<section><h2><span class="n">3</span>Source-wise emission breakdown</h2><div class="table-wrap"><table class="data"><thead><tr><th>Source</th><th class="num">Activity data</th><th>Conversion (factor codes)</th><th class="num">t CO₂e</th></tr></thead><tbody>' + srcRows + '</tbody>' +
        '<tfoot><tr><td colspan="3">Total emissions this season</td><td class="num">' + d3(r.emissionsT) + '</td></tr></tfoot></table></div>' +
        (r.livestockRows.length ? '<p class="note">Livestock: ' + r.livestockRows.map(x => esc(x.en) + ' ' + x.head).join(', ') + ' head, pro-rated to ' + r.days + ' days.</p>' : '') +
        (r.kwhEstimated ? '<p class="note">Electricity was estimated from pump rating, hours per day and irrigation days (no bill units given).</p>' : '') +
        (r.pumpShare < 1 ? '<p class="note">The borewell is shared by ' + Math.round(1 / r.pumpShare) + ' farmers; this farm is assigned its share.</p>' : '') +
        (r.tractorEstimated ? '<p class="note">Tractor diesel was estimated from the number of passes and area (litres not known).</p>' : '') +
        (top && r.emissionsT ? '<p>The largest source is ' + esc(top.label.toLowerCase()) + ' (' + num(top.tCO2e / r.emissionsT * 100, 0) + '% of emissions).</p>' : '') +
        (quality.length ? '<div style="margin-top:12px;padding:10px 12px;border:1px solid #EED9AA;background:#FBF6EA;border-radius:4px"><p style="margin:0 0 4px"><strong>Data quality notes.</strong> These answers fall outside the usual range and should be confirmed before the figures are relied on:</p><ul style="margin:0">' +
          quality.map(q => '<li>' + esc(q.id) + ': ' + esc(q.en) + '</li>').join('') + '</ul></div>' : '') + '</section>' +

      '<section><h2><span class="n">4</span>Carbon sinks</h2><h3 style="font-size:13px;margin:4px 0 8px">4.1 Trees (stock change of tagged trees)</h3>' +
        (r.treeRows.length ? '<div class="table-wrap"><table class="data"><thead><tr><th>Species</th><th class="num">Trees</th><th>Tag IDs</th><th class="num">GBH (cm)</th><th class="num">Height (m)</th><th class="num">Last visit GBH / H</th><th class="num">ρ (g/cm³)</th><th class="num">CO₂ per tree (kg)</th><th class="num">Stock (t CO₂)</th><th class="num">Change (t CO₂)</th></tr></thead><tbody>' + treeRows + '</tbody>' +
          '<tfoot><tr><td>Total</td><td class="num">' + num(r.treeRows.reduce((x, y) => x + y.count, 0)) + '</td><td colspan="6"></td><td class="num">' + d3(r.treeStockT) + '</td><td class="num">' + d3(r.treeSinkT) + '</td></tr></tfoot></table></div>' +
          (r.treeBaseline ? '<p class="note">First visit for these species: stock is recorded as the baseline and no sink is counted until the next visit.</p>' : '') +
          (r.treeRows.some(x => x.cutCount) ? '<p class="note">Trees cut since the last visit are counted as an emission in Section 3.</p>' : '') : '<p>No trees recorded.</p>') +
        '<h3 style="font-size:13px;margin:16px 0 8px">4.2 Soil organic carbon</h3>' +
        (soil.applies ? '<div class="table-wrap"><table class="data kv"><tbody>' +
          mrow('Tillage (K1)', fmtEn('K1'), 'Organic input (K2)', fmtEn('K2')) +
          mrow('Reference SOC (' + fmtEn('B5') + ')', soil.socRef + ' t C/ha', 'Factors', 'F_LU ' + soil.flu + ' · F_MG ' + soil.fmg + ' · F_I ' + soil.fi) +
          mrow('Years in practice (K3)', soil.years === null ? 'not recorded' : soil.years, 'Credit', soil.credited ? 'Yes (within ' + fx.SOC_D + ' years)' : 'No — practice older than ' + fx.SOC_D + ' years') +
          mrow('Area', d2(soil.haCult) + ' ha cultivated', 'Change this season', (soil.sinkT > 0 ? '+' : '') + d3(soil.sinkT) + ' t CO₂') +
          '</tbody></table></div>' + (fmtEn('K4') !== '—' ? '<p class="note">Soil sample (K4): ' + esc(fmtEn('K4')) + '. Lab SOC will verify and later replace the IPCC estimate.</p>' : '') : '<p>Soil change not calculated (tillage or input level not recorded).</p>') + '</section>' +

      '<section><h2><span class="n">5</span>Net carbon balance</h2><div class="table-wrap"><table class="data"><tbody>' +
        '<tr><td>Total greenhouse gas emissions</td><td class="num">' + d3(r.emissionsT) + ' t CO₂e</td></tr>' +
        '<tr><td>Less: tree growth since last visit</td><td class="num">− ' + d3(r.treeSinkT) + ' t CO₂</td></tr>' +
        '<tr><td>Less: soil carbon change</td><td class="num">− ' + d3(soil.sinkT) + ' t CO₂</td></tr>' +
        '</tbody><tfoot><tr><td>Net carbon balance this season</td><td class="num">' + d3(r.netT) + ' t CO₂e</td></tr></tfoot></table></div>' +
        '<p style="margin-top:10px">The farm is a <strong>' + balanceWord + '</strong> of ' + d2(Math.abs(r.netT)) + ' t CO₂e this season' + (r.intensity !== null ? ', or ' + d2(Math.abs(r.intensity)) + ' t CO₂e per hectare cultivated' : '') + '.</p>' +
        ((r.cobenefits.solarKwh || r.cobenefits.biogasCooking || r.cobenefits.biogasPlant) ? '<h3 style="font-size:13px;margin:16px 0 8px">Co-benefits (reported separately, not subtracted)</h3><ul>' +
          (r.cobenefits.solarKwh ? '<li>Rooftop/farm solar: ' + num(r.cobenefits.solarKwh) + ' kWh generated this season, avoiding about ' + d3(r.cobenefits.solarAvoidedT) + ' t CO₂ of grid electricity (I5 × ELEC).</li>' : '') +
          (r.cobenefits.biogasPlant ? '<li>Biogas plant: ' + num(r.cobenefits.biogasPlant.m3) + ' m³, ' + (r.cobenefits.biogasPlant.working === 'yes' ? 'working' : 'not working') + '.</li>' : '') +
          (r.cobenefits.biogasCooking ? '<li>Cooking on biogas ' + r.cobenefits.biogasCooking + ' months per year, replacing LPG and firewood.</li>' : '') + '</ul>' : '') + '</section>' +

      '<section><h2><span class="n">6</span>Calculation methodology</h2><ol>' +
        '<li><strong>Scope and period.</strong> Farm and household emissions and removals for one season. Season length (' + r.days + ' days for ' + esc(season.en) + ') pro-rates livestock and daily household fuel. CH₄ is converted with GWP ' + fx.GWP_CH4 + '; fertiliser factors already include N₂O (direct and indirect) and urea CO₂.</li>' +
        '<li><strong>Fertiliser and manure</strong> (per crop):<span class="formula">Urea bags × 45 × UREA · DAP bags × 50 × DAP · NPK bags × 50 × grade factor · AS bags × 50 × AS<br>Other N: kg × N% × EF_NSYN · Nano urea: bottles × NANO_N × EF_NSYN<br>FYM: trolleys × TROLLEY_FYM × FYM · Vermicompost: kg × VERMI</span></li>' +
        '<li><strong>Paddy methane:</strong><span class="formula">ha × RICE_EF × SFw × days × GWP_CH4 ÷ 1000</span></li>' +
        '<li><strong>Irrigation:</strong> bill units when given, otherwise estimated; divided among farmers sharing a borewell.<span class="formula">HP × hours/day × days × PUMP_KWH × ELEC ÷ 1000 · diesel litres × DIESEL ÷ 1000</span></li>' +
        '<li><strong>Machinery:</strong><span class="formula">litres × DIESEL · or passes × vigha × VIGHA_HA × TRACTOR_L_HA × DIESEL · harvester hours × HARV_L_HR × DIESEL · petrol × PETROL</span></li>' +
        '<li><strong>Residue burning:</strong><span class="formula">vigha × VIGHA_HA × RES t/ha × BURN ÷ 1000</span></li>' +
        '<li><strong>Livestock:</strong><span class="formula">head × (ENT + MAN) × GWP_CH4 × days ÷ 365 ÷ 1000</span></li>' +
        '<li><strong>Household energy:</strong><span class="formula">LPG cylinders × LPG_CYL × LPG · firewood kg/day × days × WOOD · dung cakes kg/day × days × DUNGCAKE</span>Solar generation is reported as avoided emission, not subtracted.</li>' +
        '<li><strong>Trees:</strong> the same tagged trees are re-measured each visit. Sink = (CO₂ per tree this visit − CO₂ per tree last visit) × number of trees; cut trees count their whole stock as an emission.<span class="formula">D = GBH ÷ π · AGB = CHAVE_A × (ρ · D² · H)^CHAVE_B · CO₂ = AGB × (1 + RS) × CF_WOOD × 44/12</span></li>' +
        '<li><strong>Soil:</strong> baseline is conventional tillage with medium input; credit applies while the practice continues, up to SOC_D years.<span class="formula">ha × SOC_REF × FLU × (F_MG × F_I − 1) ÷ SOC_D × 44/12 × days ÷ 365</span></li>' +
        '<li><strong>Limitations.</strong> Tier 1 factors carry substantial uncertainty. Results are indicative estimates for comparing farms and seasons, not for carbon-credit verification. Values marked as assumptions in Section 7 must be confirmed by the project team.</li>' +
      '</ol></section>' +

      '<section><h2><span class="n">7</span>Factors used</h2><div class="table-wrap"><table class="data"><thead><tr><th>Code</th><th>Parameter</th><th class="num">Value</th><th>Unit</th><th>Source</th></tr></thead><tbody>' +
        factorsUsed.map(m => '<tr><td class="nowrap" style="font-size:12px">' + esc(m.key) + '</td><td>' + esc(m.label) + '</td><td class="num">' + esc(String(fx[m.key])) + (fx[m.key] !== m.value ? ' *' : '') + '</td><td>' + esc(m.unit) + '</td><td style="font-size:12px">' + esc(m.ref) + '</td></tr>').join('') +
        '</tbody></table></div>' + (factorsUsed.some(m => fx[m.key] !== m.value) ? '<p class="note">* Value changed from the default in this project\'s settings.</p>' : '') +
        '<p class="note">IPCC (2006) Guidelines for National Greenhouse Gas Inventories, Vol. 4 (AFOLU). IPCC (2014) Fifth Assessment Report, WG1 Ch. 8. Chave, J. et al. (2014) Improved allometric models to estimate the aboveground biomass of tropical trees. Global Change Biology 20: 3177–3190.</p></section>' +

      '<section style="margin-top:36px;display:grid;grid-template-columns:1fr 1fr;gap:32px;font-size:13px">' +
        '<div><div style="border-top:1px solid #9AA59D;padding-top:6px">Surveyor: ' + esc(u.name || '') + '</div></div><div><div style="border-top:1px solid #9AA59D;padding-top:6px">Reviewed by (name, signature, date)</div></div></section>';

    el.innerHTML += reportShell(body);
    wire();

    function reportShell(inner) {
      return '<div class="report-toolbar"><a class="btn" href="#/reports">' + App.icon('arrowLeft', 'icon-sm') + esc(t('All reports')) + '</a>' +
        '<div class="row wrap"><a class="btn" href="#/survey/' + s.id + '/review">' + App.icon('eye', 'icon-sm') + esc(t('Survey answers')) + '</a><button class="btn btn-primary" id="pdf">' + App.icon('download', 'icon-sm') + esc(t('Export PDF')) + '</button></div></div>' +
        '<article class="report" id="report">' +
        '<header class="report-head"><div><div class="report-org">' + esc(set.institution || 'GTU ITR') + '</div><h1>GTU ITR — Farm Carbon Assessment Report</h1><p class="muted" style="margin-top:4px">' + esc(set.project || 'Farm Carbon Survey') + ' · ' + esc(season.en) + '</p></div>' +
        '<div class="report-id">Report no. <strong>' + esc(s.id) + '</strong><br>Farmer ID <strong>' + esc(f.id) + '</strong><br>Visit date <strong>' + esc(App.ui.date(a.A3)) + '</strong><br>Generated <strong>' + esc(App.ui.date(new Date().toISOString())) + '</strong>' + (s.status !== 'submitted' ? '<br><strong style="color:var(--warning)">PROVISIONAL</strong>' : '') + '</div></header>' +
        inner +
        '<footer class="report-foot"><span>GTU ITR — Farm Carbon Survey · ' + esc(s.id) + '</span><span>Indicative Tier 1 estimates · one season</span></footer></article>';
    }
    function wire() {
      el.querySelector('#pdf').onclick = () => {
        App.ui.toast(t('In the print window, choose "Save as PDF" as the destination.'), 'info');
        const old = document.title; document.title = 'Carbon-report-' + s.id;
        setTimeout(() => { window.print(); document.title = old; }, 150);
      };
    }
    function mrow(k1, v1, k2, v2) { return '<tr><td class="muted" style="width:18%">' + esc(k1) + '</td><td style="width:32%"><strong style="font-weight:500">' + esc(v1) + '</strong></td><td class="muted" style="width:18%">' + esc(k2) + '</td><td><strong style="font-weight:500">' + esc(v2) + '</strong></td></tr>'; }
  };
  /* =============================================================== Analytics */
  const an = { season: null, taluka: '' };
  App.pages.analytics = function ({ el }) {
    App.setHeader([{ label: t('Analytics') }]);
    if (an.season === null) an.season = store.settings().currentSeason;
    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(t('Analytics')) + '</h1><p class="page-sub">' + esc(t('Compare emissions and sinks across talukas, crops and seasons. Completed surveys only.')) + '</p></div></div>' +
      '<div class="panel" style="margin-bottom:16px"><div class="toolbar" style="border-bottom:0">' +
        '<div class="field-inline"><label class="label" for="an-season">' + esc(t('Season')) + '</label><select class="select" id="an-season">' + App.ui.options(store.seasons().map(s => ({ v: s.id, l: L(s) })).reverse(), an.season) + '</select></div>' +
        '<div class="field-inline"><label class="label" for="an-taluka">' + esc(t('Taluka')) + '</label><select class="select" id="an-taluka">' + App.ui.options(store.talukas().map(x => ({ v: x.en, l: L(x) })), an.taluka, t('All talukas')) + '</select></div>' +
      '</div></div><div id="an-body"></div>';
    const $ = id => el.querySelector('#' + id);

    function draw() {
      const inTaluka = s => { const f = store.farmer(s.farmerId); return f && (!an.taluka || f.taluka === an.taluka); };
      const tot = App.seasonTotals(an.season, inTaluka);
      if (!tot.count) { $('an-body').innerHTML = '<div class="panel">' + App.ui.empty('barChart', t('No completed surveys for this selection'), t('Choose another season or taluka.')) + '</div>'; return; }

      // per taluka
      const tk = {};
      tot.surveys.forEach(s => {
        const f = store.farmer(s.farmerId); const r = store.assess(s);
        const k = f.taluka; tk[k] = tk[k] || { n: 0, ha: 0, em: 0, tr: 0, so: 0 };
        tk[k].n++; tk[k].ha += r.haCult; tk[k].em += r.emissionsT; tk[k].tr += r.treeSinkT; tk[k].so += r.soil.sinkT;
      });
      const tkRows = Object.keys(tk).map(k => ({ k, label: store.talukaLabel(k), ...tk[k], net: tk[k].em - tk[k].tr - tk[k].so })).sort((a, b) => (b.net / b.ha) - (a.net / a.ha));

      // nitrogen per ha by crop
      const crop = {};
      tot.surveys.forEach(s => store.assess(s).cropRows.forEach(c => { if (!c.areaHa) return; crop[c.crop] = crop[c.crop] || { n: 0, ha: 0 }; crop[c.crop].n += c.nKg; crop[c.crop].ha += c.areaHa; }));
      const cropData = Object.keys(crop).map(k => ({ label: optName(App.Q.CROPS, k), value: crop[k].n / crop[k].ha, ha: crop[k].ha })).sort((a, b) => b.value - a.value);

      // source share
      const srcData = App.calc.GROUPS.map(g => ({ label: L(g), value: tot.emissions ? tot.groups[g.key] / tot.emissions * 100 : 0, t: tot.groups[g.key] })).sort((a, b) => b.value - a.value);

      // intensity by season
      const seasonData = store.seasons().map(se => { const x = App.seasonTotals(se.id, inTaluka); return { label: L(se), value: x.ha ? +(x.emissions / x.ha).toFixed(2) : 0, current: se.id === an.season, n: x.count }; });

      $('an-body').innerHTML =
        '<section class="stat-strip">' +
          stat(t('Surveys analysed'), num(tot.count), t('{n} farms', { n: tot.count })) +
          stat(t('Area covered'), num(tot.ha, 1) + '<span class="unit">ha</span>', num(tot.vigha, 1) + ' ' + t('Vigha')) +
          stat(t('Mean emissions'), num(tot.emissions / tot.ha, 2) + '<span class="unit">t CO₂e/ha</span>', num(tot.emissions, 1) + ' t CO₂e ' + t('in total')) +
          stat(t('Mean net balance'), num(tot.net / tot.ha, 2) + '<span class="unit">t CO₂e/ha</span>', t('after tree and soil removals')) +
        '</section>' +
        '<div class="grid grid-2 mt-16">' +
          App.charts.card({ id: 'an-tk', title: t('Net carbon balance by taluka'), sub: 't CO₂e ' + t('per hectare per year'), chart: App.charts.hbar(tkRows.map(x => ({ label: x.label, value: x.net / x.ha, display: num(x.net / x.ha, 2), tip: x.label + ': ' + num(x.net / x.ha, 2) + ' t CO₂e/ha · ' + x.n + ' ' + t('farms') }))),
            tableHtml: App.charts.table([t('Taluka'), t('Farms'), 't CO₂e/ha'], tkRows.map(x => [x.label, x.n, num(x.net / x.ha, 2)])) }) +
          App.charts.card({ id: 'an-src', title: t('Share of emissions by source'), sub: t('Percent of total CO₂e'), chart: App.charts.hbar(srcData.map(d => ({ label: d.label, value: d.value, display: num(d.value, 1) + '%' }))),
            tableHtml: App.charts.table([t('Source'), '%', 't CO₂e'], srcData.map(d => [d.label, num(d.value, 1), num(d.t, 2)])) }) +
          App.charts.card({ id: 'an-n', title: t('Nitrogen applied by crop'), sub: 'kg N ' + t('per hectare (synthetic fertiliser)'), chart: App.charts.hbar(cropData.map(d => ({ label: d.label, value: d.value, display: num(d.value, 0), tip: d.label + ': ' + num(d.value, 0) + ' kg N/ha · ' + num(d.ha, 1) + ' ha' })), { alt: true }),
            tableHtml: App.charts.table([t('Crop'), 'kg N/ha', 'ha'], cropData.map(d => [d.label, num(d.value, 0), num(d.ha, 1)])) }) +
          App.charts.card({ id: 'an-season', title: t('Emission intensity by season'), sub: 't CO₂e ' + t('per hectare'), chart: App.charts.columns(seasonData.map(d => ({ ...d, tip: d.label + ': ' + num(d.value, 2) + ' t CO₂e/ha · ' + d.n + ' ' + t('surveys') }))),
            tableHtml: App.charts.table([t('Season'), 't CO₂e/ha', t('Surveys')], seasonData.map(d => [d.label, num(d.value, 2), d.n])), note: t('Seasons with no completed surveys show zero.') }) +
        '</div>' +
        '<section class="panel mt-16"><div class="panel-head"><div><h2 class="section-title">' + esc(t('Taluka summary')) + '</h2><p class="section-sub">' + esc(L(store.season(an.season))) + '</p></div><button class="btn btn-sm" id="an-export">' + App.icon('download', 'icon-sm') + esc(t('Export CSV')) + '</button></div>' +
          '<div class="table-wrap"><table class="data stackable"><thead><tr><th>' + esc(t('Taluka')) + '</th><th class="num">' + esc(t('Farms')) + '</th><th class="num">' + esc(t('Area (ha)')) + '</th><th class="num">' + esc(t('Emissions')) + ' (t CO₂e)</th><th class="num">' + esc(t('Trees')) + ' (t CO₂)</th><th class="num">' + esc(t('Soil')) + ' (t CO₂)</th><th class="num">' + esc(t('Net')) + ' (t CO₂e)</th><th class="num">t CO₂e/ha</th></tr></thead><tbody>' +
          tkRows.map(x => '<tr><td class="cell-title" data-label="">' + esc(x.label) + '</td><td class="num" data-label="' + esc(t('Farms')) + '">' + x.n + '</td><td class="num" data-label="' + esc(t('Area (ha)')) + '">' + num(x.ha, 1) + '</td><td class="num" data-label="' + esc(t('Emissions')) + '">' + num(x.em, 2) + '</td><td class="num" data-label="' + esc(t('Trees')) + '">' + num(x.tr, 2) + '</td><td class="num" data-label="' + esc(t('Soil')) + '">' + num(x.so, 2) + '</td><td class="num" data-label="' + esc(t('Net')) + '"><strong>' + num(x.net, 2) + '</strong></td><td class="num" data-label="t CO₂e/ha">' + num(x.net / x.ha, 2) + '</td></tr>').join('') +
          '</tbody><tfoot><tr><td>' + esc(t('Total')) + '</td><td class="num">' + tot.count + '</td><td class="num">' + num(tot.ha, 1) + '</td><td class="num">' + num(tot.emissions, 2) + '</td><td class="num">' + num(tot.trees, 2) + '</td><td class="num">' + num(tot.soil, 2) + '</td><td class="num">' + num(tot.net, 2) + '</td><td class="num">' + num(tot.net / tot.ha, 2) + '</td></tr></tfoot></table></div></section>';

      $('an-export').onclick = () => {
        App.ui.download('taluka-summary-' + an.season + '.csv', App.ui.csv(['Taluka', 'Farms', 'Area (ha)', 'Emissions (t CO2e)', 'Tree removals (t CO2)', 'Soil change (t CO2)', 'Net (t CO2e)', 't CO2e/ha'],
          tkRows.map(x => [x.k, x.n, x.ha.toFixed(2), x.em.toFixed(3), x.tr.toFixed(3), x.so.toFixed(3), x.net.toFixed(3), (x.net / x.ha).toFixed(3)])), 'text/csv');
        App.ui.toast(t('Taluka summary exported.'));
      };
    }
    function stat(label, value, sub) { return '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value">' + value + '</div><div class="stat-sub">' + esc(sub) + '</div></div>'; }
    $('an-season').onchange = e => { an.season = e.target.value; draw(); };
    $('an-taluka').onchange = e => { an.taluka = e.target.value; draw(); };
    draw();
  };
})();
