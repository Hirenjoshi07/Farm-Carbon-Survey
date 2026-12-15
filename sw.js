/* Service worker: lets the app open and run with no network once it has
   been visited, which matters for surveys in villages with weak signal.
   App files: network-first when online (so updates show immediately), cache offline.
   Bump VERSION when deploying so old caches are removed. */
const VERSION = 'fcs-v14';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './assets/icon.svg', './assets/login-bg.jpg', './assets/css/app.css',
  './assets/js/icons.js', './assets/js/config.js', './assets/js/i18n.js', './assets/js/ui.js', './assets/js/questionnaire.js', './assets/js/calc.js',
  './assets/js/seed.js', './assets/js/store.js', './assets/js/photos.js', './assets/js/sync.js', './assets/js/quality.js', './assets/js/pages/paper.js', './assets/js/charts.js',
  './assets/js/pages/dashboard.js', './assets/js/pages/farmers.js', './assets/js/pages/survey.js', './assets/js/pages/records.js',
  './assets/js/pages/reports.js', './assets/js/pages/admin.js', './assets/js/pages/review.js', './assets/js/pages/field.js', './assets/js/app.js'
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !FONT_HOSTS.includes(url.hostname)) return;

  // Page loads (any hash route) get the cached app shell.
  if (req.mode === 'navigate' && sameOrigin) {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); return res; })
      .catch(() => caches.match('./index.html')));
    return;
  }

  // Network-first for same-origin app files so updates appear immediately; cache fallback offline.
  if (sameOrigin) {
    e.respondWith(caches.open(VERSION).then(cache =>
      fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; })
        .catch(() => cache.match(req, { ignoreSearch: true }))
    ));
    return;
  }

  // Stale-while-revalidate for fonts.
  e.respondWith(caches.open(VERSION).then(cache => cache.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});
