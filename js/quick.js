/**
 * 빠른 대전: 지금 상대를 찾는 사람끼리 바로 이어 준다. 우리 서버의 실시간 통로 하나를 만남의 광장으로 쓰고, 데이터베이스에는 아무것도 남지 않는다.
 * 모르는 사이이므로
 *   - 닉네임 대신 그때그때 지은 별명만 보인다(닉네임, 게임 ID, 친구 신청이 나오지 않는다)
 *   - 기기끼리 바로 잇지 않고 중계로만 잇는다. 서로의 인터넷 주소를 알 수 없다
 *   - 글을 보내는 기능은 없고 도발 그림만 있다
 * 짝 정하기: 찾는 사람은 1.2초마다 자기 번호와 열쇠를 알린다. 번호가 앞선 쪽이 방을 만들고, 상대의 열쇠로 잠근 방 코드를 보낸다
 */
const QUICK_WAIT = 20; // 이만큼(초) 못 찾으면 컴퓨터와 겨루기를 권한다
const quickOn = () => !!(window.OWN_RELAY || window.FP_SUPABASE)?.url && typeof OwnRelay === 'function';
const QUICK = (() => {
  const b64 = (u) => btoa(String.fromCharCode(...u)),
    un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
    word = (a) => a[(Math.random() * a.length) | 0];
  let Q = null;
  const say = (o) => Q?.ch?.connected && Q.ch.publish('q', new TextEncoder().encode(JSON.stringify({ v: NETV, from: Q.id, ...o })));
  /** 다시 찾는다. skip: 방금 어긋난 상대는 잠깐 고르지 않는다 */
  function seek(skip) {
    if (!Q) return;
    if (skip) Q.skip.set(skip, Date.now() + 9000);
    if (match.host || match.to || peerLink.peer) (Q.moving = true), leaveRoom(), (Q.moving = false);
    Object.assign(Q, { st: 'seek', with: null, until: 0, go: 0 });
    match.quick = Q.name;
    showScreen('wait');
    drawSeek();
  }
  function hear(t, bytes) {
    if (!Q || bytes.length > 2000) return;
    let m;
    try {
      m = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return;
    }
    const from = m?.from;
    if (typeof from !== 'string' || !/^[a-z0-9]{20}$/.test(from) || from === Q.id || m.v !== NETV) return;
    if (m.to && m.to !== Q.id) return;
    if (m.k === 'seek' && Q.st === 'seek' && !document.hidden && Q.id < from && !(Q.skip.get(from) > Date.now()) && typeof m.pk === 'string') {
      // 내가 방을 만든다
      Object.assign(Q, { st: 'host', with: from, pk: m.pk, until: Date.now() + 12000 });
      match.gm = ruleKey === 'classic' ? 'suika' : 'pang';
      hostRoom();
      match.picked = true;
      drawSeek();
    } else if (m.k === 'room') {
      if (Q.st !== 'seek') return void (Q.with !== from && say({ k: 'busy', to: from }));
      try {
        const u = nacl.box.open(un64(m.c), un64(m.n), un64(m.pk), Q.keys.secretKey),
          code = u && new TextDecoder().decode(u);
        if (!/^[A-Z0-9]{6}$/.test(code || '')) return;
        Object.assign(Q, { st: 'join', with: from, until: Date.now() + 12000 });
        enter(code);
        drawSeek();
      } catch {}
    } else if (m.k === 'busy' && Q.st === 'host' && Q.with === from && !match.guests.length) seek(from);
  }
  function tick() {
    if (!Q) return;
    const now = Date.now(),
      peer = match.host ? match.guests[0] : match.in && match.to;
    if (Q.st === 'seek') {
      if (!document.hidden && now - Q.said > 1200) (Q.said = now), say({ k: 'seek', pk: b64(Q.keys.publicKey) });
    } else if (view === 'wait' && !peer) {
      if (now > Q.until) return seek(Q.with);
      if (Q.st === 'host' && peerLink.code && now - Q.said > 700) {
        Q.said = now;
        const n = nacl.randomBytes(24);
        say({ k: 'room', to: Q.with, pk: b64(Q.keys.publicKey), n: b64(n), c: b64(nacl.box(new TextEncoder().encode(peerLink.code), n, un64(Q.pk), Q.keys.secretKey)) });
      }
    } else if (view === 'wait' && peer && !playKind()) {
      // 만났다: 친구 쪽은 저절로 준비하고, 방장은 잠깐 얼굴을 보여 준 뒤 시작한다
      if (!match.host && !peerLink.mine.rdy) sendState({ rdy: true, ch: myChar });
      if (match.host && findPeer(peer)?.presence.rdy) {
        Q.go ||= now + 2200;
        if (now > Q.go) (Q.go = 0), hostStart();
      }
    }
    // 경기가 시작되면 광장에서는 나간다
    if (playKind() && Q.ch) Q.ch.end(), (Q.ch = null), (Q.st = 'play');
    drawSeek();
  }
  return {
    get on() {
      return !!Q;
    },
    get state() {
      return Q && { st: Q.st, with: Q.with, since: Q.since, name: Q.name };
    },
    start() {
      this.stop();
      const own = window.OWN_RELAY || window.FP_SUPABASE;
      Q = {
        id: Array.from(nacl.randomBytes(20), (b) => 'abcdefghijklmnopqrstuvwxyz012345'[b & 31]).join(''),
        keys: nacl.box.keyPair(),
        name: word(['달콤한', '상큼한', '신나는', '졸린', '빠른', '용감한', '느긋한', '엉뚱한']) + ' ' + word(['자두', '귤', '감', '복숭아', '멜론', '딸기', '앵두', '참외']),
        since: Date.now(), said: 0, skip: new Map(), st: 'seek', with: null, until: 0, go: 0,
      };
      Q.ch = new OwnRelay(own, 'lobby-1');
      Q.ch.on('message', hear).subscribe('q');
      Q.h = setInterval(tick, 200);
      seek();
    },
    /** 그만두거나 경기가 끝나 나갈 때. 별명도 지운다 */
    stop() {
      if (!Q) return;
      const q = Q;
      Q = null;
      clearInterval(q.h);
      q.ch?.end();
      match.quick = '';
      document.body.classList.remove('quick');
    },
    /** leaveRoom이 부른다: 상대를 바꾸느라 잠깐 나가는 것인지 */
    get moving() {
      return !!Q?.moving;
    },
  };
})();
/** 찾는 화면: 대기실을 가리고 이것만 보여 준다 */
function drawSeek() {
  const q = QUICK.state,
    on = !!q && view === 'wait';
  document.body.classList.toggle('quick', on);
  $('qkBox').hidden = !on;
  if (!on) return;
  const id = match.host ? match.guests[0] : match.in && match.to,
    p = id && findPeer(id),
    sec = Math.floor((Date.now() - q.since) / 1000),
    late = !p && sec >= QUICK_WAIT;
  setText('qkN0', match.quick);
  setText('qkN1', p ? nickOf(p) : '???');
  setText('qkT', p ? '상대를 찾았어요!' : late ? '지금은 기다리는 사람이 없어요' : '상대를 찾고 있어요');
  setText('qkS', p ? '곧 시작해요' : late ? '계속 찾는 중이에요. 그동안 컴퓨터와 겨뤄도 좋아요' : q.st === 'seek' ? `${sec}초째 찾는 중` : '상대와 연결하고 있어요');
  $('qkMore').hidden = !late;
  const box = $('qkBox'),
    c0 = myChar + '',
    c1 = p ? 'p' + charOf(p.presence) : 's' + (Math.floor(Date.now() / 220) % CHARS.length);
  if (box.dataset.a !== c0) (box.dataset.a = c0), drawChar($('qkA'), myChar, 1);
  if (box.dataset.b !== c1) {
    if (c1[0] === 'p' && box.dataset.b?.[0] !== 'p') sfx('round'), bounceElement($('qkB')), buzz([20, 40, 20]);
    box.dataset.b = c1;
    drawChar($('qkB'), +c1.slice(1), p ? 1 : 0);
  }
  $('qkB').classList.toggle('dim', !p);
}
const startQuick = () =>
  withTutorial(() => {
    if (!libsIn) {
      $('lState').textContent = '연결을 준비하고 있어요. 잠깐만 기다려 주세요';
      return whenLibs(() => view === 'lobby' && startQuick());
    }
    quickOn() && typeof nacl !== 'undefined' ? QUICK.start() : ($('lState').textContent = '지금은 빠른 대전을 쓸 수 없어요. 방을 만들어 친구를 불러 주세요');
  });
$('qk').onclick = startQuick;
$('qkX').onclick = () => leaveRoom();
$('qkAi').onclick = () => {
  leaveRoom();
  openLevels();
};
