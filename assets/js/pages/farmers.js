/* Farmer directory, profile and registration form. */
(function () {
  const { esc, num } = App.ui;
  const t = (s, v) => App.t(s, v);
  const store = App.store;
  const PAGE = 10;
  const state = { q: '', taluka: '', village: '', status: '', sort: { key: 'id', dir: 'asc' }, page: 1 };

  function lastSurvey(fid) { return store.surveysFor(fid)[0]; }
  function lastSubmitted(fid) { return store.surveysFor(fid).find(s => s.status === 'submitted'); }

  /* =============================================================== Directory */
  App.pages.farmers = function ({ el, query }) {
    App.setHeader([{ label: t('Farmers') }]);
    if (query.get('taluka') !== null) { state.taluka = query.get('taluka'); state.page = 1; }

    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(t('Farmers')) + '</h1><p class="page-sub">' + esc(t('Registered farmers and their survey status for {s}.', { s: App.ui.label(store.currentSeason()) })) + '</p></div>' +
      '<div class="page-actions"><button class="btn" id="export">' + App.icon('download', 'icon-sm') + esc(t('Export CSV')) + '</button><a class="btn btn-primary" href="#/farmers/new">' + App.icon('plus', 'icon-sm') + esc(t('Add farmer')) + '</a></div></div>' +
      '<div class="panel"><div class="toolbar">' +
        '<div class="search">' + App.icon('search', 'icon-sm') + '<label class="sr-only" for="f-q">' + esc(t('Search by farmer name or ID')) + '</label><input class="input" id="f-q" type="search" placeholder="' + esc(t('Search by farmer name, ID or mobile')) + '" value="' + esc(state.q) + '"></div>' +
        '<label class="sr-only" for="f-taluka">' + esc(t('Taluka')) + '</label><select class="select" id="f-taluka">' + App.ui.options(store.talukas().map(x => ({ v: x.en, l: App.ui.label(x) })), state.taluka, t('All talukas')) + '</select>' +
        '<label class="sr-only" for="f-village">' + esc(t('Village')) + '</label><select class="select" id="f-village"></select>' +
        '<label class="sr-only" for="f-status">' + esc(t('Survey status')) + '</label><select class="select" id="f-status">' + App.ui.options([
          { v: 'submitted', l: t('Completed') }, { v: 'draft', l: t('In progress') }, { v: 'correction', l: t('Needs correction') }, { v: 'none', l: t('Not surveyed') }], state.status, t('All statuses')) + '</select>' +
        '<button class="btn btn-ghost btn-sm" id="f-clear"' + (state.q || state.taluka || state.village || state.status ? '' : ' hidden') + '>' + esc(t('Clear filters')) + '</button>' +
      '</div><div id="f-table"></div></div>';

    const $ = id => el.querySelector('#' + id);
    const fillVillages = () => { $('f-village').innerHTML = App.ui.options(store.villages(state.taluka), state.village, t('All villages')); };
    fillVillages();

    function rows() {
      const q = state.q.trim().toLowerCase();
      let list = store.farmers().map(f => {
        const ls = lastSurvey(f.id);
        return { f, status: store.farmerStatus(f.id), last: ls ? (ls.answers.A3 || ls.createdAt.slice(0, 10)) : null };
      }).filter(r => (!q || (r.f.name + ' ' + r.f.nameGu + ' ' + r.f.id + ' ' + r.f.mobile).toLowerCase().includes(q)) &&
        (!state.taluka || r.f.taluka === state.taluka) && (!state.village || r.f.village === state.village) && (!state.status || r.status === state.status));
      return App.ui.sortRows(list, state.sort, {
        id: r => r.f.id, name: r => r.f.name, village: r => r.f.village, taluka: r => r.f.taluka,
        land: r => Number(r.f.totalLand) || 0, last: r => r.last, status: r => ({ correction: 0, draft: 1, none: 2, submitted: 3 })[r.status]
      });
    }

    function draw() {
      const list = rows();
      const pages = Math.max(1, Math.ceil(list.length / PAGE));
      state.page = Math.min(state.page, pages);
      const slice = list.slice((state.page - 1) * PAGE, state.page * PAGE);
      $('f-clear').hidden = !(state.q || state.taluka || state.village || state.status);
      if (!list.length) {
        $('f-table').innerHTML = store.farmers().length
          ? App.ui.empty('search', t('No farmers match these filters'), t('Try a different name or clear the filters.'), '<button class="btn" data-clear>' + esc(t('Clear filters')) + '</button>')
          : App.ui.empty('users', t('No farmers registered yet'), t('Register a farmer before starting their survey.'), '<a class="btn btn-primary" href="#/farmers/new">' + esc(t('Add farmer')) + '</a>');
        return;
      }
      const s = state.sort;
      $('f-table').innerHTML = '<div class="table-wrap"><table class="data stackable"><thead><tr>' +
        App.ui.th(t('Farmer ID'), 'id', s) + App.ui.th(t('Farmer name'), 'name', s) + App.ui.th(t('Village'), 'village', s) + App.ui.th(t('Taluka'), 'taluka', s) +
        '<th>' + esc(t('Mobile')) + '</th>' + App.ui.th(t('Total land (Vigha)'), 'land', s, { num: true }) + App.ui.th(t('Last survey'), 'last', s) + App.ui.th(t('Survey status'), 'status', s) +
        '<th><span class="sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
        slice.map(r => {
          const f = r.f; const cur = store.currentSurveyFor(f.id);
          const items = [
            { label: t('View farmer'), icon: 'eye', href: '#/farmers/' + f.id },
            { label: t('Edit farmer'), icon: 'edit', href: '#/farmers/' + f.id + '/edit' },
            '-',
            cur ? { label: cur.status === 'submitted' ? t('View survey') : t('Continue survey'), icon: cur.status === 'submitted' ? 'fileCheck' : 'play', href: '#/survey/' + cur.id }
              : { label: t('Start new survey'), icon: 'clipboardPlus', href: '#/survey/new?farmer=' + f.id }
          ];
          return '<tr><td class="id-cell" data-label="' + esc(t('Farmer ID')) + '">' + esc(f.id) + '</td>' +
            '<td class="cell-title" data-label=""><a class="row-link" href="#/farmers/' + f.id + '">' + esc(App.ui.fname(f)) + '</a><div class="sub' + (App.i18n.lang === 'gu' ? '' : ' gu" lang="gu') + '">' + esc(App.i18n.lang === 'gu' ? (f.nameGu ? f.name : '') : (f.nameGu || '')) + '</div></td>' +
            '<td data-label="' + esc(t('Village')) + '">' + esc(f.village) + '</td><td data-label="' + esc(t('Taluka')) + '">' + esc(store.talukaLabel(f.taluka)) + '</td>' +
            '<td data-label="' + esc(t('Mobile')) + '" class="num nowrap" style="text-align:left">' + esc(f.mobile.replace(/(\d{5})(\d{5})/, '$1 $2')) + '</td>' +
            '<td data-label="' + esc(t('Total land (Vigha)')) + '" class="num">' + num(f.totalLand, 1) + '</td>' +
            '<td data-label="' + esc(t('Last survey')) + '" class="nowrap">' + esc(App.ui.date(r.last)) + '</td>' +
            '<td data-label="' + esc(t('Survey status')) + '">' + App.ui.status(r.status) + '</td>' +
            '<td class="actions" data-label="">' + App.ui.menu(items, t('Actions for {n}', { n: f.name })) + '</td></tr>';
        }).join('') + '</tbody></table></div>' + App.ui.pagination(list.length, state.page, PAGE);
    }

    $('f-q').addEventListener('input', App.ui.debounce(e => { state.q = e.target.value; state.page = 1; draw(); }, 150));
    $('f-taluka').onchange = e => { state.taluka = e.target.value; state.village = ''; state.page = 1; fillVillages(); draw(); };
    $('f-village').onchange = e => { state.village = e.target.value; state.page = 1; draw(); };
    $('f-status').onchange = e => { state.status = e.target.value; state.page = 1; draw(); };
    const clear = () => { Object.assign(state, { q: '', taluka: '', village: '', status: '', page: 1 }); App.rerender(); };
    $('f-clear').onclick = clear;
    el.addEventListener('click', e => {
      const sb = e.target.closest('[data-sort]'); if (sb) { App.ui.toggleSort(state.sort, sb.dataset.sort); draw(); return; }
      const pb = e.target.closest('[data-page]'); if (pb && !pb.disabled) { state.page = +pb.dataset.page; draw(); el.querySelector('.panel').scrollIntoView({ block: 'start' }); return; }
      if (e.target.closest('[data-clear]')) clear();
    });
    $('export').onclick = () => {
      const list = rows();
      App.ui.download('farmers-' + App.ui.today() + '.csv', App.ui.csv(
        ['Farmer ID', 'Name', 'Name (Gujarati)', 'Village', 'Taluka', 'District', 'Mobile', 'Total land (Vigha)', 'Last survey', 'Status (' + App.ui.label(store.currentSeason()) + ')'],
        list.map(r => [r.f.id, r.f.name, r.f.nameGu, r.f.village, r.f.taluka, r.f.district, r.f.mobile, r.f.totalLand, r.last || '', r.status])), 'text/csv');
      App.ui.toast(t('Exported {n} farmers.', { n: list.length }));
    };
    draw();
  };

  /* =============================================================== Profile */
  App.pages.farmerProfile = function ({ el, params, query }) {
    const f = store.farmer(params[0]);
    if (!f) { el.innerHTML = '<div class="panel">' + App.ui.empty('users', t('Farmer not found'), t('This farmer may have been removed.'), '<a class="btn" href="#/farmers">' + esc(t('Back to farmers')) + '</a>') + '</div>'; App.setHeader([{ label: t('Farmers'), href: '#/farmers' }, { label: t('Not found') }]); return; }
    App.setHeader([{ label: t('Farmers'), href: '#/farmers' }, { label: f.name }]);
    const tab = query.get('tab') || 'personal';
    const surveys = store.surveysFor(f.id);
    const latest = lastSubmitted(f.id);
    const a = latest ? latest.answers : {};
    const cur = store.currentSurveyFor(f.id);
    const E = App.engine, Q = App.Q.byId;
    const fmt = id => { const q = Q[id]; const v = E.format(q, a[id], a, latest); return v || '—'; };
    const vha = (store.settings().factors || {}).VIGHA_HA || App.calc.DEFAULT_FACTORS.VIGHA_HA;

    const primary = cur
      ? (cur.status === 'submitted' ? '<a class="btn" href="#/reports/' + cur.id + '">' + App.icon('fileText', 'icon-sm') + esc(t('View report')) + '</a>' : '<a class="btn btn-primary" href="#/survey/' + cur.id + '">' + App.icon('play', 'icon-sm') + esc(t('Continue survey')) + '</a>')
      : '<a class="btn btn-primary" href="#/survey/new?farmer=' + f.id + '">' + App.icon('clipboardPlus', 'icon-sm') + esc(t('Start new survey')) + '</a>';
    const menuItems = [{ label: t('Edit farmer'), icon: 'edit', href: '#/farmers/' + f.id + '/edit' }];
    if (App.isAdmin()) menuItems.push('-', { label: t('Delete farmer'), icon: 'trash', action: 'delete-farmer', danger: true });

    const tabs = [['personal', t('Personal information')], ['farm', t('Farm information')], ['history', t('Survey history'), surveys.length], ['emissions', t('Emission calculations'), surveys.filter(s => s.status === 'submitted').length]];

    let body = '';
    if (tab === 'personal') {
      body = '<div class="panel"><div class="panel-body"><dl class="dl">' +
        dd(t('Farmer ID'), f.id) + dd(t('Name (English)'), f.name) + '<dt>' + esc(t('Name (Gujarati)')) + '</dt><dd lang="gu" class="gu">' + esc(f.nameGu || '—') + '</dd>' +
        dd(t('Gender'), f.gender === 'F' ? t('Female') : f.gender === 'M' ? t('Male') : '—') +
        dd(t('Mobile number'), f.mobile) + dd(t('Village'), f.village) + dd(t('Taluka'), store.talukaLabel(f.taluka)) + dd(t('District'), f.district || '—') +
        dd(t('Respondent type'), fmt('A9')) + dd(t('Last respondent'), fmt('A8')) +
        dd(t('Registered on'), App.ui.date(f.createdAt)) + (f.notes ? dd(t('Notes'), f.notes) : '') +
        '</dl>' + (latest ? '<p class="meta mt-16">' + esc(t('Respondent details come from survey {id}.', { id: latest.id })) + '</p>' : '') + '</div></div>';
    } else if (tab === 'farm') {
      const crops = (a.crops || []).map(c => E.cropName(c));
      const animals = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7'].filter(k => Number(a[k]) > 0).map(k => Q[k].en.split(' – ')[0].split(' (')[0] + ': ' + a[k]);
      const trees = (a.trees || []).reduce((s, x) => s + (Number(x.J3) || 0), 0);
      body = '<div class="panel"><div class="panel-body"><dl class="dl">' +
        dd(t('Total land'), num(f.totalLand, 1) + ' ' + t('Vigha') + ' (' + num(f.totalLand * vha, 2) + ' ha)') +
        dd(t('Cultivated last visit'), a.B2 ? fmt('B2') : '—') +
        dd(t('Land record (7/12)'), f.landRecord || '—') + dd(t('Soil type'), fmt('B5')) + dd(t('Farm location'), fmt('A7')) +
        dd(t('Crops (latest survey)'), crops.length ? crops.join('; ') : '—') + dd(t('Irrigation'), a.E1 ? fmt('E1') + (a.E2 ? ' · ' + fmt('E2') : '') : '—') +
        dd(t('Livestock'), animals.length ? animals.join(', ') : '—') + dd(t('Trees on farm'), trees ? num(trees) + ' ' + t('trees') + ' · ' + (a.trees || []).length + ' ' + t('species') : '—') +
        dd(t('Tillage'), fmt('K1')) + dd(t('Organic input level'), fmt('K2')) +
        '</dl>' + (latest ? '<p class="meta mt-16">' + esc(t('Farm details from the latest completed survey ({id}, {s}).', { id: latest.id, s: store.seasonLabel(latest.season) })) + '</p>' : '<p class="meta mt-16">' + esc(t('Complete a survey to see crop, livestock and tree details.')) + '</p>') + '</div></div>';
    } else if (tab === 'history') {
      body = '<div class="panel">' + (surveys.length ? '<div class="table-wrap"><table class="data stackable"><thead><tr><th>' + esc(t('Survey ID')) + '</th><th>' + esc(t('Season')) + '</th><th>' + esc(t('Survey date')) + '</th><th>' + esc(t('Surveyor')) + '</th><th>' + esc(t('Status')) + '</th><th class="num">' + esc(t('Progress')) + '</th><th><span class="sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
        surveys.map(s => {
          const p = E.progress(s); const u = store.user(s.surveyorId) || {};
          return '<tr><td class="cell-title" data-label=""><a class="row-link" href="#/survey/' + s.id + '">' + esc(s.id) + '</a></td><td data-label="' + esc(t('Season')) + '">' + esc(store.seasonLabel(s.season)) + '</td>' +
            '<td data-label="' + esc(t('Survey date')) + '">' + esc(App.ui.date(s.answers.A3 || s.createdAt)) + '</td><td data-label="' + esc(t('Surveyor')) + '">' + esc(u.name || '—') + '</td>' +
            '<td data-label="' + esc(t('Status')) + '">' + App.ui.status(s.status) + '</td><td data-label="' + esc(t('Progress')) + '" class="num">' + p.pct + '%</td>' +
            '<td class="actions" data-label="">' + (s.status === 'submitted' ? '<a class="btn btn-sm" href="#/reports/' + s.id + '">' + esc(t('Report')) + '</a>' : '<a class="btn btn-sm" href="#/survey/' + s.id + '">' + esc(t('Continue')) + '</a>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : App.ui.empty('clipboardList', t('No surveys yet'), t('Start the first survey for this farmer.'), '<a class="btn btn-primary" href="#/survey/new?farmer=' + f.id + '">' + esc(t('Start new survey')) + '</a>')) + '</div>';
    } else {
      const subs = surveys.filter(s => s.status === 'submitted').sort((x, y) => x.season.localeCompare(y.season));
      body = '<div class="panel">' + (subs.length ? '<div class="table-wrap"><table class="data stackable"><thead><tr><th>' + esc(t('Season')) + '</th><th>' + esc(t('Survey')) + '</th><th class="num">' + esc(t('Emissions')) + ' (t CO₂e)</th><th class="num">' + esc(t('Removals')) + ' (t CO₂)</th><th class="num">' + esc(t('Net balance')) + ' (t CO₂e)</th><th class="num">t CO₂e / ha</th><th><span class="sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
        subs.map(s => {
          const r = store.assess(s);
          return '<tr><td class="cell-title" data-label="">' + esc(store.seasonLabel(s.season)) + '</td><td class="id-cell" data-label="' + esc(t('Survey')) + '">' + esc(s.id) + '</td>' +
            '<td class="num" data-label="' + esc(t('Emissions')) + '">' + num(r.emissionsT, 2) + '</td><td class="num" data-label="' + esc(t('Removals')) + '">' + num(r.sinksT, 2) + '</td>' +
            '<td class="num" data-label="' + esc(t('Net balance')) + '"><strong>' + num(r.netT, 2) + '</strong></td><td class="num" data-label="t CO₂e / ha">' + (r.intensity === null ? '—' : num(r.intensity, 2)) + '</td>' +
            '<td class="actions" data-label=""><a class="btn btn-sm" href="#/reports/' + s.id + '">' + esc(t('View report')) + '</a></td></tr>';
        }).join('') + '</tbody></table></div><p class="meta" style="padding:10px 16px;border-top:1px solid var(--border)">' + esc(t('Calculated with the emission factors currently set in Settings.')) + '</p>'
        : App.ui.empty('fileText', t('No calculations yet'), t('Emission calculations appear after a survey is submitted.'))) + '</div>';
    }

    el.innerHTML =
      '<div class="page-head"><div><div class="row wrap" style="gap:10px"><h1 class="page-title">' + esc(f.name) + '</h1><span class="gu muted" lang="gu" style="font-size:16px">' + esc(f.nameGu || '') + '</span></div>' +
      '<p class="page-sub">' + esc(f.id) + ' · ' + esc(f.village) + ', ' + esc(store.talukaLabel(f.taluka)) + ' · ' + esc(f.mobile) + ' · ' + App.ui.status(store.farmerStatus(f.id)) + '</p></div>' +
      '<div class="page-actions">' + primary + App.ui.menu(menuItems, t('More actions')) + '</div></div>' +
      '<div class="tabs" role="tablist">' + tabs.map(([k, l, c]) => '<a class="tab" role="tab" href="#/farmers/' + f.id + '?tab=' + k + '" aria-selected="' + (k === tab) + '">' + esc(l) + (c !== undefined ? '<span class="count">' + c + '</span>' : '') + '</a>').join('') + '</div>' +
      body;

    el.addEventListener('click', async e => {
      if (e.target.closest('[data-action="delete-farmer"]')) {
        const ok = await App.ui.confirm({ title: t('Delete this farmer?'), body: esc(t('{name} and all {n} of their surveys will be permanently removed. This cannot be undone.', { name: f.name, n: surveys.length })), confirmText: t('Delete farmer'), danger: true });
        if (ok) { store.deleteFarmer(f.id); App.ui.toast(t('Farmer deleted.')); App.go('#/farmers'); }
      }
    });
    function dd(k, v) { return '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>'; }
  };

  /* =============================================================== Add / edit */
  App.pages.farmerForm = function ({ el, params }) {
    const editing = params[0] ? store.farmer(params[0]) : null;
    if (params[0] && !editing) { App.go('#/farmers'); return; }
    const f = editing ? { ...editing } : { id: '', name: '', nameGu: '', gender: '', mobile: '', village: '', taluka: '', district: 'Mehsana', totalLand: '', landRecord: '', notes: '' };
    App.setHeader(editing ? [{ label: t('Farmers'), href: '#/farmers' }, { label: f.name, href: '#/farmers/' + f.id }, { label: t('Edit') }] : [{ label: t('Farmers'), href: '#/farmers' }, { label: t('Add farmer') }]);
    el.classList.add('narrow');

    const field = (id, label, input, hint, full) => '<div class="field' + (full ? ' full' : '') + '" id="fld-' + id + '"><label for="' + id + '">' + label + '</label>' + input + (hint ? '<span class="hint">' + esc(hint) + '</span>' : '') + '<span class="field-error" id="err-' + id + '" hidden></span></div>';
    const req = s => esc(s) + ' <span style="color:var(--error)" aria-hidden="true">*</span>';
    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(editing ? t('Edit farmer') : t('Add farmer')) + '</h1><p class="page-sub" id="id-preview">' + esc(editing ? t('Farmer ID {id} stays the same on every visit.', { id: f.id }) : t('The farmer ID is assigned from the taluka and village (TALUKA-VILLAGE-001).')) + '</p></div></div>' +
      '<form id="farmer-form" class="panel" novalidate><div class="panel-head"><h2 class="section-title">' + esc(t('Personal information')) + '</h2><span class="meta">' + esc(t('* Required')) + '</span></div><div class="panel-body"><div class="form-grid">' +
        field('name', req(t('Full name (English)')), '<input class="input" id="name" autocomplete="off" value="' + esc(f.name) + '" required>') +
        field('nameGu', esc(t('Full name (Gujarati)')), '<input class="input gu" lang="gu" id="nameGu" autocomplete="off" value="' + esc(f.nameGu) + '">') +
        field('mobile', req(t('Mobile number')), '<input class="input" id="mobile" inputmode="numeric" maxlength="10" autocomplete="off" value="' + esc(f.mobile) + '">', t('10 digits, without +91')) +
        field('gender', esc(t('Gender')), '<select class="select" id="gender">' + App.ui.options([{ v: 'M', l: t('Male') }, { v: 'F', l: t('Female') }, { v: 'O', l: t('Other') }], f.gender, t('Select')) + '</select>') +
      '</div></div>' +
      '<div class="panel-head" style="border-top:1px solid var(--border)"><h2 class="section-title">' + esc(t('Location and land')) + '</h2></div><div class="panel-body"><div class="form-grid">' +
        field('taluka', req(t('Taluka')), '<select class="select" id="taluka">' + App.ui.options(App.Q.TALUKAS.map(x => ({ v: x.v, l: App.ui.label(x) })), f.taluka, t('Select taluka')) + '</select>') +
        field('village', req(t('Village')), '<input class="input" id="village" list="village-list" autocomplete="off" value="' + esc(f.village) + '"><datalist id="village-list"></datalist>', t('Choose from the list or type a new village.')) +
        field('district', esc(t('District')), '<input class="input" id="district" value="' + esc(f.district) + '">') +
        field('landRecord', esc(t('Land record (7/12) survey number')), '<input class="input" id="landRecord" value="' + esc(f.landRecord) + '">') +
        field('totalLand', req(t('Total land')), '<div class="input-group"><input class="input" id="totalLand" inputmode="decimal" value="' + esc(f.totalLand) + '"><span class="addon">' + esc(t('Vigha')) + '</span></div>') +
        field('notes', esc(t('Notes')), '<textarea class="textarea" id="notes">' + esc(f.notes) + '</textarea>', null, true) +
      '</div></div>' +
      '<div class="panel-foot"><a class="btn" href="' + (editing ? '#/farmers/' + f.id : '#/farmers') + '">' + esc(t('Cancel')) + '</a>' +
      (editing ? '' : '<button class="btn" type="submit" data-then="survey">' + esc(t('Save and start survey')) + '</button>') +
      '<button class="btn btn-primary" type="submit">' + esc(editing ? t('Save changes') : t('Save farmer')) + '</button></div></form>';

    const $ = id => el.querySelector('#' + id);
    const fillVillages = () => { $('village-list').innerHTML = store.villages($('taluka').value).map(v => '<option value="' + esc(v) + '">').join(''); };
    fillVillages();
    const preview = () => {
      if (editing) return;
      const ta = $('taluka').value, vi = $('village').value.trim();
      $('id-preview').textContent = ta && vi ? t('Farmer ID will be {id}.', { id: store.nextFarmerId(ta, vi) }) : t('The farmer ID is assigned from the taluka and village (TALUKA-VILLAGE-001).');
    };
    $('taluka').onchange = () => { fillVillages(); preview(); };
    $('village').addEventListener('input', preview);
    $('mobile').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); });

    $('farmer-form').addEventListener('submit', e => {
      e.preventDefault();
      const then = e.submitter && e.submitter.dataset.then;
      const v = id => $(id).value.trim();
      const errors = {};
      if (!v('name')) errors.name = t('Enter the farmer\'s name.');
      if (!/^[6-9]\d{9}$/.test(v('mobile'))) errors.mobile = t('Enter a 10-digit mobile number starting with 6, 7, 8 or 9.');
      else if (store.farmers().some(x => x.mobile === v('mobile') && x.id !== f.id)) errors.mobile = t('This mobile number is already registered to another farmer.');
      if (!v('taluka')) errors.taluka = t('Select a taluka.');
      if (!v('village')) errors.village = t('Enter the village.');
      const tl = parseFloat(v('totalLand'));
      if (v('totalLand') === '' || !isFinite(tl) || tl < 0) errors.totalLand = t('Enter the total land in Vigha (0 or more).');

      el.querySelectorAll('.field-error').forEach(x => { x.hidden = true; });
      el.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
      const keys = Object.keys(errors);
      if (keys.length) {
        keys.forEach(k => { const m = $('err-' + k); m.innerHTML = App.icon('alertCircle', 'icon-xs') + esc(errors[k]); m.hidden = false; const i = $(k); i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'err-' + k); });
        $(keys[0]).focus();
        App.ui.toast(t('Please correct the highlighted fields.'), 'error');
        return;
      }
      Object.assign(f, { name: v('name'), nameGu: v('nameGu'), mobile: v('mobile'), gender: v('gender'), taluka: v('taluka'), village: v('village'), district: v('district'), landRecord: v('landRecord'), totalLand: tl, notes: v('notes') });
      if (!editing) { f.createdAt = new Date().toISOString(); f.id = store.nextFarmerId(f.taluka, f.village); }
      store.saveFarmer(f);
      App.ui.toast(editing ? t('Farmer details updated.') : t('Farmer {id} registered.', { id: f.id }));
      App.go(then === 'survey' ? '#/survey/new?farmer=' + f.id : '#/farmers/' + f.id);
    });
    setTimeout(() => $('name').focus(), 30);
  };
})();
