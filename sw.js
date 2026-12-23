/* بيفتح من الموبايل على طول، ويجيب الجديد في الخلفية للمرة الجاية. الحسابات نفسها عمرها ما بتتحفظ هنا. */
var C = 'app-2', FILES = ['./', 'app.css', 'config.js', 'manifest.js', 'app.js', 'icon-192.png'];
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(C).then(function (c) { return Promise.all(FILES.map(function (f) { return fetch(f, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return c.put(f, r); }); })); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== C; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  var page = e.request.mode === 'navigate', key = page ? './' : e.request;
  var fresh = fetch(page ? './' : e.request, { cache: 'no-cache' }).then(function (r) { if (r.ok) { var x = r.clone(); return caches.open(C).then(function (c) { return c.put(key, x); }).then(function () { return r; }); } return r; });
  e.waitUntil(fresh.catch(function () {}));
  e.respondWith(caches.open(C).then(function (c) { return c.match(key, { ignoreSearch: true }); }).then(function (r) { return r || fresh; }));
});
