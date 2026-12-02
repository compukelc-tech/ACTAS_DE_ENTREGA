/**
 * ============================================================================
 * SISTEMA DE ACTAS DE ENTREGA E INVENTARIO (CÓD. GA-R26) - SERVICE WORKER
 * Desarrollado por compukelc | Control automático de caché PWA v1.0.7
 * ============================================================================
 */

const CACHE_VERSION = 'ga-r26-cache-v1.0.7';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './css/styles.css',
  './js/config.js',
  './js/forms.js',
  './js/scanner.js',
  './js/pdf-builder.js',
  './js/app.js'
];

/* === SECCIÓN 1: INSTALACIÓN Y ACTIVACIÓN INMEDIATA === */
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => {
      const requests = CORE_ASSETS.map((url) => new Request(url, { cache: 'no-store' }));
      return cache.addAll(requests).catch(() => {});
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_VERSION)
            .map((oldCache) => caches.delete(oldCache))
        );
      })
      .then(() => self.clients.claim())
      .then(async () => {
        // Notificar a todas las pestañas abiertas que la nueva versión ya está activa
        const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        clients.forEach((client) => {
          client.postMessage({
            type: 'PWA_ACTUALIZADA',
            version: CACHE_VERSION
          });
        });
      })
  );
});

/* === SECCIÓN 2: MENSAJES DESDE LA APP (FORZAR ACTUALIZACIÓN) === */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/* === SECCIÓN 3: ESTRATEGIA NETWORK-FIRST CON RESPALDO DE NAVEGACIÓN === */
self.addEventListener('fetch', (event) => {
  const req = event.request;

  // No interceptar peticiones POST ni llamadas al backend de Google Apps Script / Drive
  if (
    req.method !== 'GET' ||
    req.url.includes('script.google.com') ||
    req.url.includes('googleusercontent.com')
  ) {
    return;
  }

  event.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          req.url.startsWith(self.location.origin)
        ) {
          const clone = networkResponse.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(req, clone));
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        if (req.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return Response.error();
      })
  );
});
