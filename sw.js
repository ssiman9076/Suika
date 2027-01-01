/* 오프라인에서도 열리게 하는 서비스 워커.
 * 내 파일은 인터넷이 되면 항상 새로 받고(network first), 안 되면 저장본을 쓴다.
 * CDN 파일은 주소에 버전이 있어서 저장본을 먼저 쓴다(cache first). */
const VERSION = 'suika-v26';
const APP = [
  './',
  'index.html',
  'css/style.css',
  'privacy.html',
  'js/diag.js',
  'js/core.js',
  'js/fruits.js',
  'js/audio.js',
  'js/board.js',
  'js/rules.js',
  'js/coop-rules.js',
  'js/omok-rules.js',
  'js/render.js',
  'js/scene.js',
  'js/session.js',
  'js/seal.js',
  'js/online.js',
  'js/net.js',
  'js/records.js',
  'js/battle.js',
  'js/party.js',
  'js/boardfx.js',
  'js/omok.js',
  'js/coop.js',
  'js/lab.js',
  'js/modes.js',
  'js/extra.js',
  'js/config.js',
  'js/account.js',
  'js/cloud.js',
  'js/profile.js',
  'js/grow.js',
  'js/play.js',
  'js/settings.js',
  'js/game.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/apple-touch-icon.png',
  'vendor/matter.min.js',
  'vendor/peerjs.min.js',
  'vendor/mqtt.min.js',
  'vendor/nacl.min.js',
  'vendor/qrcode.js',
  'vendor/supabase.min.js',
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
  'audio/stone.mp3',
  'audio/big.mp3',
  'audio/deliver.mp3',
  'audio/combo.mp3',
  'audio/warn.mp3',
  'audio/coop.mp3',
  'audio/dna.mp3',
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
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(APP.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => caches.keys())
      // v24까지의 화면은 '바꿔도 돼요' 신호를 보낼 줄 모르므로 예전처럼 바로 바꾼다. 그 화면은 첫 화면에 있을 때만 새로고침한다
      .then((ks) => (ks.some((k) => +(k.match(/^suika-v(\d+)$/)?.[1] ?? 99) < 25) ? self.skipWaiting() : undefined)),
  );
});
// 경기 중에는 새 버전이 기다린다. 화면이 첫 화면으로 돌아와 신호를 보내면 그때 바꾼다
self.addEventListener('message', (e) => {
  if (e.data === 'apply') self.skipWaiting();
  if (e.data === 'version') e.source?.postMessage({ build: VERSION });
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => /^suika-/.test(k) && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request,
    url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    // no-cache: 브라우저가 10분쯤 들고 있는 예전 파일 대신, 바뀌었는지 서버에 꼭 물어본다
    const net = fetch(req.url, { cache: 'no-cache' }).then((res) => {
      if (res.ok && res.status === 200 && !url.searchParams.has('code')) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    });
    const saved = () => caches.match(req, { ignoreSearch: true });
    // 인터넷이 붙어 있는 척하면서 멈춘 경우: 6초를 넘기면 저장본으로 연다
    const late = new Promise((ok) => setTimeout(() => saved().then((hit) => hit && ok(hit)), 6000));
    e.respondWith(Promise.race([net, late]).catch(() => saved().then((hit) => hit || Response.error())));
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
