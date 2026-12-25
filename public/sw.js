// Sin conexión tras el primer uso. Páginas: red primero. Resto (con hash o versionado): caché primero.
const CACHE = 'anima2d-v1';

// La primera visita carga la página antes de que exista este worker: hay que guardarla aparte.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const html = await (await fetch('./')).text();
      const assets = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((match) => match[1]);
      await cache.addAll(['./', 'ejemplo.svg', ...assets]);
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function fromNetwork(request) {
  const response = await fetch(request);
  if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    request.mode === 'navigate'
      ? fromNetwork(request).catch(() => caches.match(request))
      : caches.match(request).then((hit) => hit ?? fromNetwork(request)),
  );
});
