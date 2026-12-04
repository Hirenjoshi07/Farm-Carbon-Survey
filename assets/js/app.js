/* Application shell: routing, navigation, top bar, global search, sign-in. */
(function () {
  const { esc } = App.ui;
  const t = (s, v) => App.t(s, v);
  const store = App.store;
  let cleanup = null;

  const NAV = [
    { group: 'Fieldwork' },
    { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: '#/dashboard' },
    { key: 'farmers', label: 'Farmers', icon: 'users', href: '#/farmers' },
    { key: 'new', label: 'New Survey', icon: 'clipboardPlus', href: '#/survey/new' },
    { key: 'records', label: 'Survey Records', icon: 'clipboardList', href: '#/records' },
    { group: 'Analysis' },
    { key: 'trees', label: 'Tree Inventory', icon: 'tree', href: '#/trees' },
    { key: 'reports', label: 'Emission Reports', icon: 'fileText', href: '#/reports' },
    { key: 'analytics', label: 'Analytics', icon: 'barChart', href: '#/analytics' },
    { group: 'Administration' },
    { key: 'users', label: 'User Management', icon: 'userCog', href: '#/users', admin: true },
    { key: 'settings', label: 'Settings', icon: 'settings', href: '#/settings' }
  ];

  const ROUTES = [
    [/^\/dashboard$/, 'dashboard', 'dashboard'],
    [/^\/farmers$/, 'farmers', 'farmers'],
    [/^\/farmers\/new$/, 'farmerForm', 'farmers'],
    [/^\/farmers\/([^/]+)\/edit$/, 'farmerForm', 'farmers'],
    [/^\/farmers\/([^/]+)$/, 'farmerProfile', 'farmers'],
    [/^\/survey\/new$/, 'surveyNew', 'new'],
    [/^\/paper$/, 'paper', 'new'],
    [/^\/survey\/([^/]+)\/review$/, 'surveyReview', 'records', true],
    [/^\/survey\/([^/]+)\/s\/(\d+)$/, 'surveySection', 'records', true],
    [/^\/survey\/([^/]+)$/, 'surveyIntro', 'records'],
    [/^\/records$/, 'records', 'records'],
    [/^\/trees$/, 'trees', 'trees'],
    [/^\/reports$/, 'reports', 'reports'],
    [/^\/reports\/([^/]+)$/, 'report', 'reports'],
    [/^\/analytics$/, 'analytics', 'analytics'],
    [/^\/users$/, 'users', 'users'],
    [/^\/settings$/, 'settings', 'settings']
  ];

  App.pages = App.pages || {};
  App.go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
  App.isAdmin = () => { const u = store.me(); return !!u && u.role === 'admin'; };
  App.canReview = () => { const u = store.me(); return !!u && (u.role === 'admin' || u.role === 'researcher'); };
  App.roleLabel = r => t({ admin: 'Administrator', researcher: 'Researcher', surveyor: 'Surveyor' }[r] || r);

  /* ------------------------------------------------------------ Shell */
  function shellHTML(activeKey) {
    const me = store.me();
    const season = store.currentSeason();
    const collapsed = store.prefs.sidebarCollapsed ? 'true' : 'false';
    const nav = NAV.filter(n => !n.admin || App.isAdmin()).map(n => n.group
      ? '<div class="nav-label">' + esc(t(n.group)) + '</div>'
      : '<a class="nav-item" href="' + n.href + '"' + (n.key === activeKey ? ' aria-current="page"' : '') + ' title="' + esc(t(n.label)) + '">' + App.icon(n.icon) + '<span class="nav-text">' + esc(t(n.label)) + '</span></a>').join('');
    const bottom = [
      ['dashboard', 'Dashboard', 'dashboard', '#/dashboard'], ['farmers', 'Farmers', 'users', '#/farmers'],
      ['new', 'Survey', 'clipboardPlus', '#/survey/new', true], ['records', 'Records', 'clipboardList', '#/records'], ['reports', 'Reports', 'fileText', '#/reports']
    ].map(([k, l, i, h, primary]) => '<a href="' + h + '"' + (k === activeKey ? ' aria-current="page"' : '') + (primary ? ' class="primary-tab"' : '') + '>' + (primary ? '<span class="icon-wrap">' + App.icon(i) + '</span>' : App.icon(i)) + '<span>' + esc(t(l)) + '</span></a>').join('');

    return '<div class="shell" id="shell" data-collapsed="' + collapsed + '" data-drawer="closed">' +
      '<aside class="sidebar" aria-label="' + esc(t('Main navigation')) + '">' +
        '<div class="brand"><span class="brand-mark">' + App.icon('sprout') + '</span><span class="brand-text"><span class="brand-name">' + esc(t('Farm Carbon Survey')) + '</span><span class="brand-sub" title="' + esc(store.settings().project || '') + '">' + esc(store.settings().project || '') + '</span></span></div>' +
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
            '<span id="offline-slot"></span><span id="sync-slot"></span>' +
            '<span class="season-chip" title="' + esc(t('Current survey season')) + '"><span class="season-dot"></span><span class="label-long">' + esc(t('Season')) + '</span><strong>' + esc(App.ui.label(season)) + '</strong></span>' +
            '<label class="sr-only" for="lang">' + esc(t('Language')) + '</label>' +
            '<select class="lang-select" id="lang"><option value="en"' + (App.i18n.lang === 'en' ? ' selected' : '') + '>English</option><option value="gu"' + (App.i18n.lang === 'gu' ? ' selected' : '') + '>ગુજરાતી</option></select>' +
            '<div class="menu-wrap"><button class="user-btn" data-menu="user-menu" aria-haspopup="true" aria-expanded="false" aria-label="' + esc(t('Account')) + '"><span class="avatar">' + esc(App.ui.initials(me.name)) + '</span><span class="user-meta"><span class="name">' + esc(me.name) + '</span><br><span class="role">' + esc(App.roleLabel(me.role)) + '</span></span></button>' +
              '<div class="menu" id="user-menu" role="menu" hidden><div style="padding:8px 10px 6px"><div style="font-weight:600">' + esc(me.name) + '</div><div class="meta">' + esc(me.email) + '</div></div><div class="menu-sep"></div>' +
              '<a class="menu-item" role="menuitem" href="#/settings">' + App.icon('settings') + '<span>' + esc(t('Settings')) + '</span></a>' +
              '<button class="menu-item" role="menuitem" data-action="logout">' + App.icon('logout') + '<span>' + esc(t('Sign out')) + '</span></button></div></div>' +
          '</div>' +
        '</header>' +
        '<main id="main" class="content" tabindex="-1"></main>' +
      '</div>' +
      '<nav class="bottom-nav" aria-label="' + esc(t('Quick navigation')) + '">' + bottom + '</nav>' +
    '</div>';
  }

  function bindShell() {
    const shell = document.getElementById('shell');
    document.getElementById('collapse-btn').onclick = () => {
      const c = shell.dataset.collapsed !== 'true';
      shell.dataset.collapsed = String(c); store.setPref('sidebarCollapsed', c);
    };
    document.getElementById('menu-toggle').onclick = () => { shell.dataset.drawer = 'open'; const f = shell.querySelector('.nav-item'); f && f.focus(); };
    document.getElementById('scrim').onclick = () => { shell.dataset.drawer = 'closed'; };
    shell.querySelector('.sidebar').addEventListener('click', e => { if (e.target.closest('.nav-item')) shell.dataset.drawer = 'closed'; });
    document.getElementById('lang').onchange = e => { App.i18n.set(e.target.value); store.setPref('lang', e.target.value); full(); };
    shell.addEventListener('click', e => {
      if (e.target.closest('[data-action="logout"]')) {
        const n = App.sync.configured() ? App.sync.pending() : 0;
        App.ui.confirm({ title: t('Sign out?'), body: esc(n ? t('{n} changes have not been uploaded yet. They stay on this device and upload after the next sign-in.', { n }) : t('Your survey drafts stay saved on this device.')), confirmText: t('Sign out') })
          .then(async ok => { if (!ok) return; if (App.sync.configured()) await App.sync.signOut(); store.signOut(); location.hash = '#/dashboard'; full(); });
      }
    });
    bindSearch();
    updateOffline();
    renderSyncChip();
    document.getElementById('sync-slot').addEventListener('click', e => { if (e.target.closest('.sync-chip')) syncNow(true); });
  }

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
  async function syncNow(manual) {
    if (!App.sync.configured()) return;
    if (!App.sync.signedIn()) return reauth();
    App.syncReport(await App.sync.sync(), manual);
  }
  /** Session expired while working: sign in again without leaving the page. */
  function reauth() {
    const me = store.me();
    const m = App.ui.modal({ title: t('Sign in to sync'), icon: 'lock',
      body: '<p style="margin-bottom:12px">' + esc(t('Your work is saved on this device. Sign in again to upload it.')) + '</p><div class="stack" style="gap:12px"><div class="field"><label for="ra-email">' + esc(t('Email')) + '</label><input class="input" id="ra-email" type="email" value="' + esc(me ? me.email : '') + '"></div>' +
        '<div class="field"><label for="ra-pw">' + esc(t('Password')) + '</label><input class="input" id="ra-pw" type="password" autocomplete="current-password"></div><span class="field-error" id="ra-err" hidden></span></div>',
      foot: '<button class="btn" data-cancel>' + esc(t('Cancel')) + '</button><button class="btn btn-primary" data-ok>' + esc(t('Sign in')) + '</button>' });
    m.querySelector('[data-cancel]').onclick = App.ui.closeModal;
    m.querySelector('[data-ok]').onclick = async () => {
      const er = m.querySelector('#ra-err'); er.hidden = true;
      try {
        const u = await App.sync.signIn(m.querySelector('#ra-email').value.trim(), m.querySelector('#ra-pw').value);
        if (me && u.id !== me.id) throw new Error(t('Sign in with the same account that is using this device ({e}).', { e: me.email }));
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
    el.innerHTML = crumbs.map((c, i) => {
      const last = i === crumbs.length - 1;
      return (i ? '<span class="sep" aria-hidden="true">/</span>' : '') + (last ? '<span class="current" aria-current="page">' + esc(c.label) + '</span>' : '<a href="' + c.href + '">' + esc(c.label) + '</a>');
    }).join('');
    document.title = crumbs[crumbs.length - 1].label + ' · ' + t('Farm Carbon Survey');
  };

  /* ------------------------------------------------------------ Sign-in */
  function loginHTML() {
    if (App.sync.configured()) return serverLoginHTML();
    const users = store.users().filter(u => u.active);
    return '<div class="login"><div class="login-card">' +
      '<div class="brand"><span class="brand-mark">' + App.icon('sprout') + '</span><span class="brand-text"><span class="brand-name">' + esc(t('Farm Carbon Survey')) + '</span><span class="brand-sub">' + esc(store.settings().institution || '') + '</span></span></div>' +
      '<div class="panel"><div class="panel-body" style="padding:24px">' +
      '<h1 class="page-title" style="margin-bottom:4px">' + esc(t('Sign in')) + '</h1><p class="muted" style="margin-bottom:18px">' + esc(t('Choose your account to continue.')) + '</p>' +
      '<form id="login-form" class="stack"><div class="field"><label for="login-user">' + esc(t('Account')) + '</label><select class="select" id="login-user">' +
      users.map(u => '<option value="' + u.id + '">' + esc(u.name + ' — ' + App.roleLabel(u.role)) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="login-lang">' + esc(t('Language')) + '</label><select class="select" id="login-lang"><option value="en">English</option><option value="gu"' + (App.i18n.lang === 'gu' ? ' selected' : '') + '>ગુજરાતી</option></select></div>' +
      '<button class="btn btn-primary btn-lg" type="submit">' + esc(t('Sign in')) + '</button></form>' +
      '<div class="notice info mt-16">' + App.icon('info', 'icon-sm') + '<span>' + esc(t('Prototype sign-in without passwords. Connect your institution\'s authentication before deployment.')) + '</span></div>' +
      '</div></div></div></div>';
  }
  function serverLoginHTML() {
    return '<div class="login"><div class="login-card">' +
      '<div class="brand"><span class="brand-mark">' + App.icon('sprout') + '</span><span class="brand-text"><span class="brand-name">' + esc(t('Farm Carbon Survey')) + '</span><span class="brand-sub">' + esc(store.settings().institution || '') + '</span></span></div>' +
      '<div class="panel"><div class="panel-body" style="padding:24px">' +
      '<h1 class="page-title" style="margin-bottom:4px">' + esc(t('Sign in')) + '</h1><p class="muted" style="margin-bottom:18px">' + esc(t('Use the account your administrator created for you.')) + '</p>' +
      '<form id="login-form" class="stack" novalidate>' +
        '<div class="field"><label for="login-email">' + esc(t('Email')) + '</label><input class="input" id="login-email" type="email" autocomplete="username" required></div>' +
        '<div class="field"><label for="login-pw">' + esc(t('Password')) + '</label><input class="input" id="login-pw" type="password" autocomplete="current-password" required></div>' +
        '<div class="field"><label for="login-lang">' + esc(t('Language')) + '</label><select class="select" id="login-lang"><option value="en">English</option><option value="gu"' + (App.i18n.lang === 'gu' ? ' selected' : '') + '>ગુજરાતી</option></select></div>' +
        '<span class="field-error" id="login-err" role="alert" hidden></span>' +
        '<button class="btn btn-primary btn-lg" type="submit">' + esc(t('Sign in')) + '</button></form>' +
      '<p class="meta mt-16">' + esc(t('An internet connection is needed for the first sign-in. After that the app works offline.')) + '</p>' +
      '</div></div></div></div>';
  }
  function showLogin() {
    document.body.classList.remove('in-survey');
    document.getElementById('app').innerHTML = loginHTML();
    document.title = t('Sign in') + ' · ' + t('Farm Carbon Survey');
    document.getElementById('login-lang').onchange = e => { App.i18n.set(e.target.value); store.setPref('lang', e.target.value); showLogin(); };
    if (App.sync.configured()) return bindServerLogin();
    document.getElementById('login-form').onsubmit = e => {
      e.preventDefault();
      store.signIn(document.getElementById('login-user').value);
      if (!location.hash || location.hash === '#/' ) location.hash = '#/dashboard';
      full();
    };
  }
  function bindServerLogin() {
    document.getElementById('login-form').onsubmit = async e => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type=submit]'), er = document.getElementById('login-err');
      er.hidden = true; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> ' + esc(t('Signing in…'));
      try {
        const me = await App.sync.signIn(document.getElementById('login-email').value.trim(), document.getElementById('login-pw').value);
        if (store.db.demo) { store.reset(false); }
        const prev = store.db.session;
        store.db.session = { userId: me.id, at: new Date().toISOString() };
        store.save();
        btn.innerHTML = '<span class="spinner"></span> ' + esc(t('Downloading project data…'));
        await App.sync.sync();
        if (!location.hash || location.hash === '#/') location.hash = '#/dashboard';
        full();
        if (prev && prev.userId !== me.id) App.ui.toast(t('Signed in as {n}.', { n: me.name }), 'info');
      } catch (x) {
        er.textContent = x.message; er.hidden = false; btn.disabled = false; btn.textContent = t('Sign in');
      }
    };
  }

  /* ------------------------------------------------------------ Router */
  function parse() {
    const raw = (location.hash || '#/dashboard').slice(1);
    const [path, qs] = raw.split('?');
    return { path: path || '/dashboard', query: new URLSearchParams(qs || '') };
  }
  let currentNav = null;
  function render() {
    if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
    cleanup = null;
    App.ui.closeMenus();
    if (!store.me()) return showLogin();
    const { path, query } = parse();
    let match = null;
    for (const [re, page, nav, surveyMode] of ROUTES) { const m = path.match(re); if (m) { match = { page, nav, params: m.slice(1).map(decodeURIComponent), surveyMode }; break; } }
    if (!match) { location.replace('#/dashboard'); return; }
    if (!document.getElementById('shell') || currentNav !== match.nav) {
      if (!document.getElementById('shell')) { document.getElementById('app').innerHTML = shellHTML(match.nav); bindShell(); }
      document.querySelectorAll('.nav-item, .bottom-nav a').forEach(a => {
        const key = NAV.find(n => n.href === a.getAttribute('href'));
        const bottomKey = { '#/dashboard': 'dashboard', '#/farmers': 'farmers', '#/survey/new': 'new', '#/records': 'records', '#/reports': 'reports' }[a.getAttribute('href')];
        const k = key ? key.key : bottomKey;
        if (k === match.nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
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
      main.innerHTML = '<div class="panel">' + App.ui.empty('alertTriangle', t('Something went wrong'), t('This page could not be displayed. Your saved data is not affected.'), '<a class="btn" href="#/dashboard">' + esc(t('Go to dashboard')) + '</a>') + '</div>';
    }
    if (!App._keepScroll) window.scrollTo(0, 0);
    App._keepScroll = false;
  }
  function full() { document.getElementById('app').innerHTML = ''; currentNav = null; render(); }
  App.rerender = () => { App._keepScroll = true; render(); };
  App.refreshShell = full;

  window.addEventListener('hashchange', render);
  window.addEventListener('beforeunload', () => { if (typeof cleanup === 'function') cleanup(); });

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
