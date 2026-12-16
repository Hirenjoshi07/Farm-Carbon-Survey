/* Application shell: routing, navigation, top bar, global search, sign-in. */
(function () {
  const { esc } = App.ui;
  const t = (s, v) => App.t(s, v);
  const store = App.store;
  let cleanup = null;

  /* Two separate sides of the app, chosen by the signed-in account's role:
     the admin panel (administrators and researchers) and the field app (surveyors). */
  const ADMIN_NAV = [
    { group: 'Overview' },
    { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: '#/dashboard' },
    { key: 'review', label: 'Review queue', icon: 'fileCheck', href: '#/review', badge: true },
    { group: 'Field data' },
    { key: 'farmers', label: 'Farmers', icon: 'users', href: '#/farmers' },
    { key: 'records', label: 'Survey Records', icon: 'clipboardList', href: '#/records' },
    { key: 'trees', label: 'Tree Inventory', icon: 'tree', href: '#/trees' },
    { group: 'Analysis' },
    { key: 'reports', label: 'Emission Reports', icon: 'fileText', href: '#/reports' },
    { key: 'analytics', label: 'Analytics', icon: 'barChart', href: '#/analytics' },
    { group: 'Administration' },
    { key: 'users', label: 'User Management', icon: 'userCog', href: '#/users', admin: true },
    { key: 'settings', label: 'Settings', icon: 'settings', href: '#/settings' }
  ];
  const FIELD_NAV = [
    { key: 'home', label: 'Home', icon: 'dashboard', href: '#/home' },
    { key: 'new', label: 'New Survey', icon: 'clipboardPlus', href: '#/survey/new' },
    { key: 'mine', label: 'My surveys', icon: 'clipboardList', href: '#/my-surveys' },
    { key: 'farmers', label: 'Farmers', icon: 'users', href: '#/farmers' }
  ];
  const ADMIN_BOTTOM = [['dashboard', 'Dashboard', 'dashboard', '#/dashboard'], ['review', 'Review', 'fileCheck', '#/review'], ['farmers', 'Farmers', 'users', '#/farmers'], ['records', 'Records', 'clipboardList', '#/records'], ['reports', 'Reports', 'fileText', '#/reports']];
  const FIELD_BOTTOM = [['home', 'Home', 'dashboard', '#/home'], ['farmers', 'Farmers', 'users', '#/farmers'], ['new', 'Survey', 'clipboardPlus', '#/survey/new', true], ['mine', 'My surveys', 'clipboardList', '#/my-surveys'], ['profile', 'Profile', 'user', '#/profile']];

  // [pattern, page, nav key, survey mode, side] — side: 'admin' or 'field' only, or both when empty.
  const ROUTES = [
    [/^\/home$/, 'home', 'home', false, 'field'],
    [/^\/my-surveys$/, 'mySurveys', 'mine', false, 'field'],
    [/^\/profile$/, 'profile', 'profile', false, 'field'],
    [/^\/dashboard$/, 'dashboard', 'dashboard', false, 'admin'],
    [/^\/review$/, 'review', 'review', false, 'admin'],
    [/^\/farmers$/, 'farmers', 'farmers'],
    [/^\/farmers\/new$/, 'farmerForm', 'farmers'],
    [/^\/farmers\/([^/]+)\/edit$/, 'farmerForm', 'farmers'],
    [/^\/farmers\/([^/]+)$/, 'farmerProfile', 'farmers'],
    [/^\/survey\/new$/, 'surveyNew', 'new'],
    [/^\/paper$/, 'paper', 'new'],
    [/^\/survey\/([^/]+)\/review$/, 'surveyReview', 'records', true],
    [/^\/survey\/([^/]+)\/s\/(\d+)$/, 'surveySection', 'records', true],
    [/^\/survey\/([^/]+)$/, 'surveyIntro', 'records'],
    [/^\/records$/, 'records', 'records', false, 'admin'],
    [/^\/trees$/, 'trees', 'trees', false, 'admin'],
    [/^\/reports$/, 'reports', 'reports', false, 'admin'],
    [/^\/reports\/([^/]+)$/, 'report', 'reports'],
    [/^\/analytics$/, 'analytics', 'analytics', false, 'admin'],
    [/^\/users$/, 'users', 'users', false, 'admin'],
    [/^\/settings$/, 'settings', 'settings', false, 'admin']
  ];
  // Where a page of the other side leads instead, so shared links keep working on both sides.
  const SWAP = {
    field: { '/dashboard': '/home', '/records': '/my-surveys', '/reports': '/my-surveys?status=submitted', '/settings': '/profile' },
    admin: { '/home': '/dashboard', '/my-surveys': '/records', '/profile': '/settings' }
  };

  App.pages = App.pages || {};
  App.go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
  App.isAdmin = () => { const u = store.me(); return !!u && u.role === 'admin'; };
  App.canReview = () => { const u = store.me(); return !!u && (u.role === 'admin' || u.role === 'researcher'); };
  App.canEditSurvey = s => { const u = store.me(); return !!u && !!s && (App.canReview() || s.surveyorId === u.id); };
  App.canDeleteSurvey = s => { const u = store.me(); return !!u && !!s && (App.isAdmin() || (s.surveyorId === u.id && s.status !== 'submitted')); };
  App.side = () => (App.canReview() ? 'admin' : 'field');
  App.homeHash = () => (App.side() === 'admin' ? '#/dashboard' : '#/home');
  App.roleLabel = r => t({ admin: 'Administrator', researcher: 'Researcher', surveyor: 'Surveyor' }[r] || r);
  /** Submitted surveys no reviewer has checked yet. */
  App.awaitingReview = () => store.surveys().filter(s => s.status === 'submitted' && !s.reviewedAt);

  /* ------------------------------------------------------------ Shell */
  function shellHTML(activeKey) {
    return App.side() === 'admin' ? adminShellHTML(activeKey) : fieldShellHTML(activeKey);
  }
  function bottomHTML(items, activeKey) {
    return items.map(([k, l, i, h, primary]) => '<a href="' + h + '" data-nav="' + k + '"' + (k === activeKey ? ' aria-current="page"' : '') + (primary ? ' class="primary-tab"' : '') + '>' +
      (primary ? '<span class="icon-wrap">' + App.icon(i) + '</span>' : App.icon(i)) + '<span>' + esc(t(l)) + '</span>' + (k === 'review' ? '<span class="nav-badge" data-badge="review" hidden></span>' : '') + '</a>').join('');
  }
  function userMenuHTML(me) {
    const field = App.side() === 'field';
    return '<div class="menu-wrap"><button class="user-btn" data-menu="user-menu" aria-haspopup="true" aria-expanded="false" aria-label="' + esc(t('Account')) + '"><span class="avatar">' + esc(App.ui.initials(me.name)) + '</span><span class="user-meta"><span class="name">' + esc(me.name) + '</span><br><span class="role">' + esc(App.roleLabel(me.role)) + '</span></span></button>' +
      '<div class="menu" id="user-menu" role="menu" hidden><div style="padding:8px 10px 6px"><div style="font-weight:600">' + esc(me.name) + '</div><div class="meta">' + esc(me.email) + '</div></div><div class="menu-sep"></div>' +
      (field
        ? '<a class="menu-item" role="menuitem" href="#/profile">' + App.icon('user') + '<span>' + esc(t('Profile')) + '</span></a><a class="menu-item" role="menuitem" href="#/paper">' + App.icon('printer') + '<span>' + esc(t('Paper form')) + '</span></a>'
        : '<a class="menu-item" role="menuitem" href="#/settings">' + App.icon('settings') + '<span>' + esc(t('Settings')) + '</span></a>') +
      '<button class="menu-item" role="menuitem" data-action="logout">' + App.icon('logout') + '<span>' + esc(t('Sign out')) + '</span></button></div></div>';
  }
  function seasonChipHTML() {
    const season = store.currentSeason();
    return '<span class="season-chip" title="' + esc(t('Current survey season')) + '"><span class="season-dot"></span><span class="label-long">' + esc(t('Season')) + '</span><strong>' + esc(App.ui.label(season)) + '</strong></span>' +
      '<label class="sr-only" for="lang">' + esc(t('Language')) + '</label>' +
      '<select class="lang-select" id="lang"><option value="en"' + (App.i18n.lang === 'en' ? ' selected' : '') + '>English</option><option value="gu"' + (App.i18n.lang === 'gu' ? ' selected' : '') + '>ગુજરાતી</option></select>';
  }

  /** Surveyor side: a light, top-tabbed field app focused on the surveyor's own work. */
  function fieldShellHTML(activeKey) {
    const me = store.me();
    const tabs = FIELD_NAV.map(n => '<a class="field-tab" href="' + n.href + '" data-nav="' + n.key + '"' + (n.key === activeKey ? ' aria-current="page"' : '') + '>' + App.icon(n.icon, 'icon-sm') + '<span>' + esc(t(n.label)) + '</span></a>').join('');
    return '<div class="shell field-shell" id="shell" data-side="field">' +
      '<header class="topbar field-top">' +
        '<a class="brand field-brand" href="#/home" aria-label="' + esc(t('Field app home')) + '"><span class="brand-mark">' + App.icon('sprout') + '</span><span class="brand-text"><span class="brand-name">GTU ITR</span><span class="brand-sub">' + esc(t('Farm Carbon Survey')) + '</span></span></a>' +
        '<nav class="field-tabs" aria-label="' + esc(t('Main navigation')) + '">' + tabs + '</nav>' +
        '<div class="topbar-actions"><span id="offline-slot"></span><span id="sync-slot"></span>' + seasonChipHTML() + userMenuHTML(me) + '</div>' +
      '</header>' +
      '<div class="field-sub" hidden><nav class="crumbs" id="crumbs" aria-label="' + esc(t('Breadcrumb')) + '"></nav></div>' +
      '<main id="main" class="content" tabindex="-1"></main>' +
      '<nav class="bottom-nav" aria-label="' + esc(t('Quick navigation')) + '">' + bottomHTML(FIELD_BOTTOM, activeKey) + '</nav>' +
    '</div>';
  }

  /** Administrator / researcher side: a dark-sidebar console for review, analysis and administration. */
  function adminShellHTML(activeKey) {
    const me = store.me();
    const collapsed = store.prefs.sidebarCollapsed ? 'true' : 'false';
    const nav = ADMIN_NAV.filter(n => !n.admin || App.isAdmin()).map(n => n.group
      ? '<div class="nav-label">' + esc(t(n.group)) + '</div>'
      : '<a class="nav-item" href="' + n.href + '" data-nav="' + n.key + '"' + (n.key === activeKey ? ' aria-current="page"' : '') + ' title="' + esc(t(n.label)) + '">' + App.icon(n.icon) + '<span class="nav-text">' + esc(t(n.label)) + '</span>' + (n.badge ? '<span class="nav-badge" data-badge="review" hidden></span>' : '') + '</a>').join('');

    return '<div class="shell admin-shell" id="shell" data-side="admin" data-collapsed="' + collapsed + '" data-drawer="closed">' +
      '<aside class="sidebar" aria-label="' + esc(t('Main navigation')) + '">' +
        '<div class="brand"><span class="brand-mark">' + App.icon('sprout') + '</span><span class="brand-text"><span class="brand-name">GTU ITR</span><span class="brand-sub">' + esc(t('Farm Carbon Survey')) + '</span></span></div>' +
        '<nav class="nav">' + nav + '</nav>' +
        '<div class="sidebar-foot"><button class="btn btn-ghost btn-sm collapse-btn" id="collapse-btn" aria-label="' + esc(t('Collapse sidebar')) + '" title="' + esc(t('Collapse sidebar')) + '">' + App.icon('panelLeft') + '<span class="nav-text">' + esc(t('Collapse')) + '</span></button></div>' +
      '</aside>' +
      '<div class="scrim" id="scrim"></div>' +
      '<div class="main-col">' +
        '<header class="topbar">' +
          '<button class="btn btn-ghost btn-icon menu-toggle" id="menu-toggle" aria-label="' + esc(t('Open menu')) + '">' + App.icon('menu') + '</button>' +
          '<div class="topbar-title"><nav class="crumbs" id="crumbs" aria-label="' + esc(t('Breadcrumb')) + '"></nav></div>' +
          '<div class="topbar-actions">' +
            '<div class="global-search" role="search">' + App.icon('search', 'icon-sm') +
              '<input class="input" id="gsearch" type="search" autocomplete="off" placeholder="' + esc(t('Search farmers or surveys')) + '" aria-label="' + esc(t('Search farmers or surveys')) + '" aria-controls="gsearch-results" aria-expanded="false">' +
              '<span class="kbd" aria-hidden="true">/</span><div class="search-results" id="gsearch-results" hidden></div></div>' +
            '<span id="offline-slot"></span><span id="sync-slot"></span>' + seasonChipHTML() + userMenuHTML(me) +
          '</div>' +
        '</header>' +
        '<main id="main" class="content" tabindex="-1"></main>' +
      '</div>' +
      '<nav class="bottom-nav" aria-label="' + esc(t('Quick navigation')) + '">' + bottomHTML(ADMIN_BOTTOM, activeKey) + '</nav>' +
    '</div>';
  }

  function bindShell() {
    const shell = document.getElementById('shell');
    const on = (id, fn) => { const x = document.getElementById(id); if (x) x.onclick = fn; };
    on('collapse-btn', () => {
      const c = shell.dataset.collapsed !== 'true';
      shell.dataset.collapsed = String(c); store.setPref('sidebarCollapsed', c);
    });
    on('menu-toggle', () => { shell.dataset.drawer = 'open'; const f = shell.querySelector('.nav-item'); f && f.focus(); });
    on('scrim', () => { shell.dataset.drawer = 'closed'; });
    const sidebar = shell.querySelector('.sidebar');
    if (sidebar) sidebar.addEventListener('click', e => { if (e.target.closest('.nav-item')) shell.dataset.drawer = 'closed'; });
    document.getElementById('lang').onchange = e => { App.i18n.set(e.target.value); store.setPref('lang', e.target.value); full(); };
    shell.addEventListener('click', e => {
      if (e.target.closest('[data-action="logout"]')) App.signOutFlow();
    });
    bindSearch();
    updateOffline();
    updateBadges();
    renderSyncChip();
    document.getElementById('sync-slot').addEventListener('click', e => { if (e.target.closest('.sync-chip')) syncNow(true); });
  }

  /** Sign out with a reminder about anything not yet uploaded. */
  App.signOutFlow = function () {
    const n = App.sync.configured() ? App.sync.pending() : 0;
    App.ui.confirm({ title: t('Sign out?'), body: esc(n ? t('{n} changes have not been uploaded yet. They stay on this device and upload after the next sign-in.', { n }) : t('Your survey drafts stay saved on this device.')), confirmText: t('Sign out') })
      .then(async ok => { if (!ok) return; if (App.sync.configured()) await App.sync.signOut(); store.signOut(); history.replaceState(null, '', '#/'); full(); });
  };
  /** Count of surveys waiting for review, shown next to "Review queue". */
  function updateBadges() {
    const els = document.querySelectorAll('[data-badge="review"]');
    if (!els.length) return;
    const n = App.awaitingReview().length;
    els.forEach(b => { b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n; b.setAttribute('aria-label', t('{n} waiting for review', { n })); });
  }
  store.onSave(updateBadges);

  /* ------------------------------------------------------------ Sync status */
  function renderSyncChip() {
    const slot = document.getElementById('sync-slot');
    if (!slot) return;
    const s = App.sync.status();
    if (!s.configured) { slot.innerHTML = ''; return; }
    let cls = 'ok', icon = 'cloudCheck', label = s.lastSync ? t('Synced {t}', { t: App.ui.time(s.lastSync) }) : t('Not synced yet'), title = t('Sync now');
    if (s.busy) { cls = 'busy'; label = t('Syncing…'); }
    else if (!s.signedIn) { cls = 'warn'; icon = 'lock'; label = t('Sign in to sync'); }
    else if (s.error) { cls = 'err'; icon = 'alertCircle'; label = s.pending ? t('{n} waiting', { n: s.pending }) : t('Sync problem'); title = s.error; }
    else if (!s.online) { cls = 'warn'; icon = 'wifiOff'; label = s.pending ? t('{n} waiting', { n: s.pending }) : t('Offline'); title = t('Changes upload when the internet is back.'); }
    else if (s.pending) { cls = 'warn'; icon = 'upload'; label = t('{n} waiting', { n: s.pending }); }
    slot.innerHTML = '<button class="sync-chip ' + cls + '" type="button" title="' + esc(title) + '" aria-label="' + esc(label + '. ' + title) + '">' + (s.busy ? '<span class="spinner" style="width:12px;height:12px"></span>' : App.icon(icon, 'icon-xs')) + '<span class="sync-label">' + esc(label) + '</span></button>';
  }
  App.sync.onChange(renderSyncChip);
  store.onSave(() => { if (App.sync.configured()) renderSyncChip(); });

  /** Shows what a sync changed, in plain words. */
  App.syncReport = function (r, manual) {
    if (!r) return;
    r.renumbered.forEach(x => App.ui.toast(x.type === 'farmer'
      ? t('{name}: farmer ID changed from {a} to {b} because another phone already used {a}.', { name: x.name, a: x.from, b: x.to })
      : t('Survey {a} is now {b} because another phone already used {a}.', { a: x.from, b: x.to }), 'info', { duration: 9000 }));
    r.matched.forEach(x => App.ui.toast(t('{name} was already registered on another phone as {b}. The records were joined.', { name: x.name, b: x.to }), 'info', { duration: 9000 }));
    if (r.denied.length) App.ui.toast(t('{n} changes could not be uploaded because your role does not allow them.', { n: r.denied.length }), 'warning');
    if (r.needsSignIn) App.ui.toast(t('Sign in again to continue syncing.'), 'warning');
    else if (manual) App.ui.toast(App.sync.status().error ? t('Sync stopped: {m}', { m: App.sync.status().error }) : t('Synced. {n} updates received.', { n: r.pulled }), App.sync.status().error ? 'error' : 'success');
    if ((r.pulled || r.renumbered.length || r.matched.length) && !document.body.classList.contains('in-survey') && !document.querySelector('#modal-root .modal')) App.rerender();
  };
  App.syncNow = manual => syncNow(manual);
  async function syncNow(manual) {
    if (!App.sync.configured()) return;
    if (!App.sync.signedIn()) return reauth();
    App.syncReport(await App.sync.sync(), manual);
  }
  /** Session expired while working: sign in again without leaving the page. */
  function reauth() {
    const me = store.me();
    const shownId = me ? (App.sync.userIdLabel ? App.sync.userIdLabel(me.email) : me.email) : '';
    const m = App.ui.modal({ title: t('Sign in to sync'), icon: 'lock',
      body: '<p style="margin-bottom:12px">' + esc(t('Your work is saved on this device. Sign in again to upload it.')) + '</p><div class="stack" style="gap:12px"><div class="field"><label for="ra-email">' + esc(t('User ID or Email')) + '</label><input class="input" id="ra-email" type="text" autocomplete="username" value="' + esc(shownId) + '"></div>' +
        '<div class="field"><label for="ra-pw">' + esc(t('Password')) + '</label><input class="input" id="ra-pw" type="password" autocomplete="current-password"></div><span class="field-error" id="ra-err" hidden></span></div>',
      foot: '<button class="btn" data-cancel>' + esc(t('Cancel')) + '</button><button class="btn btn-primary" data-ok>' + esc(t('Sign in')) + '</button>' });
    m.querySelector('[data-cancel]').onclick = App.ui.closeModal;
    m.querySelector('[data-ok]').onclick = async () => {
      const er = m.querySelector('#ra-err'); er.hidden = true;
      try {
        const u = await App.sync.signIn(m.querySelector('#ra-email').value.trim(), m.querySelector('#ra-pw').value);
        if (me && u.id !== me.id) throw new Error(t('Sign in with the same account that is using this device ({e}).', { e: shownId }));
        App.ui.closeModal(); syncNow(true);
      } catch (x) { er.textContent = x.message; er.hidden = false; }
    };
  }

  function updateOffline() {
    const slot = document.getElementById('offline-slot');
    if (!slot) return;
    slot.innerHTML = navigator.onLine ? '' : '<span class="offline-chip" title="' + esc(t('Changes are saved on this device.')) + '">' + App.icon('wifiOff', 'icon-xs') + esc(t('Offline')) + '</span>';
  }
  window.addEventListener('online', () => { updateOffline(); App.ui.toast(t('Back online.'), 'info'); });
  window.addEventListener('offline', () => { updateOffline(); App.ui.toast(t('You are offline. Changes are still saved on this device.'), 'warning'); });

  /* ------------------------------------------------------------ Global search */
  function bindSearch() {
    const input = document.getElementById('gsearch');
    const box = document.getElementById('gsearch-results');
    if (!input) return;
    let idx = -1;
    const run = () => {
      const q = input.value.trim().toLowerCase();
      if (q.length < 2) { box.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
      const farmers = store.farmers().filter(f => (f.name + ' ' + f.nameGu + ' ' + f.id + ' ' + f.mobile + ' ' + f.village).toLowerCase().includes(q)).slice(0, 6);
      const surveys = store.surveys().filter(s => s.id.toLowerCase().includes(q)).slice(0, 4);
      let html = '';
      if (farmers.length) html += '<div class="group-title">' + esc(t('Farmers')) + '</div>' + farmers.map(f => '<a href="#/farmers/' + f.id + '"><span>' + esc(App.ui.fname(f)) + ' <span class="sub">· ' + f.id + '</span></span><span class="sub">' + esc(f.village + ', ' + f.taluka) + '</span></a>').join('');
      if (surveys.length) html += '<div class="group-title">' + esc(t('Surveys')) + '</div>' + surveys.map(s => { const f = store.farmer(s.farmerId); return '<a href="#/survey/' + s.id + '"><span>' + esc(s.id) + '</span><span class="sub">' + esc((f ? f.name : '') + ' · ' + store.seasonLabel(s.season)) + '</span></a>'; }).join('');
      if (!html) html = '<div class="empty" style="padding:18px"><p style="margin:0">' + esc(t('No farmer or survey matches "{q}".', { q: input.value.trim() })) + '</p></div>';
      box.innerHTML = html; box.hidden = false; input.setAttribute('aria-expanded', 'true'); idx = -1;
    };
    input.addEventListener('input', App.ui.debounce(run, 120));
    input.addEventListener('keydown', e => {
      const links = [...box.querySelectorAll('a')];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!links.length) return;
        idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
        links.forEach((l, i) => l.classList.toggle('active', i === idx));
      } else if (e.key === 'Enter' && links.length) { e.preventDefault(); (links[idx] || links[0]).click(); }
      else if (e.key === 'Escape') { input.value = ''; box.hidden = true; input.blur(); }
    });
    box.addEventListener('click', e => { if (e.target.closest('a')) { box.hidden = true; input.value = ''; } });
    document.addEventListener('click', e => { if (!e.target.closest('.global-search')) box.hidden = true; });
  }
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !e.target.closest('input, textarea, select, [contenteditable]')) {
      const i = document.getElementById('gsearch'); if (i && i.offsetParent) { e.preventDefault(); i.focus(); }
    }
  });

  /* ------------------------------------------------------------ Header API for pages */
  App.setHeader = function (crumbs) {
    const el = document.getElementById('crumbs');
    if (!el) return;
    if (App.side() === 'field') {
      // Field users see their own work: shared pages point their crumbs at the field equivalents.
      const mine = { label: t('My surveys'), href: '#/my-surveys' };
      crumbs = crumbs.map(c => (c.href === '#/records' || c.href === '#/reports') ? mine : c.href === '#/dashboard' ? { label: t('Home'), href: '#/home' } : c);
      const bar = el.closest('.field-sub'); if (bar) bar.hidden = crumbs.length < 2;
    }
    el.innerHTML = crumbs.map((c, i) => {
      const last = i === crumbs.length - 1;
      return (i ? '<span class="sep" aria-hidden="true">/</span>' : '') + (last ? '<span class="current" aria-current="page">' + esc(c.label) + '</span>' : '<a href="' + c.href + '">' + esc(c.label) + '</a>');
    }).join('');
    document.title = crumbs[crumbs.length - 1].label + ' · GTU ITR — ' + t('Farm Carbon Survey');
  };

  /* ------------------------------------------------------------ Sign-in */
  /* Prototype sign-in: two entry points, one per side of the app. */
  let loginSide = null;
  function loginHTML() {
    if (App.sync.configured()) return serverLoginHTML();
    loginSide = loginSide || store.prefs.loginSide || 'field';
    const admin = loginSide === 'admin';
    const users = store.users().filter(u => u.active && (admin ? u.role !== 'surveyor' : u.role === 'surveyor'));
    const sideBtn = (key, icon, title, sub) => '<button type="button" class="side-opt" role="radio" data-side="' + key + '" aria-checked="' + (loginSide === key) + '"' + (loginSide === key ? '' : ' tabindex="-1"') + '>' +
      '<span class="side-ico">' + App.icon(icon) + '</span><span><span class="side-title">' + esc(t(title)) + '</span><span class="side-sub">' + esc(t(sub)) + '</span></span></button>';
    return '<div class="login"><div class="login-card"><div class="login-glass">' +
      '<div class="login-brand"><span class="brand-mark">' + App.icon('sprout') + '</span><span class="brand-text"><span class="brand-name">GTU ITR</span><span class="brand-sub">' + esc(t('Farm Carbon Survey')) + '</span></span></div>' +
      '<h1 class="login-title">' + esc(t('Sign in')) + '</h1><p class="login-sub">' + esc(t('Choose where you are signing in to.')) + '</p>' +
      '<div class="side-switch" role="radiogroup" aria-label="' + esc(t('Sign in to')) + '">' +
        sideBtn('field', 'clipboardList', 'Field app', 'Surveyors collecting data') +
        sideBtn('admin', 'userCog', 'Admin panel', 'Review, reports, users, settings') +
      '</div>' +
      '<form id="login-form" class="stack"><div class="field"><label for="login-user">' + esc(admin ? t('Administrator or researcher') : t('Surveyor')) + '</label>' +
      (users.length ? '<div class="select-icon-wrap"><span class="input-icon">' + App.icon('user', 'icon-sm') + '</span><select class="select" id="login-user">' + users.map(u => '<option value="' + u.id + '">' + esc(u.name + (admin ? ' — ' + App.roleLabel(u.role) : '')) + '</option>').join('') + '</select></div>'
        : '<p class="meta">' + esc(t('No active account of this type. An administrator can add one in User Management.')) + '</p>') + '</div>' +
      '<div class="field"><label for="login-lang">' + esc(t('Language')) + '</label><div class="select-icon-wrap"><span class="input-icon">' + App.icon('globe', 'icon-sm') + '</span><select class="select" id="login-lang"><option value="en">English</option><option value="gu"' + (App.i18n.lang === 'gu' ? ' selected' : '') + '>ગુજરાતી</option></select></div></div>' +
      '<button class="btn-login-grad" type="submit"' + (users.length ? '' : ' disabled') + '>' + esc(admin ? t('Open admin panel') : t('Open field app')) + App.icon('arrowRight', 'icon-sm') + '</button></form>' +
      '<div class="notice info mt-16">' + App.icon('info', 'icon-sm') + '<span>' + esc(t('Prototype sign-in without passwords. Connect your institution\'s authentication before deployment.')) + '</span></div>' +
      '</div></div></div>';
  }
  function serverLoginHTML() {
    loginSide = loginSide || store.prefs.loginSide || 'field';
    const admin = loginSide === 'admin';
    const sideBtn = (key, icon, title, sub) => '<button type="button" class="side-opt" role="radio" data-side="' + key + '" aria-checked="' + (loginSide === key) + '"' + (loginSide === key ? '' : ' tabindex="-1"') + '>' +
      '<span class="side-ico">' + App.icon(icon) + '</span><span><span class="side-title">' + esc(t(title)) + '</span><span class="side-sub">' + esc(t(sub)) + '</span></span></button>';
    return '<div class="login"><div class="login-card"><div class="login-glass">' +
      '<div class="login-brand"><span class="brand-mark">' + App.icon('sprout') + '</span><span class="brand-text"><span class="brand-name">GTU ITR</span><span class="brand-sub">' + esc(t('Farm Carbon Survey')) + '</span></span></div>' +
      '<h1 class="login-title">' + esc(t('Sign in')) + '</h1><p class="login-sub">' + esc(t('Choose Admin or Field User login.')) + '</p>' +
      '<div class="side-switch" role="radiogroup" aria-label="' + esc(t('Sign in to')) + '">' +
        sideBtn('field', 'clipboardList', 'Field User', 'Surveyors adding farm data') +
        sideBtn('admin', 'userCog', 'Admin Login', 'Create users, review & settings') +
      '</div>' +
      '<form id="login-form" class="stack" novalidate>' +
        '<div class="field"><label for="login-email">' + esc(admin ? t('Admin User ID or Email') : t('User ID or Email')) + '</label><div class="input-icon-wrap"><span class="input-icon">' + App.icon(admin ? 'userCog' : 'user', 'icon-sm') + '</span><input class="input" id="login-email" type="text" autocomplete="username" placeholder="' + esc(admin ? 'e.g. admin' : 'e.g. user1') + '" required></div></div>' +
        '<div class="field"><label for="login-pw">' + esc(t('Password')) + '</label><div class="input-icon-wrap has-toggle"><span class="input-icon">' + App.icon('lock', 'icon-sm') + '</span><input class="input" id="login-pw" type="password" autocomplete="current-password" placeholder="' + esc(t('Enter your password')) + '" required><button class="pw-toggle" type="button" id="toggle-pw" aria-label="' + esc(t('Show password')) + '" aria-pressed="false">' + App.icon('eye', 'icon-sm') + '</button></div></div>' +
        '<div class="field"><label for="login-lang">' + esc(t('Language')) + '</label><div class="select-icon-wrap"><span class="input-icon">' + App.icon('globe', 'icon-sm') + '</span><select class="select" id="login-lang"><option value="en">English</option><option value="gu"' + (App.i18n.lang === 'gu' ? ' selected' : '') + '>ગુજરાતી</option></select></div></div>' +
        '<span class="field-error" id="login-err" role="alert" hidden></span>' +
        '<button class="btn-login-grad" type="submit">' + esc(admin ? t('Sign in to Admin Panel') : t('Sign in to Field App')) + App.icon('arrowRight', 'icon-sm') + '</button></form>' +
      '<p class="login-foot">' + esc(admin
        ? t('Administrators create field user accounts in User Management and review submitted surveys.')
        : t('Use the User ID and password created by your administrator. Works offline after first sign-in.')) + '</p>' +
      '</div></div></div>';
  }
  function bindSideSwitch() {
    const opts = [...document.querySelectorAll('.side-opt')];
    const pick = side => { loginSide = side; store.setPref('loginSide', side); showLogin(); const b = document.querySelector('.side-opt[aria-checked="true"]'); b && b.focus(); };
    opts.forEach(b => {
      b.onclick = () => pick(b.dataset.side);
      b.onkeydown = e => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); pick(loginSide === 'admin' ? 'field' : 'admin'); } };
    });
  }
  function showLogin() {
    document.body.classList.remove('in-survey');
    document.getElementById('app').innerHTML = loginHTML();
    document.title = t('Sign in') + ' · GTU ITR — ' + t('Farm Carbon Survey');
    document.getElementById('login-lang').onchange = e => { App.i18n.set(e.target.value); store.setPref('lang', e.target.value); showLogin(); };
    bindSideSwitch();
    if (App.sync.configured()) return bindServerLogin();
    document.getElementById('login-form').onsubmit = e => {
      e.preventDefault();
      const sel = document.getElementById('login-user'); if (!sel) return;
      store.signIn(sel.value);
      history.replaceState(null, '', App.homeHash());
      full();
    };
  }
  function bindServerLogin() {
    const admin = loginSide === 'admin';
    const submitLabel = admin ? t('Sign in to Admin Panel') : t('Sign in to Field App');
    const pwInput = document.getElementById('login-pw');
    const togglePw = document.getElementById('toggle-pw');
    if (togglePw && pwInput) {
      togglePw.onclick = () => {
        const show = pwInput.type === 'password';
        pwInput.type = show ? 'text' : 'password';
        togglePw.setAttribute('aria-pressed', String(show));
        togglePw.setAttribute('aria-label', show ? t('Hide password') : t('Show password'));
        togglePw.innerHTML = App.icon(show ? 'eyeOff' : 'eye', 'icon-sm');
      };
    }
    document.getElementById('login-form').onsubmit = async e => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type=submit]'), er = document.getElementById('login-err');
      const loginId = document.getElementById('login-email').value.trim(), pw = document.getElementById('login-pw').value;
      er.hidden = true;
      if (!loginId || !pw) { er.textContent = t('Enter your User ID / email and password.'); er.hidden = false; return; }
      btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> ' + esc(t('Signing in…'));
      try {
        const me = await App.sync.signIn(loginId, pw);
        if (admin && me.role === 'surveyor') {
          await App.sync.signOut();
          throw new Error(t('This account is a Field User. Switch to Field User login.'));
        }
        if (!admin && me.role !== 'surveyor') {
          await App.sync.signOut();
          throw new Error(t('This is an Admin / Researcher account. Switch to Admin Login.'));
        }
        if (store.db.demo) { store.reset(false); }
        const prev = store.db.session;
        store.db.session = { userId: me.id, at: new Date().toISOString() };
        store.save();
        btn.innerHTML = '<span class="spinner"></span> ' + esc(t('Downloading project data…'));
        await App.sync.sync();
        if (!prev || prev.userId !== me.id || !location.hash || location.hash === '#/') history.replaceState(null, '', App.homeHash());
        full();
        if (prev && prev.userId !== me.id) App.ui.toast(t('Signed in as {n}.', { n: me.name }), 'info');
      } catch (x) {
        er.textContent = x.message; er.hidden = false; btn.disabled = false; btn.innerHTML = esc(submitLabel) + App.icon('arrowRight', 'icon-sm');
      }
    };
  }

  /* ------------------------------------------------------------ Router */
  function parse() {
    const raw = (location.hash || '#/').slice(1);
    const [path, qs] = raw.split('?');
    return { path: path || '/', query: new URLSearchParams(qs || ''), qs: qs || '' };
  }
  let currentNav = null;
  function render() {
    if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
    cleanup = null;
    App.ui.closeMenus();
    if (!store.me() || (App.sync.configured() && !App.sync.signedIn())) return showLogin();
    const { path, query, qs } = parse();
    const side = App.side();
    let match = null;
    for (const [re, page, nav, surveyMode, only] of ROUTES) { const m = path.match(re); if (m) { match = { page, nav, params: m.slice(1).map(decodeURIComponent), surveyMode, only }; break; } }
    if (!match) { location.replace(App.homeHash()); return; }
    if (match.only && match.only !== side) {
      // A page of the other side: go to this side's equivalent, or home.
      const to = SWAP[side][path];
      location.replace(to ? '#' + to + (qs && !to.includes('?') ? '?' + qs : '') : App.homeHash());
      return;
    }
    if (side === 'field' && match.nav === 'records') match.nav = 'mine';
    const shellEl = document.getElementById('shell');
    if (!shellEl || shellEl.dataset.side !== side || currentNav !== match.nav) {
      if (!shellEl || shellEl.dataset.side !== side) { document.getElementById('app').innerHTML = shellHTML(match.nav); bindShell(); }
      document.querySelectorAll('[data-nav]').forEach(a => {
        if (a.dataset.nav === match.nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      currentNav = match.nav;
    }
    document.body.classList.toggle('in-survey', !!match.surveyMode);
    // Fresh <main> per route so page-level listeners never accumulate.
    const old = document.getElementById('main');
    const main = old.cloneNode(false);
    main.className = 'content';
    old.replaceWith(main);
    const fn = App.pages[match.page];
    try {
      cleanup = fn({ el: main, params: match.params, query });
    } catch (err) {
      console.error(err);
      main.innerHTML = '<div class="panel">' + App.ui.empty('alertTriangle', t('Something went wrong'), t('This page could not be displayed. Your saved data is not affected.'), '<a class="btn" href="' + App.homeHash() + '">' + esc(t('Go to home page')) + '</a>') + '</div>';
    }
    if (!App._keepScroll) window.scrollTo(0, 0);
    App._keepScroll = false;
  }
  function full() { document.getElementById('app').innerHTML = ''; currentNav = null; render(); }
  App.rerender = () => { App._keepScroll = true; render(); };
  App.refreshShell = full;

  window.addEventListener('hashchange', render);
  window.addEventListener('beforeunload', () => { if (typeof cleanup === 'function') cleanup(); });

  /* Phones: when the on-screen keyboard opens, fixed bottom bars (survey Next bar, bottom tabs)
     ride up over the field being typed in. Hide them while a text field has focus or the
     visual viewport shrinks for the keyboard; show them again when typing ends. */
  (function keyboardWatch() {
    const coarse = window.matchMedia ? window.matchMedia('(pointer: coarse)') : { matches: false };
    const typing = el => !!el && (el.tagName === 'TEXTAREA' || el.isContentEditable ||
      (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|range|color|file|image|hidden)$/i.test(el.type)));
    const vv = window.visualViewport;
    let timer = null;
    const update = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const shrunk = !!vv && window.innerHeight - vv.height > 140;
        const touch = coarse.matches || (navigator.maxTouchPoints || 0) > 0;
        const open = touch && (typing(document.activeElement) || shrunk);
        document.body.classList.toggle('kb-open', open);
      }, 60);
    };
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    if (vv) vv.addEventListener('resize', update);
    window.addEventListener('hashchange', update);
  })();

  // Boot
  store.load();
  App.i18n.set(store.prefs.lang || 'en');
  render();
  // Protect field data from automatic browser cleanup, and enable offline use
  // when the app is served over http(s) (service workers do not run from file://).
  if (App.photos) App.photos.persist();
  // Keep phones in step with the server: at start, when the signal returns, and every few minutes.
  if (App.sync.connected() && store.me()) setTimeout(() => syncNow(false), 1500);
  window.addEventListener('online', () => { if (App.sync.connected() && store.me()) App.sync.soon(1000); });
  window.addEventListener('offline', renderSyncChip);
  setInterval(() => { if (App.sync.connected() && store.me() && document.visibilityState === 'visible') syncNow(false); }, 180000);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline support unavailable:', err)));
  }
})();
