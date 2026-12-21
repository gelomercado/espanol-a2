// dict/*.txt never change (the name holds the version): the saved copy is enough.
// Online: always fetch the newest files. Offline or slow: use the saved copy.
const CACHE = 'dele-a2'; // main.js uses the same name
const SHELL = ['./', 'main.css', 'main.js', 'config.json', 'curriculum.json', 'plan.json', 'manifest.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

let slowUntil = 0; // after one slow answer, do not wait again for the next files
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const key = url.origin + url.pathname.replace(/index\.html$/, '');
  if (/\/dict\/.+\.txt$/.test(url.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE), saved = await c.match(key);
      if (saved) return saved;
      const r = await fetch(key);
      if (r.ok) await c.put(key, r.clone());
      return r;
    })());
    return;
  }
  const network = fetch(key, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.waitUntil(network.catch(() => {}));
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(key);
    if (!saved) return network;
    const slow = new Promise(done => setTimeout(() => { slowUntil = Date.now() + 60000; done(saved.clone()); }, Date.now() < slowUntil ? 300 : 3000));
    return Promise.race([network.then(r => (r.ok ? r : saved), () => saved), slow]);
  })());
});
