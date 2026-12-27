/* بيفتح من الموبايل على طول، وبيسأل على الجديد في الخلفية. لو لقى، الأبلكيشن يظهر «فيه تحديث جديد». الحسابات نفسها عمرها ما بتتحفظ هنا. */
var C = 'app-3', FILES = ['./', 'app.css', 'config.js', 'manifest.js', 'app.js', 'icon-192.png'], busy = null;
/* الملفات كلها بتتحدّث مع بعض أو لأ، و«stamp» هو وقت آخر تغيير */
function refresh() {
  if (busy) return busy;
  busy = caches.open(C).then(function (c) {
    return Promise.all(FILES.map(function (f) {
      return Promise.all([fetch(f, { cache: 'no-cache' }), c.match(f)]).then(function (x) {
        if (!x[0].ok) throw 0;
        return Promise.all([x[0].clone().text(), x[1] ? x[1].text() : null]).then(function (t) { return { f: f, res: x[0], changed: t[1] !== null && t[0] !== t[1], isNew: t[1] === null }; });
      });
    })).then(function (all) {
      var put = all.filter(function (x) { return x.changed || x.isNew; });
      return Promise.all(put.map(function (x) { return x.res.blob().then(function (b) { /* no-store: عشان المتصفح ما يرجّعش القديم من ذاكرته بعد «حدّث» */ return c.put(x.f, new Response(b, { headers: { 'Content-Type': x.res.headers.get('Content-Type') || '', 'Cache-Control': 'no-store' } })); }); })).then(function () { if (all.some(function (x) { return x.changed; })) return c.put('stamp', new Response(String(Date.now()))); });
    });
  });
  var done = function () { busy = null; };
  busy.then(done, done);
  return busy;
}
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(refresh()); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== C; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('message', function (e) {
  if (e.data !== 'check' || !e.source) return;
  e.waitUntil(refresh().catch(function () {}).then(function () { return caches.open(C); }).then(function (c) { return c.match('stamp'); }).then(function (r) { return r ? r.text() : '0'; }).then(function (t) { e.source.postMessage({ stamp: Number(t) }); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  var page = e.request.mode === 'navigate';
  /* بعد ما الصفحة تخلص تحميل، عشان ما تفتحش نص قديم ونص جديد */
  if (page) e.waitUntil(new Promise(function (ok) { setTimeout(ok, 5000); }).then(refresh).catch(function () {}));
  e.respondWith(caches.open(C).then(function (c) { return c.match(page ? './' : e.request, { ignoreSearch: true }); }).then(function (r) { return r || fetch(e.request); }));
});
