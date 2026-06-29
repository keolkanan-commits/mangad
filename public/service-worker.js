const CACHE_NAME = 'mangad-logistics-cache-v3';
const STATIC_MAPS_HOST = 'maps.googleapis.com';
const LEAFLET_CDN_HOSTS = ['unpkg.com', 'basemaps.cartocdn.com', 'tile.openstreetmap.org'];

// Core assets to cache for basic offline resilience
const OFFLINE_URLS = [
  '/',
  '/index.html',
  '/manifest.json'
];

// Install event - cache core offline assets and immediately claim clients
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('📦 [Service Worker] Pre-caching offline fallback shell');
      return cache.addAll(OFFLINE_URLS).catch(err => {
        console.warn('Pre-caching failed during SW install:', err);
      });
    })
  );
  self.skipWaiting();
});

// Activate event - clean up old caches and grab controlling clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('🧹 [Service Worker] Removing old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch interception - cache static resource requests & maps to ensure full offline support
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Google Maps Static Image Caching
  if (url.host === STATIC_MAPS_HOST && url.pathname.includes('/maps/api/staticmap')) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(event.request)
          .then((networkResponse) => {
            if (!networkResponse || networkResponse.status !== 200) {
              return networkResponse;
            }

            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });

            return networkResponse;
          })
          .catch(() => {
            return new Response('Offline static map unavailable', {
              status: 503,
              statusText: 'Service Unavailable',
            });
          });
      })
    );
    return;
  }

  // 1b. Leaflet tiles and CDN Asset Caching (Fast cache first, then dynamic refresh)
  if (LEAFLET_CDN_HOSTS.some(host => url.host.includes(host))) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          // Serve cached version immediately to bypass 3G cellular overhead
          return cachedResponse;
        }

        return fetch(event.request)
          .then((networkResponse) => {
            if (!networkResponse || networkResponse.status !== 200) {
              return networkResponse;
            }

            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });

            return networkResponse;
          })
          .catch(() => {
            // Silently swallow network anomalies for map styling resources
            return null;
          });
      })
    );
    return;
  }

  // 2. Standard App Shell Offline Caching (Network first, fallback to Cache)
  if (event.request.mode === 'navigate' || OFFLINE_URLS.includes(url.pathname)) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          // Put fresh copy in the cache
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
          return networkResponse;
        })
        .catch(() => {
          // Serve from cache if offline
          return caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
              return cachedResponse;
            }
            // Fallback for general navigation
            return caches.match('/');
          });
        })
    );
    return;
  }

  // 3. Asset caching (images, scripts, styles)
  if (
    event.request.destination === 'document' ||
    event.request.destination === 'script' ||
    event.request.destination === 'style' ||
    event.request.destination === 'image' ||
    event.request.destination === 'font'
  ) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(event.request).then((networkResponse) => {
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            return networkResponse;
          }

          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });

          return networkResponse;
        }).catch(() => {
          // Fallback to cache or simple offline placeholder for assets
          return null;
        });
      })
    );
  }
});
