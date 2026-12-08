/* Admin panel: review queue — submitted surveys waiting for an administrator or researcher to check them. */
(function () {
  const { esc, num } = App.ui;
  const t = (s, v) => App.t(s, v);
  const store = App.store;
  const PAGE = 15;
  const st = { season: '', surveyor: '', checks: '', page: 1 };
  const msg = c => (App.i18n.lang === 'gu' && c.gu ? c.gu : c.en);

  /** Small review state shown next to a submitted survey's status. */
  App.reviewMark = s => {
    if (s.status !== 'submitted') return '';
    return s.reviewedAt
      ? ' <span class="review-mark ok" title="' + esc(t('Reviewed by {n}, {d}', { n: (store.user(s.reviewedBy) || {}).name || '—', d: App.ui.date(s.reviewedAt) })) + '">' + App.icon('checkCircle', 'icon-xs') + esc(t('Reviewed')) + '</span>'
      : ' <span class="review-mark">' + esc(t('Awaiting review')) + '</span>';
  };

  App.markReviewed = function (s, quiet) {
    s.reviewedAt = new Date().toISOString(); s.reviewedBy = store.me().id;
    store.log('reviewed', s); store.touch(s);
    if (!quiet) App.ui.toast(t('Survey {id} marked as reviewed.', { id: s.id }), 'success');
  };

  App.pages.review = function ({ el }) {
    App.setHeader([{ label: t('Review queue') }]);
    const surveyors = store.users().filter(u => u.role === 'surveyor');

    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(t('Review queue')) + '</h1><p class="page-sub">' + esc(t('Submitted surveys waiting for a reviewer. Surveys with data checks are listed first.')) + '</p></div>' +
      '<div class="page-actions"><button class="btn" id="rv-bulk">' + App.icon('checkCircle', 'icon-sm') + esc(t('Mark all without data checks as reviewed')) + '</button></div></div>' +
      '<div id="rv-stats"></div>' +
      '<div class="panel mt-16"><div class="toolbar">' +
        '<label class="sr-only" for="rv-season">' + esc(t('Season')) + '</label><select class="select" id="rv-season">' + App.ui.options(store.seasons().map(s => ({ v: s.id, l: App.ui.label(s) })).reverse(), st.season, t('All seasons')) + '</select>' +
        '<label class="sr-only" for="rv-surveyor">' + esc(t('Surveyor')) + '</label><select class="select" id="rv-surveyor">' + App.ui.options(surveyors.map(u => ({ v: u.id, l: u.name })), st.surveyor, t('All surveyors')) + '</select>' +
        '<label class="sr-only" for="rv-checks">' + esc(t('Data checks')) + '</label><select class="select" id="rv-checks">' + App.ui.options([{ v: 'yes', l: t('With data checks') }, { v: 'no', l: t('Without data checks') }], st.checks, t('All submitted surveys')) + '</select>' +
      '</div><div id="rv-table"></div></div>' +
      '<div id="rv-sent"></div>';
    const $ = id => el.querySelector('#' + id);

    function rows() {
      return App.awaitingReview().map(s => ({ s, f: store.farmer(s.farmerId) || { name: '—', village: '' }, u: store.user(s.surveyorId) || { name: '—' }, q: App.quality.check(s) }))
        .filter(r => (!st.season || r.s.season === st.season) && (!st.surveyor || r.s.surveyorId === st.surveyor) && (!st.checks || (st.checks === 'yes') === (r.q.length > 0)))
        .sort((a, b) => (b.q.length > 0) - (a.q.length > 0) || (a.s.submittedAt || '').localeCompare(b.s.submittedAt || ''));
    }

    function stats() {
      const waiting = App.awaitingReview();
      const withChecks = waiting.filter(s => App.quality.check(s).length).length;
      const sent = store.surveys().filter(s => s.status === 'correction').length;
      const cur = store.seasonSurveys().filter(s => s.status === 'submitted');
      const reviewed = cur.filter(s => s.reviewedAt).length;
      $('rv-stats').innerHTML = '<section class="stat-strip" aria-label="' + esc(t('Key figures')) + '">' +
        stat(t('Waiting for review'), num(waiting.length), t('All seasons')) +
        stat(t('With data checks'), num(withChecks), t('Answers that look unusual')) +
        stat(t('Sent back to surveyors'), num(sent), t('Waiting for correction')) +
        stat(t('Reviewed this season'), num(reviewed) + '<span class="unit">/ ' + num(cur.length) + '</span>', App.ui.label(store.currentSeason()), true) + '</section>';
      $('rv-bulk').disabled = !waiting.some(s => !App.quality.check(s).length);
    }

    function draw() {
      stats();
      const list = rows();
      st.page = Math.min(st.page, Math.max(1, Math.ceil(list.length / PAGE)));
      if (!list.length) {
        $('rv-table').innerHTML = App.ui.empty('checkCircle', App.awaitingReview().length ? t('No surveys match') : t('Nothing waiting for review'), App.awaitingReview().length ? t('Change the filters to see other surveys.') : t('Every submitted survey has been reviewed. New submissions will appear here.'));
      } else {
        $('rv-table').innerHTML = '<div class="table-wrap"><table class="data stackable"><thead><tr><th>' + esc(t('Survey')) + '</th><th>' + esc(t('Farmer')) + '</th><th>' + esc(t('Surveyor')) + '</th><th>' + esc(t('Data checks')) + '</th><th class="num">' + esc(t('Net')) + ' t CO₂e</th><th><span class="sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
          list.slice((st.page - 1) * PAGE, st.page * PAGE).map(r => {
            const sv = r.s; const net = store.assess(sv).netT;
            const items = [{ label: t('View report'), icon: 'fileText', href: '#/reports/' + sv.id }, { label: t('View farmer'), icon: 'user', href: '#/farmers/' + sv.farmerId }, '-', { label: t('Request correction'), icon: 'rotate', action: 'rv-correct', id: sv.id }];
            return '<tr><td class="id-cell" data-label="' + esc(t('Survey')) + '"><a href="#/survey/' + sv.id + '/review">' + esc(sv.id) + '</a><div class="sub">' + esc(t('Submitted {d}', { d: App.ui.relative(sv.submittedAt || sv.updatedAt) })) + ' · ' + esc(store.seasonLabel(sv.season)) + '</div></td>' +
              '<td class="cell-title" data-label=""><span class="primary-cell">' + esc(App.ui.fname(r.f)) + '</span><div class="sub">' + esc(r.f.village) + '</div></td>' +
              '<td data-label="' + esc(t('Surveyor')) + '">' + esc(r.u.name) + '</td>' +
              '<td data-label="' + esc(t('Data checks')) + '">' + (r.q.length ? '<span class="tag" style="gap:4px;color:var(--warning);background:var(--warning-bg)">' + App.icon('alertTriangle', 'icon-xs') + r.q.length + '</span><span class="check-msg" title="' + esc(r.q.map(c => c.id + ' — ' + msg(c)).join('; ')) + '">' + esc(r.q[0].id + ' — ' + msg(r.q[0])) + '</span>' : '<span class="meta">' + esc(t('None')) + '</span>') + '</td>' +
              '<td class="num" data-label="' + esc(t('Net')) + ' t CO₂e">' + num(net, 2) + '</td>' +
              '<td class="actions" data-label=""><a class="btn btn-sm" href="#/survey/' + sv.id + '/review">' + esc(t('Open')) + '</a> <button class="btn btn-sm btn-primary" data-ok="' + sv.id + '">' + App.icon('check', 'icon-xs') + esc(t('Mark reviewed')) + '</button> ' + App.ui.menu(items, t('Actions for {n}', { n: sv.id })) + '</td></tr>';
          }).join('') + '</tbody></table></div>' + App.ui.pagination(list.length, st.page, PAGE);
      }
      // Surveys sent back and waiting for the surveyor
      const sent = store.surveys().filter(s => s.status === 'correction').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      $('rv-sent').innerHTML = sent.length ? '<section class="panel mt-16"><div class="panel-head"><div><h2 class="section-title">' + esc(t('Sent back to surveyors')) + '</h2><p class="section-sub">' + esc(t('These return to this queue when the surveyor resubmits them.')) + '</p></div></div>' +
        '<div class="table-wrap"><table class="data stackable"><thead><tr><th>' + esc(t('Survey')) + '</th><th>' + esc(t('Farmer')) + '</th><th>' + esc(t('Surveyor')) + '</th><th>' + esc(t('Correction requested')) + '</th></tr></thead><tbody>' +
        sent.map(s => {
          const f = store.farmer(s.farmerId) || { name: '—' }; const u = store.user(s.surveyorId) || { name: '—' };
          const open = (s.corrections || []).filter(c => !c.resolved);
          return '<tr><td class="id-cell" data-label="' + esc(t('Survey')) + '"><a href="#/survey/' + s.id + '">' + esc(s.id) + '</a></td><td class="cell-title" data-label=""><span class="primary-cell">' + esc(App.ui.fname(f)) + '</span></td><td data-label="' + esc(t('Surveyor')) + '">' + esc(u.name) + '</td>' +
            '<td data-label="' + esc(t('Correction requested')) + '">' + (open.length ? open.map(c => '<div><strong>' + esc(t('Section {n}', { n: c.section })) + ':</strong> ' + esc(c.note) + ' <span class="meta">' + esc(App.ui.relative(c.at)) + '</span></div>').join('') : '<span class="meta">' + esc(t('Corrected, waiting for resubmission')) + '</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div></section>' : '';
    }

    $('rv-season').onchange = e => { st.season = e.target.value; st.page = 1; draw(); };
    $('rv-surveyor').onchange = e => { st.surveyor = e.target.value; st.page = 1; draw(); };
    $('rv-checks').onchange = e => { st.checks = e.target.value; st.page = 1; draw(); };
    $('rv-bulk').onclick = async () => {
      const clean = App.awaitingReview().filter(s => !App.quality.check(s).length);
      if (!clean.length) return;
      const ok = await App.ui.confirm({ title: t('Mark {n} surveys as reviewed?', { n: clean.length }), body: esc(t('Only surveys with no data checks are included. Surveys with unusual answers stay in the queue for a closer look.')), confirmText: t('Mark as reviewed') });
      if (!ok) return;
      clean.forEach(s => App.markReviewed(s, true));
      App.ui.toast(t('{n} surveys marked as reviewed.', { n: clean.length }), 'success');
      draw();
    };
    el.addEventListener('click', e => {
      const pb = e.target.closest('[data-page]'); if (pb && !pb.disabled) { st.page = +pb.dataset.page; draw(); return; }
      const ok = e.target.closest('[data-ok]');
      if (ok) { const s = store.survey(ok.dataset.ok); if (s) { App.markReviewed(s); draw(); } return; }
      const c = e.target.closest('[data-action="rv-correct"]');
      if (c) { const s = store.survey(c.dataset.id); if (s) App.requestCorrection(s, draw); }
    });
    draw();

    function stat(label, value, sub, raw) {
      return '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value">' + (raw ? value : esc(value)) + '</div><div class="stat-sub">' + esc(sub) + '</div></div>';
    }
  };
})();
