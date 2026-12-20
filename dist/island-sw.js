// Static files only. Never intercept authentication, API traffic or password links.
const prefix = 'kaixin-shell-' + self.registration.scope;
const version = prefix + '20261220-1';
const entries = ['index.html', 'parent.html', 'child.html'];
const absolute = path => new URL(path, self.registration.scope).href;

async function installShell() {
  const cache = await caches.open(version);
  const scripts = new Set(['supabase-2.119.0.js']);
  await Promise.all(entries.map(async path => {
    const response = await fetch(absolute(path), { cache: 'reload' });
    if (!response.ok) throw Error(path);
    const html = await response.clone().text();
    for (const match of html.matchAll(/(?:src|href)="([\w.-]+\.(?:js|css)(?:\?[^"]*)?)"/g))
      scripts.add(match[1]);
    await cache.put(absolute(path), response);
  }));
  await cache.addAll([...scripts].map(path => new Request(absolute(path), {cache:'reload'})));
}
self.addEventListener('install', event => event.waitUntil(installShell()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys())
    if (key.startsWith(prefix) && key !== version) await caches.delete(key);
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const url = new URL(request.url);
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length) || 'index.html';
  const page = entries.includes(path);
  if (page && (url.searchParams.has('preview') || [...url.searchParams.keys()].some(k => !['v','view'].includes(k)))) return;
  if (!page && !/\.(?:js|css|woff2|webp|png|svg|jpg)$/.test(path)) return;
  const key = page ? absolute(path) : request.url;
  const network = (async () => {
    const response = await fetch(request);
    if (response.ok && !response.redirected && response.status === 200) {
      const copy = response.clone();
      const cache = await caches.open(version);
      await cache.put(key, copy).catch(() => {});
    }
    return response;
  })();
  event.waitUntil(network.catch(() => {}));
  event.respondWith((async () => {
    const saved = await caches.match(key, {cacheName:version});
    if (!saved) return network;
    if (!page) return saved;
    const fresh = await Promise.race([network.catch(() => null), new Promise(resolve => setTimeout(resolve, 1500))]);
    return fresh?.ok ? fresh : saved;
  })());
});
