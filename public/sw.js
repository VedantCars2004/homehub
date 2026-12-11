/* HomeHub offline shell. Private user data stays in IndexedDB/localStorage. */
const CACHE = 'homehub-shell-v2.0.0';
const CORE = ['/', '/manifest.json', '/icon-192.png', '/icon-512.png', '/landscape.jpg'];
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(CORE);
      // Warm production JS/CSS on the first visit, before the worker controls the page.
      const response = await cache.match('/');
      const html = await response.text();
      const assets = [...new Set(html.match(/\/_next\/static\/[^"\s<>\\]+\.(?:js|css)/g) || [])];
      await cache.addAll(assets);
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('homehub-') && key !== CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    request.headers.get('RSC') === '1'
  )
    return;
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((cache) => cache.put('/', copy)));
          }
          return response;
        })
        .catch(() => caches.match('/').then((response) => response || Response.error())),
    );
    return;
  }
  if (!url.pathname.startsWith('/_next/static/') && !CORE.includes(url.pathname)) return;
  event.respondWith(
    caches.match(request).then(
      (saved) =>
        saved ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE).then(async (cache) => {
                await cache.put(request, copy);
                const keys = await cache.keys();
                if (keys.length > 120)
                  await cache.delete(
                    keys.find((key) => new URL(key.url).pathname.startsWith('/_next/static/')) ||
                      keys[0],
                  );
              }),
            );
          }
          return response;
        }),
    ),
  );
});
