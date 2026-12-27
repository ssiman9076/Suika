/* 오프라인에서도 열리게 하는 서비스 워커.
 * 내 파일은 인터넷이 되면 항상 새로 받고(network first), 안 되면 저장본을 쓴다.
 * CDN 파일은 주소에 버전이 있어서 저장본을 먼저 쓴다(cache first). */
const VERSION = 'suika-v24';
const APP = [
  './',
  'index.html',
  'css/style.css',
  'js/core.js',
  'js/fruits.js',
  'js/audio.js',
  'js/board.js',
  'js/rules.js',
  'js/coop-rules.js',
  'js/omok-rules.js',
  'js/render.js',
  'js/scene.js',
  'js/online.js',
  'js/records.js',
  'js/battle.js',
  'js/party.js',
  'js/boardfx.js',
  'js/omok.js',
  'js/coop.js',
  'js/lab.js',
  'js/modes.js',
  'js/extra.js',
  'js/account.js',
  'js/profile.js',
  'js/play.js',
  'js/game.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/apple-touch-icon.png',
  'vendor/matter.min.js',
  'vendor/peerjs.min.js',
  'vendor/mqtt.min.js',
  'audio/drop.mp3',
  'audio/pop.mp3',
  'audio/sparkle.mp3',
  'audio/thud.mp3',
  'audio/seed.mp3',
  'audio/item.mp3',
  'audio/use.mp3',
  'audio/attack.mp3',
  'audio/fever.mp3',
  'audio/bomb.mp3',
  'audio/click.mp3',
  'audio/tick.mp3',
  'audio/go.mp3',
  'audio/beat.mp3',
  'audio/special.mp3',
  'audio/shield.mp3',
  'audio/counter.mp3',
  'audio/hit.mp3',
  'audio/win.mp3',
  'audio/lose.mp3',
  'audio/draw.mp3',
  'audio/record.mp3',
  'audio/turn.mp3',
  'audio/round.mp3',
  'audio/mallet.mp3',
  'audio/bell.mp3',
  'audio/theme0.mp3',
  'audio/theme1.mp3',
  'audio/theme2.mp3',
  'audio/theme3.mp3',
  'audio/theme4.mp3',
  'audio/theme5.mp3',
  'audio/theme6.mp3',
  'audio/theme7.mp3',
];
const CDN = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(APP.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request,
    url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    e.respondWith(
      // no-cache: 브라우저가 10분쯤 들고 있는 예전 파일 대신, 바뀌었는지 서버에 꼭 물어본다
      fetch(req.url, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true })),
    );
  } else if (CDN.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok || res.type === 'opaque') {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
