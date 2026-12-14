/**
 * Service worker: precachea todo el build (HTML, JS, CSS, fuentes, íconos) para jugar 100 %
 * offline. Estrategia cache-first: la app no hace pedidos de red durante el juego.
 *
 * La lista de archivos la inyecta el build (plugin `precacheManifest` en vite.config.ts) en
 * lugar del marcador; con eso cambia también la versión y se reemplaza la caché vieja.
 */
const MANIFEST = '__PRECACHE_MANIFEST__';

interface PrecacheManifest {
  readonly version: string;
  readonly files: readonly string[];
}

// En un service worker `self` es el ServiceWorkerGlobalScope; la lib DOM lo tipa como Window.
const sw = self as unknown as ServiceWorkerGlobalScope;
const manifest = JSON.parse(MANIFEST) as PrecacheManifest; // generado por el build
const CACHE = `solitario-${manifest.version}`;
/** Rutas relativas al scope del service worker (el build usa `base: './'`). */
const scoped = (path: string): string => new URL(path, sw.registration.scope).href;

sw.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(['./', ...manifest.files].map(scoped)))
      .then(() => sw.skipWaiting()),
  );
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('solitario-') && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => sw.clients.claim()),
  );
});

sw.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== sw.location.origin) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // Navegación (abrir la app, también con ?query): siempre el index precacheado.
      if (request.mode === 'navigate') {
        const page = await cache.match(request, { ignoreSearch: true });
        if (page) return page;
        const index = await cache.match(scoped('./'));
        if (index) return index;
      }
      const cached = await cache.match(request);
      return cached ?? fetch(request);
    })(),
  );
});
