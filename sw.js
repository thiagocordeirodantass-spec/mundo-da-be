/* Páginas e código: rede primeiro, para nunca prender uma versão antiga.
   Imagens: cópia guardada primeiro, atualizada em segundo plano. */
const CACHE = 'mundo-da-be-v5';
const SHELL = ['./', './styles.css', './themes.css', './exhibit.css', './gallery.css', './reader.css', './bookmark.css', './bookmark-art.css', './editorial.css', './extras.css', './vida.css', './mergulho.css', './celular.css', './escrever.css', './escrever.js', './assets/fonts/caveat-latin-wght-normal.woff2', './assets/fonts/eb-garamond-latin-wght-normal.woff2', './assets/fonts/eb-garamond-latin-wght-italic.woff2', './mar.js', './mergulho.js', './vida.js',
  './world.bundle.js', './reforma-industria.js', './extras.js', './app.js', './vercel-blob-client.js', './assets/mermaid-map.webp', './assets/island-writing.webp', './assets/filmes-da-be-logo.webp'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('mundo-da-be-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
async function save(request, response) {
  if (response.status === 200 && response.type === 'basic') await (await caches.open(CACHE)).put(request, response.clone()).catch(() => {});
  return response;
}
self.addEventListener('fetch', event => {
  const {request} = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/') || request.headers.has('range')) return;
  if (request.destination === 'image') {
    const fresh = fetch(request).then(response => save(request, response));
    event.waitUntil(fresh.catch(() => {}));
    event.respondWith(caches.match(request).then(saved => saved || fresh));
  } else if (request.mode === 'navigate' || /\.(css|m?js|json|woff2|webmanifest)$/.test(url.pathname)) {
    event.respondWith(fetch(request).then(response => save(request, response)).catch(async () => (await caches.match(request, {ignoreSearch: true})) || (request.mode === 'navigate' && await caches.match('./')) || Response.error()));
  }
});
