/* Modo sin conexión para la versión web (iPhone y navegador). En el APK no se usa. */
const CACHE = 'miturno-v53';
const FILES = ['./', './index.html', './style.css', './ios.css', './nuevo.css', './data.js', './i18n.js', './convenio.js', './core.js', './ui.js', './ui2.js', './importer.js', './eulen.js', './pdfout.js', './lib/pdf-lib.min.js',
  './lib/pdfjs/pdf.min.js', './lib/pdfjs/pdf.worker.min.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).pathname.endsWith('/festivos.json')) {   // festivos: siempre la versión más nueva si hay conexión
    e.respondWith(fetch(e.request).then(resp => { const cp = resp.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return resp; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(resp => {
    if (resp.ok && new URL(e.request.url).origin === location.origin) { const cp = resp.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return resp;
  })));
});
