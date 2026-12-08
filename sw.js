/* Eclipse City service worker: the whole game is one HTML file, so it caches
   the shell once and then plays from disk with no network at all. */
const CACHE = 'eclipse-city-v13-1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Cairo:wght@600;800&display=swap';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    // The web font is a nicety: keep it if it loads, never fail the install for it.
    try {
      await cache.add(new Request(FONT_CSS, { mode: 'no-cors' }));
    } catch (e) {}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin && url.href !== FONT_CSS) {
    // Anything else (the font files themselves, say) goes straight to the network.
    return;
  }

  // Navigations always answer with the cached game, so the icon works offline.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cached = await caches.match('./index.html', { ignoreSearch: true });
      return cached || fetch(req);
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) {
        const cache = await caches.open(CACHE);
        cache.put(req, res.clone());
      }
      return res;
    } catch (e) {
      const fallback = await caches.match('./index.html', { ignoreSearch: true });
      if (fallback) return fallback;
      throw e;
    }
  })());
});
