const CACHE = 'ink-check-unholy-workshop-v7.3-chaos-reveal';
const SHELL = './index.html';
const ASSETS = [
  './', SHELL, './chaos.css?v=6.2', './workshop.css?v=7.2', './app.js?v=7.2', './reveal.js?v=1', './reveal.css?v=1',
  './intro.js?v=6.2', './intro-art.js?v=6.2', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-chaos.svg', './sinister-master.webp',
  './art/live.webp', './art/overlay.webp', './art/portfolio.webp', './art/vault.webp',
  './art/practice.webp', './art/aftercare.webp', './art/tips.webp', './art/help.webp',
  './art/rooms/live.webp',
  './art/rooms/overlay.webp',
  './art/rooms/portfolio.webp',
  './art/rooms/vault.webp',
  './art/rooms/practice.webp',
  './art/rooms/aftercare.webp',
  './art/rooms/tips.webp',
  './art/rooms/help.webp',
  './art/workshop.webp', './art/teal-ink.webp', './art/crimson-ink.webp', './art/grain.webp',
  './art/filigree.svg', './art/scabby.svg', './art/scabby-outlaw.webp', './art/cormorant-garamond.woff2',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('ink-check-') && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === 'navigate') {
      try {
        const response = await fetch(request);
        if (response.ok) return response;
      } catch {
        // The installed shell contains a complete offline release.
      }
      return (await cache.match(SHELL)) || Response.error();
    }
    return (await cache.match(request)) || fetch(request);
  })());
});
