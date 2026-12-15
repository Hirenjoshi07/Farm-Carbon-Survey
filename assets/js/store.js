/* Persistence (browser localStorage) and the survey engine. */
(function () {
  const KEY = 'fcs.data.v1';
  const PREFS = 'fcs.prefs.v1';
  let db = null;
  let lastSaveOk = true;
  const listeners = [];

  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    // Version 2 = Mehsana questionnaire; version 3 adds survey reviews. Old demonstration data is replaced automatically.
    // A device connected to the project server starts empty; otherwise demo data is loaded.
    const server = App.sync && App.sync.configured();
    if (!db || !db.version || (db.version < 3 && db.demo) || (server && db.demo)) { db = server ? App.seed.createEmpty() : App.seed.create(); persist(); }
    else if (db.version < 3) { db.version = 3; persist(); }
    if (db.settings && db.settings.institution === 'Department of Agricultural Sciences') { db.settings.institution = 'GTU ITR'; db.settings.project = 'Farm Carbon Survey'; persist(); }
    db.settings.factors = db.settings.factors || {};
    return db;
  }
  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      lastSaveOk = true;
    } catch (e) {
      lastSaveOk = false;
      App.ui && App.ui.toast(App.t('This device is out of storage space. Export your data from Settings, then remove photos or old drafts.'), 'error');
    }
    listeners.forEach(fn => fn());
    return lastSaveOk;
  }
  const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREFS)) || {}; } catch (e) { return {}; } })();
  function setPref(k, v) { prefs[k] = v; try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* ignore */ } }

  const dropPhotos = surveys => { if (App.photos) App.photos.remove(surveys.flatMap(s => App.photos.refsIn(s))).catch(() => {}); };
  const syncSoon = () => { if (App.sync) App.sync.soon(); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const store = {
    load, save: persist, onSave: fn => listeners.push(fn), get db() { return db; }, get ok() { return lastSaveOk; },
    prefs, setPref, uid,

    reset(withDemo) {
      if (App.photos) App.photos.clear().catch(() => {});
      if (withDemo) db = App.seed.create();
      else {
        const keep = db;
        db = { version: 3, demo: false, settings: keep.settings, talukas: keep.talukas, users: keep.users, session: keep.session, farmers: [], surveys: [], activity: [] };
      }
      cache.clear(); persist();
    },
    /** Full backup including photos (async: photos live in IndexedDB). */
    async exportJSON() {
      let photos = {};
      try { photos = await App.photos.all(); } catch (e) { /* no photo storage */ }
      return JSON.stringify(Object.assign({}, db, { photos }), null, 2);
    },
    async importJSON(obj) {
      if (!obj || !Array.isArray(obj.farmers) || !Array.isArray(obj.surveys) || !obj.settings) throw new Error('Not a GTU ITR — Farm Carbon Survey export file.');
      const photos = obj.photos || {};
      delete obj.photos;
      try { await App.photos.clear(); await App.photos.putMany(photos); } catch (e) { /* no photo storage */ }
      db = obj; db.version = Math.max(db.version || 2, 3); cache.clear(); persist();
    },

    /**
     * Merges an export from another device into this one, without a server.
     * Farmers are matched by mobile number (IDs are assigned per device, so the
     * same ID on two devices can mean two different farmers). Surveys are the
     * same record when ID, farmer and creation time agree; the newer copy wins.
     * Nothing is deleted. Returns a summary for the coordinator.
     */
    async mergeJSON(obj) {
      if (!obj || !Array.isArray(obj.farmers) || !Array.isArray(obj.surveys)) throw new Error('Not a GTU ITR — Farm Carbon Survey export file.');
      const r = { farmersAdded: 0, farmersMatched: 0, farmersRenumbered: [], surveysAdded: 0, surveysUpdated: 0, surveysUnchanged: 0, surveysRenumbered: [], duplicates: [], usersAdded: 0 };
      const incomingPhotos = obj.photos || {};
      const photosNeeded = new Set(), photosDropped = [];

      (obj.users || []).forEach(u => { if (!db.users.some(x => x.id === u.id)) { db.users.push(Object.assign({}, u)); r.usersAdded++; } });
      (obj.talukas || []).forEach(t => {
        const mine = db.talukas.find(x => x.en === t.en);
        if (!mine) db.talukas.push({ en: t.en, gu: t.gu, villages: (t.villages || []).slice() });
        else (t.villages || []).forEach(v => { if (!mine.villages.includes(v)) mine.villages.push(v); });
      });
      (obj.settings && obj.settings.seasons || []).forEach(s => { if (!db.settings.seasons.some(x => x.id === s.id)) db.settings.seasons.push(Object.assign({}, s)); });

      // Farmers → map incoming IDs to IDs on this device.
      const idMap = {};
      obj.farmers.forEach(f => {
        if (idMap[f.id]) return;   // malformed file repeating an ID: first entry wins
        const byMobile = f.mobile && db.farmers.find(x => x.mobile === f.mobile);
        if (byMobile) {
          idMap[f.id] = byMobile.id; r.farmersMatched++;
          ['nameGu', 'gender', 'district', 'landRecord', 'notes'].forEach(k => { if (!byMobile[k] && f[k]) byMobile[k] = f[k]; });
          return;
        }
        const copy = Object.assign({}, f);
        if (db.farmers.some(x => x.id === f.id)) { copy.id = store.nextFarmerId(f.taluka, f.village); r.farmersRenumbered.push({ from: f.id, to: copy.id, name: f.name }); }
        idMap[f.id] = copy.id;
        copy._dirty = true; delete copy._syncedAt;
        db.farmers.push(copy); r.farmersAdded++;
      });

      // Surveys.
      obj.surveys.forEach(sIn => {
        const s = JSON.parse(JSON.stringify(sIn));
        s.farmerId = idMap[s.farmerId] || s.farmerId;
        // Identity does not depend on the visible ID, which can be renumbered on merge.
        const same = db.surveys.find(x => (s.key && x.key === s.key) || (x.farmerId === s.farmerId && x.createdAt === s.createdAt));
        if (same) {
          if (same && (s.updatedAt || '') > (same.updatedAt || '')) {
          s.id = same.id;   // keep this device's ID for the record
            const keep = new Set(App.photos ? App.photos.refsIn(s) : []);
            (App.photos ? App.photos.refsIn(same) : []).forEach(ref => { if (!keep.has(ref)) photosDropped.push(ref); });
            Object.keys(same).forEach(k => delete same[k]); Object.assign(same, s); same._dirty = true;
            keep.forEach(ref => photosNeeded.add(ref));
            r.surveysUpdated++; cache.delete(s.id);
          } else r.surveysUnchanged++;
          return;
        }
        if (db.surveys.some(x => x.id === s.id)) {
          const prefix = s.id.replace(/\d+$/, '');
          const n = db.surveys.filter(x => x.id.startsWith(prefix)).reduce((m, x) => Math.max(m, parseInt(x.id.slice(prefix.length), 10) || 0), 0) + 1;
          const nid = prefix + String(n).padStart(4, '0');
          r.surveysRenumbered.push({ from: s.id, to: nid });
          s.id = nid;
        }
        const twin = db.surveys.find(x => x.farmerId === s.farmerId && x.season === s.season);
        if (twin) r.duplicates.push({ farmerId: s.farmerId, season: s.season, ids: [twin.id, s.id] });
        (App.photos ? App.photos.refsIn(s) : []).forEach(ref => photosNeeded.add(ref));
        s._dirty = true; delete s._syncedAt;
        db.surveys.push(s); r.surveysAdded++;
      });

      const add = {}; photosNeeded.forEach(ref => { if (incomingPhotos[ref]) add[ref] = incomingPhotos[ref]; });
      try { await App.photos.putMany(add); if (photosDropped.length) await App.photos.remove(photosDropped); } catch (e) { /* no photo storage */ }
      r.photosAdded = Object.keys(add).length;
      // Activity: follow renumbered IDs, skip entries already present.
      const sMap = {}; r.surveysRenumbered.forEach(x => { sMap[x.from] = x.to; });
      const seen = new Set((db.activity || []).map(a => a.at + a.type + a.surveyId));
      (obj.activity || []).forEach(a0 => {
        const a = Object.assign({}, a0, { surveyId: sMap[a0.surveyId] || a0.surveyId, farmerId: idMap[a0.farmerId] || a0.farmerId });
        const k = a.at + a.type + a.surveyId;
        if (!seen.has(k)) { seen.add(k); db.activity.push(a); }
      });
      db.activity.sort((a, b) => (b.at || '').localeCompare(a.at || ''));
      db.activity = db.activity.slice(0, 200);
      db.demo = db.demo && obj.demo !== false;
      persist();
      return r;
    },

    /* settings & seasons */
    settings: () => db.settings,
    seasons: () => db.settings.seasons,
    season: id => db.settings.seasons.find(s => s.id === id),
    currentSeason() { return store.season(db.settings.currentSeason) || db.settings.seasons[db.settings.seasons.length - 1]; },
    seasonLabel(id) { const s = store.season(id); return s ? App.ui.label(s) : id; },
    talukas: () => db.talukas,
    talukaLabel(en) { const t = db.talukas.find(x => x.en === en); return t ? App.ui.label(t) : en; },
    villages(taluka) { return db.talukas.filter(t => !taluka || t.en === taluka).flatMap(t => t.villages).sort(); },

    /* users */
    users: () => db.users,
    user: id => db.users.find(u => u.id === id),
    me() { return db.session ? store.user(db.session.userId) : null; },
    signIn(userId) { db.session = { userId, at: new Date().toISOString() }; const u = store.user(userId); if (u) u.lastActive = db.session.at; persist(); },
    signOut() { db.session = null; persist(); },
    saveUser(u) {
      const i = db.users.findIndex(x => x.id === u.id); if (i >= 0) db.users[i] = u; else db.users.push(u); persist();
      if (App.sync && App.sync.connected()) return App.sync.updateProfile(u);   // roles live on the server
      return Promise.resolve();
    },
    nextUserId() { return 'U' + String(db.users.length + 1).padStart(2, '0') + uid().slice(-2); },

    /* farmers */
    farmers: () => db.farmers,
    farmer: id => db.farmers.find(f => f.id === id),
    /** Farmer ID in the project format TALUKA-VILLAGE-001 (e.g. MEH-LAN-004). */
    farmerIdPrefix(taluka, village) {
      const t = App.Q.TALUKAS.find(x => x.v === taluka);
      const tc = t ? t.code : (String(taluka || 'OTH').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'OTH');
      const vc = (String(village || '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() + 'XXX').slice(0, 3);
      return tc + '-' + vc + '-';
    },
    nextFarmerId(taluka, village) {
      const prefix = store.farmerIdPrefix(taluka, village);
      const n = db.farmers.filter(f => f.id.startsWith(prefix)).reduce((m, f) => Math.max(m, parseInt(f.id.slice(prefix.length), 10) || 0), 0) + 1;
      return prefix + String(n).padStart(3, '0');
    },
    saveFarmer(f) {
      f.key = f.key || (App.sync ? App.sync.uuid() : uid() + uid());
      f.updatedAt = new Date().toISOString(); f._dirty = true;
      const i = db.farmers.findIndex(x => x.id === f.id);
      if (i >= 0) db.farmers[i] = f; else db.farmers.push(f);
      if (!db.talukas.some(t => t.en === f.taluka)) db.talukas.push({ en: f.taluka, gu: f.taluka, villages: [f.village] });
      else { const t = db.talukas.find(t => t.en === f.taluka); if (!t.villages.includes(f.village)) t.villages.push(f.village); }
      persist(); syncSoon();
    },
    deleteFarmer(id) {
      dropPhotos(db.surveys.filter(s => s.farmerId === id));
      if (App.sync) { db.surveys.filter(s => s.farmerId === id).forEach(s => App.sync.recordDeleted('surveys', s)); App.sync.recordDeleted('farmers', store.farmer(id)); }
      db.farmers = db.farmers.filter(f => f.id !== id); db.surveys = db.surveys.filter(s => s.farmerId !== id); persist();
    },

    /* surveys */
    surveys: () => db.surveys,
    survey: id => db.surveys.find(s => s.id === id),
    surveysFor: fid => db.surveys.filter(s => s.farmerId === fid).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    seasonSurveys(seasonId) { return db.surveys.filter(s => s.season === (seasonId || db.settings.currentSeason)); },
    currentSurveyFor(fid) { return db.surveys.find(s => s.farmerId === fid && s.season === db.settings.currentSeason); },
    farmerStatus(fid, seasonId) { const s = db.surveys.find(x => x.farmerId === fid && x.season === (seasonId || db.settings.currentSeason)); return s ? s.status : 'none'; },
    createSurvey(fid) {
      const season = store.currentSeason();
      const yr = season.id.split('-')[1].slice(2);
      const prefix = 'SRV-' + season.id[0].toUpperCase() + yr + '-';
      const n = db.surveys.filter(s => s.id.startsWith(prefix)).reduce((m, s) => Math.max(m, parseInt(s.id.slice(prefix.length), 10) || 0), 0) + 1;
      const f = store.farmer(fid);
      const now = new Date().toISOString();
      const s = {
        id: prefix + String(n).padStart(4, '0'), key: App.sync ? App.sync.uuid() : uid() + uid(), farmerId: fid, season: season.id, surveyorId: db.session.userId, status: 'draft',
        answers: { A2: db.session.userId, A3: App.ui.today(), A4: season.type, A5: f ? f.taluka : '', A6: f ? f.village : '', B1: f && f.totalLand ? String(f.totalLand) : '' },
        visited: {}, position: { section: 1, q: null }, createdAt: now, updatedAt: now, submittedAt: null, corrections: [], _dirty: true
      };
      db.surveys.push(s);
      store.log('started', s);
      persist();
      return s;
    },
    touch(s) { s.updatedAt = new Date().toISOString(); s._dirty = true; cache.delete(s.id); const ok = persist(); syncSoon(); return ok; },
    /** Call after changing project settings so they reach the server. */
    settingsChanged() { if (App.sync) App.sync.settingsChanged(); else db.settingsUpdatedAt = new Date().toISOString(); persist(); },
    deleteSurvey(id) { dropPhotos(db.surveys.filter(s => s.id === id)); if (App.sync) App.sync.recordDeleted('surveys', store.survey(id)); db.surveys = db.surveys.filter(s => s.id !== id); db.activity = db.activity.filter(a => a.surveyId !== id); persist(); },
    log(type, s) { db.activity.unshift({ at: new Date().toISOString(), userId: db.session ? db.session.userId : null, type, surveyId: s.id, farmerId: s.farmerId }); db.activity = db.activity.slice(0, 200); },

    /* calculations (cached per survey version) */
    /** Latest submitted visit to the same farm before this one (for change-based tree sink). */
    previousVisit(s) {
      return db.surveys.filter(x => x.farmerId === s.farmerId && x.id !== s.id && x.status === 'submitted' && x.createdAt < s.createdAt)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
    },
    assess(s) {
      const prev = store.previousVisit(s);
      const k = s.id + '|' + s.updatedAt + '|' + (prev ? prev.id + prev.updatedAt : '') + '|' + JSON.stringify(db.settings.factors);
      const c = cache.get(s.id);
      if (c && c.k === k) return c.r;
      const r = App.calc.assess(s, db.settings, prev);
      cache.set(s.id, { k, r });
      return r;
    },
    clearCache() { cache.clear(); }
  };
  const cache = new Map();

  /* =================================================== Survey engine */
  const Q = () => App.Q;
  const hasVal = v => !(v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length));
  const okPoint = p => !!p && hasVal(p.lat) && hasVal(p.lon) && isFinite(p.lat) && isFinite(p.lon);
  const L = o => App.ui.label(o);

  const isAnswered = (q, v) => {
    if (q.type === 'auto') return true;
    if (!hasVal(v)) return false;
    if (q.type === 'gps') { const pts = q.points || []; return pts.some(p => okPoint(v[p.k])) && pts.filter(p => p.req).every(p => okPoint(v[p.k])); }
    if (q.type === 'compound') return q.parts.some(p => hasVal(v[p.k]));
    if (q.type === 'photos') return Array.isArray(v) && v.length > 0;
    if (q.type === 'photo') return !!(v.data || v.ref);
    return true;
  };
  const sectionVisible = (sec, a) => !sec.showIf || !!sec.showIf(a || {});
  const visible = (q, answers, entry) => !q.showIf || !!q.showIf(answers || {}, entry);
  const partVisible = (p, v) => !p.showIf || !!p.showIf(v || {});
  const entriesOf = (g, a) => (a && a[g.source || g.id]) || [];

  function numError(spec, v) {
    if (!hasVal(v)) return null;
    const x = Number(v);
    if (!isFinite(x)) return App.t('Enter a number.');
    if (spec.min !== undefined && x < spec.min) return App.t('Must be at least {n}.', { n: spec.min });
    if (spec.max !== undefined && x > spec.max) return App.t('Must be {n} or less.', { n: spec.max });
    return null;
  }
  function rangeError(q, v) {
    if (q.type === 'number') return numError(q, v);
    if (q.type === 'compound' && v) {
      for (const p of q.parts) {
        if (!partVisible(p, v)) continue;
        if (p.type === 'number') { const e = numError(p, v[p.k]); if (e) return L(p) + ': ' + e; }
        if (p.mobile && hasVal(v[p.k]) && !/^[6-9]\d{9}$/.test(String(v[p.k]))) return App.t('Enter a 10-digit mobile number starting with 6, 7, 8 or 9.');
      }
    }
    if (q.type === 'gps' && v) {
      for (const p of q.points || []) {
        const pt = v[p.k]; if (!pt || (!hasVal(pt.lat) && !hasVal(pt.lon))) continue;
        if (!okPoint(pt) || Math.abs(pt.lat) > 90 || Math.abs(pt.lon) > 180) return L(p) + ': ' + App.t('Enter valid latitude and longitude.');
      }
    }
    return null;
  }
  function entryIssues(group, entry, answers) {
    const out = [];
    group.fields.forEach(f => {
      if (!visible(f, answers, entry)) return;
      const v = entry[f.id];
      if (f.req && !isAnswered(f, v)) out.push({ id: f.id, kind: 'missing' });
      else { const e = rangeError(f, v); if (e) out.push({ id: f.id, kind: 'invalid', msg: e }); }
    });
    return out;
  }
  /** Issues (missing required / invalid) for one section. */
  function sectionIssues(survey, sec) {
    const a = survey.answers || {};
    const issues = [];
    let reqTotal = 0, reqDone = 0, answeredAny = false;
    if (!sectionVisible(sec, a)) return { issues, reqTotal, reqDone, answeredAny, na: true };
    sec.questions.forEach(q => {
      if (!visible(q, a)) return;
      if (q.type === 'group') {
        const entries = entriesOf(q, a);
        if (!q.source && entries.length) answeredAny = true;
        if (q.req && !q.source) { reqTotal++; if (entries.length) reqDone++; else issues.push({ section: sec.n, id: q.id, q, kind: 'missing' }); }
        entries.forEach((en, idx) => {
          if (q.source && q.fields.some(f => isAnswered(f, en[f.id]))) answeredAny = true;
          entryIssues(q, en, a).forEach(x => issues.push({ section: sec.n, id: x.id, q: App.Q.byId[x.id], group: q, entryId: en._id, entryIdx: idx, kind: x.kind, msg: x.msg }));
        });
        return;
      }
      if (q.type === 'auto') return;
      const v = a[q.id];
      const ok = isAnswered(q, v);
      if (ok) answeredAny = true;
      if (q.req) { reqTotal++; if (ok) reqDone++; else issues.push({ section: sec.n, id: q.id, q, kind: 'missing' }); }
      const e = hasVal(v) ? rangeError(q, v) : null;
      if (e) issues.push({ section: sec.n, id: q.id, q, kind: 'invalid', msg: e });
    });
    return { issues, reqTotal, reqDone, answeredAny };
  }
  function sectionStatus(survey, sec) {
    const r = sectionIssues(survey, sec);
    if (r.na) return 'na';
    if ((survey.corrections || []).some(c => !c.resolved && c.section === sec.n)) return 'correction';
    const started = r.answeredAny || (survey.visited && survey.visited[sec.n]);
    if (!started) return 'none';
    return r.issues.length === 0 ? 'complete' : 'progress';
  }
  function progress(survey) {
    let reqTotal = 0, reqDone = 0, complete = 0, applicable = 0; const issues = [];
    Q().SECTIONS.forEach(sec => {
      const r = sectionIssues(survey, sec);
      if (r.na) return;
      applicable++;
      reqTotal += r.reqTotal; reqDone += r.reqDone; issues.push(...r.issues);
      if (sectionStatus(survey, sec) === 'complete') complete++;
    });
    const pct = survey.status === 'submitted' ? 100 : Math.round((reqDone / Math.max(1, reqTotal)) * 100);
    return { reqTotal, reqDone, pct, issues, sectionsComplete: complete, sectionsApplicable: applicable };
  }
  /** Next / previous section that applies to this survey. */
  function nextSection(survey, n, dir) {
    for (let i = n + dir; i >= 1 && i <= Q().SECTIONS.length; i += dir) if (sectionVisible(Q().SECTIONS[i - 1], survey.answers)) return i;
    return null;
  }

  function optLabel(list, v) { const o = (list || []).find(x => x.v === v); return o ? L(o) : v; }
  function numText(v, unit) {
    let u = unit ? L(Q().UNITS[unit]) : '';
    if (+v === 1) u = u.replace(/^bags\b/, 'bag');
    return App.ui.num(v, String(v).includes('.') ? Math.min(2, String(v).split('.')[1].length) : 0) + (u ? ' ' + u : '');
  }
  /** Human-readable answer. `survey` gives context for auto questions. */
  function format(q, v, answers, survey) {
    if (q.type === 'auto') return survey ? survey.farmerId : '';
    if (!isAnswered(q, v)) return '';
    switch (q.type) {
      case 'radio': case 'select':
        if (q.optionsFrom === 'surveyors') { const u = App.store.user(v); return u ? u.name : v; }
        return optLabel(q.options, v);
      case 'checkbox': return v.map(x => optLabel(q.options, x)).join(', ');
      case 'number': return numText(v, q.unit);
      case 'date': return App.ui.date(v);
      case 'gps': return (q.points || []).filter(p => okPoint(v[p.k])).map(p => { const pt = v[p.k]; return L(p) + ': ' + Number(pt.lat).toFixed(5) + ', ' + Number(pt.lon).toFixed(5) + (pt.acc ? ' (±' + pt.acc + ' m)' : pt.manual ? ' (' + App.t('entered manually') + ')' : ''); }).join('; ');
      case 'compound': return q.parts.filter(p => partVisible(p, v) && hasVal(v[p.k])).map(p => L(p) + ': ' + (p.type === 'number' ? numText(v[p.k], p.unit) : p.options ? optLabel(p.options, v[p.k]) : v[p.k])).join(' · ');
      case 'photos': return App.t('{n} photo(s)', { n: v.length });
      case 'photo': return App.t('Photo attached');
      default: return String(v);
    }
  }
  function cropName(c) {
    return (optLabel(Q().CROPS, c.C1) || App.t('Crop')) + (hasVal(c.C2) ? ' · ' + c.C2 + ' ' + L(Q().UNITS.vigha) : '');
  }
  /** One-line summary of a repeatable entry. */
  function entrySummary(group, e) {
    const U = Q().UNITS;
    if (group.source === 'crops' || group.id === 'cropInputs') {
      const parts = [];
      if (hasVal(e.D1)) parts.push(App.t('Urea') + ' ' + e.D1);
      if (hasVal(e.D2)) parts.push('DAP ' + e.D2);
      if (e.D3 && hasVal(e.D3.bags)) parts.push('NPK ' + e.D3.bags);
      if (hasVal(e.D4)) parts.push('AS ' + e.D4);
      if (hasVal(e.D7)) parts.push('FYM ' + e.D7 + ' ' + L(U.trolleys));
      return { title: e.C1 ? cropName(e) : App.t('Crop not selected'), sub: parts.length ? parts.join(' · ') : App.t('No inputs recorded yet') };
    }
    switch (group.id) {
      case 'crops': return { title: optLabel(Q().CROPS, e.C1) || App.t('Crop not selected'), sub: [hasVal(e.C2) ? e.C2 + ' ' + L(U.vigha) : null, e.C3 ? optLabel(App.Q.byId.C3.options, e.C3) : null, hasVal(e.C6) ? e.C6 + ' ' + L(U.manPerVigha) : null].filter(Boolean).join(' · ') };
      case 'trees': return { title: optLabel(Q().TREES, e.J1) || App.t('Species not selected'), sub: [hasVal(e.J3) ? e.J3 + ' ' + L(U.trees) : null, hasVal(e.J5) ? App.t('girth') + ' ' + e.J5 + ' ' + L(U.cm) : null, hasVal(e.J6) ? e.J6 + ' ' + L(U.m) : null].filter(Boolean).join(' · ') };
      default: return { title: L(group.item), sub: '' };
    }
  }

  App.store = store;
  App.engine = { hasVal, isAnswered, visible, sectionVisible, partVisible, entriesOf, rangeError, entryIssues, sectionIssues, sectionStatus, progress, nextSection, format, cropName, entrySummary, optLabel };
})();