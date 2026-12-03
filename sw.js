const CACHE = 'library-v14'; // <-- ВАЖНО: Изменили на v13!
const ASSETS = [
  './', './index.html', './style.css', './app.js', './manifest.json'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.url.includes('openlibrary.org') || e.request.url.includes('corsproxy.io') || e.request.url.includes('unpkg.com')) return;
  e.respondWith(caches.match(e.request).then(cached => cached || fetch(e.request)));
});
