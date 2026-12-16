/* Service worker: lets the app open and run with no network once it has
   been visited, which matters for surveys in villages with weak signal.
   App files: network-first when online (so updates show immediately), cache offline.
   Bump VERSION when deploying so old caches are removed. */
const VERSION = 'fcs-v16';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './assets/icon.svg', './assets/icon-180.png', './assets/icon-192.png', './assets/icon-512.png', './assets/login-bg.jpg', './assets/css/app.css',
  './assets/js/icons.js', './assets/js/config.js', './assets/js/i18n.js', './assets/js/ui.js', './assets/js/questionnaire.js', './assets/js/calc.js',
  './assets/js/seed.js', './assets/js/store.js', './assets/js/photos.js', './assets/js/sync.js', './assets/js/quality.js', './assets/js/pages/paper.js', './assets/js/charts.js',
  './assets/js/pages/dashboard.js', './assets/js/pages/farmers.js', './assets/js/pages/survey.js', './assets/js/pages/records.js',
  './assets/js/pages/reports.js', './assets/js/pages/admin.js', './assets/js/pages/review.js', './assets/js/pages/field.js', './assets/js/app.js'
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const NET_TIMEOUT = 3500;   // ms to wait for the network before using the saved copy

function networkFirst(req, cacheKey) {
  return caches.open(VERSION).then(cache => {
    const key = cacheKey || req;
    const saved = () => cache.match(key, { ignoreSearch: true });
    return new Promise(resolve => {
      let done = false;
      const finish = res => { if (!done && res) { done = true; clearTimeout(timer); resolve(res); } };
      const timer = setTimeout(() => saved().then(finish), NET_TIMEOUT);
      fetch(req)
        .then(res => { if (res && res.ok) cache.put(key, res.clone()); finish(res); })
        .catch(() => saved().then(hit => finish(hit || Response.error())));
    });
  });
}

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

  // Page loads (any hash route) and same-origin app files: network first so a deployed update
  // shows at once, but never hang on weak village signal: after NET_TIMEOUT the saved copy is used
  // and the network answer still refreshes the cache for next time. Only good responses are saved.
  if (sameOrigin) {
    e.respondWith(networkFirst(req, req.mode === 'navigate' ? './index.html' : null));
    return;
  }

  // Stale-while-revalidate for fonts.
  e.respondWith(caches.open(VERSION).then(cache => cache.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});
