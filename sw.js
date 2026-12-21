// Online: always fetch the newest files. Offline or slow: use the saved copy.
const CACHE = 'dele-a2'; // main.js uses the same name
const SHELL = ['./', 'main.css', 'main.js', 'config.json', 'curriculum.json', 'plan.json', 'manifest.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const key = url.origin + url.pathname.replace(/index\.html$/, '');
  const network = fetch(key, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.waitUntil(network.catch(() => {}));
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(key);
    if (!saved) return network;
    const slow = new Promise(done => setTimeout(() => done(saved.clone()), 3000));
    return Promise.race([network.then(r => (r.ok ? r : saved), () => saved), slow]);
  })());
});
