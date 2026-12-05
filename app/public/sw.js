// Stamped by scripts/gen-precache.mjs at build time; 'dev' means there is no precache.json.
const VERSION = 'dev';
const SHELL_CACHE = `polymind-shell-${VERSION}`;
// Hashed files never change under one name, so they outlive deploys; activate prunes names the build dropped.
const ASSET_CACHE = 'polymind-assets';
const SHELL_FILES = ['/', '/index.html', '/manifest.json', '/icons/icon-192x192.png', '/icons/icon-512x512.png'];
const PRECACHE_KEY = '/precache.json';
const DOWNLOAD_CONCURRENCY = 2;

const assetUrl = (base, file) => new URL(base + file, self.location.origin).href;
const cacheable = (res) => res && res.status === 200 && (res.type === 'basic' || res.type === 'cors');

function networkTooCostly() {
  const c = self.navigator.connection;
  return Boolean(c && (c.saveData || c.effectiveType === '2g' || c.effectiveType === 'slow-2g'));
}

async function readPrecache() {
  const res = await caches.match(PRECACHE_KEY, { cacheName: SHELL_CACHE });
  return res ? res.json() : null;
}

/** Fetches and stores one hashed file unless it is already cached. A network failure rejects with TypeError. */
async function store(cache, url, init) {
  if (await cache.match(url, { ignoreVary: true })) return;
  const res = await fetch(url, init);
  if (!cacheable(res)) throw new Error(`not cached: ${res.status} ${url}`);
  await cache.put(url, res);
}

// The new version installs only once its boot files are stored, so an offline reload after a deploy
// never meets an index.html whose entry chunk is missing. Until then the old worker keeps serving.
async function install() {
  const shell = await caches.open(SHELL_CACHE);
  await Promise.allSettled(SHELL_FILES.map((f) => shell.add(f)));
  if (VERSION === 'dev') return;
  const res = await fetch(PRECACHE_KEY, { cache: 'no-store' });
  if (!res.ok) throw new Error(`precache.json: ${res.status}`);
  await shell.put(PRECACHE_KEY, res.clone());
  const { base, core } = await res.json();
  const assets = await caches.open(ASSET_CACHE);
  await Promise.all(core.map((f) => store(assets, assetUrl(base, f))));
}

// Deletes caches of other versions and cached assets this build does not list. Runs on activate and
// again before each download, because a page still on the old build can store old files after activate.
async function cleanUp() {
  const names = await caches.keys();
  await Promise.all(names.filter((n) => n.startsWith('polymind-') && n !== SHELL_CACHE && n !== ASSET_CACHE).map((n) => caches.delete(n)));
  const manifest = await readPrecache();
  if (!manifest) return;
  const keep = new Set(manifest.assets.map((f) => assetUrl(manifest.base, f)));
  const assets = await caches.open(ASSET_CACHE);
  for (const req of await assets.keys()) {
    if (!keep.has(req.url)) await assets.delete(req);
  }
}

// Stores every file of this build that is not cached yet, in the order precache.json lists them
// (scripts first, so lessons open offline, then covers, then level images). Quiz chunks only when the
// reader has quiz checks on. Stops on a lost or costly connection; the next visit's request resumes it,
// because files already stored are skipped.
async function backfill(quizzes) {
  await cleanUp();
  const manifest = await readPrecache();
  if (!manifest) return;
  const skip = new Set(quizzes ? [] : manifest.quiz);
  const queue = manifest.assets.filter((f) => !skip.has(f)).map((f) => assetUrl(manifest.base, f));
  const cache = await caches.open(ASSET_CACHE);
  const worker = async () => {
    for (let url = queue.shift(); url && !networkTooCostly(); url = queue.shift()) {
      try {
        await store(cache, url, { priority: 'low' });
      } catch (err) {
        if (err instanceof TypeError) return;
      }
    }
  };
  await Promise.all(Array.from({ length: DOWNLOAD_CONCURRENCY }, worker));
}

let downloading = Promise.resolve();
const download = (quizzes) => (downloading = downloading.then(() => backfill(quizzes)).catch(() => {}));

self.addEventListener('install', (event) => {
  event.waitUntil(install());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(cleanUp().catch(() => {}).then(() => self.clients.claim()));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'download') event.waitUntil(download(event.data.quizzes === true));
});

// Hashed build output: cache first, forever.
async function assetFirst(request) {
  const cache = await caches.open(ASSET_CACHE);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (cacheable(res)) cache.put(request, res.clone()).catch(() => {});
  return res;
}

// Navigations go to the network first, bypassing the HTTP cache, so a new deploy is picked up on
// the next load. Cache-first here would pin users to a stale index.html, and so to old asset hashes.
async function navigation(request) {
  try {
    const res = await fetch(request.url, { cache: 'reload', credentials: 'same-origin' });
    if (res && res.status === 200) {
      const copy = res.clone();
      caches.open(SHELL_CACHE).then((c) => c.put('/index.html', copy));
    }
    return res;
  } catch {
    return (await caches.match('/index.html', { cacheName: SHELL_CACHE })) ?? (await caches.match('/index.html')) ?? Response.error();
  }
}

// Unhashed same-origin public files (icons, manifest): serve the cached copy, refresh it behind.
async function staleWhileRevalidate(event) {
  const cache = await caches.open(SHELL_CACHE);
  const hit = await cache.match(event.request);
  const fresh = fetch(event.request).then((res) => {
    if (cacheable(res)) cache.put(event.request, res.clone()).catch(() => {});
    return res;
  });
  if (hit) {
    event.waitUntil(fresh.catch(() => {}));
    return hit;
  }
  return fresh;
}

// Only these three kinds of request are touched. Everything else (the sync API, Firebase,
// analytics, fonts) goes straight to the network with no worker in the way.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
  const sameOrigin = url.origin === self.location.origin;

  // Share pages (/s/...) are static files with their own link-preview tags, never the app shell.
  if (request.mode === 'navigate' && sameOrigin && !url.pathname.startsWith('/s/')) {
    event.respondWith(navigation(request));
    return;
  }
  // Opaque cross-origin responses are never stored: each costs megabytes of quota and can hide an error.
  if (url.pathname.startsWith('/assets/') && (sameOrigin || request.mode === 'cors') && !request.headers.has('authorization')) {
    event.respondWith(assetFirst(request));
    return;
  }
  if (sameOrigin && (url.pathname.startsWith('/icons/') || url.pathname === '/manifest.json')) {
    event.respondWith(staleWhileRevalidate(event));
  }
});

// Handle push notifications (for future use)
self.addEventListener('push', (event) => {
  const options = {
    body: event.data ? event.data.text() : 'Time to learn something new!',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    },
    actions: [
      { action: 'explore', title: 'Start Learning' },
      { action: 'close', title: 'Close' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification('Polymind', options)
  );
});

// Handle notification clicks (both push notifications and in-app notifications)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  // Handle old-style push notifications (from push service)
  if (event.action === 'explore') {
    event.waitUntil(clients.openWindow('/'));
  }
  // Handle streak reminder notifications
  else if (event.action === 'continue') {
    event.waitUntil(clients.openWindow('/'));
  }
  // Handle dismiss action (just close, don't navigate)
  else if (event.action === 'dismiss') {
    // Already closed above
  }
  // Default: open the Library
  else {
    event.waitUntil(
      clients.openWindow(event.notification.data?.url || '/')
    );
  }
});
