/* Survey experience — start, introduction, guided sections, review & submit. */
(function () {
  const { esc, num } = App.ui;
  const t = (s, v) => App.t(s, v);
  const store = App.store;
  const E = App.engine;
  const SECTIONS = () => App.Q.SECTIONS;
  const L = o => App.ui.label(o);

  const STATE_META = {
    complete: { icon: 'checkCircle', label: 'Completed' },
    progress: { icon: 'circleHalf', label: 'In progress' },
    correction: { icon: 'alertTriangle', label: 'Needs correction' },
    none: { icon: 'circle', label: 'Not started' },
    na: { icon: 'circleMinus', label: 'Not applicable' }
  };
  const openCorrections = s => (s.corrections || []).filter(c => !c.resolved);
  /** Display code for an issue: a group shows its field range (e.g. "D1–D7"). */
  /** Soft data-quality notice (never blocks submission). */
  App.qualityNotice = function (s, checks, opts = {}) {
    if (!checks.length) return '';
    const msg = c => App.i18n.lang === 'gu' && c.gu ? c.gu : c.en;
    return '<div class="notice warning"' + (opts.style ? ' style="' + opts.style + '"' : '') + '>' + App.icon('alertTriangle', 'icon-sm') + '<div style="flex:1"><strong>' +
      esc(checks.length === 1 ? t('1 answer looks unusual') : t('{n} answers look unusual', { n: checks.length })) + '</strong><div>' + esc(t('Please confirm these with the farmer. They do not stop submission.')) + '</div>' +
      '<ul class="missing-list">' + checks.map(c => '<li>' + (opts.links === false ? '<strong>' + esc(c.id) + '</strong> ' : '<a href="#/survey/' + s.id + '/s/' + c.section + '?q=' + encodeURIComponent(c.id) + '">' + esc(c.id) + '</a> ') + esc(msg(c)) + '</li>').join('') + '</ul></div></div>';
  };
  const warnText = w => typeof w === 'string' ? t(w) : (App.i18n.lang === 'gu' && w.gu ? w.gu : w.en);
  const issueCode = i => i.q && i.q.type === 'group' ? i.q.fields[0].id + '–' + i.q.fields[i.q.fields.length - 1].id : i.id;

  function notFound(el) {
    App.setHeader([{ label: t('Survey Records'), href: '#/records' }, { label: t('Not found') }]);
    el.innerHTML = '<div class="panel">' + App.ui.empty('clipboardList', t('Survey not found'), t('It may have been deleted.'), '<a class="btn" href="#/records">' + esc(t('Back to survey records')) + '</a>') + '</div>';
  }

  /* =============================================================== New survey: choose farmer */
  App.pages.surveyNew = function ({ el, query }) {
    const fid = query.get('farmer');
    if (fid) {
      const f = store.farmer(fid);
      if (f) {
        const existing = store.currentSurveyFor(fid);
        if (existing) { App.ui.toast(t('{name} already has a survey this season. Opening it.', { name: f.name }), 'info'); location.replace('#/survey/' + existing.id); return; }
        const s = store.createSurvey(fid);
        App.ui.toast(t('Survey {id} created for {name}.', { id: s.id, name: f.name }));
        location.replace('#/survey/' + s.id);
        return;
      }
    }
    App.setHeader([{ label: t('New Survey') }]);
    let q = '';
    el.classList.add('narrow');
    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(t('Start a new survey')) + '</h1><p class="page-sub">' + esc(t('Step 1 of 2 — choose the farmer you are visiting. Season: {s}.', { s: App.ui.label(store.currentSeason()) })) + '</p></div>' +
      '<div class="page-actions"><a class="btn btn-ghost" href="#/paper">' + App.icon('printer', 'icon-sm') + esc(t('Paper form')) + '</a><a class="btn" href="#/farmers/new">' + App.icon('plus', 'icon-sm') + esc(t('Register a new farmer')) + '</a></div></div>' +
      '<div class="panel"><div class="toolbar"><div class="search" style="max-width:none">' + App.icon('search', 'icon-sm') + '<label class="sr-only" for="pick-q">' + esc(t('Search farmers')) + '</label><input class="input" id="pick-q" type="search" placeholder="' + esc(t('Search by farmer name, ID, village or mobile')) + '"></div></div><div id="pick-list"></div></div>';
    const draw = () => {
      const qq = q.trim().toLowerCase();
      const order = { none: 0, draft: 1, correction: 1, submitted: 2 };
      const list = store.farmers().filter(f => !qq || (f.name + ' ' + f.nameGu + ' ' + f.id + ' ' + f.village + ' ' + f.mobile).toLowerCase().includes(qq))
        .map(f => ({ f, st: store.farmerStatus(f.id), s: store.currentSurveyFor(f.id) }))
        .sort((a, b) => order[a.st] - order[b.st] || a.f.name.localeCompare(b.f.name)).slice(0, 30);
      el.querySelector('#pick-list').innerHTML = list.length ? '<div class="table-wrap"><table class="data stackable"><thead><tr><th>' + esc(t('Farmer')) + '</th><th>' + esc(t('Village')) + '</th><th>' + esc(t('This season')) + '</th><th><span class="sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
        list.map(r => '<tr><td class="cell-title" data-label=""><span class="primary-cell">' + esc(App.ui.fname(r.f)) + '</span><div class="sub">' + esc(r.f.id) + ' · ' + esc(r.f.mobile) + '</div></td>' +
          '<td data-label="' + esc(t('Village')) + '">' + esc(r.f.village + ', ' + store.talukaLabel(r.f.taluka)) + '</td><td data-label="' + esc(t('This season')) + '">' + App.ui.status(r.st) + '</td>' +
          '<td class="actions" data-label="">' + (r.s ? '<a class="btn btn-sm" href="#/survey/' + r.s.id + '">' + esc(r.st === 'submitted' ? t('View survey') : t('Continue')) + '</a>' : '<a class="btn btn-sm" href="#/survey/new?farmer=' + r.f.id + '">' + App.icon('play', 'icon-xs') + esc(t('Start survey')) + '</a>') + '</td></tr>').join('') +
        '</tbody></table></div>' + (store.farmers().length > 30 && !qq ? '<p class="meta" style="padding:10px 16px;border-top:1px solid var(--border)">' + esc(t('Showing 30 farmers. Search to find others.')) + '</p>' : '')
        : App.ui.empty('search', t('No farmer found'), t('Check the spelling, or register the farmer first.'), '<a class="btn btn-primary" href="#/farmers/new">' + esc(t('Register a new farmer')) + '</a>');
    };
    el.querySelector('#pick-q').addEventListener('input', App.ui.debounce(e => { q = e.target.value; draw(); }, 120));
    draw();
    setTimeout(() => el.querySelector('#pick-q').focus(), 30);
  };

  /* =============================================================== Survey introduction / overview */
  App.pages.surveyIntro = function ({ el, params }) {
    const s = store.survey(params[0]);
    if (!s) return notFound(el);
    const f = store.farmer(s.farmerId) || { name: '—' };
    const u = store.user(s.surveyorId) || {};
    App.setHeader([{ label: t('Survey Records'), href: '#/records' }, { label: s.id }]);
    const p = E.progress(s);
    const pos = s.position || { section: 1 };
    const started = SECTIONS().some(sec => E.sectionStatus(s, sec) !== 'none');
    const firstOpen = SECTIONS().find(sec => E.sectionStatus(s, sec) === 'correction');

    let cta;
    if (s.status === 'submitted') cta = '<a class="btn btn-primary btn-lg" href="#/reports/' + s.id + '">' + App.icon('fileText') + esc(t('View emission report')) + '</a><a class="btn btn-lg" href="#/survey/' + s.id + '/review">' + esc(t('View answers')) + '</a>';
    else if (!App.canEditSurvey(s)) cta = '<a class="btn btn-lg" href="#/survey/' + s.id + '/review">' + esc(t('View answers')) + '</a>';
    else if (!started) cta = '<a class="btn btn-primary btn-lg" href="#/survey/' + s.id + '/s/1">' + App.icon('play') + esc(t('Start survey')) + '</a>';
    else if (p.issues.length === 0 && !openCorrections(s).length) cta = '<a class="btn btn-primary btn-lg" href="#/survey/' + s.id + '/review">' + App.icon('fileCheck') + esc(t('Review and submit')) + '</a>';
    else {
      let target = firstOpen ? firstOpen.n : pos.section;
      if (!E.sectionVisible(SECTIONS()[target - 1], s.answers)) target = E.nextSection(s, target, 1) || E.nextSection(s, target, -1) || 1;
      cta = '<a class="btn btn-primary btn-lg" href="#/survey/' + s.id + '/s/' + target + (pos.q && !firstOpen ? '?q=' + encodeURIComponent(pos.q) : '') + '">' + App.icon('play') + esc(t('Continue from Section {n}', { n: target })) + '</a>';
    }

    const menu = [];
    if (s.status === 'submitted' && App.canReview() && !s.reviewedAt) menu.push({ label: t('Mark as reviewed'), icon: 'checkCircle', action: 'mark-reviewed' });
    if (s.status === 'submitted' && App.canReview()) menu.push({ label: t('Request correction'), icon: 'rotate', action: 'request-correction' });
    if (App.canDeleteSurvey(s)) menu.push({ label: t('Delete survey'), icon: 'trash', action: 'delete-survey', danger: true });

    const corr = openCorrections(s);
    el.innerHTML =
      '<div class="page-head"><div><div class="row wrap"><h1 class="page-title">' + esc(t('Survey')) + ' ' + esc(s.id) + '</h1>' + App.ui.status(s.status) + '</div>' +
      '<p class="page-sub">' + esc(App.ui.label(store.season(s.season))) + ' · ' + esc(t('{n} questions in 12 sections', { n: App.Q.QUESTION_COUNT })) + '</p></div>' +
      (menu.length ? '<div class="page-actions">' + App.ui.menu(menu, t('Survey actions')) + '</div>' : '') + '</div>' +
      App.qualityNotice(s, App.quality.check(s), { style: 'margin-bottom:16px' }) +
      (corr.length ? '<div class="notice warning" style="margin-bottom:16px">' + App.icon('alertTriangle', 'icon-sm') + '<div><strong>' + esc(t('Corrections requested')) + '</strong>' +
        corr.map(c => '<div>' + esc(t('Section {n}', { n: c.section })) + ': ' + esc(c.note) + ' <a href="#/survey/' + s.id + '/s/' + c.section + '">' + esc(t('Open section')) + '</a></div>').join('') + '</div></div>' : '') +
      '<div class="intro-grid"><div class="stack">' +
        '<section class="panel"><div class="panel-head"><h2 class="section-title">' + esc(t('Farmer')) + '</h2><a class="btn btn-ghost btn-sm" href="#/farmers/' + f.id + '">' + esc(t('View profile')) + '</a></div><div class="panel-body"><dl class="dl-cols">' +
          ddc(t('Farmer name'), f.name, f.nameGu) + ddc(t('Farmer ID'), f.id) + ddc(t('Village'), f.village) + ddc(t('Taluka'), store.talukaLabel(f.taluka)) + ddc(t('Mobile'), f.mobile) + ddc(t('Total land'), f.totalLand !== undefined ? num(f.totalLand, 1) + ' ' + t('Vigha') : '—') +
        '</dl></div></section>' +
        '<section class="panel"><div class="panel-head"><h2 class="section-title">' + esc(t('Sections')) + '</h2><span class="meta">' + esc(t('{a} of {b} applicable sections complete', { a: p.sectionsComplete, b: p.sectionsApplicable })) + '</span></div>' +
        '<div class="table-wrap"><table class="data sec-table"><tbody>' + SECTIONS().map(sec => {
          const st = E.sectionStatus(s, sec); const r = E.sectionIssues(s, sec); const m = STATE_META[st];
          return '<tr><td>' + App.icon(m.icon, 'sec-ico ' + st) + '</td><td><a class="row-link" href="#/survey/' + s.id + '/s/' + sec.n + '">' + sec.n + '. ' + esc(L(sec)) + '</a>' + (App.i18n.lang === 'en' ? '<div class="sub gu" lang="gu">' + esc(sec.gu) + '</div>' : '') + '</td>' +
            '<td class="nowrap"><span class="muted" style="font-size:13px">' + esc(t(m.label)) + '</span></td><td class="num nowrap meta">' + (r.reqTotal ? r.reqDone + ' / ' + r.reqTotal + ' ' + esc(t('required')) : '') + '</td></tr>';
        }).join('') + '</tbody></table></div></section>' +
      '</div>' +
      '<aside class="stack"><section class="panel"><div class="panel-body" style="padding:20px">' +
        '<div class="row" style="justify-content:space-between;margin-bottom:6px"><span class="label">' + esc(t('Survey progress')) + '</span><strong class="num">' + p.pct + '%</strong></div>' +
        '<div class="progress" role="progressbar" aria-valuenow="' + p.pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + esc(t('Survey progress')) + '"><span style="width:' + p.pct + '%"></span></div>' +
        '<p class="meta" style="margin:8px 0 18px">' + esc(t('{a} of {b} required answers', { a: p.reqDone, b: p.reqTotal })) + '</p>' +
        '<dl class="dl" style="grid-template-columns:110px 1fr;font-size:13px;margin-bottom:20px">' +
          '<dt>' + esc(t('Season')) + '</dt><dd>' + esc(App.ui.label(store.season(s.season))) + '</dd>' +
          '<dt>' + esc(t('Surveyor')) + '</dt><dd>' + esc(u.name || '—') + '</dd>' +
          '<dt>' + esc(t('Started')) + '</dt><dd>' + esc(App.ui.dateTime(s.createdAt)) + '</dd>' +
          '<dt>' + esc(t('Last saved')) + '</dt><dd>' + esc(App.ui.dateTime(s.updatedAt)) + '</dd>' +
          (s.submittedAt ? '<dt>' + esc(t('Submitted')) + '</dt><dd>' + esc(App.ui.dateTime(s.submittedAt)) + '</dd>' : '') +
          (s.status === 'submitted' ? '<dt>' + esc(t('Review')) + '</dt><dd>' + (s.reviewedAt ? esc(t('Reviewed by {n}, {d}', { n: (store.user(s.reviewedBy) || {}).name || '—', d: App.ui.date(s.reviewedAt) })) : esc(t('Waiting for review'))) + '</dd>' : '') +
        '</dl><div class="stack" style="gap:8px">' + cta.replace(/btn-lg"/g, 'btn-lg" style="width:100%"') + '</div>' +
        (s.status !== 'submitted' ? '<p class="meta" style="margin-top:12px">' + esc(t('Answers save automatically on this device. You can stop at any time and continue later from exactly where you left off.')) + '</p>' : '') +
      '</div></section></aside></div>';

    el.addEventListener('click', async e => {
      const a = e.target.closest('[data-action]'); if (!a) return;
      if (a.dataset.action === 'delete-survey') {
        const ok = await App.ui.confirm({ title: t('Delete this survey?'), body: esc(t('Survey {id} for {name} and all of its answers will be permanently deleted.', { id: s.id, name: f.name })), confirmText: t('Delete survey'), danger: true });
        if (ok) { store.deleteSurvey(s.id); App.ui.toast(t('Survey deleted.')); App.go('#/records'); }
      }
      if (a.dataset.action === 'request-correction') requestCorrection(s);
      if (a.dataset.action === 'mark-reviewed') { App.markReviewed(s); App.rerender(); }
    });
    function ddc(k, v, gu) { return '<div><dt>' + esc(k) + '</dt><dd>' + esc(v || '—') + (gu ? '<div class="gu muted" lang="gu" style="font-weight:400">' + esc(gu) + '</div>' : '') + '</dd></div>'; }
  };

  App.requestCorrection = requestCorrection;
  function requestCorrection(s, done) {
    const m = App.ui.modal({
      title: t('Request correction'), icon: 'rotate',
      body: '<p style="margin-bottom:14px">' + esc(t('The survey returns to the surveyor with your note. It must be resubmitted after correction.')) + '</p>' +
        '<div class="stack" style="gap:12px"><div class="field"><label for="rc-sec">' + esc(t('Section')) + '</label><select class="select" id="rc-sec">' + SECTIONS().map(sec => '<option value="' + sec.n + '">' + sec.n + '. ' + esc(L(sec)) + '</option>').join('') + '</select></div>' +
        '<div class="field"><label for="rc-note">' + esc(t('What needs to be corrected?')) + '</label><textarea class="textarea" id="rc-note" placeholder="' + esc(t('Be specific, e.g. "B2 does not match the 7/12 record"')) + '"></textarea><span class="field-error" id="rc-err" hidden></span></div></div>',
      foot: '<button class="btn" data-cancel>' + esc(t('Cancel')) + '</button><button class="btn btn-primary" data-ok>' + esc(t('Send for correction')) + '</button>'
    });
    m.querySelector('[data-cancel]').onclick = App.ui.closeModal;
    m.querySelector('[data-ok]').onclick = () => {
      const note = m.querySelector('#rc-note').value.trim();
      if (!note) { const er = m.querySelector('#rc-err'); er.innerHTML = App.icon('alertCircle', 'icon-xs') + esc(t('Describe what needs to change.')); er.hidden = false; m.querySelector('#rc-note').focus(); return; }
      s.corrections = s.corrections || [];
      s.corrections.push({ section: +m.querySelector('#rc-sec').value, note, by: store.me().id, at: new Date().toISOString(), resolved: false });
      s.status = 'correction'; delete s.reviewedAt; delete s.reviewedBy;
      store.log('correction', s); store.touch(s);
      App.ui.closeModal(); App.ui.toast(t('Correction requested. The surveyor will see your note.'));
      if (done) done(); else App.rerender();
    };
  }

  /* =============================================================== Question rendering */
  const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const uiState = { open: {}, showErrors: {}, manualGps: {} };

  function optionLabel(o) {
    return '<span><span class="t-en">' + esc(o.en) + '</span>' + (o.gu && o.gu !== o.en ? '<span class="t-gu" lang="gu">' + esc(o.gu) + '</span>' : '') + '</span>';
  }
  function unitAddon(unitKey) {
    const unit = unitKey ? App.Q.UNITS[unitKey] : null;
    return unit ? '<span class="addon">' + esc(unit.en) + (unit.gu && unit.gu !== unit.en ? ' · <span lang="gu" class="gu" style="margin-left:3px">' + esc(unit.gu) + '</span>' : '') + '</span>' : '';
  }
  function selectOptions(q, ctx, val) {
    if (q.optionsFrom === 'surveyors') {
      const me = store.me();
      return store.users().filter(u => (u.active && u.role === 'surveyor') || u.id === val || (me && u.id === me.id)).map(u => ({ v: u.id, en: u.name }));
    }
    return q.options || [];
  }
  function selectHTML(id, opts, val, attrs) {
    return '<select class="select" id="' + id + '"' + attrs + '><option value="">' + esc(t('Select…')) + ' / પસંદ કરો</option>' +
      opts.map(o => '<option value="' + esc(o.v) + '"' + (o.v === val ? ' selected' : '') + '>' + esc(o.en) + (o.gu && o.gu !== o.en ? ' — ' + esc(o.gu) : '') + '</option>').join('') + '</select>';
  }
  function choiceHTML(type, id, name, options, isChecked, attrs, ro, labelledBy) {
    return '<div class="opts" role="' + (type === 'checkbox' ? 'group' : 'radiogroup') + '"' + (labelledBy ? ' aria-labelledby="' + labelledBy + '"' : '') + '>' +
      options.map((o, i) => '<label class="opt ' + type + (ro ? ' disabled' : '') + '"><input type="' + type + '" id="' + id + '-' + i + '" name="' + name + '" value="' + esc(o.v) + '"' + (isChecked(o.v) ? ' checked' : '') + attrs + (ro ? ' disabled' : '') + '><span class="mark">' + (type === 'checkbox' ? CHECK_SVG : '') + '</span>' + optionLabel(o) + '</label>').join('') + '</div>';
  }

  function gpsPointHTML(q, p, pt, base, data, ro) {
    const key = base + '-' + p.k;
    const pd = data + ' data-point="' + p.k + '"';
    const title = '<div class="label" style="margin-bottom:6px">' + esc(p.en) + ' <span class="gu muted" lang="gu" style="font-weight:400">' + esc(p.gu) + '</span>' + (p.req ? ' <span style="color:var(--error)" aria-hidden="true">*</span>' : '') + '</div>';
    const manual = uiState.manualGps[key] || (pt && pt.manual);
    const ok = pt && E.hasVal(pt.lat) && E.hasVal(pt.lon);
    if (ok && !manual) {
      return '<div>' + title + '<div class="capture-box">' + App.icon('mapPin') + '<div class="info"><strong>' + Number(pt.lat).toFixed(5) + ', ' + Number(pt.lon).toFixed(5) + '</strong>' +
        esc(t('Accuracy ±{a} m · captured {t}', { a: pt.acc || '?', t: pt.ts ? App.ui.dateTime(pt.ts) : '' })) + '</div>' +
        (ro ? '' : '<button class="btn btn-sm" type="button" data-act="gps"' + pd + '>' + esc(t('Capture again')) + '</button><button class="btn btn-sm btn-ghost btn-danger" type="button" data-act="gps-clear"' + pd + '>' + esc(t('Clear')) + '</button>') + '</div></div>';
    }
    if (manual) {
      return '<div>' + title + '<div class="manual-gps">' +
        '<div class="field"><label for="in-' + key + '-lat">' + esc(t('Latitude')) + '</label><input class="input num" id="in-' + key + '-lat" inputmode="decimal" data-gps="lat" value="' + esc(pt && pt.lat !== undefined ? pt.lat : '') + '"' + pd + (ro ? ' disabled' : '') + ' placeholder="23.58812"></div>' +
        '<div class="field"><label for="in-' + key + '-lon">' + esc(t('Longitude')) + '</label><input class="input num" id="in-' + key + '-lon" inputmode="decimal" data-gps="lon" value="' + esc(pt && pt.lon !== undefined ? pt.lon : '') + '"' + pd + (ro ? ' disabled' : '') + ' placeholder="72.36923"></div></div>' +
        (ro ? '' : '<div class="mt-8"><button class="link-btn" type="button" data-act="gps"' + pd + '>' + esc(t('Use device GPS instead')) + '</button></div>') + '</div>';
    }
    return '<div>' + title + '<div class="capture-box">' + App.icon('mapPin') + '<div class="info">' + esc(t('Location not captured yet.')) + '</div>' +
      (ro ? '' : '<button class="btn btn-primary btn-sm" type="button" data-act="gps"' + pd + ' id="in-' + key + '">' + App.icon('mapPin', 'icon-sm') + esc(t('Capture location')) + '</button>') + '</div>' +
      (ro ? '' : '<div class="mt-8"><button class="link-btn" type="button" data-act="gps-manual"' + pd + '>' + esc(t('Enter coordinates manually')) + '</button></div>') + '</div>';
  }

  function questionHTML(q, ctx) {
    const { answers, entry, group, ro } = ctx;
    const val = entry ? entry[q.id] : answers[q.id];
    const base = q.id + (entry ? '-' + entry._id : '');
    const inId = 'in-' + base;
    const data = ' data-q="' + q.id + '"' + (entry ? ' data-entry="' + entry._id + '" data-group="' + (group.source || group.id) + '"' : '');
    const dis = ro ? ' disabled' : '';
    const labelTag = ['text', 'textarea', 'number', 'date', 'select'].includes(q.type) ? 'label' : 'span';
    const missing = ctx.showErrors && q.req && !E.isAnswered(q, val);
    const invalid = E.hasVal(val) ? E.rangeError(q, val) : null;
    const warn = !entry && q.warn ? q.warn(answers) : null;
    const describedBy = [];
    if (q.help) describedBy.push('help-' + base);
    if (missing || invalid || warn) describedBy.push('msg-' + base);
    const aria = (describedBy.length ? ' aria-describedby="' + describedBy.join(' ') + '"' : '') + (missing || invalid ? ' aria-invalid="true"' : '') + (q.req ? ' aria-required="true"' : '');

    let control = '';
    switch (q.type) {
      case 'auto': {
        const v = q.source === 'farmerId' ? ctx.survey.farmerId : val;
        control = '<div class="auto-val" id="' + inId + '">' + App.icon('lock', 'icon-xs') + '<strong>' + esc(v || '—') + '</strong></div>'; break;
      }
      case 'text':
        control = '<input class="input" type="text" id="' + inId + '" value="' + esc(val || '') + '"' + data + aria + dis + ' autocomplete="off" style="max-width:420px">'; break;
      case 'textarea':
        control = '<textarea class="textarea" id="' + inId + '"' + data + aria + dis + '>' + esc(val || '') + '</textarea>'; break;
      case 'number':
        control = '<div class="input-group"><input class="input num" type="text" inputmode="decimal" id="' + inId + '" value="' + esc(val === undefined ? '' : val) + '"' + data + aria + dis + ' autocomplete="off" placeholder="' + esc(t('Enter value')) + '">' + unitAddon(q.unit) + '</div>'; break;
      case 'date':
        control = '<input class="input" type="date" id="' + inId + '" value="' + esc(val || '') + '"' + data + aria + dis + ' max="' + App.ui.today() + '" style="max-width:220px">'; break;
      case 'select':
        control = selectHTML(inId, selectOptions(q, ctx, val), val, data + aria + dis); break;
      case 'radio':
      case 'checkbox': {
        const arr = Array.isArray(val) ? val : [];
        control = choiceHTML(q.type, inId, 'n-' + base, q.options, v => q.type === 'checkbox' ? arr.includes(v) : val === v, data, ro, 'lbl-' + base); break;
      }
      case 'compound': {
        const v = val || {};
        control = '<div class="parts">' + q.parts.map(p => {
          if (!E.partVisible(p, v)) return '';
          const pid = inId + '-' + p.k, pd = data + ' data-part="' + p.k + '"';
          let inner;
          if (p.type === 'number') inner = '<div class="input-group"><input class="input num" type="text" inputmode="decimal" id="' + pid + '" value="' + esc(v[p.k] === undefined ? '' : v[p.k]) + '"' + pd + dis + ' autocomplete="off">' + unitAddon(p.unit) + '</div>';
          else if (p.type === 'text') inner = '<input class="input" type="text" id="' + pid + '" value="' + esc(v[p.k] || '') + '"' + pd + dis + ' autocomplete="off"' + (p.mobile ? ' inputmode="numeric" maxlength="10"' : '') + '>';
          else if (p.type === 'select') inner = selectHTML(pid, p.options, v[p.k], pd + dis);
          else inner = choiceHTML('radio', pid, 'n-' + base + '-' + p.k, p.options, x => v[p.k] === x, pd, ro, 'lbl-' + pid);
          const lt = p.type === 'radio' ? 'span' : 'label';
          return '<div class="part' + (p.type === 'radio' ? ' part-choice' : '') + '"><' + lt + ' class="part-label" id="lbl-' + pid + '"' + (lt === 'label' ? ' for="' + pid + '"' : '') + '>' + esc(p.en) + ' <span class="gu" lang="gu">' + esc(p.gu) + '</span></' + lt + '>' + inner + '</div>';
        }).join('') + '</div>'; break;
      }
      case 'gps': {
        const v = val || {};
        control = '<div class="capture">' + (q.points || []).map(p => gpsPointHTML(q, p, v[p.k], base, data, ro)).join('') + '</div>'; break;
      }
      case 'photos': {
        const list = Array.isArray(val) ? val : [];
        control = '<div class="photo-grid">' + list.map((ph, i) =>
          '<div class="photo-card">' + App.photos.img(ph, q.en) +
          '<label class="sr-only" for="' + inId + '-tag-' + i + '">' + esc(t('Photo type')) + '</label>' +
          '<select class="select" id="' + inId + '-tag-' + i + '" data-photo-tag="' + i + '"' + data + dis + '>' + q.tags.map(o => '<option value="' + o.v + '"' + (ph.tag === o.v ? ' selected' : '') + '>' + esc(L(o)) + '</option>').join('') + '</select>' +
          (ro ? '' : '<button class="btn btn-sm btn-ghost btn-danger" type="button" data-act="photos-remove" data-idx="' + i + '"' + data + '>' + App.icon('trash', 'icon-sm') + esc(t('Remove')) + '</button>') + '</div>').join('') + '</div>' +
          (ro ? (list.length ? '' : '<p class="meta">' + esc(t('No photos.')) + '</p>') : '<label class="btn mt-8" tabindex="0" role="button" id="' + inId + '">' + App.icon('camera', 'icon-sm') + esc(list.length ? t('Add another photo') : t('Take or upload photos')) + '<input type="file" accept="image/*" capture="environment" multiple hidden data-photos' + data + '></label>');
        break;
      }
      case 'photo': {
        if (val && (val.data || val.ref)) {
          control = '<div class="capture"><div class="capture-box">' + App.photos.img(val, q.en) + '<div class="info"><strong>' + esc(t('Photo attached')) + '</strong>' + esc(val.ts ? App.ui.dateTime(val.ts) : '') + '</div>' +
            (ro ? '' : '<label class="btn btn-sm">' + esc(t('Retake')) + '<input type="file" accept="image/*" capture="environment" hidden data-photo' + data + '></label><button class="btn btn-sm btn-ghost btn-danger" type="button" data-act="photo-clear"' + data + '>' + esc(t('Remove')) + '</button>') + '</div></div>';
        } else {
          control = '<div class="capture"><div class="capture-box">' + App.icon('camera') + '<div class="info">' + esc(t('No photo yet.')) + '</div>' +
            (ro ? '' : '<label class="btn btn-sm" tabindex="0" role="button" id="' + inId + '">' + App.icon('camera', 'icon-sm') + esc(t('Take or upload photo')) + '<input type="file" accept="image/*" capture="environment" hidden data-photo' + data + '></label>') + '</div></div>';
        }
        break;
      }
    }

    let msg = '';
    if (missing) msg = '<span class="field-error">' + App.icon('alertCircle', 'icon-xs') + esc(t('This question is required.')) + '</span>';
    else if (invalid) msg = '<span class="field-error">' + App.icon('alertCircle', 'icon-xs') + esc(invalid) + '</span>';
    if (warn) msg += '<span class="q-warn">' + App.icon('alertTriangle', 'icon-xs') + esc(warnText(warn)) + '</span>';

    return '<div class="q' + (missing || invalid ? ' has-error' : '') + '" id="q-' + base + '" data-qbox="' + q.id + '">' +
      '<div class="q-head"><span class="q-code">' + q.id + '</span><div class="q-text">' +
      '<' + labelTag + ' class="q-label" id="lbl-' + base + '"' + (labelTag === 'label' ? ' for="' + inId + '"' : '') + '>' + esc(q.en) + (q.req ? '<span class="req" aria-hidden="true">*</span><span class="sr-only"> (' + esc(t('required')) + ')</span>' : '') + '</' + labelTag + '>' +
      '<span class="q-gu" lang="gu">' + esc(q.gu) + '</span>' +
      (q.help ? '<div class="q-help" id="help-' + base + '">' + App.icon('info') + '<span>' + esc(App.i18n.lang === 'gu' && q.help.gu ? q.help.gu : q.help.en) + '</span></div>' : '') +
      '</div></div><div class="q-control">' + control + '</div><div class="q-msg" id="msg-' + base + '" aria-live="polite">' + msg + '</div></div>';
  }

  function groupHTML(g, ctx) {
    const entries = E.entriesOf(g, ctx.answers);
    const gid = g.source || g.id;
    const open = uiState.open[gid];
    const codes = g.fields[0].id + '–' + g.fields[g.fields.length - 1].id;
    const missing = ctx.showErrors && g.req && !g.source && !entries.length;
    const fixed = !!g.source;   // entries come from another section; no add/remove here
    const list = entries.length ? '<div class="entries">' + entries.map((en, i) => {
      const sum = E.entrySummary(g, en);
      const issues = E.entryIssues(g, en, ctx.answers);
      const isOpen = open === en._id;
      const toggle = '<button class="btn btn-sm' + (ctx.ro ? ' btn-ghost' : '') + '" type="button" data-act="toggle" data-group="' + gid + '" data-entry="' + en._id + '" aria-expanded="' + isOpen + '" aria-label="' + esc((ctx.ro ? t('View') : t('Edit')) + ' ' + sum.title) + '">' + (ctx.ro ? '' : App.icon('edit', 'icon-sm')) + '<span>' + esc(ctx.ro ? (isOpen ? t('Close') : t('View')) : t(fixed ? 'Enter inputs' : 'Edit')) + '</span></button>';
      return '<div class="entry' + (isOpen ? ' open' : '') + '" id="entry-' + en._id + '">' +
        '<div class="entry-row"><span class="entry-idx">' + (i + 1) + '</span><div class="entry-sum"><strong>' + esc(sum.title) + '</strong><span class="sub">' + esc(sum.sub || t('No details yet')) + '</span></div>' +
        (issues.length && !isOpen ? '<span class="status s-correction">' + esc(t('Incomplete')) + '</span>' : '') +
        (isOpen && !ctx.ro ? '' : toggle) +
        (ctx.ro || fixed ? '' : '<button class="btn btn-sm btn-ghost btn-icon" type="button" data-act="remove" data-group="' + gid + '" data-entry="' + en._id + '" aria-label="' + esc(t('Remove {x} {n}', { x: L(g.item), n: i + 1 })) + '" title="' + esc(t('Remove')) + '">' + App.icon('trash', 'icon-sm') + '</button>') +
        '</div>' +
        (isOpen ? '<div class="entry-body">' + g.fields.filter(fq => E.visible(fq, ctx.answers, en)).map(fq => questionHTML(fq, { ...ctx, entry: en, group: g, showErrors: ctx.showErrors || uiState.showErrors['entry-' + en._id] })).join('') +
          (ctx.ro ? '' : '<div class="entry-foot"><button class="btn btn-primary btn-sm" type="button" data-act="done" data-group="' + gid + '" data-entry="' + en._id + '">' + App.icon('check', 'icon-sm') + esc(t('Done')) + '</button></div>') + '</div>' : '') +
        '</div>';
    }).join('') + '</div>' : '<div class="group-empty">' + esc(L(g.empty)) + (fixed ? ' <a href="#/survey/' + ctx.survey.id + '/s/' + App.Q.byId[g.source].section + '">' + esc(t('Go to crops')) + '</a>' : '') + '</div>';

    return '<div class="q q-group' + (missing ? ' has-error' : '') + '" id="q-' + g.id + '" data-qbox="' + g.id + '">' +
      '<div class="q-head"><span class="q-code">' + codes + '</span><div class="q-text"><span class="q-label" id="lbl-' + g.id + '">' + esc(g.en) + (entries.length ? ' <span class="meta">(' + entries.length + ')</span>' : '') + (g.req ? '<span class="req" aria-hidden="true">*</span><span class="sr-only"> (' + esc(t('at least one entry required')) + ')</span>' : '') + '</span>' +
      '<span class="q-gu" lang="gu">' + esc(g.gu) + '</span></div></div>' +
      '<div class="q-control"><div class="group">' + list +
      (ctx.ro || fixed ? '' : '<button class="btn add-entry" type="button" data-act="add" data-group="' + gid + '">' + App.icon('plus', 'icon-sm') + esc(L(entries.length ? g.add : g.addFirst)) + '</button>') + '</div></div>' +
      '<div class="q-msg" id="msg-' + g.id + '">' + (missing ? '<span class="field-error">' + App.icon('alertCircle', 'icon-xs') + esc(t('Add at least one entry.')) + '</span>' : '') + '</div></div>';
  }
  /* =============================================================== Section page */
  App.pages.surveySection = function ({ el, params, query }) {
    const s = store.survey(params[0]);
    if (!s) return notFound(el);
    const n = Math.max(1, Math.min(12, parseInt(params[1], 10) || 1));
    const sec = SECTIONS()[n - 1];
    const f = store.farmer(s.farmerId) || { name: '—' };
    const ro = s.status === 'submitted' || !App.canEditSurvey(s);
    s.answers = s.answers || {};
    s.visited = s.visited || {};
    if (!ro) { s.visited[n] = true; s.position = { section: n, q: query.get('q') || (s.position && s.position.section === n ? s.position.q : null) }; store.save(); }
    if (query.get('check') === '1') uiState.showErrors[n] = true;
    App.setHeader([{ label: t('Survey Records'), href: '#/records' }, { label: s.id, href: '#/survey/' + s.id }, { label: t('Section {n}', { n }) }]);

    let saveTimer = null, dirty = false, lastSaved = s.updatedAt;
    const prevN = E.nextSection(s, n, -1);
    /** The group definition in this section for a data-group key (Section D edits the crop entries). */
    const groupFor = gid => sec.questions.find(q => q.type === 'group' && (q.source || q.id) === gid) || App.Q.byId[gid];
    /** Why a section does not apply, in plain words. */
    const naReason = () => s.answers.A10 === 'no' ? t('The respondent did not give consent (A10), so the survey stops after Section 1.')
      : t('This section does not apply to the respondent type recorded in A9.');

    const navHTML = () => '<ol class="sec-list">' + SECTIONS().map(x => {
      const st = E.sectionStatus(s, x); const m = STATE_META[st];
      return '<li><a class="sec-link" href="#/survey/' + s.id + '/s/' + x.n + '"' + (x.n === n ? ' aria-current="step"' : '') + '>' + App.icon(m.icon, 'sec-ico ' + st) +
        '<span><span class="sec-title">' + x.n + '. ' + esc(L(x)) + '</span><span class="sec-state">' + esc(t(m.label)) + '</span></span></a></li>';
    }).join('') + '<li><a class="sec-link" href="#/survey/' + s.id + '/review">' + App.icon('fileCheck', 'sec-ico none') + '<span><span class="sec-title">' + esc(t('Review and submit')) + '</span></span></a></li></ol>';

    const corr = openCorrections(s).filter(c => c.section === n);
    el.innerHTML =
      '<div class="survey-shell">' +
        '<aside class="section-nav panel" aria-label="' + esc(t('Survey sections')) + '"><div class="panel-head"><div><div class="label">' + esc(App.ui.fname(f)) + '</div><div class="meta">' + esc(s.id) + '</div></div></div><nav id="sec-nav">' + navHTML() + '</nav></aside>' +
        '<div class="panel survey-panel">' +
          '<div class="survey-bar"><a class="btn btn-ghost btn-icon sb-back" href="#/survey/' + s.id + '" aria-label="' + esc(t('Survey overview')) + '">' + App.icon('arrowLeft') + '</a>' +
            '<div class="sb-who"><strong>' + esc(App.ui.fname(f)) + '</strong><span>' + esc(s.id) + '</span></div><span class="save-state saved" id="save-state" role="status"></span></div>' +
          '<div class="survey-head">' +
            '<h1 class="survey-title">' + esc(sec.en) + '<span class="gu" lang="gu">' + esc(sec.gu) + '</span></h1>' +
            (sec.intro ? '<p class="muted" style="margin-top:4px">' + esc(App.i18n.lang === 'gu' ? sec.intro.gu : sec.intro.en) + '</p>' : '') +
            '<div class="survey-progress"><div class="sp-row"><span class="sp-sec">' + esc(t('Section {n} of {m}', { n, m: 12 })) + '<span class="sp-count" id="sec-count"></span></span><span class="pct" id="prog-pct"></span></div><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="' + esc(t('Survey progress')) + '" id="prog"><span></span></div></div>' +
            '<div class="sec-mobile mt-16"><button class="btn" style="width:100%;justify-content:space-between" id="sec-mobile-btn" aria-expanded="false" aria-controls="sec-mobile-list"><span>' + esc(t('All sections')) + '</span>' + App.icon('chevronDown', 'icon-sm') + '</button><div id="sec-mobile-list" hidden class="panel mt-8"></div></div>' +
          '</div>' +
          (ro ? '<div class="notice ' + (s.status === 'submitted' ? 'success' : 'info') + '" style="margin:0 22px 8px">' + App.icon('lock', 'icon-sm') + '<span>' + esc(s.status === 'submitted' ? t('This survey was submitted on {d} and is read-only.', { d: App.ui.dateTime(s.submittedAt) }) : t('This survey belongs to another surveyor and is read-only.')) + '</span></div>' : '') +
          (corr.length ? '<div class="notice warning" style="margin:0 22px 8px" id="corr-box">' + App.icon('alertTriangle', 'icon-sm') + '<div style="flex:1"><strong>' + esc(t('Correction requested')) + '</strong>' + corr.map(c => '<div>' + esc(c.note) + ' <span class="meta">— ' + esc((store.user(c.by) || {}).name || '') + ', ' + esc(App.ui.date(c.at)) + '</span></div>').join('') +
            '<button class="btn btn-sm mt-8" type="button" data-act="resolve">' + App.icon('check', 'icon-sm') + esc(t('Mark as corrected')) + '</button></div></div>' : '') +
          '<div id="err-summary-slot" style="padding:0 22px"></div>' +
          '<div id="quality-slot" style="padding:0 22px"></div>' +
          '<form class="questions" id="qs" novalidate autocomplete="off"></form>' +
          '<div class="survey-foot">' +
            (prevN ? '<a class="btn" href="#/survey/' + s.id + '/s/' + prevN + '">' + App.icon('arrowLeft', 'icon-sm') + '<span class="btn-label-long">' + esc(t('Previous')) + '</span></a>' : '<a class="btn" href="#/survey/' + s.id + '">' + App.icon('arrowLeft', 'icon-sm') + '<span class="btn-label-long">' + esc(t('Overview')) + '</span></a>') +
            '<div class="mid">' + (ro ? '' : '<button class="btn btn-ghost" type="button" id="save-draft">' + App.icon('save', 'icon-sm') + '<span>' + esc(t('Save draft')) + '</span></button>') + '</div>' +
            '<button class="btn btn-primary next" type="button" id="next">' + esc(E.nextSection(s, n, 1) ? t('Next section') : (ro ? t('View answers') : t('Review answers'))) + App.icon('arrowRight', 'icon-sm') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    const qs = el.querySelector('#qs');
    const ctx = () => ({ answers: s.answers, survey: s, ro, showErrors: !!uiState.showErrors[n] });

    function renderQs() {
      const active = document.activeElement && document.activeElement.id;
      const c = ctx();
      if (!E.sectionVisible(sec, s.answers)) {
        qs.innerHTML = '<div class="notice info" style="margin:16px 0">' + App.icon('info', 'icon-sm') + '<div><strong>' + esc(t('Not applicable')) + '</strong><div>' + esc(naReason()) + '</div></div></div>';
        return;
      }
      qs.innerHTML = sec.questions.filter(q => E.visible(q, s.answers)).map(q => q.type === 'group' ? groupHTML(q, c) : questionHTML(q, c)).join('');
      App.photos.hydrate(qs);
      if (active) { const a = document.getElementById(active); if (a && qs.contains(a)) a.focus({ preventScroll: true }); }
    }
    function updateMeta() {
      const p = E.progress(s);
      const prog = el.querySelector('#prog');
      prog.setAttribute('aria-valuenow', p.pct);
      prog.querySelector('span').style.width = p.pct + '%';
      el.querySelector('#prog-pct').textContent = t('{p}% complete', { p: p.pct });
      const sr = E.sectionIssues(s, sec);
      el.querySelector('#sec-count').textContent = sr.reqTotal && E.sectionVisible(sec, s.answers) ? ' · ' + t('{a}/{b} required', { a: sr.reqDone, b: sr.reqTotal }) : '';
      el.querySelector('#sec-nav').innerHTML = navHTML();
      const ml = el.querySelector('#sec-mobile-list'); if (!ml.hidden) ml.innerHTML = navHTML();
      if (uiState.showErrors[n]) renderSummary();
      el.querySelector('#quality-slot').innerHTML = App.qualityNotice(s, App.quality.check(s).filter(x => x.section === n), { style: 'margin-bottom:4px', links: false });
    }
    function setSaveState(kind) {
      const box = el.querySelector('#save-state');
      if (!box) return;
      if (ro) { box.className = 'save-state'; box.innerHTML = App.icon('lock') + esc(t('Read-only')); return; }
      if (kind === 'saving') { box.className = 'save-state'; box.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span>' + esc(t('Saving…')); }
      else if (kind === 'error') { box.className = 'save-state error'; box.innerHTML = App.icon('alertCircle') + esc(t('Not saved — storage full')); }
      else { box.className = 'save-state saved'; box.innerHTML = App.icon('cloudCheck') + '<span class="ss-full">' + esc(t('Saved on this device · {t}', { t: App.ui.time(lastSaved) })) + '</span><span class="ss-short">' + esc(t('Saved {t}', { t: App.ui.time(lastSaved) })) + '</span>'; }
    }
    function flush() {
      clearTimeout(saveTimer);
      if (!dirty) return true;
      dirty = false;
      const ok = store.touch(s);
      lastSaved = s.updatedAt;
      setSaveState(ok ? 'saved' : 'error');
      return ok;
    }
    function changed(light) {
      dirty = true; setSaveState('saving');
      clearTimeout(saveTimer); saveTimer = setTimeout(flush, 600);
      if (!light) renderQs();
      updateMeta();
    }
    function target(elm) {
      const qid = elm.dataset.q, entryId = elm.dataset.entry, gid = elm.dataset.group;
      const q = App.Q.byId[qid];
      const holder = entryId ? (s.answers[gid] || []).find(x => x._id === entryId) : s.answers;
      return { q, holder, qid, entryId, gid };
    }
    function refreshMsg(elm) {
      // Light update of a single question's messages while typing (keeps focus & caret).
      const { q, holder, entryId } = target(elm);
      const base = q.id + (entryId ? '-' + entryId : '');
      const box = document.getElementById('msg-' + base);
      if (!box) return;
      const v = holder[q.id];
      const invalid = E.isAnswered(q, v) ? E.rangeError(q, v) : null;
      const missing = (uiState.showErrors[n] || (entryId && uiState.showErrors['entry-' + entryId])) && q.req && !E.isAnswered(q, v);
      const warn = !entryId && q.warn ? q.warn(s.answers) : null;
      box.innerHTML = (missing ? '<span class="field-error">' + App.icon('alertCircle', 'icon-xs') + esc(t('This question is required.')) + '</span>' : invalid ? '<span class="field-error">' + App.icon('alertCircle', 'icon-xs') + esc(invalid) + '</span>' : '') +
        (warn ? '<span class="q-warn">' + App.icon('alertTriangle', 'icon-xs') + esc(warnText(warn)) + '</span>' : '');
      elm.toggleAttribute('aria-invalid', !!(missing || invalid));
      document.getElementById('q-' + base).classList.toggle('has-error', !!(missing || invalid));
      // dependent warnings (e.g. B3 warns about B1/B2) — refresh those boxes too
      sec.questions.forEach(o => { if (o.warn && o.id !== q.id) { const b = document.getElementById('msg-' + o.id); if (b) { const w = o.warn(s.answers); const has = b.querySelector('.q-warn'); if (w && !has) b.insertAdjacentHTML('beforeend', '<span class="q-warn">' + App.icon('alertTriangle', 'icon-xs') + esc(warnText(w)) + '</span>'); if (!w && has) has.remove(); } } });
      if (entryId) {
        const g = groupFor(target(elm).gid);
        const sum = E.entrySummary(g, holder);
        const row = document.querySelector('#entry-' + entryId + ' .entry-sum');
        if (row) row.innerHTML = '<strong>' + esc(sum.title) + '</strong><span class="sub">' + esc(sum.sub || t('No details yet')) + '</span>';
      }
    }

    function renderSummary() {
      const slot = el.querySelector('#err-summary-slot');
      const issues = E.sectionIssues(s, sec).issues;
      if (!issues.length) { slot.innerHTML = ''; return; }
      slot.innerHTML = '<div class="notice error" id="err-summary" tabindex="-1" style="margin-bottom:4px">' + App.icon('alertCircle', 'icon-sm') + '<div style="flex:1"><strong>' +
        esc(t(issues.length === 1 ? '1 question needs attention' : '{n} questions need attention', { n: issues.length })) + '</strong>' +
        '<ul class="missing-list">' + issues.map(i => '<li><a href="#" data-jump="' + (i.entryId ? i.id + '-' + i.entryId : i.id) + '" data-entry="' + (i.entryId || '') + '" data-group="' + (i.group ? i.group.id : '') + '">' + esc(issueCode(i)) + ' — ' + esc(i.q ? i.q.en : '') + (i.entryId ? ' (' + esc(L(i.group.item)) + ' ' + (i.entryIdx + 1) + ')' : '') + (i.kind === 'invalid' ? ': ' + esc(i.msg) : '') + '</a></li>').join('') + '</ul>' +
        '<div class="mt-8 meta">' + esc(t('You can continue and come back later. The survey cannot be submitted until these are answered.')) + ' <button type="button" class="link-btn" data-act="skip-next">' + esc(t('Continue to next section anyway')) + '</button></div></div></div>';
    }
    function goNext() {
      flush();
      const nx = E.nextSection(s, n, 1);
      App.go(nx ? '#/survey/' + s.id + '/s/' + nx : '#/survey/' + s.id + '/review');
    }
    function jumpTo(id, entryId, gid) {
      if (entryId && gid && uiState.open[gid] !== entryId) { uiState.open[gid] = entryId; renderQs(); }
      const box = document.getElementById('q-' + id);
      if (!box) return;
      box.scrollIntoView({ block: 'start', behavior: 'smooth' });
      box.classList.remove('is-flash'); void box.offsetWidth; box.classList.add('is-flash');
      const input = box.querySelector('input:not([type=hidden]):not([type=file]), select, textarea, button[data-act="gps"], label.btn');
      if (input) setTimeout(() => input.focus({ preventScroll: true }), 250);
    }

    /* ---------- events */
    qs.addEventListener('submit', e => e.preventDefault());
    qs.addEventListener('input', e => {
      const elm = e.target;
      if (ro || !elm.dataset.q) return;
      const { q, holder } = target(elm);
      if (!holder) return;
      if (elm.dataset.gps) {
        const all = Object.assign({}, holder[q.id] || {});
        const pt = Object.assign({}, all[elm.dataset.point] || {}, { manual: true });
        pt[elm.dataset.gps] = elm.value.trim();
        if (pt.lat === '' && pt.lon === '') delete all[elm.dataset.point]; else all[elm.dataset.point] = pt;
        if (Object.keys(all).length) holder[q.id] = all; else delete holder[q.id];
        changed(true); refreshMsg(elm); return;
      }
      if (elm.dataset.part && (elm.tagName === 'INPUT' && elm.type === 'text')) {
        const p = q.parts.find(x => x.k === elm.dataset.part);
        let v = elm.value;
        if (p.type === 'number') { v = v.replace(',', '.').replace(/[^\d.\-]/g, ''); if (v !== elm.value) elm.value = v; }
        if (p.mobile) { v = v.replace(/\D/g, '').slice(0, 10); if (v !== elm.value) elm.value = v; }
        holder[q.id] = Object.assign({}, holder[q.id] || {}, { [p.k]: v });
        changed(true); refreshMsg(elm); return;
      }
      if (['text', 'textarea', 'number'].includes(q.type)) {
        let v = elm.value;
        if (q.type === 'number') { v = v.replace(',', '.').replace(/[^\d.\-]/g, ''); if (v !== elm.value) elm.value = v; }
        holder[q.id] = v;
        changed(true); refreshMsg(elm);
      }
    });
    qs.addEventListener('change', e => {
      const elm = e.target;
      if (ro) return;
      if (elm.dataset.photo !== undefined && elm.files && elm.files[0]) return handlePhoto(elm);
      if (elm.dataset.photos !== undefined && elm.files && elm.files.length) return handlePhotos(elm);
      if (!elm.dataset.q) return;
      const { q, holder } = target(elm);
      if (!holder) return;
      if (elm.dataset.photoTag !== undefined) { const list = (holder[q.id] || []).slice(); list[+elm.dataset.photoTag] = Object.assign({}, list[+elm.dataset.photoTag], { tag: elm.value }); holder[q.id] = list; changed(true); return; }
      if (elm.dataset.gps) { refreshMsg(elm); return; }
      if (elm.dataset.part) {
        const p = q.parts.find(x => x.k === elm.dataset.part);
        if (p.type === 'radio' || p.type === 'select') { holder[q.id] = Object.assign({}, holder[q.id] || {}, { [p.k]: elm.value }); changed(false); }
        else refreshMsg(elm);
        return;
      }
      if (q.type === 'checkbox') {
        const opt = q.options.find(o => o.v === elm.value);
        let arr = Array.isArray(holder[q.id]) ? holder[q.id].slice() : [];
        if (elm.checked) { arr = opt.exclusive ? [elm.value] : arr.filter(v => !(q.options.find(o => o.v === v) || {}).exclusive).concat(elm.value); }
        else arr = arr.filter(v => v !== elm.value);
        holder[q.id] = arr;
      } else if (['radio', 'select', 'date'].includes(q.type)) {
        holder[q.id] = elm.value;
      } else if (['text', 'textarea', 'number'].includes(q.type)) { refreshMsg(elm); return; }
      else return;
      changed(false);
    });
    // Remember the exact question the surveyor is on, for resuming later.
    const notePosition = e => {
      const box = e.target.closest && e.target.closest('[data-qbox]');
      if (box && !ro && s.position) s.position.q = box.id.replace(/^q-/, '');
    };
    qs.addEventListener('focusin', notePosition);
    qs.addEventListener('input', notePosition);
    qs.addEventListener('change', notePosition);
    qs.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.matches('label.btn')) { e.preventDefault(); e.target.querySelector('input[type=file]').click(); }
      if (e.key === 'Enter' && e.target.matches('input.input')) e.preventDefault();
    });

    el.addEventListener('click', async e => {
      const jump = e.target.closest('[data-jump]');
      if (jump) { e.preventDefault(); jumpTo(jump.dataset.jump, jump.dataset.entry, jump.dataset.group); return; }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'skip-next') return goNext();
      if (act === 'resolve') {
        openCorrections(s).filter(c => c.section === n).forEach(c => { c.resolved = true; c.resolvedAt = new Date().toISOString(); });
        dirty = true; flush(); App.ui.toast(t('Correction marked as done. Resubmit the survey from the review page.'));
        const box = el.querySelector('#corr-box'); if (box) box.remove();
        updateMeta(); return;
      }
      if (ro && act !== 'toggle') return;
      const gid = b.dataset.group;
      const g = gid ? App.Q.byId[gid] : null;
      if (act === 'add') {
        const entry = { _id: store.uid() };
        s.answers[gid] = (s.answers[gid] || []).concat(entry);
        uiState.open[gid] = entry._id;
        changed(false);
        const first = document.querySelector('#entry-' + entry._id + ' input, #entry-' + entry._id + ' select');
        if (first) { first.focus(); document.getElementById('entry-' + entry._id).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      } else if (act === 'toggle') {
        uiState.open[gid] = uiState.open[gid] === b.dataset.entry ? null : b.dataset.entry;
        renderQs();
        const box = document.getElementById('entry-' + b.dataset.entry);
        const first = box && box.querySelector('.entry-body input, .entry-body select');
        if (first) first.focus();
      } else if (act === 'done') {
        const entry = (s.answers[gid] || []).find(x => x._id === b.dataset.entry);
        const grp = groupFor(gid);
        const issues = entry ? E.entryIssues(grp, entry, s.answers) : [];
        if (issues.length) {
          uiState.showErrors['entry-' + entry._id] = true; renderQs();
          App.ui.toast(t('Please complete the highlighted fields, or close it and finish later.'), 'warning');
          const box = document.getElementById('q-' + issues[0].id + '-' + entry._id); if (box) { const i = box.querySelector('input, select'); i && i.focus(); }
          uiState.showErrors['entry-' + entry._id] = false;
          return;
        }
        uiState.open[gid] = null; renderQs();
        const addBtn = document.querySelector('#q-' + gid + ' .add-entry'); addBtn && addBtn.focus();
      } else if (act === 'remove') {
        const entries = s.answers[gid] || [];
        const idx = entries.findIndex(x => x._id === b.dataset.entry);
        const sum = E.entrySummary(g, entries[idx]);
        const hasInputs = gid === 'crops' && Object.keys(entries[idx]).some(k => /^D\d$/.test(k));
        const ok = await App.ui.confirm({ title: t('Remove this entry?'), body: esc(t('{x} {n} ({title}) will be removed from this survey.', { x: L(g.item), n: idx + 1, title: sum.title })) + (hasInputs ? '<br><br>' + esc(t('Its fertiliser and manure answers in Section 4 will be removed too.')) : ''), confirmText: t('Remove'), danger: true });
        if (!ok) return;
        App.photos.remove(App.photos.refsIn({ answers: entries[idx] })).catch(() => {});
        s.answers[gid] = entries.filter(x => x._id !== b.dataset.entry);
        changed(false);
        App.ui.toast(t('Entry removed.'));
      } else if (act === 'gps') {
        captureGPS(b);
      } else if (act === 'gps-manual') {
        const { q, entryId } = target(b); const key = q.id + (entryId ? '-' + entryId : '') + '-' + b.dataset.point;
        uiState.manualGps[key] = true; renderQs();
        const lat = document.getElementById('in-' + key + '-lat'); lat && lat.focus();
      } else if (act === 'gps-clear') {
        const { q, holder } = target(b);
        const ok = await App.ui.confirm({ title: t('Clear the captured location?'), body: esc(t('You can capture it again afterwards.')), confirmText: t('Remove'), danger: true });
        if (!ok) return;
        const all = Object.assign({}, holder[q.id] || {}); delete all[b.dataset.point];
        if (Object.keys(all).length) holder[q.id] = all; else delete holder[q.id];
        changed(false);
      } else if (act === 'photo-clear') {
        const { q, holder } = target(b);
        const ok = await App.ui.confirm({ title: t('Remove this photo?'), body: esc(t('You can capture it again afterwards.')), confirmText: t('Remove'), danger: true });
        if (!ok) return;
        if (holder[q.id] && holder[q.id].ref) App.photos.remove(holder[q.id].ref).catch(() => {});
        delete holder[q.id]; changed(false);
      } else if (act === 'photos-remove') {
        const { q, holder } = target(b);
        const ok = await App.ui.confirm({ title: t('Remove this photo?'), body: esc(t('The photo is deleted from this survey.')), confirmText: t('Remove'), danger: true });
        if (!ok) return;
        const list = (holder[q.id] || []).slice(); const [gone] = list.splice(+b.dataset.idx, 1);
        if (gone && gone.ref) App.photos.remove(gone.ref).catch(() => {});
        if (list.length) holder[q.id] = list; else delete holder[q.id];
        changed(false);
      }
    });

    function captureGPS(btn) {
      const { q, holder, entryId } = target(btn);
      const point = btn.dataset.point;
      const base = q.id + (entryId ? '-' + entryId : '') + '-' + point;
      if (!navigator.geolocation) { App.ui.toast(t('This device cannot provide GPS. Enter the coordinates manually.'), 'warning'); uiState.manualGps[base] = true; renderQs(); return; }
      btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>' + esc(t('Capturing location…'));
      navigator.geolocation.getCurrentPosition(pos => {
        uiState.manualGps[base] = false;
        holder[q.id] = Object.assign({}, holder[q.id] || {}, { [point]: { lat: +pos.coords.latitude.toFixed(6), lon: +pos.coords.longitude.toFixed(6), acc: Math.round(pos.coords.accuracy), ts: new Date().toISOString() } });
        changed(false); App.ui.toast(t('Location captured (±{a} m).', { a: Math.round(pos.coords.accuracy) }));
      }, err => {
        btn.disabled = false; renderQs();
        const msg = err.code === 1 ? t('Location permission was denied. Allow location access in the browser, or enter the coordinates manually.') : t('Could not get a GPS fix. Move to open sky and try again, or enter the coordinates manually.');
        App.ui.toast(msg, 'error');
      }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    }
    /** Resizes an image file to max 960 px JPEG; resolves { dataUrl, w, h }. */
    function shrink(file) {
      return new Promise((resolve, reject) => {
        if (!/^image\//.test(file.type)) return reject(new Error('type'));
        const url = URL.createObjectURL(file), img = new Image();
        img.onload = () => {
          const k = Math.min(1, 960 / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
          resolve({ dataUrl: c.toDataURL('image/jpeg', 0.72), w: c.width, h: c.height });
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('read')); };
        img.src = url;
      });
    }
    async function handlePhotos(input) {
      const { q, holder } = target(input);
      const files = [...input.files];
      const label = input.closest('label'); if (label) label.innerHTML = '<span class="spinner"></span> ' + esc(t('Processing photo…'));
      let added = 0;
      for (const file of files) {
        try {
          const img = await shrink(file);
          let entry;
          try { entry = { ref: await App.photos.put(img.dataUrl), w: img.w, h: img.h, ts: new Date().toISOString(), tag: 'other' }; }
          catch (e) { entry = { data: img.dataUrl, w: img.w, h: img.h, ts: new Date().toISOString(), tag: 'other' }; }
          holder[q.id] = (holder[q.id] || []).concat(entry); added++;
        } catch (e) { App.ui.toast(t('This photo could not be read. Try another one.'), 'error'); }
      }
      changed(false);
      if (added) App.ui.toast(t('{n} photo(s) saved. Choose what each photo shows.', { n: added }));
    }
    function handlePhoto(input) {
      const { q, holder } = target(input);
      const file = input.files[0];
      if (!/^image\//.test(file.type)) { App.ui.toast(t('Please choose an image file.'), 'error'); return; }
      const box = input.closest('.capture-box');
      if (box) box.querySelector('.info').innerHTML = '<span class="spinner"></span> ' + esc(t('Processing photo…'));
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 960, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        const dataUrl = c.toDataURL('image/jpeg', 0.72);
        const old = holder[q.id] && holder[q.id].ref;
        App.photos.put(dataUrl).then(ref => {
          holder[q.id] = { ref, w: c.width, h: c.height, ts: new Date().toISOString() };
          if (old) App.photos.remove(old).catch(() => {});
          changed(false); App.ui.toast(t('Photo saved.'));
        }).catch(() => {
          // IndexedDB unavailable: fall back to embedding the (compressed) image.
          holder[q.id] = { data: dataUrl, w: c.width, h: c.height, ts: new Date().toISOString() };
          changed(false); App.ui.toast(t('Photo saved.'));
        });
      };
      img.onerror = () => { URL.revokeObjectURL(url); renderQs(); App.ui.toast(t('This photo could not be read. Try another one.'), 'error'); };
      img.src = url;
    }

    el.querySelector('#next').onclick = () => {
      if (ro) return goNext();
      flush();
      const issues = E.sectionIssues(s, sec).issues;
      if (issues.length && !uiState.showErrors[n]) {
        uiState.showErrors[n] = true; renderQs(); renderSummary();
        const sum = el.querySelector('#err-summary'); sum.scrollIntoView({ block: 'center', behavior: 'smooth' }); sum.focus({ preventScroll: true });
        return;
      }
      goNext();
    };
    const sd = el.querySelector('#save-draft');
    if (sd) sd.onclick = () => { dirty = true; if (flush()) App.ui.toast(t('Draft saved. Continue any time from Survey Records.')); };
    el.querySelector('#sec-mobile-btn').onclick = e => {
      const list = el.querySelector('#sec-mobile-list'); list.hidden = !list.hidden; e.currentTarget.setAttribute('aria-expanded', String(!list.hidden));
      if (!list.hidden) list.innerHTML = navHTML();
    };

    renderQs(); updateMeta(); setSaveState('saved');
    if (uiState.showErrors[n]) renderSummary();
    const focusQ = query.get('q');
    if (focusQ) setTimeout(() => {
      // a focus target inside a repeatable entry ("E3-<entry>") opens that entry
      const m = focusQ.match(/^([A-Z]\d+)-(.+)$/);
      if (m) { const fq = App.Q.byId[m[1]]; jumpTo(focusQ, m[2], fq && fq.group); } else jumpTo(focusQ);
    }, 60);
    else if (!ro) setTimeout(() => { const first = qs.querySelector('input:not([type=hidden]):not([type=file]), select, textarea'); if (first && window.innerWidth > 860) first.focus({ preventScroll: true }); }, 30);

    // On leaving: write pending answers and the exact resume position.
    return () => { flush(); if (!ro) store.save(); };
  };

  /* =============================================================== Review & submit */
  App.pages.surveyReview = function ({ el, params }) {
    const s = store.survey(params[0]);
    if (!s) return notFound(el);
    const f = store.farmer(s.farmerId) || { name: '—' };
    App.setHeader([{ label: t('Survey Records'), href: '#/records' }, { label: s.id, href: '#/survey/' + s.id }, { label: t('Review') }]);
    const submitted = s.status === 'submitted';
    const ro = submitted || !App.canEditSurvey(s);
    const p = E.progress(s);
    const corr = openCorrections(s);
    const blocked = p.issues.length > 0 || corr.length > 0;
    const a = s.answers || {};

    const issuesBySec = {};
    p.issues.forEach(i => { (issuesBySec[i.section] = issuesBySec[i.section] || []).push(i); });
    const issueLink = i => '#/survey/' + s.id + '/s/' + i.section + '?check=1&q=' + encodeURIComponent(i.entryId ? i.id + '-' + i.entryId : i.id);

    const missingPanel = !ro && blocked ? '<div class="notice error" style="margin-bottom:16px">' + App.icon('alertCircle', 'icon-sm') + '<div style="flex:1"><strong>' +
      esc(t('This survey cannot be submitted yet')) + '</strong><div>' + esc(t('{n} required answers are missing or need checking.', { n: p.issues.length })) + (corr.length ? ' ' + esc(t('{n} correction requests are still open.', { n: corr.length })) : '') + '</div>' +
      '<ul class="missing-list">' + Object.keys(issuesBySec).map(k => {
        const sec = SECTIONS()[k - 1];
        return '<li><strong>' + esc(t('Section {n}', { n: k })) + ' — ' + esc(L(sec)) + ':</strong> ' + issuesBySec[k].map(i => '<a href="' + issueLink(i) + '">' + esc(issueCode(i)) + (i.entryId ? ' (' + esc(L(i.group.item)) + ' ' + (i.entryIdx + 1) + ')' : '') + '</a>').join(', ') + '</li>';
      }).join('') + corr.map(c => '<li><strong>' + esc(t('Section {n}', { n: c.section })) + ':</strong> ' + esc(t('correction requested')) + ' — <a href="#/survey/' + s.id + '/s/' + c.section + '">' + esc(t('open section')) + '</a></li>').join('') + '</ul></div></div>' : '';

    const sectionsHTML = SECTIONS().map(sec => {
      const st = E.sectionStatus(s, sec);
      const head = '<section class="panel review-sec" id="rev-' + sec.n + '"><div class="panel-head"><div><h2 class="section-title">' + sec.n + '. ' + esc(sec.en) + ' <span class="gu muted" lang="gu" style="font-weight:500">' + esc(sec.gu) + '</span></h2></div>' +
        '<div class="row">' + App.ui.status({ complete: 'submitted', progress: 'draft', correction: 'correction', none: 'none', na: 'none' }[st], t(STATE_META[st].label)) +
        (ro || st === 'na' ? '' : '<a class="btn btn-sm" href="#/survey/' + s.id + '/s/' + sec.n + '">' + App.icon('edit', 'icon-sm') + esc(t('Edit')) + '</a>') + '</div></div>';
      if (st === 'na') return head + '</section>';
      const rows = sec.questions.filter(q => E.visible(q, a)).map(q => {
        if (q.type === 'group') {
          const entries = E.entriesOf(q, a);
          const codes = q.fields[0].id + '–' + q.fields[q.fields.length - 1].id;
          if (!entries.length) return rowHTML(codes, q.en, q.req ? '<span class="ans missing">' + esc(t('Required — no entries')) + '</span>' : '<span class="ans skip">' + esc(t('None recorded')) + '</span>', true);
          const fields = q.fields.filter(fq => fq.type !== 'photo');
          return '<div class="code">' + codes + '</div><div class="q-col" style="grid-column: span 2;padding-right:18px"><div style="margin-bottom:8px">' + esc(q.en) + ' (' + entries.length + ')</div>' +
            '<div class="table-wrap"><table class="data compact stackable" style="border:1px solid var(--border)"><thead><tr><th>' + (q.source ? esc(t('Crop')) : '#') + '</th>' + fields.map(fq => '<th>' + esc(fq.id) + ' ' + esc(fq.en) + '</th>').join('') + '</tr></thead><tbody>' +
            entries.map((en, i) => '<tr><td data-label="' + (q.source ? esc(t('Crop')) : '#') + '">' + (q.source ? esc(E.cropName(en)) : (i + 1)) + '</td>' + fields.map(fq => {
              if (!E.visible(fq, a, en)) return '<td data-label="' + esc(fq.id + ' ' + fq.en) + '"><span class="meta">' + esc(t('n/a')) + '</span></td>';
              const v = E.format(fq, en[fq.id], a, s);
              return '<td data-label="' + esc(fq.id + ' ' + fq.en) + '">' + (v ? esc(v) : fq.req ? '<span style="color:var(--error)">' + esc(t('Missing')) + '</span>' : '<span class="meta">—</span>') + '</td>';
            }).join('') + '</tr>').join('') + '</tbody></table></div></div>';
        }
        const v = E.format(q, a[q.id], a, s);
        let html;
        if (!v) html = q.req ? '<span class="ans missing">' + esc(t('Required — not answered')) + '</span>' : '<span class="ans skip">' + esc(t('Not answered')) + '</span>';
        else if (q.type === 'photo') html = App.photos.img(a[q.id], q.en);
        else if (q.type === 'photos') html = '<div class="photo-grid">' + a[q.id].map(ph => '<div class="photo-card">' + App.photos.img(ph, q.en) + '<span class="meta">' + esc(E.optLabel(q.tags, ph.tag)) + '</span></div>').join('') + '</div>';
        else html = '<span class="ans">' + esc(v) + '</span>';
        return rowHTML(q.id, q.en + ' / ' + q.gu, html, true);
      }).join('');
      return head + '<div class="review-list">' + rows + '</div></section>';
    }).join('');
    function rowHTML(code, label, ans, raw) {
      return '<div class="code">' + esc(code) + '</div><div class="q-col muted">' + esc(label) + '</div><div class="ans-col" style="padding-right:18px">' + (raw ? ans : esc(ans)) + '</div>';
    }

    const reviewer = submitted && App.canReview();
    const submitPanel = submitted
      ? '<div class="notice success">' + App.icon('checkCircle', 'icon-sm') + '<span>' + esc(t('Submitted on {d}.', { d: App.ui.dateTime(s.submittedAt) })) + ' <a href="#/reports/' + s.id + '">' + esc(t('View the emission report')) + '</a>' +
          (s.reviewedAt ? ' ' + esc(t('Reviewed by {n}, {d}', { n: (store.user(s.reviewedBy) || {}).name || '—', d: App.ui.date(s.reviewedAt) })) + '.' : '') + '</span></div>' +
        (reviewer ? '<section class="panel" style="margin-top:16px"><div class="panel-body row wrap" style="padding:16px 20px;justify-content:space-between;gap:12px"><div><h2 class="section-title">' + esc(t('Reviewer decision')) + '</h2><p class="meta">' + esc(s.reviewedAt ? t('This survey has been reviewed. You can still send it back if something is wrong.') : t('Check the answers above, then accept the survey or send it back to the surveyor.')) + '</p></div>' +
          '<div class="row" style="gap:8px"><button class="btn" data-review="correction">' + App.icon('rotate', 'icon-sm') + esc(t('Request correction')) + '</button>' + (s.reviewedAt ? '' : '<button class="btn btn-primary" data-review="ok">' + App.icon('checkCircle', 'icon-sm') + esc(t('Mark as reviewed')) + '</button>') + '</div></div></section>' : '')
      : ro
      ? '<div class="notice info">' + App.icon('lock', 'icon-sm') + '<span>' + esc(t('This survey belongs to another surveyor and is read-only.')) + '</span></div>'
      : '<section class="panel" style="margin-top:16px"><div class="panel-body" style="padding:20px">' +
        '<h2 class="section-title" style="margin-bottom:10px">' + esc(t('Submit survey')) + '</h2>' +
        '<label class="checkbox-row"><input type="checkbox" id="declare"' + (blocked ? ' disabled' : '') + '><span>' + esc(t('I confirm these answers were given by the respondent named in A2 and recorded accurately.')) + '<br><span class="gu muted" lang="gu">હું પુષ્ટિ કરું છું કે આ જવાબો ઉત્તરદાતાએ આપ્યા છે અને સાચી રીતે નોંધ્યા છે.</span></span></label>' +
        '<div class="row mt-16" style="justify-content:flex-end;gap:8px"><a class="btn" href="#/survey/' + s.id + '">' + esc(t('Back to overview')) + '</a><button class="btn btn-primary" id="submit" disabled>' + App.icon('send', 'icon-sm') + esc(t('Submit survey')) + '</button></div>' +
        (blocked ? '<p class="meta mt-8" style="text-align:right">' + esc(t('Answer the missing questions listed above to enable submission.')) + '</p>' : '') +
        '</div></section>';

    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(ro ? t('Survey answers') : t('Review and submit')) + '</h1><p class="page-sub">' + esc(App.ui.fname(f)) + ' · ' + esc(s.id) + ' · ' + esc(App.ui.label(store.season(s.season))) + '</p></div>' +
      '<div class="page-actions"><span class="meta" style="align-self:center">' + esc(t('{a} of {b} required answers', { a: p.reqDone, b: p.reqTotal })) + '</span></div></div>' +
      missingPanel + App.qualityNotice(s, App.quality.check(s), { style: 'margin-bottom:16px' }) + sectionsHTML + submitPanel;
    App.photos.hydrate(el);

    el.addEventListener('click', e => {
      const b = e.target.closest('[data-review]'); if (!b) return;
      if (b.dataset.review === 'ok') { App.markReviewed(s); App.go(App.awaitingReview().length ? '#/review' : '#/survey/' + s.id); }
      else requestCorrection(s, () => App.go('#/review'));
    });
    const declare = el.querySelector('#declare'), submit = el.querySelector('#submit');
    if (declare) declare.onchange = () => { submit.disabled = !declare.checked || blocked; };
    if (submit) submit.onclick = async () => {
      const ok = await App.ui.confirm({ title: t('Submit this survey?'), body: esc(t('After submission the answers are locked and the emission report is generated. A reviewer can return it for correction if needed.')), confirmText: t('Submit survey') });
      if (!ok) return;
      s.status = 'submitted'; s.submittedAt = new Date().toISOString();
      store.log('submitted', s); store.touch(s);
      App.ui.toast(t('Survey {id} submitted.', { id: s.id }));
      App.go('#/reports/' + s.id);
    };
  };
})();
