/* newest version from the network first; the stored copy when there is no network, or when it is very slow.
   Every new version goes into a box of its own, and the older boxes go only after it has fully arrived. Saves are kept elsewhere and never touched. */
const PRE = 'sprout-island-', FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const boxes = async () => (await caches.keys()).filter(k => k.startsWith(PRE)).sort((a, b) => b.slice(PRE.length) - a.slice(PRE.length));
let last = 0;
async function store(res) {
  const tag = res.headers.get('ETag') || '', now = last = Math.max(Date.now(), last + 1), old = await boxes();
  if (tag && old[0]) { const o = await (await caches.open(old[0])).match('tag'); if (o && await o.text() === tag) return; } /* the same version */
  const body = await res.blob(), c = await caches.open(PRE + now);
  try { await c.put('./', new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })); await c.addAll(FILES.slice(1)); await c.put('tag', new Response(tag)); }
  catch (e) { await caches.delete(PRE + now); throw e; }
  for (const k of old) await caches.delete(k);
}
const saved = async key => { for (const k of await boxes()) { const r = await (await caches.open(k)).match(key); if (r) return r; } };
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(fetch('./', { cache: 'no-cache' }).then(store)); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), page = e.request.mode === 'navigate'; if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const net = fetch(page ? new Request(u.pathname, { cache: 'no-cache' }) : e.request), key = page ? './' : e.request;
  if (page) e.waitUntil(net.then(r => r.ok && store(r.clone())).catch(() => {}));
  e.respondWith(new Promise((ok, no) => {
    let done = false;
    net.then(r => { done = true; ok(r); }, async err => { done = true; const o = await saved(key); if (o) ok(o); else no(err); });
    setTimeout(async () => { if (done) return; const o = await saved(key); if (o) ok(o); }, 5000);
  }));
});
