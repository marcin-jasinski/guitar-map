// The service worker's template (TICKET-044). The build fills in the next two lines, which
// tests read, and emits the result as sw.js; see precache.ts.
const CACHE = __CACHE__;
const FILES = __FILES__;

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

// Network answers are never stored: an index.html newer than the cached assets would break the
// next offline start.
async function navigate(request) {
  try {
    return await fetch(request);
  } catch {
    return cached('index.html');
  }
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
