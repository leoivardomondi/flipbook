const PAGE_CACHE_NAME = 'flipbook-page-images-v1';
const PAGE_CACHE_PREFIX = '/api/storage/';
const MAX_PAGE_CACHE_ENTRIES = 240;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(
      cacheNames
        .filter((cacheName) => cacheName.startsWith('flipbook-page-images-') && cacheName !== PAGE_CACHE_NAME)
        .map((cacheName) => caches.delete(cacheName))
    );
    await self.clients.claim();
  })());
});

async function trimPageCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_PAGE_CACHE_ENTRIES) return;
  await Promise.all(keys.slice(0, keys.length - MAX_PAGE_CACHE_ENTRIES).map((request) => cache.delete(request)));
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(PAGE_CACHE_PREFIX)) return;

  event.respondWith((async () => {
    const cache = await caches.open(PAGE_CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
      trimPageCache(cache);
    }
    return response;
  })());
});
