/* 휴대폰에 받아 두고 바로 여는 서비스 워커.
 * 화면(index.html)은 늘 새것을 먼저 물어보고, 2초 안에 답이 없거나 서버가 오류로 답하면 받아 둔 것을 연다.
 * 코드 파일은 주소에 내용 꼬리표(?h=)가 있어서 받아 둔 것을 바로 쓴다. 꼬리표는 tools/stamp.mjs가 붙인다.
 * 한 저장 칸에는 언제나 같은 버전의 파일만 온전히 들어간다. 하나라도 못 받거나 내용이 다르면 그 칸은 버린다. */
const VERSION = 'suika-v33';
const STAMP = '8a398f1de8';
const CACHE = VERSION + '.' + STAMP;
const CODE = [
  'css/style.css?h=2d88212041',
  'js/diag.js?h=dc3ca6f08c',
  'js/store.js?h=137801a741',
  'vendor/matter.min.js?h=bdf68e297d',
  'vendor/peerjs.min.js?h=ad5d8870d1',
  'vendor/mqtt.min.js?h=b088a7f904',
  'vendor/nacl.min.js?h=3ec535c004',
  'vendor/qrcode.js?h=79ec86f828',
  'js/core.js?h=3344a0f9d5',
  'js/surface.js?h=628967164f',
  'js/fruits.js?h=84da71414a',
  'js/audio.js?h=977b50730b',
  'js/board.js?h=49477fcc60',
  'js/rules.js?h=3af7a00eaf',
  'js/coop-rules.js?h=5fd8609bed',
  'js/fest-rules.js?h=d303a38026',
  'js/omok-rules.js?h=52d3e1a913',
  'js/mind.js?h=255127aa8a',
  'js/render.js?h=ddfccc9a32',
  'js/scene.js?h=d4e57214b1',
  'js/bond-rules.js?h=e96e2edbb4',
  'js/outcome.js?h=2b937596e0',
  'js/records.js?h=187fd17479',
  'js/people.js?h=41c24b5a36',
  'js/session.js?h=9ff02ee5c5',
  'js/seal.js?h=7c14aeabe1',
  'js/relay.js?h=6f0940cbf4',
  'js/online.js?h=d6f0c39d66',
  'js/quick.js?h=d6d0adae32',
  'js/net.js?h=31d26feb42',
  'js/battle.js?h=657f585efb',
  'js/show.js?h=5e77b19bce',
  'js/party.js?h=6213cfb338',
  'js/boardfx.js?h=796f9ee293',
  'js/omok.js?h=ac97fd0be8',
  'js/omok-view.js?h=053cab772b',
  'js/rescue.js?h=f659669672',
  'js/bond.js?h=5dd94e5ef5',
  'js/dex.js?h=52bbe9f2cd',
  'js/coop.js?h=6c8a513999',
  'js/replay.js?h=d2a3e5f9ad',
  'js/lab.js?h=1af38117ee',
  'js/modes.js?h=f22bcc8569',
  'js/extra.js?h=b211c88010',
  'js/config.js?h=f743535ec2',
  'js/account.js?h=a210164f3e',
  'js/cloud.js?h=c0e71cc7fe',
  'js/profile.js?h=c8fee66411',
  'js/social.js?h=c8a475770c',
  'js/dare.js?h=49f10981ec',
  'js/fest.js?h=ca8f31c871',
  'js/league.js?h=b196719ae7',
  'js/keep.js?h=9ba10e33ec',
  'js/grow.js?h=688aa1771c',
  'js/play.js?h=81912fb12a',
  'js/settings.js?h=e81d071c6f',
  'js/tutor.js?h=e241a3aeaf',
  'js/metrics.js?h=a0452145f8',
  'js/game.js?h=4b9c39d864',
];
const FILES = [
  'index.html',
  'privacy.html?h=2248967e06',
  'about.html?h=53afd1149e',
  'manifest.webmanifest?h=43b2b00e5c',
  'icons/icon-192.png?h=16c01e25be',
  'icons/apple-touch-icon.png?h=c24c0ea545',
  'vendor/supabase.min.js?h=4ec3b7e87b',
  'audio/drop.mp3?h=f64b72415e',
  'audio/pop.mp3?h=49ef166b23',
  'audio/sparkle.mp3?h=37a6fa9a79',
  'audio/thud.mp3?h=1c833cefb9',
  'audio/seed.mp3?h=1ed0bff6de',
  'audio/item.mp3?h=94c645c30a',
  'audio/use.mp3?h=8c4b76fe89',
  'audio/attack.mp3?h=99e2f46b6b',
  'audio/fever.mp3?h=b9e0e37404',
  'audio/bomb.mp3?h=a53525b1ea',
  'audio/click.mp3?h=911d3a3ddf',
  'audio/tick.mp3?h=16d976537c',
  'audio/go.mp3?h=d245112b52',
  'audio/beat.mp3?h=19377db291',
  'audio/special.mp3?h=168f0748c0',
  'audio/shield.mp3?h=57b6846d1c',
  'audio/counter.mp3?h=ee79a165c9',
  'audio/hit.mp3?h=868c0d2774',
  'audio/win.mp3?h=0ee482398d',
  'audio/lose.mp3?h=0c00fe6d6a',
  'audio/draw.mp3?h=2b008e3b4a',
  'audio/record.mp3?h=e7af167481',
  'audio/turn.mp3?h=0085521d76',
  'audio/round.mp3?h=9fc38d610e',
  'audio/mallet.mp3?h=bb84f24876',
  'audio/bell.mp3?h=0eac725a50',
  'audio/stone.mp3?h=6fa45b340b',
  'audio/big.mp3?h=77a046bdee',
  'audio/deliver.mp3?h=1707802bd0',
  'audio/combo.mp3?h=8be077e9cd',
  'audio/warn.mp3?h=2dcf0e7af7',
  'audio/coop.mp3?h=ef3565d5f8',
  'audio/dna.mp3?h=3b98d70409',
  'audio/clap.mp3?h=b7b1c04678',
  'audio/theme0.mp3?h=9a4d09f7cb',
  'audio/theme1.mp3?h=42789c3450',
  'audio/theme2.mp3?h=eee7f3938e',
  'audio/theme3.mp3?h=ee8ff2ddff',
  'audio/theme4.mp3?h=a93024c926',
  'audio/theme5.mp3?h=c45909e841',
  'audio/theme6.mp3?h=7aaaedba75',
  'audio/theme7.mp3?h=d83ecf11c8',
];
const CDN = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

/** 받은 내용이 꼬리표와 같은지. 배포하는 순간에는 옛 파일이 섞여 올 수 있다 */
async function right(url, res) {
  const h = /[?&]h=([0-9a-f]+)/.exec(url)?.[1];
  if (!h) return !/index\.html$/.test(url) || (await res.text()).includes(`content="${STAMP}"`);
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', await res.arrayBuffer()));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('').startsWith(h);
}
async function fill() {
  const c = await caches.open(CACHE);
  await Promise.all(
    [...CODE, ...FILES].map(async (u) => {
      const had = u.includes('?h=') && (await caches.match(u)); // 안 바뀐 파일은 다시 받지 않는다
      if (had) return c.put(u, had);
      const res = await fetch(new Request(u, { cache: 'reload' }));
      if (!res.ok || !(await right(u, res.clone()))) throw new Error(`${u} ${res.status}`);
      await c.put(u, res);
    }),
  );
}
self.addEventListener('install', (e) => {
  e.waitUntil(
    fill()
      .catch((err) => caches.delete(CACHE).then(() => Promise.reject(err)))
      .then(() => caches.keys())
      // v24까지의 화면은 '바꿔도 돼요' 신호를 보낼 줄 모르므로 바로 바꾼다. 그 화면은 첫 화면에 있을 때만 새로고침한다
      .then((ks) => (ks.some((k) => +(k.match(/^suika-v(\d+)/)?.[1] ?? 99) < 25) ? self.skipWaiting() : undefined)),
  );
});
// 경기 중에는 새 버전이 기다린다. 화면이 첫 화면으로 돌아와 신호를 보내면 그때 바꾼다
self.addEventListener('message', (e) => {
  if (e.data === 'apply') self.skipWaiting();
  if (e.data === 'version') (e.ports[0] || e.source)?.postMessage({ build: VERSION, stamp: STAMP });
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => /^suika-/.test(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const own = () => caches.open(CACHE);
/** 화면: 새것 먼저. 늦거나 오류면 받아 둔 것 */
async function page(req, url) {
  const key = url.pathname.match(/(privacy|about)\.html$/)?.[0] || 'index.html',
    net = fetch(req.url, { cache: 'no-cache' }).then((res) => (res.ok ? res : Promise.reject(res))),
    late = new Promise((_, no) => setTimeout(no, 2000));
  try {
    return await Promise.race([net, late]);
  } catch {
    return (await (await own()).match(key)) || net.catch((r) => (r instanceof Response ? r : Response.error()));
  }
}
/** 나머지: 받아 둔 것 먼저. 없으면 받아서 넣어 둔다 */
async function file(e, req) {
  const c = await own(),
    // 소리와 그림은 꼬리표 없이 부른다. 꼬리표가 있는 코드는 내용까지 똑같은 것만 쓴다
    hit = (await c.match(req, { ignoreSearch: !/[?&]h=/.test(req.url) })) || (await caches.match(req));
  if (hit) return hit;
  const res = await fetch(req.url, { cache: 'no-cache' });
  if (res.ok && res.status === 200) {
    const copy = res.clone();
    e.waitUntil(right(req.url, res.clone()).then((ok) => ok && c.put(req, copy)).catch(() => {}));
  }
  return res;
}
self.addEventListener('fetch', (e) => {
  const req = e.request,
    url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) e.respondWith(req.mode === 'navigate' ? page(req, url) : file(e, req));
  else if (CDN.includes(url.hostname))
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok || res.type === 'opaque') {
              const copy = res.clone();
              own().then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          }),
      ),
    );
});
