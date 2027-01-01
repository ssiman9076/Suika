/**
 * 중계로 오가는 내용을 잠근다. 공개 중계 서버는 누구나 엿들을 수 있으므로, 방 코드를 아는 사람만 읽고 쓸 수 있게 한다.
 * 방 코드에서 열쇠와 주소를 함께 만들고(일부러 여러 번 돌려 마구 맞혀 보기 어렵게), 주소에는 방 코드를 쓰지 않는다
 */
const SEAL_TURNS = 6000;
const sealCache = new Map();
function roomSeal(code) {
  if (sealCache.has(code)) return sealCache.get(code);
  const N = window.nacl,
    utf = new TextEncoder(),
    txt = new TextDecoder();
  let h = N.hash(utf.encode('후르츠팡팡|방|' + code));
  for (let i = 0; i < SEAL_TURNS; i++) h = N.hash(h);
  const key = h.slice(0, 32),
    S = {
      room: [...h.slice(32, 48)].map((x) => x.toString(16).padStart(2, '0')).join(''),
      lock(o) {
        const n = N.randomBytes(24),
          b = N.secretbox(utf.encode(JSON.stringify(o)), n, key),
          r = new Uint8Array(24 + b.length);
        r.set(n);
        r.set(b, 24);
        return r;
      },
      /** 열쇠가 다르거나 누가 고친 내용이면 null */
      open(b) {
        try {
          const u = new Uint8Array(b),
            p = u.length > 40 && N.secretbox.open(u.slice(24), u.slice(0, 24), key);
          return p ? JSON.parse(txt.decode(p)) : null;
        } catch {
          return null;
        }
      },
    };
  if (sealCache.size > 4) sealCache.clear();
  sealCache.set(code, S);
  return S;
}
