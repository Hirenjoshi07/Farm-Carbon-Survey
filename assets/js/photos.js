/* Photo storage in IndexedDB.
   localStorage is limited to about 5 MB, so photos live in IndexedDB and
   survey answers keep only a reference: { ref, w, h, ts }. Older answers
   that still embed the image ({ data }) keep working. */
(function () {
  const DB = 'fcs-photos', STORE = 'photos';
  const cache = new Map();
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('IndexedDB is not available'));
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }
  function tx(mode, fn) {
    return open().then(db => new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const s = t.objectStore(STORE);
      let out;
      Promise.resolve(fn(s)).then(r => { out = r; });
      t.oncomplete = () => resolve(out);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('Photo storage aborted'));
    }));
  }
  const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  const photos = {
    /** Saves a data URL and returns its reference id. */
    async put(dataUrl) {
      const id = 'ph_' + App.store.uid();
      await tx('readwrite', s => { s.put(dataUrl, id); });
      cache.set(id, dataUrl);
      return id;
    },
    async get(id) {
      if (cache.has(id)) return cache.get(id);
      let v = await tx('readonly', s => reqP(s.get(id)));
      if (!v && App.sync && App.sync.connected()) {
        // Taken on another phone: fetch once from the server and keep a local copy.
        try { v = await App.sync.fetchPhoto(id); if (v) await tx('readwrite', s => { s.put(v, id); }); } catch (e) { v = undefined; }
      }
      if (v) cache.set(id, v);
      return v;
    },
    async remove(ids) {
      ids = (Array.isArray(ids) ? ids : [ids]).filter(Boolean);
      if (!ids.length) return;
      await tx('readwrite', s => { ids.forEach(id => { s.delete(id); cache.delete(id); }); });
    },
    async all() {
      return tx('readonly', s => Promise.all([reqP(s.getAllKeys()), reqP(s.getAll())]).then(([k, v]) => { const o = {}; k.forEach((key, i) => { o[key] = v[i]; }); return o; }));
    },
    async clear() { cache.clear(); await tx('readwrite', s => { s.clear(); }); },
    async putMany(map) {
      await tx('readwrite', s => { Object.keys(map || {}).forEach(k => s.put(map[k], k)); });
    },

    /** Photo references used anywhere in a survey. */
    refsIn(survey) {
      const out = [];
      const walk = v => {
        if (!v || typeof v !== 'object') return;
        if (Array.isArray(v)) return v.forEach(walk);
        if (typeof v.ref === 'string' && v.ref.startsWith('ph_')) out.push(v.ref);
        else Object.values(v).forEach(walk);
      };
      walk(survey && survey.answers);
      return out;
    },

    /** <img> for a stored photo value; filled in by hydrate(). */
    img(val, alt) {
      if (val && val.data) return '<img class="photo-thumb" src="' + val.data + '" alt="' + App.ui.esc(alt) + '">';
      const cached = val && cache.get(val.ref);
      return '<img class="photo-thumb" alt="' + App.ui.esc(alt) + '" data-photo-ref="' + App.ui.esc(val && val.ref) + '"' + (cached ? ' src="' + cached + '"' : '') + '>';
    },
    hydrate(root) {
      (root || document).querySelectorAll('img[data-photo-ref]:not([src])').forEach(img => {
        photos.get(img.dataset.photoRef).then(src => { if (src) img.src = src; else img.alt = App.t('Photo not found on this device'); }).catch(() => { img.alt = App.t('Photo not found on this device'); });
      });
    },

    /** Ask the browser not to evict stored data under storage pressure. */
    async persist() {
      try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (e) { /* not supported */ }
    },
    async usage() {
      try { if (navigator.storage && navigator.storage.estimate) return await navigator.storage.estimate(); } catch (e) { /* ignore */ }
      return null;
    }
  };

  App.photos = photos;
})();
