/**
 * 온라인 대전: PeerJS로 기기끼리 직접 연결하고, 안 되면 공개 MQTT 중계로 바꾼다.
 * 두 사람은 각자 자기 판을 계산하고, 점수와 판 모양, 공격만 주고받는다
 */
/* ---------- 온라인 ---------- */
// 직접 연결이 5초 안에 안 되면 공개 MQTT 중계 서버로 같은 상태를 주고받는다.
// 방장이 'subak-코드' 이름으로 기다리고, 친구가 그 이름으로 WebRTC 연결을 맺는다. 각자 자기 상태만 보낸다.
let roomPeers = [];
const match = {
  host: false,
  guest: null,
  to: null,
  round: 0,
  base: 0,
  in: false,
  gone: 0,
};
const peerLink = {
  peer: null,
  mine: {},
  P: new Map(),
  conns: new Set(),
  code: '',
  tries: 0,
  fire() {
    onPeers([...this.P.values()]);
  },
  seq: 0,
  lastQ: new Map(), // 상대별로 마지막으로 받은 상태 번호(늦게 온 옛 상태는 버린다)
  presence(p) {
    for (const k in p) p[k] === null ? delete this.mine[k] : (this.mine[k] = p[k]);
    this.mine.q = ++this.seq;
    if (this.id)
      this.P.set(this.id, {
        peer: this.id,
        sameTab: true,
        presence: this.mine,
      });
    for (const c of this.conns)
      if (c.open) {
        c.send(this.mine);
        c.sentAt = Date.now();
      }
    setTimeout(() => this.fire());
  },
  close() {
    const p = this.peer,
      m = this.mq,
      cs = [...this.conns];
    clearTimeout(this.tm);
    clearTimeout(this.rt);
    clearInterval(this.hb);
    clearTimeout(this.rd);
    this.redialing = false;
    this.lastQ.clear();
    for (const c of cs) c.bye?.();
    this.mq = null;
    this.id = '';
    this.peer = null;
    this.conns.clear();
    this.P.clear();
    this.mine = {};
    this.code = '';
    setTimeout(() => {
      p?.destroy();
      m?.end(true);
    }, 250);
    roomPeers = [];
  },
  wire(c, p) {
    c.on('open', () => {
      if (this.peer !== p) return c.close();
      // 같은 상대의 예전 연결(멈춘 연결이나 중계)은 새 연결로 바꾼다
      for (const o of [...this.conns])
        if (o.peer === c.peer) {
          this.conns.delete(o);
          if (!o.put)
            try {
              o.close();
            } catch {}
        }
      clearTimeout(this.tm);
      this.conns.add(c);
      c.lastIn = Date.now();
      c.send(this.mine);
      c.sentAt = Date.now();
    });
    c.on('data', (d) => {
      if (this.peer === p && this.conns.has(c)) {
        c.lastIn = Date.now();
        this.got(c.peer, d);
      }
    });
    const end = () => {
      if (this.peer === p) this.drop(c);
    };
    c.on('close', end);
    c.on('error', end);
  },
  got(id, d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return;
    const q = +d.q || 0;
    if (q && q <= (this.lastQ.get(id) || 0)) return; // 중복되거나 늦게 온 상태
    if (q) this.lastQ.set(id, q);
    const first = !this.P.has(id);
    this.P.set(id, {
      peer: id,
      sameTab: false,
      presence: d,
    });
    this.fire();
    if (first && !match.host && !match.to) joinRoom(id);
  },
  drop(c) {
    if (!this.conns.delete(c) || [...this.conns].some((o) => o.peer === c.peer)) return;
    this.P.delete(c.peer);
    this.lastQ.delete(c.peer); // 다시 연결되면 같은 번호의 상태가 다시 오므로 새로 센다
    this.fire();
    if (!match.host && match.to === c.peer) this.redial();
  },
  /** 친구 쪽: 방장과 연결이 끊기면 3초마다 다시 연결한다. 두 번 실패하면 중계도 같이 시도한다 */
  redial() {
    if (this.redialing || !this.peer || !match.to) return;
    this.redialing = true;
    let n = 0;
    const p = this.peer,
      again = () => {
        if (this.peer !== p || !match.to) return (this.redialing = false);
        if ([...this.conns].some((c) => c.peer === match.to)) return (this.redialing = false);
        if (p.disconnected && !p.destroyed) p.reconnect();
        else if (p.open) this.wire(p.connect(match.to, { reliable: true, serialization: 'json' }), p);
        if (++n >= 2) this.knock?.();
        this.rd = setTimeout(again, 3000);
      };
    this.rd = setTimeout(again, 400);
  },
  /** 상태: 'direct' 직접 연결, 'relay' 중계, 'lost' 끊김 */
  status(id) {
    const c = [...this.conns].find((c) => c.peer === id);
    return c ? (c.put ? 'relay' : 'direct') : 'lost';
  },
  // 중계: 방장은 방 주소를, 친구는 자기 주소를 구독한다
  relay(code, host, up) {
    if (typeof mqtt === 'undefined') return;
    const base = 'subak-suika/v1/' + code + '/',
      own = base + (host ? 'h' : this.id),
      me = this.id;
    const ms = (
        window.RELAY_URL
          ? [window.RELAY_URL]
          : ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt']
      ).map((u) =>
        mqtt.connect(u, {
          reconnectPeriod: 3000,
          connectTimeout: 8000,
        }),
      ),
      links = new Map();
    let seq = 0;
    // 두 서버에 같은 내용을 보내고, 번호가 낮은 것은 버린다
    this.up = () => ms.filter((x) => x.connected).length + '/' + ms.length;
    const m = (this.mq = {
      end(f) {
        ms.forEach((x) => x.end(f));
      },
      get connected() {
        return ms.some((x) => x.connected);
      },
      publish(t, o) {
        const p = JSON.stringify({
          id: me,
          n: ++seq,
          ...o,
        });
        for (const x of ms) if (x.connected) x.publish(t, p);
      },
    });
    const link = (id) => {
      const to = base + (host ? id : 'h'),
        c = {
          peer: id,
          open: true,
          last: Date.now(),
          dirty: true,
          send() {
            this.dirty = true;
          },
          bye() {
            m.publish(to, {
              bye: 1,
            });
          },
          put() {
            this.dirty = false;
            this.at = Date.now();
            m.publish(to, {
              d: peerLink.mine,
            });
          },
        };
      links.set(id, c);
      return c;
    };
    for (const x of ms) {
      x.on('connect', () => {
        if (this.mq !== m) return x.end(true);
        x.subscribe(own, () => {
          if (this.mq === m) up?.();
        });
      });
      x.on('error', () => {});
      x.on('message', (t, b) => {
        if (this.mq !== m || b.length > 6000) return;
        let o;
        try {
          o = JSON.parse(b.toString());
        } catch {
          return;
        }
        const id = o?.id;
        if (typeof id !== 'string' || id.length > 60 || (!host && id !== 'subak-' + code)) return;
        let c = links.get(id);
        if (c) {
          if (!(o.n > (c.n || 0))) return;
          c.n = o.n;
        }
        if (o.bye) {
          if (c) {
            links.delete(id);
            if (this.conns.has(c)) this.got(id, {});
            this.drop(c);
          }
          return;
        }
        if (!this.conns.has(c)) {
          if ([...this.conns].some((x) => x.peer === id) || links.size > 8) return;
          c = c || link(id);
          c.n = o.n;
          this.conns.add(c);
          clearTimeout(this.tm);
        }
        c.last = Date.now();
        this.got(id, o.d);
      });
    }
    // 내 중계 연결이 끊겨 있어도 시간 초과는 검사한다(그래야 내 쪽도 끊김을 안다)
    this.hb = setInterval(() => {
      if (this.mq !== m) return;
      for (const [id, c] of links) {
        const live = this.conns.has(c);
        if (live && Date.now() - c.last > 7000) {
          links.delete(id);
          this.drop(c);
          continue;
        }
        if (m.connected && ((live && c.dirty) || Date.now() - (c.at || 0) > 1500)) c.put();
      }
    }, 140);
    this.knock = () => {
      const h = 'subak-' + code;
      if (this.mq === m && ![...this.conns].some((c) => c.peer === h)) links.get(h) || link(h);
    };
  },
  open(id, ready, fail) {
    this.id = id || 'g' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    let was = false;
    const go = () => {
      if (!was && this.peer === p) {
        was = true;
        this.presence({});
        ready(p);
      }
    };
    if (typeof Peer === 'undefined')
      return fail('연결 도구를 불러오지 못했어요. 인터넷을 확인하고 새로고침해 주세요.');
    const p = (this.peer = new Peer(this.id, window.PEER_OPTIONS || {}));
    this.relay(id ? id.slice(6) : this.want, !!id, id ? go : null);
    p.on('open', go);
    p.on('connection', (c) => this.wire(c, p));
    p.on('disconnected', () =>
      setTimeout(() => {
        if (this.peer === p && !p.destroyed && p.disconnected) p.reconnect();
      }, 1500),
    );
    p.on('error', (e) => {
      if (this.peer === p) fail(e.type);
    });
  },
  host() {
    const code = Array.from(
      {
        length: 6,
      },
      () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[(Math.random() * 31) | 0],
    ).join('');
    this.open(
      'subak-' + code,
      () => {
        this.code = code;
        waitDraw();
      },
      (e) => {
        if (e === 'unavailable-id') {
          this.close();
          hostRoom();
        } else if (!this.code) failTo(e);
      },
    );
  },
  join(code) {
    this.tries = 0;
    this.want = code;
    this.rt = setTimeout(() => this.knock?.(), 5000);
    const dial = (p) => {
      if (this.peer !== p || match.to) return;
      if (++this.tries > 6)
        return failTo(
          '방을 찾지 못했어요. 코드가 맞는지, 방장이 페이지를 켜 뒀는지 확인해 주세요.',
        );
      if (this.tries > 1) waitDraw('방장을 찾고 있어요. 방장이 페이지를 열어 둬야 해요');
      this.wire(
        p.connect('subak-' + code, {
          reliable: true,
          serialization: 'json',
        }),
        p,
      );
      clearTimeout(this.tm);
      this.tm = setTimeout(() => dial(p), 12000);
    };
    this.open(null, dial, (e) => {
      if (match.to) return this.redial();
      if (e === 'peer-unavailable') {
        clearTimeout(this.tm);
        this.tm = setTimeout(() => dial(this.peer), 5000);
      } else if (e === 'browser-incompatible') this.knock?.();
    });
  },
};
// 화면이 다시 켜지거나 인터넷이 돌아오면 바로 다시 연결한다
const wake = () => {
  const p = peerLink.peer;
  if (!p || p.destroyed) return;
  if (p.disconnected) p.reconnect();
  if (!match.host && match.to && peerLink.status(match.to) === 'lost') peerLink.redial();
};
addEventListener('visibilitychange', () => !document.hidden && wake());
addEventListener('online', wake);
// 창을 닫으면 '나갔다'고 알린다. 잠깐 끊긴 것과 구별하기 위해서다
addEventListener('pagehide', () => {
  if (!peerLink.peer || !(match.host || match.to)) return;
  sendState(clean);
  for (const c of peerLink.conns) if (c.put) {
    c.put(); // 중계는 원래 0.14초마다 모아 보내므로, 닫히기 전에 바로 보낸다
    c.bye();
  }
});
// 직접 연결이 말없이 멈춘 것을 찾는다. 1초마다 상태를 다시 보내고, 7초 동안 아무것도 안 오면 끊긴 것으로 본다
setInterval(() => {
  const now = Date.now();
  for (const c of [...peerLink.conns]) {
    if (c.put) continue;
    if (now - (c.sentAt || 0) > 1000 && c.open) {
      c.send(peerLink.mine);
      c.sentAt = now;
    }
    if (now - (c.lastIn || now) > 7000) {
      try {
        c.close();
      } catch {}
      peerLink.drop(c);
    }
  }
  if (view === 'wait') graceCheck(now);
}, 1000);
setInterval(() => {
  if (view !== 'wait') return;
  const p = peerLink.peer,
    c = [...peerLink.conns][0];
  $('nst').textContent =
    '연결 상태: ' +
    (c
      ? c.put
        ? '중계로 연결됨'
        : '직접 연결됨'
      : '접속 ' + (p?.open ? '됨' : '안 됨') + ' · 중계 ' + (peerLink.up?.() || '0'));
}, 700);
const GRACE = 20000; // 말없이 끊긴 상대를 기다리는 시간
function graceCheck(now) {
  if (!match.gone || now - match.gone < GRACE) return;
  if (match.host) {
    match.guest = null;
    match.gone = 0;
    sendState({ guest: null });
    waitDraw();
  } else {
    leaveRoom();
    $('lState').textContent = '방장과 연결이 끊겼어요. 방 코드로 다시 들어가 보세요.';
  }
}
const failTo = (e) => {
  leaveRoom();
  $('lState').textContent = /[가-힣]/.test(e)
    ? e
    : '연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.';
};
const sendState = (p) => peerLink.presence(p);
const nickOf = (p) => {
  const n = p?.presence?.nick;
  return typeof n === 'string' && n.trim() ? n.trim().slice(0, 10) : '친구';
};
const myPeerId = () => roomPeers.find((p) => p.sameTab)?.peer;
const findPeer = (id) => roomPeers.find((p) => p.peer === id);
let nick;
try {
  nick = localStorage.getItem('suika-nick');
} catch {}
if (!nick) {
  const r = (a) => a[(Math.random() * a.length) | 0];
  nick =
    r(['달콤한', '상큼한', '신나는', '졸린', '빠른']) +
    ' ' +
    r(['자두', '귤', '감', '복숭아', '멜론', '딸기']);
}
$('nick').value = nick;
const myNick = () => $('nick').value.trim().slice(0, 10) || '나';
$('nick').oninput = () => {
  try {
    localStorage.setItem('suika-nick', $('nick').value);
  } catch {}
};
const clean = {
  m: null,
  to: null,
  guest: null,
  g: null,
  s: null,
  b: null,
  a: null,
  d: null,
  f: null,
  x: null,
  e: null,
  v: null,
  res: null,
  round: null,
  seed: null,
};
function leaveRoom() {
  sendState(clean);
  peerLink.close();
  Object.assign(match, {
    host: false,
    guest: null,
    to: null,
    in: false,
    gone: 0,
  });
  showScreen('lobby');
  lobbyDraw();
}
$('mOnline').onclick = () =>
  withTutorial(() => {
    showScreen('lobby');
    lobbyDraw();
  });
$('lBack').onclick = () => showScreen('home');
$('wBack').onclick = leaveRoom;
const hostRoom = () => {
  wins = [0, 0];
  Object.assign(match, {
    host: true,
    guest: null,
    to: null,
    round: 0,
  });
  sendState({
    ...clean,
    nick: myNick(),
    m: 'host',
    round: 0,
    ch: myChar,
  });
  showScreen('wait');
  waitDraw();
  peerLink.host();
};
$('mk').onclick = hostRoom;
const enter = (c) => {
  c = c.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length !== 6) {
    $('lState').textContent = '방 코드 6자리를 입력해 주세요';
    $('code').focus();
    return;
  }
  Object.assign(match, {
    host: false,
    guest: null,
    to: null,
    in: false,
  });
  showScreen('wait');
  waitDraw();
  peerLink.join(c);
};
$('jn').onclick = () => enter($('code').value);
$('cpy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(peerLink.code);
    $('cpy').textContent = '복사했어요';
  } catch {
    $('cpy').textContent = '길게 눌러 복사';
  }
  setTimeout(() => ($('cpy').textContent = '코드 복사'), 1500);
};
$('code').onkeydown = (e) => {
  if (e.key === 'Enter') enter($('code').value);
};
const linkOf = () =>
  /^http/.test(location.protocol)
    ? location.origin + location.pathname + '?room=' + peerLink.code
    : '';
$('inv').onclick = async () => {
  const u = linkOf(),
    t = u || peerLink.code;
  try {
    if (u && navigator.share)
      return await navigator.share({
        title: '수박 만들기 대전',
        text: myNick() + '님이 대전을 신청했어요',
        url: u,
      });
    await navigator.clipboard.writeText(t);
    $('inv').textContent = '복사했어요';
    setTimeout(() => ($('inv').textContent = '초대 링크 보내기'), 1500);
  } catch (e) {
    if (e.name !== 'AbortError')
      $('wSub').textContent = '아래 코드나 주소를 길게 눌러 복사해 주세요';
  }
};
function joinRoom(id) {
  const h = findPeer(id);
  if (!h) return;
  wins = [0, 0];
  Object.assign(match, {
    host: false,
    to: id,
    guest: null,
    in: false,
    base: +h.presence.round || 0,
    gone: 0,
  });
  sendState({
    ...clean,
    nick: myNick(),
    m: 'join',
    to: id,
    ch: myChar,
    rdy: false,
  });
  showScreen('wait');
  waitDraw();
}
function lobbyDraw() {
  $('lState').textContent = '방을 만들고 친구에게 링크를 보내세요';
}
function waitDraw(msg) {
  const o = findPeer(match.host ? match.guest : match.to),
    ok = match.host ? !!match.guest : match.in;
  $('n0').textContent = myNick();
  $('n1').textContent = ok ? nickOf(o) : match.host ? '빈자리' : '확인 중';
  $('d1').classList.toggle('off', !ok);
  $('wTitle').textContent = ok
    ? '친구가 들어왔어요'
    : match.host
      ? '친구를 기다리고 있어요'
      : '입장하고 있어요';
  $('wSub').textContent =
    msg ||
    (ok
      ? match.host
        ? '시작하기를 누르면 바로 대전이 시작돼요'
        : '방장이 시작하면 바로 대전이 시작돼요'
      : match.host
        ? '링크를 보낸 뒤 이 화면으로 돌아와 주세요'
        : '');
  const together = ok && friendRecord(nickOf(o));
  if (together && !msg && together.some(Boolean))
    $('wSub').textContent += ` · 이 친구와 ${recordText(together)}`;
  $('inv').hidden = $('link').hidden = !match.host || ok;
  $('inv').disabled = !peerLink.code;
  $('link').textContent = peerLink.code ? linkOf() : '방을 만들고 있어요';
  $('codeBox').hidden = !match.host || ok || !peerLink.code;
  $('codeTxt').textContent = peerLink.code;
  // 과일 친구 고르기와 준비
  const oc = Math.min(CHARS.length - 1, Math.max(0, o?.presence?.ch | 0)),
    guestRdy = match.host ? !!o?.presence?.rdy : !!peerLink.mine.rdy;
  drawChar($('dc0'), myChar, 1);
  drawChar($('dc1'), oc, ok ? 1 : 0);
  $('n0').textContent = myNick() + '\n' + CHARS[myChar].name;
  if (ok) $('n1').textContent = nickOf(o) + '\n' + CHARS[oc].name;
  $('r0').textContent = match.host ? '방장' : guestRdy ? '준비 완료' : '고르는 중';
  $('r0').className = !match.host && guestRdy ? 'on' : '';
  $('r1').textContent = !ok ? '' : match.host ? (guestRdy ? '준비 완료' : '고르는 중') : '방장';
  $('r1').className = match.host && guestRdy ? 'on' : '';
  $('wPick').hidden = !ok && !match.host;
  $('wGo').hidden = !match.host;
  $('wGo').disabled = !ok || !guestRdy;
  $('wGo').textContent = ok && !guestRdy ? '친구가 준비하는 중이에요' : '시작하기';
  $('wRdy').hidden = match.host || !ok;
  $('wRdy').textContent = guestRdy ? '준비 취소' : '준비 완료';
  $('wRdy').classList.toggle('on', guestRdy);
  if (ok && !msg)
    $('wSub').textContent = match.host
      ? guestRdy
        ? '친구가 준비됐어요. 시작하기를 누르세요'
        : '친구가 과일 친구를 고르고 준비하면 시작할 수 있어요'
      : guestRdy
        ? '방장이 시작하면 대전이 시작돼요'
        : '과일 친구를 고르고 준비 완료를 눌러 주세요';
}
$('wRdy').onclick = () => {
  sendState({ rdy: !peerLink.mine.rdy, ch: myChar });
  sfx('click');
  waitDraw();
};
function hostStart() {
  const o = findPeer(match.guest);
  if (!o) return;
  if (view === 'wait' && !o.presence.rdy) return waitDraw(); // 친구가 준비해야 시작
  match.round++;
  const seed = (Math.random() * 1e9) | 0;
  if (view === 'wait') newSeries([myChar, 0]);
  sendState({
    round: match.round,
    seed,
    mr: series.n, // 3판 2선승 중 몇 번째 라운드인지
    sw: series.wins, // 지금까지 라운드 승수 [방장, 친구]
    ch: myChar,
    res: null,
    g: match.round,
    s: 0,
    b: '',
    a: 0,
    d: null,
    f: null,
    x: null,
    e: null,
    v: null,
  });
  startGame('online', {
    seed,
    names: [myNick(), nickOf(o)],
    chars: [myChar, Math.min(CHARS.length - 1, Math.max(0, o.presence.ch | 0))],
  });
}
$('wGo').onclick = hostStart;
function onPeers(ps) {
  roomPeers = ps;
  if (match.host) {
    if (match.guest) {
      const o = findPeer(match.guest);
      if (o && o.presence.to === myPeerId()) match.gone = 0;
      else if (o) {
        const live = game && !game.done;
        match.guest = null;
        sendState({
          guest: null,
        });
        if (live) finishGame(0, '상대가 나갔어요', true);
        if (view === 'wait') waitDraw();
        if (game?.done) {
          $('again').disabled = true;
          $('again').textContent = '상대가 나갔어요';
        }
      } else match.gone ||= Date.now();
    }
    if (match.guest && view === 'wait') {
      // 친구가 과일을 바꾸거나 준비하면 대기실 화면을 바로 고친다
      const p = findPeer(match.guest)?.presence,
        sig = p ? `${p.ch}|${p.rdy}|${p.nick}` : '';
      if (sig !== match.sig) {
        match.sig = sig;
        waitDraw();
      }
    }
    if (!match.guest && view === 'wait') {
      const o = ps.find(
        (p) => !p.sameTab && p.presence.m === 'join' && p.presence.to === myPeerId(),
      );
      if (o) {
        match.guest = o.peer;
        sendState({
          guest: o.peer,
        });
        waitDraw();
      }
    }
  } else if (match.to) {
    const h = findPeer(match.to),
      p = h?.presence;
    if (!h || p.m !== 'host') {
      if (h) {
        if (game && !game.done) finishGame(0, '상대가 나갔어요', true);
        if (view === 'wait') {
          leaveRoom();
          $('lState').textContent = '방이 닫혔어요';
        } else if (game) {
          $('again').textContent = '상대가 나갔어요';
        }
      } else match.gone ||= Date.now();
      if (view === 'wait') waitDraw(match.gone ? '방장과 다시 연결하고 있어요' : undefined);
    } else {
      if (match.gone && view === 'wait') {
        match.gone = 0;
        waitDraw();
      }
      match.gone = 0;
      if (p.guest === myPeerId()) {
        if (!match.in) {
          match.in = true;
          waitDraw();
        }
      } else if (p.guest && view === 'wait' && !match.in) {
        leaveRoom();
        $('lState').textContent = '이미 다른 친구가 들어간 방이에요';
        return;
      }
      if (view === 'wait' && match.in && `${p.ch}` !== match.sig) {
        match.sig = `${p.ch}`;
        waitDraw();
      }
      const r = +p.round || 0;
      if (match.in && r > match.base) {
        if (peerLink.mine.rdy) sendState({ rdy: false }); // 시작되면 다음 경기를 위해 준비를 푼다
        match.base = match.round = r;
        sendState({
          g: r,
          s: 0,
          b: '',
          a: 0,
          d: null,
          f: null,
          x: null,
          e: null,
          v: null,
        });
        // 라운드 정보는 방장 것을 따른다(친구 쪽에서는 순서를 뒤집는다)
        const sw = Array.isArray(p.sw) ? p.sw : [0, 0];
        series = {
          wins: [Math.min(2, sw[1] | 0), Math.min(2, sw[0] | 0)],
          n: Math.max(1, p.mr | 0),
          chars: [myChar, Math.min(CHARS.length - 1, Math.max(0, p.ch | 0))],
        };
        startGame('online', {
          seed: p.seed | 0,
          names: [myNick(), nickOf(h)],
        });
      }
      if (game && !game.done && p.res?.r === match.round) {
        readOpp();
        finishGame(
          p.res.w === 't' ? 2 : p.res.w === 'g' ? 0 : 1,
          p.res.y === 1 ? '시간이 끝났어요' : '과일이 선을 넘었어요',
        );
      }
    }
  }
  if (game?.mode === 'online' && !game.done) readOpp();
}
function readOpp() {
  const p = findPeer(match.host ? match.guest : match.to)?.presence;
  if (!p || p.g !== match.round || !game) return null;
  game.rs = Math.max(0, Math.min(999999, p.s | 0));
  const a = Math.min(9999, p.a | 0);
  if (a > game.ra) {
    const n = Math.min(40, a - game.ra);
    game.ra = a;
    game.me.recv(n);
  }
  if (Array.isArray(p.x))
    for (const q of p.x.slice(-8))
      if (Array.isArray(q) && q[0] > game.rx) {
        game.rx = +q[0];
        if (q[1] >= 3 && q[1] <= 10) game.me.suffer(q[1]);
        else if (q[1] >= 20 && q[1] < 20 + CHARS.length) {
          // 상대가 필살기를 썼다
          cutIn(q[1] - 20, 'op');
          react(1, 1, 1600);
          react(0, 2, 1600);
        }
      }
  if (Array.isArray(p.e) && p.e[0] > game.re) {
    game.re = +p.e[0];
    if (EMOTES[p.e[1] | 0]) {
      showBubble('bub1', p.e[1] | 0);
      sfx('pop', { rate: 1.4, vol: 0.7 });
    }
  }
  $('opp').classList.toggle('fv', p.v === 1);
  if (p.b !== game.last) {
    game.last = p.b;
    const old = new Map(game.remote.map((f) => [f.id, f]));
    game.remote = unpackBoard(p.b).map((f) => {
      const o = old.get(f.id);
      return o && o.l === f.l
        ? Object.assign(o, {
            tx: f.x,
            ty: f.y,
            a: f.a,
          })
        : Object.assign(f, {
            tx: f.x,
            ty: f.y,
          });
    });
  }
  return p;
}
let lastSentAt = 0;
function tickOnline(now) {
  // 매 틱
  const b = game.me,
    over = game.t >= LIMIT;
  if (now - lastSentAt > 100 || (b.dead && !game.sd)) {
    lastSentAt = now;
    if (b.dead) game.sd = true;
    sendState({
      g: match.round,
      s: b.score,
      b: b.pack(),
      a: b.sent,
      x: game.xs,
      v: b.fever > 0 ? 1 : null,
      d: b.dead ? 1 : null,
      f: over || b.dead ? 1 : null,
    });
  }
  if (game.done) return;
  if (match.gone && now - match.gone > GRACE)
    return finishGame(3, '연결이 너무 오래 끊겼어요');
  const p = readOpp();
  if (match.host) {
    let w = null,
      y = 0;
    if (b.dead) w = 'g';
    else if (p?.d) w = 'h';
    else if (over && (p?.f || game.t > LIMIT + 2)) {
      y = 1;
      w = b.score === game.rs ? 't' : b.score > game.rs ? 'h' : 'g';
    }
    if (w) {
      sendState({
        res: {
          r: match.round,
          w,
          y,
        },
      });
      finishGame(w === 't' ? 2 : w === 'h' ? 0 : 1, y ? '시간이 끝났어요' : '과일이 선을 넘었어요');
    }
  } else {
    // 승패는 방장이 정한다. 방장 판정이 한참 안 오면 그때만 스스로 정한다
    if (b.dead) {
      game.dt ??= now;
      if (now - game.dt > 8000 && !match.gone) finishGame(1, '과일이 선을 넘었어요');
    } else if (game.t > LIMIT + 8 && !match.gone)
      finishGame(b.score === game.rs ? 2 : b.score > game.rs ? 0 : 1, '시간이 끝났어요');
  }
}

