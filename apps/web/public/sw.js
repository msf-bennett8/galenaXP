/// <reference lib="webworker" />

importScripts('/workbox/workbox-v7.4.1/workbox-sw.js');

if (typeof workbox !== 'undefined') {
  workbox.setConfig({ modulePathPrefix: '/workbox/workbox-v7.4.1/' });
  const { registerRoute } = workbox.routing;
  const { CacheFirst, NetworkFirst } = workbox.strategies;
  const { ExpirationPlugin } = workbox.expiration;
  const { BackgroundSyncPlugin } = workbox.backgroundSync;

  // Static Next.js chunks - immutable, cache forever
  registerRoute(
    ({ url }) => url.pathname.startsWith('/_next/static/'),
    new CacheFirst({
      cacheName: 'gxp-static',
      plugins: [new ExpirationPlugin({ maxAgeSeconds: 60 * 60 * 24 * 30, maxEntries: 200 })],
    }),
  );

  // Fonts and images
  registerRoute(
    ({ request }) => request.destination === 'image' || request.destination === 'font',
    new CacheFirst({
      cacheName: 'gxp-media',
      plugins: [new ExpirationPlugin({ maxAgeSeconds: 60 * 60 * 24 * 30, maxEntries: 100 })],
    }),
  );

  // App shell navigations - NetworkFirst with offline fallback
  registerRoute(
    ({ request }) => request.mode === 'navigate',
    new NetworkFirst({
      cacheName: 'gxp-pages',
      networkTimeoutSeconds: 5,
      plugins: [new ExpirationPlugin({ maxAgeSeconds: 60 * 60 * 24, maxEntries: 50 })],
    }),
  );

  // API GET through BFF proxy - NetworkFirst, cache on success
  registerRoute(
    ({ url, request }) => url.pathname.startsWith('/api/proxy/') && request.method === 'GET',
    new NetworkFirst({
      cacheName: 'gxp-api-get',
      networkTimeoutSeconds: 5,
      plugins: [new ExpirationPlugin({ maxAgeSeconds: 60 * 5, maxEntries: 100 })],
    }),
  );

  // API writes - BackgroundSync queue
  const bgSync = new BackgroundSyncPlugin('gxp-mutation-queue', {
    maxRetentionTime: 60 * 24 * 7, // 7 days
  });

  registerRoute(
    ({ url, request }) =>
      url.pathname.startsWith('/api/proxy/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method),
    new NetworkFirst({
      cacheName: 'gxp-api-write',
      plugins: [bgSync],
    }),
    'POST',
  );

  self.addEventListener('message', (event) => {
    if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
  });

  // Clear caches on logout signal
  self.addEventListener('message', (event) => {
    if (event.data?.type === 'CLEAR_CACHES') {
      caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
    }
  });
}

self.addEventListener('install', (_event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});