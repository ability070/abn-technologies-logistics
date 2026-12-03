const CACHE_NAME = 'abn-logistics-v2'; // Version bumped to force refresh

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

// Install: Cache core files
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[SW] Caching core assets');
        return cache.addAll(CORE_ASSETS);
      })
      .catch(err => {
        console.warn('[SW] Cache addAll failed:', err);
      })
  );
  self.skipWaiting();
});

// Activate: Clean old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch: Smart routing for SPA
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // For HTML navigation requests (the app shell)
  if (request.mode === 'navigate' || 
      (request.headers.get('accept') && request.headers.get('accept').includes('text/html'))) {
    
    event.respondWith(
      fetch(request)
        .then(networkResponse => {
          // Update cache with fresh copy
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put('./index.html', responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // Offline: serve cached index.html
          console.log('[SW] Network failed, serving cached index.html');
          return caches.match('./index.html')
            .then(cached => cached || caches.match('./'));
        })
    );
    return;
  }

  // For all other assets (images, scripts, fonts, CSS)
  event.respondWith(
    caches.match(request).then(cachedResponse => {
      if (cachedResponse) {
        return cachedResponse;
      }
      
      return fetch(request)
        .then(networkResponse => {
          // Only cache successful same-origin requests
          if (networkResponse && 
              networkResponse.status === 200 && 
              (networkResponse.type === 'basic' || networkResponse.type === 'cors')) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(error => {
          console.warn('[SW] Fetch failed:', request.url, error);
          // Return empty response for failed assets to prevent broken UI
          return new Response('', { status: 404, statusText: 'Not found' });
        });
    })
  );
});