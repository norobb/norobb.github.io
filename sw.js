// Offline support. Own files: network first (no hashed names). CDN files: cache first (fixed URLs).
const CACHE = 'norobb-v3';

// check_pwa.py fails if a file the page loads is missing here
const OWN = [
  '/', '/index.html', '/404.html', '/manifest.webmanifest',
  '/style.css', '/tokens.css', '/base.css',
  '/main.js', '/toys.js', '/outify.js', '/hero3d.js', '/longcut.js', '/longcut-worker.js',
  '/data/longcut-map.json', '/fonts/national-park.woff2', '/fonts/OFL-NationalPark.txt', '/images/longcut-mark.svg',
  '/i18n.js', '/github.js', '/now.js', '/devlog.js', '/now/', '/devlog/', '/devlog/feed.xml',
  '/devlog/2026-11-21-redesign.html', '/devlog/2026-12-19-outify-turntable.html', '/devlog/2026-12-21-untis-playground.html',
  '/devlog/2026-11-23-dayflow-android-2.html', '/devlog/2026-12-23-outify-2-4.html', '/devlog/2026-12-25-longcut.html', '/devlog/2026-12-29-longcut-1-4.html', '/devlog/2026-12-31-longcut-1-5.html',
  '/favicon.svg', '/favicon-32.png', '/apple-touch-icon.png',
  '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png',
  '/images/dayflow-demo.jpg', '/images/outify-logo.svg',
  '/images/outify-home.jpg', '/images/outify-player.jpg', '/images/outify-lyrics.jpg',
  '/images/untis-timetable.jpg', '/images/untis-exams.jpg', '/images/untis-details.jpg',
];
const FONT_CSS = 'https://api.fontshare.com/v2/css?f[]=chillax@500,600&display=swap';
const CDN = [
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
  'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/geometries/RoundedBoxGeometry.js',
  'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js',
  'https://cdn.jsdelivr.net/npm/matter-js@0.20.0/build/matter.min.js',
  'https://cdn.jsdelivr.net/npm/lenis@1.1.20/dist/lenis.min.js',
];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'cdn.fontshare.com'];

// shortcut: waits for the cache write before answering; use event.waitUntil if large files get added
async function save(request, response) {
  if (response.status === 200) {
    const copy = response.clone();
    // a full disk must not turn a good response into a failed one
    await caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
  }
  return response;
}

const grab = async (url) => save(url, await fetch(url));

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(OWN.map((url) => new Request(url, { cache: 'reload' })));
  // a CDN hiccup must not block the install
  const fonts = grab(FONT_CSS).then(async (res) => {
    const files = (await res.clone().text()).matchAll(/url\(['"]?([^'")]+\.woff2)/g);
    await Promise.all([...files].map((m) => grab(new URL(m[1], FONT_CSS).href)));
  });
  await Promise.allSettled([...CDN.map(grab), fonts]);
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('norobb-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Longcut's map data and core are large and live under its own page: let them stream past, so the progress bar is true
  if (/^\/longcut\/.*\.(bin|gz|wasm|pmtiles)$/.test(url.pathname)) return;
  if (CDN_HOSTS.includes(url.hostname)) {
    // fetched by URL so the response is CORS, not opaque, and can be stored
    e.respondWith(caches.match(request.url, { ignoreVary: true }).then((hit) => hit || grab(request.url)));
  } else if (url.origin === location.origin || url.hostname === 'api.fontshare.com') {
    e.respondWith(networkFirst(request, url.origin === location.origin));
  }
});

async function networkFirst(request, own) {
  try {
    // one entry per page, whatever the query: offline then finds the newest one, not the first
    const key = request.mode === 'navigate' ? request.url.split('?')[0] : request;
    // revalidate own files, so a push never leaves old and new files mixed
    return await save(key, await fetch(request, own ? { cache: 'no-cache' } : undefined));
  } catch (err) {
    const page = request.mode === 'navigate';
    const hit = await caches.match(request, { ignoreSearch: page, ignoreVary: true });
    if (hit) return hit;
    if (page) {
      // /now is cached as /now/: redirect as the host does, so relative paths stay right
      const url = new URL(request.url);
      if (!url.pathname.endsWith('/') && await caches.match(`${url.origin}${url.pathname}/`)) {
        return Response.redirect(`${url.origin}${url.pathname}/${url.search}`);
      }
      const missing = await caches.match('/404.html');
      if (missing) return missing;
    }
    throw err;
  }
}
