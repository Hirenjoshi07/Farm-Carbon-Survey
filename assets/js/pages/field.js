/* Field app (surveyor side): home with the surveyor's own work, and profile. */
(function () {
  const { esc, num } = App.ui;
  const t = (s, v) => App.t(s, v);
  const store = App.store;
  const L = o => App.ui.label(o);

  App.pages.home = function ({ el }) {
    const me = store.me();
    const season = store.currentSeason();
    App.setHeader([{ label: t('Home') }]);

    const mine = store.surveys().filter(s => s.surveyorId === me.id);
    const cur = mine.filter(s => s.season === season.id);
    const corr = mine.filter(s => s.status === 'correction').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const drafts = mine.filter(s => s.status === 'draft').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const done = cur.filter(s => s.status === 'submitted');
    const submitted = mine.filter(s => s.status === 'submitted').sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || '')).slice(0, 5);

    // Farmers with no survey this season, starting with villages this surveyor already works in.
    const todo = store.farmers().filter(f => !store.currentSurveyFor(f.id));
    const villages = new Set(mine.map(s => (store.farmer(s.farmerId) || {}).village).filter(Boolean));
    const visit = todo.filter(f => villages.has(f.village)).concat(todo.filter(f => !villages.has(f.village))).slice(0, 6);

    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const firstName = me.name.replace(/^Dr\.?\s+/, '').split(' ')[0];
    const pending = App.sync.configured() ? App.sync.pending() : null;

    const corrPanel = corr.length ? '<section class="panel attention" aria-labelledby="corr-t"><div class="panel-head"><div class="row" style="gap:10px">' + App.icon('rotate', 'icon-sm') +
      '<div><h2 class="section-title" id="corr-t">' + esc(t('Sent back to you for correction')) + ' <span class="count-pill">' + corr.length + '</span></h2><p class="section-sub">' + esc(t('A reviewer found something to check. Fix it, then submit the survey again.')) + '</p></div></div></div>' +
      '<ul class="work-list">' + corr.map(s => {
        const f = store.farmer(s.farmerId) || { name: '—' };
        const open = (s.corrections || []).filter(c => !c.resolved);
        return '<li><div class="wl-main"><div class="wl-title">' + esc(App.ui.fname(f)) + ' <span class="meta id-nb wl-id">' + esc(s.id) + '</span></div>' +
          open.map(c => '<div class="wl-note"><strong>' + esc(t('Section {n}', { n: c.section })) + ':</strong> ' + esc(c.note) + ' <span class="meta">— ' + esc((store.user(c.by) || {}).name || '') + ', ' + esc(App.ui.relative(c.at)) + '</span></div>').join('') +
          (open.length ? '' : '<div class="wl-note meta">' + esc(t('All corrections done. Submit the survey again.')) + '</div>') + '</div>' +
          '<a class="btn btn-primary btn-sm" href="#/survey/' + s.id + (open.length ? '/s/' + open[0].section : '/review') + '">' + esc(open.length ? t('Fix now') : t('Submit again')) + '</a></li>';
      }).join('') + '</ul></section>' : '';

    const stats = '<section class="stat-strip' + (corr.length ? ' mt-16' : '') + '" aria-label="' + esc(t('Key figures')) + '">' +
      stat(t('Completed this season'), num(done.length), L(season)) +
      stat(t('In progress'), num(drafts.length), t('Drafts saved on this device')) +
      stat(t('Sent back'), num(corr.length), corr.length ? t('Needs your attention') : t('Nothing to correct')) +
      (pending !== null ? stat(t('Waiting to upload'), num(pending), pending ? t('Uploads when online') : t('Everything is uploaded')) : stat(t('All my surveys'), num(mine.length), t('All seasons'))) +
      '</section>';

    const draftPanel = '<section class="panel" aria-labelledby="draft-t"><div class="panel-head"><h2 class="section-title" id="draft-t">' + esc(t('Continue where you left off')) + '</h2><a class="btn btn-ghost btn-sm" href="#/my-surveys?status=draft">' + esc(t('All drafts')) + App.icon('chevronRight', 'icon-sm') + '</a></div>' +
      (drafts.length ? '<ul class="work-list">' + drafts.slice(0, 5).map(s => {
        const f = store.farmer(s.farmerId) || { name: '—', village: '' };
        const p = App.engine.progress(s);
        return '<li><div class="wl-main"><div class="wl-title">' + esc(App.ui.fname(f)) + ' <span class="meta">· ' + esc(f.village) + '</span></div>' +
          '<div class="row" style="gap:10px;margin-top:6px"><div class="progress thin" style="flex:1;max-width:220px" role="progressbar" aria-valuenow="' + p.pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + esc(t('Survey progress')) + '"><span style="width:' + p.pct + '%"></span></div><span class="meta">' + p.pct + '% · ' + esc(App.ui.relative(s.updatedAt)) + '</span></div></div>' +
          '<a class="btn btn-sm" href="#/survey/' + s.id + '">' + App.icon('play', 'icon-xs') + esc(t('Continue')) + '</a></li>';
      }).join('') + '</ul>' : App.ui.empty('clipboardList', t('No drafts'), t('Surveys you start are saved here until you submit them.'))) + '</section>';

    const visitPanel = '<section class="panel" aria-labelledby="visit-t"><div class="panel-head"><div><h2 class="section-title" id="visit-t">' + esc(t('Farmers to visit')) + '</h2><p class="section-sub">' + esc(t('{n} farmers have no survey this season', { n: todo.length })) + '</p></div><a class="btn btn-ghost btn-sm" href="#/farmers">' + esc(t('All farmers')) + App.icon('chevronRight', 'icon-sm') + '</a></div>' +
      (visit.length ? '<ul class="work-list">' + visit.map(f => '<li><div class="wl-main"><div class="wl-title">' + esc(App.ui.fname(f)) + '</div><div class="meta">' + esc(f.id + ' · ' + f.village + ', ' + store.talukaLabel(f.taluka)) + '</div></div>' +
        '<a class="btn btn-sm" href="#/survey/new?farmer=' + encodeURIComponent(f.id) + '">' + esc(t('Start survey')) + '</a></li>').join('') + '</ul>'
        : App.ui.empty('checkCircle', t('Every farmer is surveyed'), t('All registered farmers have a survey this season.'), '<a class="btn" href="#/farmers/new">' + esc(t('Register a new farmer')) + '</a>')) + '</section>';

    const recentPanel = submitted.length ? '<section class="panel mt-16" aria-labelledby="sub-t"><div class="panel-head"><h2 class="section-title" id="sub-t">' + esc(t('Recently submitted')) + '</h2><a class="btn btn-ghost btn-sm" href="#/my-surveys?status=submitted">' + esc(t('View all')) + App.icon('chevronRight', 'icon-sm') + '</a></div>' +
      '<div class="table-wrap"><table class="data stackable"><thead><tr><th>' + esc(t('Farmer')) + '</th><th>' + esc(t('Season')) + '</th><th>' + esc(t('Submitted')) + '</th><th>' + esc(t('Review')) + '</th><th><span class="sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
      submitted.map(s => {
        const f = store.farmer(s.farmerId) || { name: '—' };
        return '<tr><td class="cell-title" data-label=""><a class="row-link" href="#/survey/' + s.id + '">' + esc(App.ui.fname(f)) + '</a><div class="sub">' + esc(s.id) + '</div></td><td data-label="' + esc(t('Season')) + '">' + esc(store.seasonLabel(s.season)) + '</td>' +
          '<td class="nowrap muted" data-label="' + esc(t('Submitted')) + '">' + esc(App.ui.relative(s.submittedAt)) + '</td><td data-label="' + esc(t('Review')) + '">' + (App.reviewMark(s).trim() || '—') + '</td>' +
          '<td class="actions" data-label=""><a class="btn btn-sm btn-ghost" href="#/reports/' + s.id + '">' + App.icon('fileText', 'icon-xs') + esc(t('Report')) + '</a></td></tr>';
      }).join('') + '</tbody></table></div></section>' : '';

    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(t(greet)) + ', ' + esc(firstName) + '</h1>' +
      '<p class="page-sub">' + esc(L(season)) + ' · ' + esc(t('You have completed {n} surveys this season.', { n: done.length })) + '</p></div>' +
      '<div class="page-actions"><a class="btn" href="#/farmers/new">' + App.icon('plus', 'icon-sm') + esc(t('Register farmer')) + '</a><a class="btn btn-primary" href="#/survey/new">' + App.icon('clipboardPlus', 'icon-sm') + esc(t('Start new survey')) + '</a></div></div>' +
      corrPanel + stats +
      '<div class="grid grid-2 mt-16">' + draftPanel + visitPanel + '</div>' +
      recentPanel;

    function stat(label, value, sub) {
      return '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value">' + esc(value) + '</div><div class="stat-sub">' + esc(sub) + '</div></div>';
    }
  };

  App.pages.profile = function ({ el }) {
    const me = store.me();
    App.setHeader([{ label: t('Profile') }]);
    el.classList.add('narrow');
    const mine = store.surveys().filter(s => s.surveyorId === me.id);
    const server = App.sync.configured();
    const s = App.sync.status();

    const syncBody = server
      ? '<dl class="dl" style="grid-template-columns:160px 1fr">' +
          '<dt>' + esc(t('Last synced')) + '</dt><dd>' + esc(s.lastSync ? App.ui.dateTime(s.lastSync) : t('Not synced yet')) + '</dd>' +
          '<dt>' + esc(t('Waiting to upload')) + '</dt><dd>' + num(s.pending || 0) + '</dd>' +
          (s.error ? '<dt>' + esc(t('Problem')) + '</dt><dd style="color:var(--error)">' + esc(s.error) + '</dd>' : '') +
        '</dl><div class="row mt-16"><button class="btn btn-primary" id="pf-sync">' + App.icon('upload', 'icon-sm') + esc(t('Sync now')) + '</button></div>'
      : '<p class="muted">' + esc(t('This phone is not connected to a project server. Send your work to your administrator as a file; they add it in Settings → Data management.')) + '</p>' +
        '<div class="row mt-16"><button class="btn btn-primary" id="pf-export">' + App.icon('download', 'icon-sm') + esc(t('Download my work as a file')) + '</button></div>';

    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(t('Profile')) + '</h1><p class="page-sub">' + esc(t('Your account, language and the data on this phone.')) + '</p></div></div>' +
      '<div class="stack">' +
      '<section class="panel"><div class="panel-body row" style="gap:16px;padding:20px"><span class="avatar avatar-lg">' + esc(App.ui.initials(me.name)) + '</span>' +
        '<div><div style="font-weight:600;font-size:var(--fs-md)">' + esc(me.name) + '</div><div class="meta">' + esc(App.roleLabel(me.role)) + ' · ' + esc(t('Field app')) + '</div>' +
        '<div class="meta">' + esc(me.email || '') + (me.phone ? ' · ' + esc(me.phone) : '') + '</div></div></div></section>' +
      '<section class="panel"><div class="panel-head"><h2 class="section-title">' + esc(t('Language')) + '</h2></div><div class="panel-body">' +
        '<div class="field" style="max-width:280px"><label for="pf-lang">' + esc(t('App language')) + '</label><select class="select" id="pf-lang"><option value="en">English</option><option value="gu"' + (App.i18n.lang === 'gu' ? ' selected' : '') + '>ગુજરાતી</option></select></div>' +
        '<p class="meta mt-8">' + esc(t('Questions are always shown in both English and Gujarati.')) + '</p></div></section>' +
      '<section class="panel"><div class="panel-head"><h2 class="section-title">' + esc(t('My work on this phone')) + '</h2></div><div class="panel-body">' +
        '<dl class="dl" style="grid-template-columns:160px 1fr;margin-bottom:16px">' +
          '<dt>' + esc(t('My surveys')) + '</dt><dd>' + num(mine.length) + ' <span class="meta">(' + esc(t('{a} drafts · {b} submitted', { a: mine.filter(x => x.status !== 'submitted').length, b: mine.filter(x => x.status === 'submitted').length })) + ')</span></dd>' +
          '<dt>' + esc(t('Storage used')) + '</dt><dd id="pf-storage">—</dd>' +
        '</dl>' + syncBody + '</div></section>' +
      '<section class="panel"><div class="panel-head"><h2 class="section-title">' + esc(t('Tools')) + '</h2></div><div class="panel-body row wrap" style="gap:8px">' +
        '<a class="btn" href="#/paper">' + App.icon('printer', 'icon-sm') + esc(t('Printable paper form')) + '</a>' +
        '<button class="btn btn-danger" id="pf-logout">' + App.icon('logout', 'icon-sm') + esc(t('Sign out')) + '</button></div></section>' +
      '</div>';

    el.querySelector('#pf-lang').onchange = e => { App.i18n.set(e.target.value); store.setPref('lang', e.target.value); App.refreshShell(); };
    el.querySelector('#pf-logout').onclick = () => App.signOutFlow();
    const sy = el.querySelector('#pf-sync'); if (sy) sy.onclick = async () => { await App.syncNow(true); App.rerender(); };
    const ex = el.querySelector('#pf-export');
    if (ex) ex.onclick = async () => {
      try { App.ui.download('farm-carbon-survey-' + me.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + App.ui.today() + '.json', await store.exportJSON(), 'application/json'); App.ui.toast(t('File downloaded. Send it to your administrator.'), 'success'); }
      catch (x) { App.ui.toast(t('The file could not be created: {m}', { m: x.message }), 'error'); }
    };
    App.photos.usage().then(u => {
      const box = el.querySelector('#pf-storage');
      if (box) box.textContent = u && u.usage !== undefined ? num(u.usage / 1048576, 1) + ' MB' : t('Not available');
    });
  };
})();
