/* STORDY — 간단한 오프라인 대비 서비스 워커
   · 같은 출처(이 사이트)의 /initial/ 아래 요청만 다룬다.
   · GoatCounter(gc.zgo.at) 등 외부 요청은 절대 가로채지 않는다.
   · HTML·스크립트·스타일·이미지 모두 네트워크 우선(network-first):
     온라인이면 항상 최신 GitHub Pages 파일을 쓰고, 받은 성공 응답만 조용히 캐시에 남긴다.
     오프라인일 때만 캐시로 응답한다. */
var CACHE = 'stordy-initial-v1';
var SCOPE = new URL(self.registration.scope).pathname; // '/initial/'
var PRECACHE = [SCOPE, SCOPE + 'manifest.webmanifest', SCOPE + 'icons/icon-192.png', SCOPE + 'icons/icon-512.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(PRECACHE.map(function (url) {
        return cache.add(new Request(url, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE && k.indexOf('stordy-initial-') === 0) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  // 외부 요청(GoatCounter, 스마트스토어 링크, 영상 등)은 손대지 않는다
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(SCOPE) !== 0) return;
  // 동영상 부분 요청(range)은 그대로 통과
  if (req.headers.has('range')) return;

  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.status === 200 && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') {
          return caches.match(SCOPE).then(function (page) {
            return page || caches.match(SCOPE + 'index.html');
          });
        }
        return Response.error();
      });
    })
  );
});
