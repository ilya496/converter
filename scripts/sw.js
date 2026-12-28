// Service worker, version __VERSION__. Written to dist/sw.js by scripts/pages.ts.
// Keeps the site working offline, downloads each engine only once, and adds the headers
// for multi-threading on hosts that cannot set their own.
const CACHE = 'converter';
const SMALL = ['__SMALL__'];
const ISOLATION = '__ISOLATION__';
const ASSETS = new Set(['__ASSETS__']);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SMALL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const req of await cache.keys()) {
      const { pathname } = new URL(req.url);
      if (pathname.startsWith('/assets/') && !ASSETS.has(pathname)) await cache.delete(req);
    }
    await self.clients.claim();
  })());
});

function isolated(res) {
  if (!res || res.type === 'opaqueredirect' || res.status === 0) return res;
  const headers = new Headers(res.headers);
  for (const name in ISOLATION) headers.set(name, ISOLATION[name]);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

/** File names under /assets/ change with their content, so a stored copy is always right. */
async function stored(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return isolated(hit);
  const res = await fetch(req);
  if (res.ok) await cache.put(req, res.clone()).catch(() => {});
  return isolated(res);
}

/** Pages come from the network, so updates show at once, and from the stored copy when offline. */
async function page(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) void cache.put(req, res.clone()).catch(() => {});
    return isolated(res);
  } catch (err) {
    const hit = (await cache.match(req, { ignoreSearch: true })) ?? (await cache.match('/'));
    if (hit) return isolated(hit);
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Short links are answered by the server, and must never come from a stored copy. The widget has headers of its own, which have to stay as they are.
  if (e.request.method !== 'GET' || url.origin !== location.origin || /^\/(s\/|widget[./])/.test(url.pathname)) return;
  if (e.request.mode === 'navigate') e.respondWith(page(e.request));
  else if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/pdfjs-') || url.pathname.startsWith('/ocr-') || url.pathname === '/icon.svg') e.respondWith(stored(e.request));
});
