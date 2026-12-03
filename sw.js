const CACHE_NAME = 'abn-logistics-v1';

// Core assets to cache immediately upon installation
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap',
  'https://unpkg.com/lucide@latest',
  'https://js.paystack.co/v1/inline.js'
];

// 1. Install Event: Cache the core app shell
self.addEventListener('install', (event) => {
  console.log('[SW] Installing Service Worker...');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Caching core assets');
      // Catch errors so a single missing image doesn't break the whole SW installation
      return cache.addAll(ASSETS_TO_CACHE).catch(err => {
        console.warn('[SW] Warning: Failed to cache some assets:', err);
      });
    })
  );
  self.skipWaiting(); // Activate immediately without waiting for old tabs to close
});

// 2. Activate Event: Clean up old caches to save space
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating Service Worker...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim(); // Take control of all open pages immediately
});

// 3. Fetch Event: Serve from cache, fallback to network (and cache new things)
self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);

  // For navigation requests (the main HTML page / SPA routing)
  if (event.request.mode === 'navigate' || (event.request.method === 'GET' && event.request.headers.get('accept').includes('text/html'))) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // Clone and cache the fresh response
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
          return response;
        })
        .catch(() => {
          // If offline, serve the cached index.html (your SPA will handle the section switching)
          return caches.match('/index.html').then(cached => cached || caches.match('/'));
        })
    );
    return;
  }

  // For all other requests (images, scripts, styles, API calls)
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse; // Return from cache for speed
      }
      // If not in cache, fetch from network
      return fetch(event.request).then((networkResponse) => {
        // Don't cache failed responses or non-GET requests
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        // Cache the new successful response for next time
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      }).catch(() => {
        // Silent fail for offline images/assets
      });
    })
  );
});