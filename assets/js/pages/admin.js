/* User management and settings. */
(function () {
  const { esc, num } = App.ui;
  const t = (s, v) => App.t(s, v);
  const store = App.store;
  const L = o => App.ui.label(o);

  /* =============================================================== Users */
  App.pages.users = function ({ el }) {
    App.setHeader([{ label: t('User Management') }]);
    if (!App.isAdmin()) {
      el.innerHTML = '<div class="panel">' + App.ui.empty('lock', t('Administrators only'), t('Ask an administrator to change user accounts.'), '<a class="btn" href="#/dashboard">' + esc(t('Go to dashboard')) + '</a>') + '</div>';
      return;
    }
    const draw = () => {
      const me = store.me();
      const season = store.settings().currentSeason;
      const users = store.users();
      el.innerHTML =
        '<div class="page-head"><div><h1 class="page-title">' + esc(t('User Management')) + '</h1><p class="page-sub">' + esc(t('{n} accounts · roles control what each person can change.', { n: users.length })) + '</p></div>' +
        '<div class="page-actions"><button class="btn btn-primary" data-action="add">' + App.icon('plus', 'icon-sm') + esc(t('Add user')) + '</button></div></div>' +
        '<div class="panel"><div class="table-wrap"><table class="data stackable"><thead><tr><th>' + esc(t('Name')) + '</th><th>' + esc(t('Role')) + '</th><th>' + esc(t('Mobile')) + '</th><th class="num">' + esc(t('Surveys this season')) + '</th><th>' + esc(t('Status')) + '</th><th>' + esc(t('Last active')) + '</th><th><span class="sr-only">' + esc(t('Actions')) + '</span></th></tr></thead><tbody>' +
        users.map(u => {
          const n = store.seasonSurveys(season).filter(s => s.surveyorId === u.id).length;
          const items = [{ label: t('Edit user'), icon: 'edit', action: 'edit', id: u.id }];
          if (u.id !== me.id) items.push('-', u.active ? { label: t('Deactivate'), icon: 'lock', action: 'toggle', id: u.id, danger: true } : { label: t('Reactivate'), icon: 'check', action: 'toggle', id: u.id });
          const idLabel = App.sync && App.sync.userIdLabel ? App.sync.userIdLabel(u.email) : u.email;
          return '<tr><td class="cell-title" data-label=""><div class="row"><span class="avatar">' + esc(App.ui.initials(u.name)) + '</span><div><span class="primary-cell">' + esc(u.name) + (u.id === me.id ? ' <span class="tag">' + esc(t('You')) + '</span>' : '') + '</span><div class="sub">' + esc(idLabel) + (idLabel !== u.email ? ' · ' + esc(u.email) : '') + '</div></div></div></td>' +
            '<td data-label="' + esc(t('Role')) + '">' + esc(App.roleLabel(u.role)) + '</td><td class="nowrap" data-label="' + esc(t('Mobile')) + '">' + esc(u.phone || '—') + '</td>' +
            '<td class="num" data-label="' + esc(t('Surveys this season')) + '">' + n + '</td><td data-label="' + esc(t('Status')) + '">' + App.ui.status(u.active ? 'active' : 'inactive') + '</td>' +
            '<td class="nowrap muted" data-label="' + esc(t('Last active')) + '">' + esc(App.ui.relative(u.lastActive)) + '</td><td class="actions" data-label="">' + App.ui.menu(items, t('Actions for {n}', { n: u.name })) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<section class="panel mt-16"><div class="panel-head"><h2 class="section-title">' + esc(t('Roles')) + '</h2></div><div class="panel-body"><dl class="dl">' +
          '<dt>' + esc(t('Administrator')) + '</dt><dd style="font-weight:400">' + esc(t('Manages users, seasons, emission factors and data. Can delete any record.')) + '</dd>' +
          '<dt>' + esc(t('Researcher')) + '</dt><dd style="font-weight:400">' + esc(t('Reviews submitted surveys, requests corrections, edits emission factors and exports data.')) + '</dd>' +
          '<dt>' + esc(t('Surveyor')) + '</dt><dd style="font-weight:400">' + esc(t('Registers farmers and completes surveys in the field.')) + '</dd></dl></div></section>';
    };
    el.addEventListener('click', async e => {
      const a = e.target.closest('[data-action]'); if (!a) return;
      if (a.dataset.action === 'add') userDialog(null, draw);
      if (a.dataset.action === 'edit') userDialog(store.user(a.dataset.id), draw);
      if (a.dataset.action === 'toggle') {
        const u = store.user(a.dataset.id);
        if (u.active) {
          const ok = await App.ui.confirm({ title: t('Deactivate {n}?', { n: u.name }), body: esc(t('They will no longer be able to sign in. Their surveys are kept.')), confirmText: t('Deactivate'), danger: true });
          if (!ok) return;
        }
        u.active = !u.active;
        try { await store.saveUser(u); } catch (err) { u.active = !u.active; store.save(); App.ui.toast(t('Could not update the account on the server: {m}', { m: err.message }), 'error'); draw(); return; }
        App.ui.toast(u.active ? t('{n} reactivated.', { n: u.name }) : t('{n} deactivated.', { n: u.name }));
        draw();
      }
    });
    draw();
  };

  function userDialog(user, done) {
    const server = !!(App.sync && App.sync.connected());
    const u = user ? { ...user } : { id: store.nextUserId(), name: '', email: '', phone: '', role: 'surveyor', active: true, createdAt: new Date().toISOString(), lastActive: null };
    const isMe = user && user.id === store.me().id;
    const shownLogin = user && App.sync && App.sync.userIdLabel ? App.sync.userIdLabel(u.email) : u.email;
    const m = App.ui.modal({
      title: user ? t('Edit user') : t('Add user'), icon: 'user',
      body: '<div class="stack" style="gap:14px">' +
        '<div class="field"><label for="u-name">' + esc(t('Full name')) + '</label><input class="input" id="u-name" value="' + esc(u.name) + '"><span class="field-error" id="u-name-err" hidden></span></div>' +
        '<div class="field"><label for="u-email">' + esc(server ? t('User ID or Email') : t('Email')) + '</label><input class="input" id="u-email" type="' + (server ? 'text' : 'email') + '" placeholder="' + esc(server ? 'e.g. user4 or name@example.com' : '') + '" value="' + esc(shownLogin) + '"><span class="field-error" id="u-email-err" hidden></span></div>' +
        (server ? '<div class="field"><label for="u-pw">' + esc(user ? t('New password (optional)') : t('Password')) + '</label><input class="input" id="u-pw" type="password" autocomplete="new-password" placeholder="' + esc(user ? t('Leave blank to keep current password') : t('At least 6 characters')) + '"><span class="field-error" id="u-pw-err" hidden></span></div>' : '') +
        '<div class="field"><label for="u-phone">' + esc(t('Mobile number')) + '</label><input class="input" id="u-phone" inputmode="numeric" maxlength="10" value="' + esc(u.phone) + '"></div>' +
        '<div class="field"><label for="u-role">' + esc(t('Role')) + '</label><select class="select" id="u-role"' + (isMe ? ' disabled' : '') + '>' + App.ui.options([{ v: 'surveyor', l: t('Surveyor') }, { v: 'researcher', l: t('Researcher') }, { v: 'admin', l: t('Administrator') }], u.role) + '</select>' + (isMe ? '<span class="hint">' + esc(t('You cannot change your own role.')) + '</span>' : '') + '</div></div>',
      foot: '<button class="btn" data-cancel>' + esc(t('Cancel')) + '</button><button class="btn btn-primary" data-ok>' + esc(user ? t('Save changes') : t('Add user')) + '</button>'
    });
    m.querySelector('[data-cancel]').onclick = App.ui.closeModal;
    m.querySelector('[data-ok]').onclick = async () => {
      const v = id => { const el = m.querySelector('#' + id); return el ? el.value.trim() : ''; };
      let bad = false;
      const err = (id, msg) => { const e = m.querySelector('#' + id + '-err'); if (!e) return; e.innerHTML = msg ? App.icon('alertCircle', 'icon-xs') + esc(msg) : ''; e.hidden = !msg; if (msg && !bad) { m.querySelector('#' + id).focus(); bad = true; } };
      err('u-name', v('u-name') ? '' : t('Enter a name.'));
      const rawLogin = v('u-email');
      const resolvedEmail = server ? App.sync.toEmail(rawLogin) : rawLogin;
      const validLogin = server ? (/^[a-z0-9._-]+$/i.test(rawLogin) || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rawLogin)) : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rawLogin);
      if (!user || !server) {
        err('u-email', validLogin ? (store.users().some(x => x.email.toLowerCase() === resolvedEmail.toLowerCase() && x.id !== u.id) ? t('Another user has this User ID or email.') : '') : t('Enter a valid User ID (letters, numbers, ., _, -) or email address.'));
      }
      const pw = server && m.querySelector('#u-pw') ? m.querySelector('#u-pw').value : '';
      if (server && (!user || pw)) {
        err('u-pw', pw.length >= 6 ? '' : t('Password must be at least 6 characters.'));
      }
      if (bad) return;

      const btn = m.querySelector('[data-ok]');
      btn.disabled = true;
      try {
        if (server && !user) {
          await App.sync.createUser({ name: v('u-name'), email: resolvedEmail, phone: v('u-phone'), role: v('u-role'), password: pw, active: true });
          App.ui.closeModal();
          App.ui.toast(t('{n} added.', { n: v('u-name') }));
          done();
          return;
        }
        const before = user ? { ...user } : null;
        Object.assign(u, { name: v('u-name'), email: server ? u.email : resolvedEmail, phone: v('u-phone'), role: isMe ? u.role : v('u-role') });
        await store.saveUser(u);
        if (server && pw) await App.sync.resetPassword(u.id, pw);
        App.ui.closeModal();
        App.ui.toast(user ? t('User updated.') : t('{n} added.', { n: u.name }));
        done();
      } catch (errMsg) {
        btn.disabled = false;
        App.ui.toast(t('Could not update the account on the server: {m}', { m: errMsg.message }), 'error');
      }
    };
    if (server && user) { m.querySelector('#u-email').disabled = true; }
  }

  function mergeSummary(r, nFiles, failed) {
    const li = (label, n) => '<tr><td>' + esc(label) + '</td><td class="num"><strong>' + n + '</strong></td></tr>';
    const fname = id => { const f = store.farmer(id); return f ? App.ui.fname(f) : id; };
    const body =
      (failed.length ? '<div class="notice error" style="margin-bottom:12px">' + App.icon('alertCircle', 'icon-sm') + '<div><strong>' + esc(t('Some files could not be read')) + '</strong>' + failed.map(f => '<div>' + esc(f) + '</div>').join('') + '</div></div>' : '') +
      '<table class="data compact" style="border:1px solid var(--border)"><tbody>' +
        li(t('New farmers added'), r.farmersAdded) + li(t('Farmers matched by mobile number'), r.farmersMatched) +
        li(t('New surveys added'), r.surveysAdded) + li(t('Surveys updated with a newer copy'), r.surveysUpdated) + li(t('Surveys already up to date'), r.surveysUnchanged) + li(t('Photos added'), r.photosAdded) +
      '</tbody></table>' +
      (r.farmersRenumbered.length || r.surveysRenumbered.length ? '<p style="margin-top:12px"><strong>' + esc(t('New IDs assigned')) + '</strong> — ' + esc(t('these IDs were already used on this device for different records:')) + '</p><ul class="missing-list">' +
        r.farmersRenumbered.map(x => '<li>' + esc(x.name) + ': ' + esc(x.from) + ' → <a href="#/farmers/' + esc(x.to) + '">' + esc(x.to) + '</a></li>').join('') +
        r.surveysRenumbered.map(x => '<li>' + esc(t('Survey')) + ' ' + esc(x.from) + ' → <a href="#/survey/' + esc(x.to) + '">' + esc(x.to) + '</a></li>').join('') + '</ul>' : '') +
      (r.duplicates.length ? '<div class="notice warning" style="margin-top:12px">' + App.icon('alertTriangle', 'icon-sm') + '<div><strong>' + esc(t('{n} farmers now have two surveys in the same season', { n: r.duplicates.length })) + '</strong><div>' + esc(t('Review both and delete the one that should not count.')) + '</div><ul class="missing-list">' +
        r.duplicates.map(d => '<li>' + esc(fname(d.farmerId)) + ' · ' + esc(store.seasonLabel(d.season)) + ': ' + d.ids.map(id => '<a href="#/survey/' + esc(id) + '">' + esc(id) + '</a>').join(', ') + '</li>').join('') + '</ul></div></div>' : '');
    const m = App.ui.modal({ title: t('Merged {n} file(s)', { n: nFiles }), icon: failed.length ? 'alertTriangle' : 'checkCircle', iconTone: failed.length ? 'danger' : 'primary', body, wide: true, foot: '<button class="btn btn-primary" data-cancel>' + esc(t('Done')) + '</button>' });
    m.querySelector('[data-cancel]').onclick = () => { App.ui.closeModal(); App.refreshShell(); };
    m.addEventListener('click', e => { if (e.target.closest('a[href^="#/"]')) App.ui.closeModal(); });
  }

  /* =============================================================== Settings */
  App.pages.settings = function ({ el }) {
    App.setHeader([{ label: t('Settings') }]);
    el.classList.add('narrow');
    const set = store.settings();
    const canEdit = App.canReview();
    const admin = App.isAdmin();
    function serverPanel() {
      const S = App.sync.status();
      const head = '<section class="panel" id="server-panel"><div class="panel-head"><div><h2 class="section-title">' + esc(t('Server connection')) + '</h2><p class="section-sub">' +
        esc(t('Connects this device to the project\'s Supabase server, so surveys from every phone reach one place. Work continues offline and syncs when there is signal.')) + '</p></div></div>';
      if (S.configured) {
        return head + '<div class="panel-body"><dl class="dl" style="grid-template-columns:170px 1fr">' +
          '<dt>' + esc(t('Server')) + '</dt><dd>' + esc(App.sync.url()) + (App.sync.fixedConfig() ? ' <span class="tag">' + esc(t('set in config.js')) + '</span>' : '') + '</dd>' +
          '<dt>' + esc(t('Signed in as')) + '</dt><dd>' + esc(S.email || t('Not signed in')) + '</dd>' +
          '<dt>' + esc(t('Last sync')) + '</dt><dd>' + esc(S.lastSync ? App.ui.dateTime(S.lastSync) : t('Never')) + '</dd>' +
          '<dt>' + esc(t('Waiting to upload')) + '</dt><dd>' + esc(t('{n} changes', { n: S.pending })) + '</dd>' +
          (S.error ? '<dt>' + esc(t('Last problem')) + '</dt><dd style="color:var(--error)">' + esc(S.error) + '</dd>' : '') +
          '</dl></div><div class="panel-foot">' +
          (admin && !App.sync.fixedConfig() ? '<button class="btn btn-ghost btn-danger" id="srv-disconnect" style="margin-right:auto">' + esc(t('Disconnect this device')) + '</button>' : '') +
          '<button class="btn btn-primary" id="srv-sync"' + (S.signedIn ? '' : ' disabled') + '>' + App.icon('rotate', 'icon-sm') + esc(t('Sync now')) + '</button></div></section>';
      }
      if (!admin) return head + '<div class="panel-body"><p class="muted">' + esc(t('Ask an administrator to connect this device to the server.')) + '</p></div></section>';
      return head + '<div class="panel-body stack" style="gap:14px"><div class="form-grid">' +
        '<div class="field"><label for="srv-url">' + esc(t('Project URL')) + '</label><input class="input" id="srv-url" placeholder="https://abcd1234.supabase.co" autocomplete="off"><span class="hint">' + esc(t('Supabase → Project Settings → API (or Data API).')) + '</span></div>' +
        '<div class="field"><label for="srv-key">' + esc(t('Anon / publishable key')) + '</label><input class="input" id="srv-key" autocomplete="off" spellcheck="false"><span class="hint">' + esc(t('The public key only. Never paste the service_role or secret key here.')) + '</span></div>' +
        '</div><span class="field-error" id="srv-err" hidden></span>' +
        '<div class="notice info">' + App.icon('info', 'icon-sm') + '<span>' + esc(t('Before connecting, run supabase/schema.sql once in the Supabase SQL editor and create your account under Authentication → Users.')) +
        (store.db.demo ? ' <strong>' + esc(t('The demonstration data on this device will be removed.')) + '</strong>' : '') + '</span></div></div>' +
        '<div class="panel-foot"><button class="btn btn-primary" id="srv-connect">' + esc(t('Test and connect')) + '</button></div></section>';
    }
    const dis = canEdit ? '' : ' disabled';
    const groups = [...new Set(App.calc.FACTOR_META.map(m => m.group))];
    const assumed = App.calc.FACTOR_META.filter(m => m.assumption);
    const used = (() => { try { return new Blob([localStorage.getItem('fcs.data.v1') || '']).size; } catch (e) { return 0; } })();

    el.innerHTML =
      '<div class="page-head"><div><h1 class="page-title">' + esc(t('Settings')) + '</h1><p class="page-sub">' + esc(canEdit ? t('Project configuration. Changes apply to all reports.') : t('You can view these settings. Ask a researcher or administrator to change them.')) + '</p></div></div>' +
      '<div class="stack">' +

      // Season & project
      '<section class="panel"><div class="panel-head"><div><h2 class="section-title">' + esc(t('Survey season and project')) + '</h2><p class="section-sub">' + esc(t('Shown in the top bar, on new surveys and on reports.')) + '</p></div></div><div class="panel-body"><div class="form-grid">' +
        '<div class="field"><label for="s-season">' + esc(t('Current survey season')) + '</label><select class="select" id="s-season"' + (admin ? '' : ' disabled') + '>' + App.ui.options(set.seasons.map(s => ({ v: s.id, l: L(s) })), set.currentSeason) + '</select><span class="hint">' + esc(t('New surveys are created in this season.')) + '</span></div>' +
        '<div class="field"><label for="s-target">' + esc(t('Survey target for the season')) + '</label><input class="input" id="s-target" inputmode="numeric" value="' + esc(set.target) + '"' + (admin ? '' : ' disabled') + '></div>' +
        '<div class="field"><label for="s-inst">' + esc(t('Institution')) + '</label><input class="input" id="s-inst" value="' + esc(set.institution || '') + '"' + (admin ? '' : ' disabled') + '></div>' +
        '<div class="field"><label for="s-proj">' + esc(t('Project title')) + '</label><input class="input" id="s-proj" value="' + esc(set.project || '') + '"' + (admin ? '' : ' disabled') + '></div>' +
      '</div>' + (admin ? '<div class="mt-16"><button class="link-btn" id="add-season">' + esc(t('+ Add a new season')) + '</button></div>' : '') + '</div>' +
      (admin ? '<div class="panel-foot"><button class="btn btn-primary" id="save-project">' + esc(t('Save changes')) + '</button></div>' : '') + '</section>' +

      // Factors
      '<section class="panel"><div class="panel-head"><div><h2 class="section-title">' + esc(t('Emission factors')) + '</h2><p class="section-sub">' + esc(t('Factor codes and values from the project table, used in every report. Changed values are marked on reports.')) + '</p></div>' +
        (canEdit ? '<button class="btn btn-sm" id="reset-factors">' + esc(t('Reset to defaults')) + '</button>' : '') + '</div>' +
        (assumed.length ? '<div class="notice warning" style="margin:12px 16px">' + App.icon('alertTriangle', 'icon-sm') + '<span><strong>' + esc(t('{n} values are assumptions', { n: assumed.length })) + '</strong> — ' + esc(t('the project table gives the code but not the value. Confirm them before reporting results:')) + ' ' + esc(assumed.map(m => m.key).join(', ')) + '</span></div>' : '') +
        '<div class="table-wrap"><table class="data compact"><thead><tr><th>' + esc(t('Code')) + '</th><th>' + esc(t('Parameter')) + '</th><th class="num" style="width:120px">' + esc(t('Value')) + '</th><th>' + esc(t('Unit')) + '</th><th>' + esc(t('Source')) + '</th></tr></thead><tbody>' +
        groups.map(g => '<tr><td colspan="5" style="background:var(--surface-2);font-weight:600;font-size:12px;color:var(--text-2)">' + esc(g) + '</td></tr>' +
          App.calc.FACTOR_META.filter(m => m.group === g).map(m => {
            const v = set.factors[m.key] !== undefined ? set.factors[m.key] : m.value;
            return '<tr><td class="nowrap" style="font-size:12px;font-variant-numeric:tabular-nums">' + esc(m.key) + '</td><td><label for="fx-' + m.key + '">' + esc(m.label) + '</label>' + (m.assumption ? ' <span class="tag" style="color:var(--warning);background:var(--warning-bg)">' + esc(t('Assumption')) + '</span>' : '') + '</td><td class="num"><input class="input num" style="height:32px;text-align:right" id="fx-' + m.key + '" data-fx="' + m.key + '" inputmode="decimal" value="' + esc(v) + '"' + dis + (v !== m.value ? ' title="' + esc(t('Default: {v}', { v: m.value })) + '"' : '') + '></td><td class="meta nowrap">' + esc(m.unit) + '</td><td class="meta" style="font-size:12px">' + esc(m.ref) + '</td></tr>';
          }).join('')).join('') + '</tbody></table></div>' +
        (canEdit ? '<div class="panel-foot"><span class="meta" style="margin-right:auto;align-self:center" id="fx-note"></span><button class="btn btn-primary" id="save-factors">' + esc(t('Save emission factors')) + '</button></div>' : '') + '</section>' +

      serverPanel() +

      // Data
      '<section class="panel"><div class="panel-head"><div><h2 class="section-title">' + esc(t('Data management')) + '</h2><p class="section-sub">' + esc(t('All data is stored in this browser ({k} KB used). Export regularly as a backup.', { k: num(used / 1024) })) + ' <span id="usage"></span>' + '</p></div></div><div class="panel-body stack" style="gap:14px">' +
        '<div><div class="label" style="margin-bottom:4px">' + esc(t('Back up or send to the coordinator')) + '</div><p class="muted" style="margin-bottom:10px;font-size:13px">' + esc(t('Downloads one file with all farmers, surveys and photos on this device.')) + '</p>' +
        '<button class="btn" id="export-json">' + App.icon('download', 'icon-sm') + esc(t('Export all data (JSON)')) + '</button></div>' +
        (canEdit ? '<div style="border-top:1px solid var(--border);padding-top:14px"><div class="label" style="margin-bottom:4px">' + esc(t('Combine data from field devices')) + '</div><p class="muted" style="margin-bottom:10px;font-size:13px">' + esc(t('Add surveyors\' export files to this device. Existing records are kept; newer copies of the same survey replace older ones. You can select several files at once.')) + '</p>' +
          '<label class="btn btn-primary">' + App.icon('layers', 'icon-sm') + esc(t('Merge data from other devices')) + '<input type="file" accept="application/json,.json" id="merge-json" multiple hidden></label></div>' : '') +
        (admin ? '<div style="border-top:1px solid var(--border);padding-top:14px"><div class="label" style="margin-bottom:4px">' + esc(t('Restore from backup')) + '</div><p class="muted" style="margin-bottom:10px;font-size:13px">' + esc(t('Replaces everything on this device with the contents of a backup file.')) + '</p>' +
          '<label class="btn">' + App.icon('upload', 'icon-sm') + esc(t('Restore from backup')) + '<input type="file" accept="application/json,.json" id="import-json" hidden></label></div>' : '') +
        (admin && !App.sync.configured() ? '<div style="border-top:1px solid var(--border);padding-top:14px"><div class="label" style="margin-bottom:4px">' + esc(t('Demonstration data')) + '</div><p class="muted" style="margin-bottom:10px;font-size:13px">' + esc(store.db.demo ? t('The application currently contains generated demonstration farmers and surveys.') : t('No demonstration data is loaded.')) + '</p>' +
          '<div class="row wrap">' + (store.db.demo ? '<button class="btn btn-danger" id="clear-demo">' + App.icon('trash', 'icon-sm') + esc(t('Remove all farmers and surveys')) + '</button>' : '') + '<button class="btn" id="load-demo">' + App.icon('rotate', 'icon-sm') + esc(t('Reload demonstration data')) + '</button></div></div>' : '') +
      '</div></section>' +

      '<p class="meta" style="text-align:center">' + esc(t('Questionnaire: {n} questions in {s} sections.', { n: App.Q.QUESTION_COUNT, s: App.Q.SECTIONS.length })) + '</p>' +
      '</div>';

    const $ = id => el.querySelector('#' + id);
    if ($('save-project')) $('save-project').onclick = () => {
      const target = parseInt($('s-target').value, 10);
      if (!(target > 0)) { App.ui.toast(t('Enter a survey target greater than 0.'), 'error'); $('s-target').focus(); return; }
      set.currentSeason = $('s-season').value; set.target = target; set.institution = $('s-inst').value.trim(); set.project = $('s-proj').value.trim();
      store.settingsChanged(); App.ui.toast(t('Project settings saved.')); App.refreshShell();
    };
    if ($('add-season')) $('add-season').onclick = () => {
      const m = App.ui.modal({
        title: t('Add a new season'), icon: 'calendar',
        body: '<div class="stack" style="gap:14px"><div class="field"><label for="ns-type">' + esc(t('Season')) + '</label><select class="select" id="ns-type">' + App.ui.options(App.Q.SEASONS.map(s => ({ v: s.v, l: L(s) })), 'kharif') + '</select></div>' +
          '<div class="field"><label for="ns-year">' + esc(t('Year')) + '</label><input class="input" id="ns-year" inputmode="numeric" maxlength="4" value="' + (new Date().getFullYear() + 1) + '"><span class="field-error" id="ns-err" hidden></span></div></div>',
        foot: '<button class="btn" data-cancel>' + esc(t('Cancel')) + '</button><button class="btn btn-primary" data-ok>' + esc(t('Add season')) + '</button>'
      });
      m.querySelector('[data-cancel]').onclick = App.ui.closeModal;
      m.querySelector('[data-ok]').onclick = () => {
        const type = m.querySelector('#ns-type').value, y = parseInt(m.querySelector('#ns-year').value, 10);
        const err = m.querySelector('#ns-err');
        if (!(y > 2000 && y < 2100)) { err.textContent = t('Enter a 4-digit year.'); err.hidden = false; return; }
        const id = type + '-' + y;
        if (set.seasons.some(s => s.id === id)) { err.textContent = t('This season already exists.'); err.hidden = false; return; }
        const s = App.Q.SEASONS.find(x => x.v === type);
        const suffix = type === 'rabi' ? y + '–' + String(y + 1).slice(2) : String(y);
        set.seasons.push({ id, type, en: s.en + ' ' + suffix, gu: s.gu + ' ' + suffix });
        // Within a year: Summer (Mar) → Kharif (Jun) → Rabi (Nov).
        const order = { summer: 1, kharif: 2, rabi: 3 };
        set.seasons.sort((a, b) => (a.id.split('-')[1] + order[a.type]).localeCompare(b.id.split('-')[1] + order[b.type]));
        store.settingsChanged(); App.ui.closeModal(); App.ui.toast(t('Season added. Select it as the current season to use it.')); App.rerender();
      };
    };
    if ($('save-factors')) $('save-factors').onclick = () => {
      const next = {}; let bad = null;
      el.querySelectorAll('[data-fx]').forEach(i => {
        const v = parseFloat(i.value);
        if (!isFinite(v) || v < 0) { bad = bad || i; i.setAttribute('aria-invalid', 'true'); return; }
        i.removeAttribute('aria-invalid');
        const meta = App.calc.FACTOR_META.find(m => m.key === i.dataset.fx);
        if (v !== meta.value) next[i.dataset.fx] = v;
      });
      if (bad) { bad.focus(); App.ui.toast(t('Each factor must be a number of 0 or more.'), 'error'); return; }
      set.factors = next; store.clearCache(); store.settingsChanged();
      App.ui.toast(t('Emission factors saved. {n} differ from the defaults.', { n: Object.keys(next).length }));
    };
    if ($('reset-factors')) $('reset-factors').onclick = async () => {
      const ok = await App.ui.confirm({ title: t('Reset all emission factors?'), body: esc(t('Every factor returns to its documented default. Reports will be recalculated.')), confirmText: t('Reset to defaults'), danger: true });
      if (!ok) return;
      set.factors = {}; store.clearCache(); store.settingsChanged(); App.ui.toast(t('Emission factors reset to defaults.')); App.rerender();
    };
    $('export-json').onclick = async e => {
      const b = e.currentTarget; b.disabled = true;
      try { App.ui.download('farm-carbon-survey-backup-' + App.ui.today() + '.json', await store.exportJSON(), 'application/json'); App.ui.toast(t('Backup file downloaded.')); }
      finally { b.disabled = false; }
    };
    if ($('import-json')) $('import-json').onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      const ok = await App.ui.confirm({ title: t('Replace all data with this file?'), body: esc(t('Everything currently stored in this browser will be replaced by "{f}". Export a backup first if unsure.', { f: file.name })), confirmText: t('Replace data'), danger: true });
      if (!ok) { e.target.value = ''; return; }
      try { const obj = JSON.parse(await file.text()); const session = store.db.session; await store.importJSON(obj); store.db.session = store.user(session && session.userId) ? session : store.db.session; store.save(); App.ui.toast(t('Data imported.')); App.refreshShell(); }
      catch (err) { App.ui.toast(t('Import failed: {m}', { m: err.message }), 'error'); }
    };
    if ($('merge-json')) $('merge-json').onchange = async e => {
      const files = [...e.target.files]; e.target.value = '';
      if (!files.length) return;
      const total = { farmersAdded: 0, farmersMatched: 0, farmersRenumbered: [], surveysAdded: 0, surveysUpdated: 0, surveysUnchanged: 0, surveysRenumbered: [], duplicates: [], photosAdded: 0 };
      const failed = [];
      for (const file of files) {
        try {
          const r = await store.mergeJSON(JSON.parse(await file.text()));
          Object.keys(total).forEach(k => { total[k] = Array.isArray(total[k]) ? total[k].concat(r[k] || []) : total[k] + (r[k] || 0); });
        } catch (err) { failed.push(file.name + ': ' + err.message); }
      }
      mergeSummary(total, files.length, failed);
    };
    App.photos.usage().then(u => { const box = $('usage'); if (u && box && u.quota) box.textContent = t('Device storage: {u} MB of {q} MB available to this app.', { u: num(u.usage / 1048576, 1), q: num(u.quota / 1048576) }); });
    if ($('srv-connect')) $('srv-connect').onclick = async e => {
      const btn = e.currentTarget, err = $('srv-err');
      const url = $('srv-url').value.trim(), key = $('srv-key').value.trim();
      err.hidden = true; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> ' + esc(t('Testing…'));
      try {
        await App.sync.testConnection(url, key);
        if (store.db.demo) {
          const ok = await App.ui.confirm({ title: t('Connect and remove demonstration data?'), body: esc(t('The demonstration farmers and surveys on this device will be deleted. Your real data will come from the server after you sign in.')), confirmText: t('Connect'), danger: true });
          if (!ok) return;
        }
        App.sync.connect(url, key);
        if (store.db.demo) { store.reset(false); store.db.users = []; }
        store.signOut();
        App.ui.toast(t('Connected. Sign in with your server account.'));
        App.refreshShell();
      } catch (x) { err.innerHTML = App.icon('alertCircle', 'icon-xs') + esc(x.message); err.hidden = false; }
      finally { if (document.body.contains(btn)) { btn.disabled = false; btn.textContent = t('Test and connect'); } }
    };
    if ($('srv-sync')) $('srv-sync').onclick = async e => {
      e.currentTarget.disabled = true;
      const r = await App.sync.sync();
      if (r && App.syncReport) App.syncReport(r, true);
      App.rerender();
    };
    if ($('srv-disconnect')) $('srv-disconnect').onclick = async () => {
      const n = App.sync.pending();
      const ok = await App.ui.confirm({ title: t('Disconnect this device?'), body: esc(n ? t('{n} changes have not been uploaded yet. They stay on this device but will not reach the server.', { n }) : t('Data on this device is kept. You can connect again later.')), confirmText: t('Disconnect'), danger: true });
      if (!ok) return;
      await App.sync.signOut(); App.sync.disconnect(); store.signOut(); App.refreshShell();
    };    if ($('clear-demo')) $('clear-demo').onclick = async () => {
      const ok = await App.ui.confirm({ title: t('Remove all farmers and surveys?'), body: esc(t('{f} farmers and {s} surveys will be permanently deleted. Users, seasons and emission factors are kept.', { f: store.farmers().length, s: store.surveys().length })), confirmText: t('Remove everything'), danger: true });
      if (!ok) return;
      store.reset(false); App.ui.toast(t('Farmers and surveys removed. The application is ready for fieldwork.')); App.refreshShell();
    };
    if ($('load-demo')) $('load-demo').onclick = async () => {
      const ok = await App.ui.confirm({ title: t('Reload demonstration data?'), body: esc(t('All current farmers, surveys, users and settings will be replaced with the demonstration set.')), confirmText: t('Reload'), danger: true });
      if (!ok) return;
      const me = store.db.session;
      store.reset(true); store.db.session = me && store.user(me.userId) ? me : { userId: 'U01', at: new Date().toISOString() }; store.save();
      App.ui.toast(t('Demonstration data loaded.')); App.refreshShell();
    };
  };
})();
