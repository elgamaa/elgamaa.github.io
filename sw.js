/* بيفتح أحدث نسخة من النت، ولو مفيش نت يفتح آخر نسخة محفوظة. الحسابات نفسها عمرها ما بتتحفظ هنا. */
var C = 'app-1';
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(C).then(function (c) { return c.addAll(['./', 'app.css', 'config.js', 'manifest.js', 'app.js', 'icon-192.png']); })); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(function (r) { if (r.ok) { var x = r.clone(); caches.open(C).then(function (c) { c.put(e.request, x); }); } return r; }, function () { return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || caches.match('./'); }); }));
});
