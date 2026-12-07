/* 늘사랑 - 모바일 성경학습: 설치형 웹앱용 서비스 워커
   항상 새 파일을 먼저 받아 오고(네트워크 우선), 연결이 없을 때만 저장해 둔 파일을 씁니다. */
var CACHE = 'qbs-shell-v2', SHARE = 'qbs-share';
var CORE = ['./', 'index.html', 'manifest.webmanifest', 'img/logo.png', 'img/icon-192.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).catch(function () {}).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE && k !== SHARE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  /* 다른 앱(카카오톡 등)의 공유 메뉴에서 보낸 파일을 받아 잠시 보관한 뒤 앱 화면으로 넘긴다 */
  if (req.method === 'POST' && /\/share-target$/.test(new URL(req.url).pathname)) {
    e.respondWith(req.formData().then(function (fd) {
      var files = fd.getAll('files').filter(function (f) { return f && typeof f !== 'string'; });
      return caches.delete(SHARE).then(function () { return caches.open(SHARE); }).then(function (c) {
        return Promise.all(files.map(function (f, i) {
          return c.put('shared/' + i, new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Name': encodeURIComponent(f.name || ('file' + i)) } }));
        }));
      });
    }).catch(function () {}).then(function () { return Response.redirect('./?shared=' + Date.now(), 303); }));
    return;
  }
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(function (hit) { return hit || (req.mode === 'navigate' ? caches.match('./') : Response.error()); });
  }));
});
