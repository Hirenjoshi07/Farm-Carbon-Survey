/* =========================================================================
   Supabase sync — offline-first.

   The phone keeps the full working copy (localStorage + IndexedDB photos).
   When online and signed in, sync() pushes changed records and pulls other
   devices' changes. It talks to Supabase's REST endpoints directly (Auth,
   PostgREST, Storage), so there is no extra library to load or cache.

   Connection details come from assets/js/config.js (set once for the whole
   team when hosting) or from Settings → Server connection on one device.
   Only the public anon / publishable key is ever used here.
   ========================================================================= */
(function () {
  const CFG = 'fcs.server.v1', AUTH = 'fcs.auth.v1';
  const t = (s, v) => App.t(s, v);
  const store = () => App.store;
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } };
  const fromConfig = () => (App.config && App.config.supabaseUrl && App.config.supabaseKey) ? { url: App.config.supabaseUrl, key: App.config.supabaseKey, fixed: true } : null;
  let cfg = read(CFG) || fromConfig();
  let auth = read(AUTH);
  const st = { busy: false, error: null, listeners: [], soonTimer: null, lastReport: null };
  const PHOTO_BATCH = 30;

  /* ---------------------------------------------------------------- utilities */
  function uuid() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* insecure context */ }
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  const time = v => { const x = Date.parse(v); return isFinite(x) ? x : 0; };
  const strip = o => { const c = {}; Object.keys(o).forEach(k => { if (k[0] !== '_') c[k] = o[k]; }); return c; };
  const prefixOf = id => String(id).replace(/\d+$/, '');
  const digitsOf = id => (String(id).match(/(\d+)$/) || ['', '000'])[1].length;
  /** Rejects secret keys: they bypass every permission rule and must never be on a phone. */
  function keyProblem(key) {
    if (!key) return t('Enter the anon (public) key.');
    if (/^sb_secret_/.test(key)) return t('This is a secret key. Use the anon / publishable key instead.');
    try { const p = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); if (p.role === 'service_role') return t('This is the service_role key. Use the anon / publishable key instead.'); } catch (e) { /* not a JWT: new-style key */ }
    return null;
  }
  async function dataUrlToBlob(u) { return (await fetch(u)).blob(); }
  async function blobToDataUrl(b) {
    const bytes = new Uint8Array(await b.arrayBuffer()); let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return 'data:' + (b.type || 'image/jpeg') + ';base64,' + btoa(s);
  }

  /* ---------------------------------------------------------------- HTTP */
  const base = () => cfg.url.replace(/\/+$/, '');
  async function http(path, o = {}) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw Object.assign(new Error(t('You are offline.')), { offline: true });
    const h = Object.assign({ apikey: cfg.key }, o.headers || {});
    if (o.user !== false && auth) h.Authorization = 'Bearer ' + auth.access_token;
    let body = o.body;
    if (body !== undefined && !(typeof Blob !== 'undefined' && body instanceof Blob)) { h['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
    let res;
    try { res = await fetch(base() + path, { method: o.method || 'GET', headers: h, body }); }
    catch (e) { throw Object.assign(new Error(t('Cannot reach the server. Check the internet connection.')), { offline: true }); }
    if (o.blob && res.ok) return res.blob();
    const text = await res.text(); let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (e) { /* not JSON */ }
    if (!res.ok) {
      const msg = (json && (json.message || json.msg || json.error_description || json.error)) || res.statusText || ('HTTP ' + res.status);
      throw Object.assign(new Error(msg), { status: res.status, code: json && (json.code || json.error_code), body: json });
    }
    return json;
  }
  async function pageAll(path) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const rows = await http(path, { headers: { 'Range-Unit': 'items', Range: from + '-' + (from + 999) } }) || [];
      out.push(...rows);
      if (rows.length < 1000) return out;
    }
  }

  /* ---------------------------------------------------------------- auth */
  function setAuth(r) { auth = { access_token: r.access_token, refresh_token: r.refresh_token, expires_at: Date.now() + (r.expires_in || 3600) * 1000, user: { id: r.user.id, email: r.user.email } }; write(AUTH, auth); }
  async function ensureToken() {
    if (!auth) throw Object.assign(new Error(t('Sign in again to sync.')), { auth: true });
    if (Date.now() < auth.expires_at - 60000) return;
    try { setAuth(await http('/auth/v1/token?grant_type=refresh_token', { method: 'POST', user: false, body: { refresh_token: auth.refresh_token } })); }
    catch (e) {
      if (e.offline) throw e;
      auth = null; write(AUTH, null);
      throw Object.assign(new Error(t('Your session has expired. Sign in again to sync.')), { auth: true });
    }
  }
  const ID_DOMAIN = 'farmcarbon.app';
  function toEmail(v) {
    const s = String(v || '').trim().toLowerCase();
    if (!s) return '';
    return s.includes('@') ? s : (s + '@' + ID_DOMAIN);
  }
  function userIdLabel(email) {
    const s = String(email || '').trim();
    const suf = '@' + ID_DOMAIN;
    return s.toLowerCase().endsWith(suf) ? s.slice(0, -suf.length) : s;
  }

  async function signIn(loginId, password) {
    const email = toEmail(loginId);
    let r;
    try { r = await http('/auth/v1/token?grant_type=password', { method: 'POST', user: false, body: { email, password } }); }
    catch (e) { if (e.status === 400 || e.status === 401) throw new Error(t('User ID / email or password is not correct.')); throw e; }
    setAuth(r);
    try {
      const profiles = await fetchProfiles();
      const me = profiles.find(p => p.id === auth.user.id);
      if (!me || !me.active) { await signOut(); throw new Error(t('This account is not active yet. Ask the administrator to activate it.')); }
      return me;
    } catch (e) {
      if (auth) await signOut();
      throw e;
    }
  }
  async function signOut() {
    try { if (auth && navigator.onLine !== false) await http('/auth/v1/logout', { method: 'POST' }); } catch (e) { /* best effort */ }
    auth = null; write(AUTH, null);
  }

  /* ---------------------------------------------------------------- profiles = users */
  async function fetchProfiles() {
    const rows = await http('/rest/v1/profiles?select=*&order=name.asc') || [];
    const db = store().db;
    db.users = rows.map(p => {
      const old = (db.users || []).find(u => u.id === p.id) || {};
      return { id: p.id, name: p.name, email: p.email, phone: p.phone || '', role: p.role, active: p.active, createdAt: p.created_at, lastActive: old.lastActive || null };
    });
    return rows;
  }
  async function updateProfile(u) {
    await ensureToken();
    await http('/rest/v1/profiles?id=eq.' + encodeURIComponent(u.id), { method: 'PATCH', body: { name: u.name, phone: u.phone || null, role: u.role, active: u.active } });
  }
  async function createUser({ name, email, phone, role, password, active }) {
    await ensureToken();
    const row = await http('/rest/v1/rpc/admin_create_user', {
      method: 'POST',
      body: { p_email: toEmail(email), p_password: password, p_name: name, p_phone: phone || null, p_role: role || 'surveyor', p_active: active !== false }
    });
    const u = { id: row.id, name: row.name, email: row.email, phone: row.phone || '', role: row.role, active: row.active, createdAt: row.created_at, lastActive: null };
    const db = store().db;
    const idx = db.users.findIndex(x => x.id === u.id);
    if (idx >= 0) db.users[idx] = u; else db.users.push(u);
    store().save();
    return u;
  }
  async function resetPassword(userId, password) {
    await ensureToken();
    await http('/rest/v1/rpc/admin_reset_password', { method: 'POST', body: { p_user_id: userId, p_password: password } });
  }

  /* ---------------------------------------------------------------- local bookkeeping */
  function S() {
    const db = store().db;
    db.sync = db.sync || { cursor: null, uploaded: [], tombstones: [], settingsDirty: false, initialized: false, lastSync: null };
    return db.sync;
  }
  function pending() {
    const db = store().db; if (!db) return 0;
    const s = S();
    return db.farmers.filter(f => f._dirty).length + db.surveys.filter(x => x._dirty).length + s.tombstones.length + (s.settingsDirty ? 1 : 0);
  }
  function renameFarmer(f, newId) {
    const db = store().db, old = f.id;
    f.id = newId; f._dirty = true;
    db.surveys.forEach(s => { if (s.farmerId === old) { s.farmerId = newId; s._dirty = true; } });
    db.activity.forEach(a => { if (a.farmerId === old) a.farmerId = newId; });
  }
  function renameSurvey(s, newId) {
    const old = s.id; s.id = newId;
    store().db.activity.forEach(a => { if (a.surveyId === old) a.surveyId = newId; });
  }
  function farmerFromRow(r) { return Object.assign({}, r.data, { id: r.display_id, key: r.key, updatedAt: r.data.updatedAt || r.updated_at, _syncedAt: r.synced_at }); }
  function surveyFromRow(r, farmerId) { return Object.assign({}, r.data, { id: r.display_id, key: r.key, farmerId, status: r.status, updatedAt: r.data.updatedAt || r.updated_at, _syncedAt: r.synced_at }); }
  function replaceContent(target, fresh) { Object.keys(target).forEach(k => { delete target[k]; }); Object.assign(target, fresh); }

  /* ---------------------------------------------------------------- push */
  async function pushFarmers(report) {
    const db = store().db;
    for (const f of db.farmers.filter(x => x._dirty)) {
      f.key = f.key || uuid();
      f.updatedAt = f.updatedAt || f.createdAt || new Date().toISOString();
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const rows = await http('/rest/v1/farmers?on_conflict=key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
            body: [{ key: f.key, display_id: f.id, mobile: f.mobile || null, data: strip(f), updated_at: f.updatedAt, deleted: false }] });
          const row = rows && rows[0];
          if (row && time(row.updated_at) > time(f.updatedAt)) replaceContent(f, farmerFromRow(row));   // server had a newer copy
          f._dirty = false; f._syncedAt = row ? row.synced_at : new Date().toISOString();
          break;
        } catch (e) {
          if (e.code === '23505' && /display_id/.test(e.message)) {
            const nid = await http('/rest/v1/rpc/next_display_id', { method: 'POST', body: { p_prefix: prefixOf(f.id), p_width: digitsOf(f.id) } });
            report.renumbered.push({ type: 'farmer', from: f.id, to: nid, name: f.name });
            renameFarmer(f, nid);
            continue;
          }
          if (e.code === '23505' && /mobile/.test(e.message)) {
            // Same farmer registered on another phone: join that record.
            const ex = await http('/rest/v1/farmers?select=*&deleted=eq.false&mobile=eq.' + encodeURIComponent(f.mobile));
            if (ex && ex[0]) {
              const server = farmerFromRow(ex[0]);
              report.matched.push({ name: f.name, from: f.id, to: server.id });
              db.surveys.forEach(s => { if (s.farmerId === f.id) { s.farmerId = server.id; s._dirty = true; } });
              db.activity.forEach(a => { if (a.farmerId === f.id) a.farmerId = server.id; });
              const i = db.farmers.indexOf(f);
              if (db.farmers.some(x => x.key === server.key)) db.farmers.splice(i, 1); else db.farmers[i] = server;
            }
            break;
          }
          if (e.status === 401 || e.status === 403 || e.code === '42501') { report.denied.push(f.id); await restore('farmers', f); break; }
          throw e;
        }
      }
    }
  }
  async function pushSurveys(report) {
    const db = store().db;
    for (const s of db.surveys.filter(x => x._dirty)) {
      const f = db.farmers.find(x => x.id === s.farmerId);
      if (!f || !f.key || f._dirty) { report.waiting++; continue; }   // farmer not on the server yet
      s.key = s.key || uuid();
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const rows = await http('/rest/v1/surveys?on_conflict=key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
            body: [{ key: s.key, display_id: s.id, farmer_key: f.key, season: s.season, status: s.status, surveyor_id: s.surveyorId || null, data: strip(s), updated_at: s.updatedAt, deleted: false }] });
          const row = rows && rows[0];
          if (row && time(row.updated_at) > time(s.updatedAt)) { replaceContent(s, surveyFromRow(row, f.id)); report.newerOnServer.push(s.id); }
          s._dirty = false; s._syncedAt = row ? row.synced_at : new Date().toISOString();
          break;
        } catch (e) {
          if (e.code === '23505' && /display_id/.test(e.message)) {
            const nid = await http('/rest/v1/rpc/next_display_id', { method: 'POST', body: { p_prefix: prefixOf(s.id), p_width: digitsOf(s.id) } });
            report.renumbered.push({ type: 'survey', from: s.id, to: nid });
            renameSurvey(s, nid);
            continue;
          }
          if (e.status === 401 || e.status === 403 || e.code === '42501') { report.denied.push(s.id); await restore('surveys', s); break; }
          throw e;
        }
      }
    }
  }
  /** A refused change is undone: the record goes back to the server copy (or stays local if the server has none). */
  async function restore(table, rec) {
    rec._dirty = false;
    const rows = await http('/rest/v1/' + table + '?select=*&key=eq.' + encodeURIComponent(rec.key));
    if (!rows || !rows[0]) return;
    if (table === 'farmers') replaceContent(rec, farmerFromRow(rows[0]));
    else { const f = store().db.farmers.find(x => x.key === rows[0].farmer_key); replaceContent(rec, surveyFromRow(rows[0], f ? f.id : rec.farmerId)); }
  }
  async function pushTombstones() {
    const s = S();
    for (const tb of s.tombstones.slice()) {
      try {
        await http('/rest/v1/' + tb.table + '?key=eq.' + encodeURIComponent(tb.key), { method: 'PATCH', body: { deleted: true, updated_at: new Date().toISOString() } });
        s.tombstones.splice(s.tombstones.indexOf(tb), 1);
      } catch (e) { if (e.status === 401 || e.status === 403 || e.code === '42501') s.tombstones.splice(s.tombstones.indexOf(tb), 1); else throw e; }
    }
  }
  async function pushSettings() {
    const s = S(), db = store().db, me = store().me();
    if (!s.settingsDirty) return;
    if (!me || (me.role !== 'admin' && me.role !== 'researcher')) { s.settingsDirty = false; return; }
    await http('/rest/v1/settings?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: [{ id: 1, data: db.settings, updated_at: db.settingsUpdatedAt || new Date().toISOString() }] });
    s.settingsDirty = false;
  }
  async function pushPhotos(report) {
    const s = S(), db = store().db;
    const done = new Set(s.uploaded);
    const refs = [];
    db.surveys.forEach(x => App.photos.refsIn(x).forEach(r => { if (!done.has(r)) refs.push(r); }));
    for (const ref of refs.slice(0, PHOTO_BATCH)) {
      let dataUrl;
      try { dataUrl = await App.photos.get(ref); } catch (e) { dataUrl = null; }
      if (!dataUrl) continue;                                   // photo lives on another phone
      await http('/storage/v1/object/photos/' + encodeURIComponent(ref), { method: 'POST', headers: { 'x-upsert': 'true', 'Content-Type': 'image/jpeg' }, body: await dataUrlToBlob(dataUrl) });
      s.uploaded.push(ref); report.photos++;
    }
    report.photosWaiting = Math.max(0, refs.length - PHOTO_BATCH);
  }

  /* ---------------------------------------------------------------- pull */
  async function pull(report) {
    const s = S(), db = store().db;
    const since = s.cursor ? '&synced_at=gt.' + encodeURIComponent(s.cursor) : '';
    const fRows = await pageAll('/rest/v1/farmers?select=*&order=synced_at.asc' + since);
    const sRows = await pageAll('/rest/v1/surveys?select=*&order=synced_at.asc' + since);
    let cursor = s.cursor;
    const later = v => { if (!cursor || time(v) > time(cursor)) cursor = v; };
    fRows.forEach(r => {
      later(r.synced_at);
      const i = db.farmers.findIndex(x => x.key === r.key);
      if (r.deleted) { if (i >= 0) db.farmers.splice(i, 1); report.pulled++; return; }
      if (i < 0) { db.farmers.push(farmerFromRow(r)); report.pulled++; return; }
      const local = db.farmers[i];
      if (time(r.updated_at) <= time(local.updatedAt)) { if (!local._dirty) local._syncedAt = r.synced_at; return; }   // nothing new (or ours is newer)
      const oldId = local.id;
      replaceContent(local, farmerFromRow(r));
      if (oldId !== local.id) db.surveys.forEach(x => { if (x.farmerId === oldId) x.farmerId = local.id; });
      report.pulled++;
    });
    sRows.forEach(r => {
      later(r.synced_at);
      const f = db.farmers.find(x => x.key === r.farmer_key);
      const i = db.surveys.findIndex(x => x.key === r.key);
      if (r.deleted) { if (i >= 0) db.surveys.splice(i, 1); report.pulled++; return; }
      if (!f) return;
      if (i < 0) { db.surveys.push(surveyFromRow(r, f.id)); report.pulled++; return; }
      const local = db.surveys[i];
      if (time(r.updated_at) <= time(local.updatedAt)) { if (!local._dirty) local._syncedAt = r.synced_at; return; }
      replaceContent(local, surveyFromRow(r, f.id));
      report.pulled++;
    });
    const set = await http('/rest/v1/settings?select=*&id=eq.1');
    if (set && set[0] && !s.settingsDirty && time(set[0].updated_at) > time(db.settingsUpdatedAt)) {
      db.settings = Object.assign({}, set[0].data); db.settingsUpdatedAt = set[0].updated_at; report.settings = true;
    }
    s.cursor = cursor;
  }

  /* ---------------------------------------------------------------- orchestration */
  function emit() { st.listeners.forEach(fn => { try { fn(status()); } catch (e) { /* ignore */ } }); }
  function status() {
    const s = store().db ? S() : {};
    return { configured: !!cfg, signedIn: !!auth, busy: st.busy, error: st.error, pending: store().db ? pending() : 0, lastSync: s.lastSync, online: navigator.onLine !== false, email: auth && auth.user.email };
  }
  async function sync() {
    if (!cfg || !auth || st.busy) return null;
    const db = store().db;
    if (db.demo) { st.error = t('Remove demonstration data before syncing.'); emit(); return null; }
    if (navigator.onLine === false) { emit(); return null; }
    st.busy = true; st.error = null; emit();
    const report = { renumbered: [], matched: [], denied: [], waiting: 0, pulled: 0, photos: 0, photosWaiting: 0, newerOnServer: [] };
    try {
      await ensureToken();
      const s = S();
      if (!s.initialized) {
        // First sync on this device: everything not yet on the server goes up.
        db.farmers.forEach(f => { if (!f._syncedAt) f._dirty = true; });
        db.surveys.forEach(x => { if (!x._syncedAt) x._dirty = true; });
        s.initialized = true;
      }
      await fetchProfiles();
      const me = db.users.find(u => u.id === auth.user.id);
      if (!me || !me.active) {
        await signOut();
        throw Object.assign(new Error(t('This account is not active yet. Ask the administrator to activate it.')), { auth: true });
      }
      await pushFarmers(report);
      await pushSurveys(report);
      await pushTombstones();
      await pushSettings();
      await pushPhotos(report);
      await pull(report);
      s.lastSync = new Date().toISOString();
      st.lastReport = report;
    } catch (e) {
      st.error = e.message;
      if (e.auth) report.needsSignIn = true;
    } finally {
      st.busy = false;
      store().clearCache();
      store().save();
      emit();
    }
    return report;
  }
  /** Sync shortly after a change, batching rapid edits. */
  function soon(ms) {
    if (!cfg || !auth) return;
    clearTimeout(st.soonTimer);
    st.soonTimer = setTimeout(() => { sync().then(r => { if (r && App.syncReport) App.syncReport(r); }); }, ms === undefined ? 15000 : ms);
  }

  /* ---------------------------------------------------------------- hooks used by the store */
  function recordDeleted(table, rec) { if (cfg && rec && rec.key && rec._syncedAt) S().tombstones.push({ table, key: rec.key, id: rec.id }); }
  function settingsChanged() { const db = store().db; db.settingsUpdatedAt = new Date().toISOString(); if (cfg) S().settingsDirty = true; soon(); }
  async function fetchPhoto(ref) {
    if (!cfg || !auth || navigator.onLine === false) return null;
    await ensureToken();
    const blob = await http('/storage/v1/object/authenticated/photos/' + encodeURIComponent(ref), { blob: true });
    return blobToDataUrl(blob);
  }

  /* ---------------------------------------------------------------- connection setup */
  async function testConnection(url, key) {
    const problem = keyProblem(key); if (problem) throw new Error(problem);
    // https everywhere; plain http only for a local development server on this computer.
    if (!/^https:\/\/[^/]+/.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(url)) throw new Error(t('Enter the project URL, e.g. https://abcd1234.supabase.co'));
    const saved = cfg; cfg = { url, key };
    try {
      await http('/auth/v1/settings', { user: false });
      try { await http('/rest/v1/settings?select=id&limit=1', { user: false }); }
      catch (e) { if (e.status === 404 || e.code === '42P01' || e.code === 'PGRST205') throw new Error(t('The database tables are missing. Run supabase/schema.sql in the Supabase SQL editor first.')); if (!(e.status === 401 || e.status === 403)) throw e; }
    } catch (e) {
      cfg = saved;
      if (e.status === 401 || /Invalid API key|apikey/i.test(e.message)) throw new Error(t('The key was not accepted. Copy the anon / publishable key from Project Settings → API.'));
      throw e;
    }
    cfg = saved;
  }
  function connect(url, key) { cfg = { url: url.replace(/\/+$/, ''), key }; write(CFG, cfg); emit(); }
  function disconnect() { cfg = fromConfig(); write(CFG, null); auth = null; write(AUTH, null); emit(); }

  App.sync = {
    configured: () => !!cfg, signedIn: () => !!auth, connected: () => !!cfg && !!auth, fixedConfig: () => !!(cfg && cfg.fixed), url: () => cfg && cfg.url,
    status, onChange: fn => st.listeners.push(fn), sync, soon, pending,
    signIn, signOut, ensureToken, fetchProfiles, updateProfile, createUser, resetPassword, toEmail, userIdLabel,
    recordDeleted, settingsChanged, fetchPhoto, testConnection, connect, disconnect, keyProblem, uuid,
    _http: http
  };
})();
