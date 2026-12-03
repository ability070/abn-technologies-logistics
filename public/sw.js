const CACHE = 'abn-v3';
const SHELL = ['./abn-logistics.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // Only handle same-origin GETs. Firebase, Paystack, tracking and payment calls always go to the network.
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  if (req.mode === 'navigate') {            // pages: network first, cached copy when offline
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
    }).catch(() => caches.match(req).then(h => h || caches.match('./abn-logistics.html'))));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {   // assets: cache first, refresh in background
    const net = fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});