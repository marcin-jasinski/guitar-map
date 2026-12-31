// The service worker's template (TICKET-044). The build fills in the next two lines, which
// tests read, and emits the result as sw.js; see precache.ts.
const CACHE = __CACHE__;
const FILES = __FILES__;

const NAVIGATION_TIMEOUT_MS = 3000;

// Past the HTTP cache: index.html, the samples and the icons have no hash in their names.
async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
}

// Only this app's own: other apps may share the origin.
async function deleteOldCaches() {
  const old = (await caches.keys()).filter((name) => name.startsWith('guitar-map-') && name !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
}

// This version's own cache, since a waiting version may have one too. A host may send `Vary`,
// but a file here is the same for every request.
async function cached(request) {
  const cache = await caches.open(CACHE);
  return cache.match(request, { ignoreVary: true });
}

// The network first, but on a weak signal or a server error the stored page (TICKET-044, D02).
// Other answers pass through: a redirect has status 0 here, so `ok` would not tell. Network answers
// are never stored: an index.html newer than the cached assets would break the next offline start.
async function navigate(request) {
  // An address such as /scale has a file of its own, scale.html (TICKET-046).
  const { origin, pathname } = new URL(request.url);
  const saved = (await cached(`${origin}${pathname}.html`)) ?? (await cached('index.html'));
  if (!saved) return fetch(request);
  let timer;
  const late = new Promise((resolve) => {
    timer = setTimeout(resolve, NAVIGATION_TIMEOUT_MS, saved);
  });
  const network = fetch(request)
    .then(async (res) => {
      if (res.status >= 500) return saved;
      await res.clone().arrayBuffer(); // a weak signal can also stall after the headers
      return res;
    })
    .catch(() => saved);
  return Promise.race([network, late]).finally(() => clearTimeout(timer));
}

async function cacheFirst(request) {
  return (await cached(request)) ?? fetch(request);
}

self.addEventListener('install', (e) => e.waitUntil(precache()));

// A new version waits until every page of the old one is closed, since such a page may still need
// its old `tone` chunk. The claim is for the page of the first visit, which has to work offline
// without a reload.
self.addEventListener('activate', (e) => e.waitUntil(deleteOldCaches().then(() => self.clients.claim())));

self.addEventListener('fetch', (e) => {
  const { origin, pathname } = new URL(e.request.url);
  if (e.request.method !== 'GET' || origin !== self.location.origin || pathname.startsWith('/_vercel/')) return;
  e.respondWith(e.request.mode === 'navigate' ? navigate(e.request) : cacheFirst(e.request));
});
