// Budgetly service worker: makes the app open offline.
// Bump VERSION when you change this file; old caches are removed on activate.
const VERSION = 'v12';
const SHELL_CACHE = `budget-shell-${VERSION}`;
// Library URLs carry their own version, so their cache survives app updates (no re-download after each update).
const CDN_CACHE = 'budget-cdn';

const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

// Libraries the page loads. Cached best-effort on install, and on first use otherwise.
const CDN_HOSTS = [
  'cdn.tailwindcss.com',
  'unpkg.com',
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com',
  'www.gstatic.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

// Live data and sign-in must always go to the network, never to a cache.
const NEVER_CACHE = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'www.googleapis.com',
  'apis.google.com',
  'accounts.google.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE);
    await shell.addAll(SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = [SHELL_CACHE, CDN_CACHE, 'budget-share'];
    const names = await caches.keys();
    await Promise.all(names.filter(n => !keep.includes(n)).map(n => caches.delete(n)));
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // A bank statement shared from another app (Android share sheet): keep the file, then open the import.
  if (request.method === 'POST' && new URL(request.url).pathname.endsWith('/share-target')) {
    event.respondWith((async () => {
      try {
        const form = await request.formData();
        const file = form.get('statement');
        if (file && typeof file !== 'string') {
          const box = await caches.open('budget-share');
          await box.put('./shared-file', new Response(file, { headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name || 'statement') } }));
        }
      } catch (e) {}
      return Response.redirect('./index.html?share=1', 303);
    })());
    return;
  }
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (NEVER_CACHE.some(h => url.hostname === h || url.hostname.endsWith('.' + h))) return;
  // Firebase's sign-in helper pages live on the project's own domain.
  if (url.pathname.startsWith('/__/auth/')) return;
  // The page's "is there a newer build?" check must always reach the server.
  if (url.searchParams.has('check')) return;

  // The app page: network first so updates arrive immediately, cache when offline.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        // A slow phone connection mustn't hold up the start: after 2.5 s use the saved page, keep loading in the background.
        const net = (async () => (await event.preloadResponse) || await fetch(request))();
        const cache = await caches.open(SHELL_CACHE);
        const saved = await cache.match('./index.html');
        const fresh = saved ? await Promise.race([net, new Promise(r => setTimeout(() => r(null), 2500))]) : await net;
        if (!fresh) {
          event.waitUntil(net.then(r => { if (r && r.ok && /\/(index\.html)?$/.test(url.pathname)) return cache.put('./index.html', r.clone()); }).catch(() => {}));
          return saved;
        }
        // Only the app page itself replaces the saved copy (not e.g. a redirect target or another page).
        const isApp = /\/(index\.html)?$/.test(url.pathname);
        if (fresh.ok && isApp) {
          cache.put('./index.html', fresh.clone());
        }
        return fresh;
      } catch (e) {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // Shop logos (site icons) are kept too, so they show offline.
  const isSiteIcon = (url.hostname === 'www.google.com' && url.pathname.startsWith('/s2/favicons')) || /^t\d\.gstatic\.com$/.test(url.hostname);
  // Libraries: serve from cache right away, refresh in the background.
  if (CDN_HOSTS.includes(url.hostname) || isSiteIcon) {
    event.respondWith(staleWhileRevalidate(event, CDN_CACHE));
    return;
  }

  // Our own files (icons, manifest): same approach.
  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(event, SHELL_CACHE));
  }
});

async function staleWhileRevalidate(event, cacheName) {
  const cache = await caches.open(cacheName);
  let cached = await cache.match(event.request);
  // A CORS request (e.g. a logo used as a CSS mask) can't use an opaque copy cached by a plain <img>.
  if (cached && cached.type === 'opaque' && event.request.mode === 'cors') cached = null;
  const network = fetch(event.request)
    .then((resp) => {
      // Opaque responses (scripts loaded without CORS) are fine to cache, but never over a readable one.
      if (resp.ok || (resp.type === 'opaque' && event.request.mode !== 'cors')) cache.put(event.request, resp.clone());
      return resp;
    })
    .catch(() => cached || Response.error());
  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }
  return network;
}
