// Opt-in, scoped to /<language>/trip. Only the user-generated text guide is stored.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.mode !== 'navigate' || request.method !== 'GET') return;
  const scope = new URL(self.registration.scope);
  const destination = new URL(request.url);
  if (destination.origin !== scope.origin || destination.pathname !== scope.pathname) return;
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open('gb-trip-text-v1');
    return await cache.match(scope.href) || new Response('Offline guide unavailable.', {status:503});
  }));
});
