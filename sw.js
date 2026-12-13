// Keeps a copy of the game in the browser.
// The game's own files: ask the server first (so a new deploy shows at once), use the copy when offline.
// three.js, fonts and Poly Haven textures: versioned addresses that never change, so use the copy first.
const CACHE = 'guptodhon-v1';
const CDN = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com', 'dl.polyhaven.org'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('guptodhon-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin;
  if (!own && !CDN.includes(url.hostname)) return;
  e.respondWith(answer(e, req, own));
});

async function answer(e, req, own) {
  const cache = await caches.open(CACHE);
  const find = () => cache.match(req.url, { ignoreVary: true, ignoreSearch: req.mode === 'navigate' });

  // <audio> asks for pieces of a file
  const range = req.headers.get('range');
  if (range) {
    const hit = await find();
    return hit ? slice(hit, range) : fetch(req);
  }

  if (!own) {
    const hit = await find();
    if (hit) return hit;
  }
  try {
    const res = own ? await fetch(req.url, { cache: 'no-cache' }) : await fetch(req);
    if (res.status === 200) e.waitUntil(cache.put(req.url, res.clone()).catch(() => {}));   // full disk: carry on
    return res;
  } catch (err) {
    const hit = await find();
    if (hit) return hit;
    throw err;
  }
}

async function slice(res, range) {
  const data = await res.arrayBuffer();
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!m) return new Response(data, { headers: res.headers });
  const from = m[1] ? +m[1] : Math.max(0, data.byteLength - +m[2]);
  const to = m[1] && m[2] ? Math.min(+m[2], data.byteLength - 1) : data.byteLength - 1;
  if (from > to) return new Response(null, { status: 416 });
  return new Response(data.slice(from, to + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${from}-${to}/${data.byteLength}`,
      'Accept-Ranges': 'bytes',
    },
  });
}
