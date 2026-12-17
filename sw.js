/**
 * The service worker: keeps the whole app on the device, so it opens and works without the internet.
 *
 * scripts/build-site.mjs fills in VERSION (the commit) and PRECACHE (every file of the site, with the same ?v= the
 * page asks for). In development both stay empty and js/ui/offline.js does not register the worker at all.
 *
 * - install: downloads every file into the cache of this version (bypassing the browser's HTTP cache);
 * - activate: deletes the caches of older versions;
 * - the page (a navigation): from the network first, so an update is seen at once; offline — the saved page;
 * - everything else: from the cache first (CSS and JS carry ?v=, so a new version asks for new URLs);
 *   what is not in the cache is fetched and saved.
 */
const VERSION = 'dev';
const PRECACHE = [];
const CACHE = `abetka-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('abetka-') && n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch (err) {
        const cache = await caches.open(CACHE);
        return (await cache.match('./')) || (await cache.match(request, { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request);
    if (hit) return hit;
    const response = await fetch(request);
    // a part of a file (206, audio asks for ranges) cannot be cached
    if (response.status === 200 && response.type === 'basic') cache.put(request, response.clone());
    return response;
  })());
});
