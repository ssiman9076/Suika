/**
 * 온라인 대전: PeerJS로 기기끼리 직접 연결하고, 안 되면 공개 MQTT 중계로 바꾼다.
 * 두 사람은 각자 자기 판을 계산하고, 점수와 판 모양, 공격만 주고받는다
 */
/* ---------- 온라인 ---------- */
// 직접 연결이 5초 안에 안 되면 공개 MQTT 중계 서버로 같은 상태를 주고받는다.
// 방장이 'subak-코드' 이름으로 기다리고, 친구가 그 이름으로 WebRTC 연결을 맺는다. 각자 자기 상태만 보낸다.
let roomPeers = [];
const match = {
  gm: 'suika', // 이 방에서 할 게임
  host: false,
  guests: [], // 방장: 방에 들어온 친구들(최대 3명)
  lostAt: {}, // 방장: 말없이 끊긴 친구와 그 시각
  whos: {}, // 방장: 친구마다 들고 온 표. 새 주소로 돌아온 사람을 알아본다
  guest: null, // 방장: 1대1 게임의 상대
  to: null,
  round: 0,
  base: 0,
  in: false,
  gone: 0,
  quick: '', // 빠른 대전의 별명. 비어 있으면 친구와 하는 방
};
/** 연결 점검용: 주소 뒤에 ?net=own(우리 서버), ?net=mqtt(공개 중계), ?net=direct(직접)를 붙이면 그 길 하나만 쓴다 */
const NET_ONLY = new URLSearchParams(location.search).get('net');
/**
 * 온라인 도구(vendor의 defer 파일)는 첫 화면을 늦추지 않으려고 나중에 받는다. 느린 인터넷에서는 그보다 먼저 누르거나
 * 초대 링크로 먼저 들어올 수 있으므로, 여기서 도구를 기다렸다가 한다. 못 받은 파일이 있어도 차례는 온다(안내는 open이 한다)
 */
let libsIn = false;
addEventListener('DOMContentLoaded', () => (libsIn = true), { once: true });
const whenLibs = (f) => (libsIn ? f() : addEventListener('DOMContentLoaded', f, { once: true }));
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
  seq: Date.now(), // 새로고침한 뒤에 보낸 상태가 '늦게 온 옛 상태'로 버려지지 않게 시각에서 시작한다
  heard: new Map(), // 상대별로 마지막으로 받은 시각
  rtt: new Map(), // 상대별 왕복 지연(ms)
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
        c.send(this.wireState());
        c.sentAt = Date.now();
      }
    setTimeout(() => this.fire());
  },
  /**
   * 실제로 내보내는 순간에 시각을 찍은 상태. 지연 = 돌아온 시각 - 내가 보낸 시각 - 상대가 들고 있던 시간.
   * 예전에는 상태를 만들 때 찍어 두고 중계로는 나중에 내보내서, 기다린 시간(최대 몇 초)까지 지연으로 잡혔다
   */
  wireState() {
    const now = Date.now();
    this.mine.ts = now;
    this.mine.te = Object.fromEntries([...this.heard].map(([id, [t, at]]) => [id, [t, now - at]]));
    return this.mine;
  },
  /** 상태와 따로 보내는 한 번짜리 쪽지(큰 저장본 등). 받는 쪽이 알 때만 보낸다 */
  tell(id, msg) {
    const c = [...this.conns].find((c) => c.peer === id && c.open);
    if (!c || !(findPeer(id)?.presence.nv >= NETV)) return false;
    c.put ? c.note(msg) : c.send({ note: msg });
    return true;
  },
  /** 급한 소식(배달, 공격, 판정)은 다음 차례를 기다리지 않고 바로 내보낸다 */
  flush() {
    for (const c of this.conns) if (c.put && c.dirty && Date.now() - (c.at || 0) > 40) c.put();
  },
  samples: new Map(), // 상대별 최근 지연 측정값(정렬해서 중앙값과 95%를 낸다)
  sample(id, ms) {
    // 화면이 가려져 있거나 막 돌아온 때는 브라우저가 일을 미루므로 재지 않는다
    if (document.hidden || Date.now() - wokeAt < 1500) return;
    const a = this.samples.get(id) || [];
    a.push(ms);
    if (a.length > 60) a.shift();
    this.samples.set(id, a);
    if (a.length < 3) return; // 연결 직후 첫 값은 믿지 않는다
    const near = a.slice(-7).sort((x, y) => x - y);
    this.rtt.set(id, Math.round((this.rtt.get(id) ?? near[near.length >> 1]) * 0.6 + near[near.length >> 1] * 0.4));
  },
  close() {
    const p = this.peer,
      m = this.mq,
      cs = [...this.conns];
    clearTimeout(this.tm);
    clearTimeout(this.rt);
    clearTimeout(this.ut);
    clearInterval(this.hb);
    clearTimeout(this.rd);
    clearTimeout(this.ro);
    this.redialing = false;
    this.was = '';
    this.lastQ.clear();
    this.heard.clear();
    this.rtt.clear();
    this.samples.clear();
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
      c.send(this.wireState());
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
    if (d.note) return void onNote(id, d.note);
    const q = +d.q || 0,
      now = Date.now(),
      back = d.te?.[this.id];
    // 지연은 같은 상태가 다시 와도 잰다. 다만 늦게 도착한 옛것은 뺀다
    if (+d.ts && +d.ts >= (this.heard.get(id)?.[0] || 0)) {
      this.heard.set(id, [+d.ts, now]);
      if (Array.isArray(back) && back[0] !== this.lastBack?.[id]) {
        (this.lastBack ||= {})[id] = back[0];
        const ms = now - back[0] - back[1];
        if (ms >= 0 && ms < 20000) this.sample(id, ms);
      }
    }
    if (id === match.to && (+d.gen || 0) < (match.gen || 0) && d.m === 'host') return; // 내려간 옛 방장의 소식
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
    this.was = c.put ? 'relay' : 'direct';
    if (!match.host && match.to === c.peer) this.redial(!!c.put);
  },
  /** 친구 쪽: 방장과 연결이 끊기면 3초마다 다시 연결한다. 두 번 실패하면 중계도 같이 시도한다. relay: 중계로 하던 중이었으면 처음부터 같이 */
  redial(relay) {
    if (this.redialing || !this.peer || !match.to) return;
    this.redialing = true;
    let n = 0;
    const p = this.peer,
      again = () => {
        if (this.peer !== p || !match.to) return (this.redialing = false);
        if ([...this.conns].some((c) => c.peer === match.to)) return (this.redialing = false);
        if (p.disconnected && !p.destroyed) p.reconnect();
        else if (p.open) this.wire(p.connect(match.to, { reliable: true, serialization: 'json' }), p);
        if (++n >= 2 || relay) this.knock?.();
        this.rd = setTimeout(again, n < 12 ? 1500 : 3000);
      };
    this.rd = setTimeout(again, 400);
  },
  /** 친구 쪽: 중계로 이어져 있으면 기기끼리 바로 잇는 것도 몇 번 더 해 본다. 되면 wire가 그쪽으로 바꾼다. 지연이 훨씬 짧다 */
  upgrade(n = 0) {
    clearTimeout(this.ut);
    if (match.host || match.quick || NET_ONLY || n > 3) return;
    this.ut = setTimeout(() => {
      const p = this.peer;
      if (!p || !match.to || this.status(match.to) !== 'relay') return; // 이미 바로 이어졌거나, 끊겨서 redial이 하는 중
      if (p.open) this.wire(p.connect(match.to, { reliable: true, serialization: 'json' }), p);
      this.upgrade(n + 1);
    }, [this.was === 'direct' ? 1500 : 5000, 12000, 30000, 60000][n]); // 바로 이어져 있다가 끊긴 사이면 곧 다시 될 것이다
  },
  /** 상태: 'direct' 직접 연결, 'relay' 중계, 'lost' 끊김 */
  status(id) {
    const c = [...this.conns].find((c) => c.peer === id);
    return c ? (c.put ? 'relay' : 'direct') : 'lost';
  },
  // 중계: 방장은 방 주소를, 친구는 자기 주소를 구독한다
  relay(code, host, up) {
    if (typeof nacl === 'undefined' || NET_ONLY === 'direct') return;
    const seal = roomSeal(code),
      base = 'fruits-pang/v2/' + seal.room + '/',
      inbox = base + (host ? 'h' : this.id),
      beacon = base + 'b', // 방장끼리만 듣는 자리: 한 방에 방장이 둘이면 세대가 낮은 쪽이 내려간다
      me = this.id;
    const ms = (
        NET_ONLY === 'own' || typeof mqtt === 'undefined'
          ? []
          : window.RELAY_URL
          ? [window.RELAY_URL]
          : ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'] // 마지막 것은 443 포트라 회사·학교 와이파이에서도 잘 막히지 않는다
      ).map((u) =>
        mqtt.connect(u, {
          reconnectPeriod: 3000,
          connectTimeout: 8000,
        }),
      ),
      links = new Map(),
      left = new Map(); // 방금 나간 사람: 더 느린 길로 뒤늦게 온 옛 소식이 그 사람을 되살리지 않게 잠깐 기억한다
    let seq = Date.now();
    // 네 번째 길: 우리 서버. 방장은 처음부터 듣고, 친구는 직접 연결이 안 될 때만 연다(아래 knock)
    const own = window.OWN_RELAY || window.FP_SUPABASE,
      addOwn = () => own?.url && NET_ONLY !== 'mqtt' && typeof OwnRelay === 'function' && !ms.some((x) => x.own) && listen(ms[ms.push(new OwnRelay(own, seal.room)) - 1]);
    // 여러 서버에 같은 내용을 보내고, 번호가 낮은 것은 버린다
    this.up = () => ms.filter((x) => x.connected).length + '/' + ms.length;
    this.ways = () => ms.map((x) => ({ own: !!x.own, on: x.connected, sent: x.sent }));
    const m = (this.mq = {
      end(f) {
        ms.forEach((x) => x.end(f));
      },
      /** 창이 닫히는 순간: 중계 도구(mqtt)는 모아 두었다가 다음 차례에 보내므로, 그 자리에서 내보내지 않으면 사라진다 */
      flush() {
        for (const { stream: s } of ms) for (let i = s?.writableCorked || 0; i > 0; i--) s.uncork();
      },
      get connected() {
        return ms.some((x) => x.connected);
      },
      /** o는 보낼 것이나 그것을 만드는 함수. 우리 서버는 차례를 기다렸다 보내므로, 그때 새로 만들어야 시각과 판이 묵지 않는다 */
      publish(t, o, c) {
        const soon = typeof o !== 'function',
          lock = () => seal.lock({ id: me, n: ++seq, ...(soon ? o : o()) });
        // 급한 말(나가기, 쪽지)은 기다리던 소식보다 뒤의 번호를 가져야 한다
        if (soon) for (const x of ms) x.settle?.(t);
        const p = lock(),
          // 우리 서버는 한도가 있어 꼭 필요할 때만: 공개 중계가 하나도 안 되거나, 상대의 소식이 공개 중계로 5초 넘게 안 올 때
          need = !ms.some((x) => !x.own && x.connected) || !c || Date.now() - (c.pub || 0) > 5000;
        for (const x of ms) if (x.connected && (!x.own || need)) x.own ? x.publish(t, soon ? p : lock, soon) : x.publish(t, p);
        // 중계 도구(mqtt)는 모아 두었다가 다음 타이머에 보낸다. 가려진 탭에서는 그 타이머가 1초에 한 번이라 모두 1초씩 늦었다
        this.flush();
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
            // 새로고침처럼 잠깐 나가는 것이면 그것도 함께 적는다. 앞서 보낸 상태보다 먼저 닿을 수 있다
            m.publish(to, { bye: 1, aw: peerLink.mine.aw ? 1 : undefined });
          },
          put() {
            this.dirty = false;
            this.at = Date.now();
            m.publish(to, () => ({ d: peerLink.wireState() }), this);
          },
          note(msg) {
            m.publish(to, { d: { note: msg } }, this);
          },
        };
      links.set(id, c);
      return c;
    };
    const listen = (x) => {
      x.on('connect', () => {
        if (this.mq !== m) return x.end(true);
        x.subscribe(host ? [inbox, beacon] : inbox, () => {
          if (this.mq === m) up?.();
        });
      });
      x.on('error', () => {});
      x.on('message', (t, b) => {
        if (this.mq !== m || b.length > 24000) return;
        const o = seal.open(b);
        if (!o || typeof o !== 'object') return;
        if (t === beacon) {
          const g = +o?.gen || 0;
          if (match.host && o.tok !== match.tok && (g > (match.gen || 0) || (g === (match.gen || 0) && String(o.tok) < match.tok))) stepDown();
          return;
        }
        const id = o?.id;
        if (typeof id !== 'string' || id.length > 60 || (!host && id !== 'subak-' + code)) return;
        let c = links.get(id);
        if (c) {
          if (!x.own) c.pub = Date.now();
          if (!(o.n > (c.n || 0))) return;
          c.n = o.n;
        } else if (Date.now() - (left.get(id)?.at || 0) < 1500 && !(o.n > left.get(id).n)) return;
        if (o.bye) {
          if (c) {
            links.delete(id);
            left.set(id, { n: o.n, at: Date.now() });
            // 잠깐 나간 사람(aw)은 나간 것으로 치지 않고 기다린다
            if (this.conns.has(c) && !o.aw && !this.P.get(id)?.presence.aw) this.got(id, {});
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
          if (!host) this.upgrade();
        }
        c.last = Date.now();
        if (!x.own) c.pub = c.last; // 공개 중계로 들은 때
        this.got(id, o.d);
      });
    };
    ms.forEach(listen);
    if (host) addOwn();
    // 내 중계 연결이 끊겨 있어도 시간 초과는 검사한다(그래야 내 쪽도 끊김을 안다)
    let shout = 0,
      turn = 0;
    this.hb = setInterval(() => {
      if (this.mq !== m) return;
      // 공개 중계가 되면 우리 서버로는 열 번에 한 번만 알린다
      if (host && m.connected && Date.now() - shout > 2000) (shout = Date.now()), m.publish(beacon, { gen: match.gen || 0, tok: match.tok }, turn++ % 10 ? { pub: shout } : null);
      for (const [id, c] of links) {
        const live = this.conns.has(c);
        if (live && Date.now() - c.last > 7000) {
          links.delete(id);
          this.drop(c);
          continue;
        }
        if (!live && [...this.conns].some((x) => x.peer === id)) continue; // 기기끼리 이어져 있는 동안은 중계로 보내지 않는다. 끊기면 바로 이 길로 잇는다
        if (host && !live && Date.now() - c.last > 20000) {
          links.delete(id); // 다시 오지 않은 사람에게 계속 보내지 않는다. 다시 오면 그쪽이 먼저 두드린다
          continue;
        }
        if (m.connected && ((live && c.dirty) || Date.now() - (c.at || 0) > 1500)) c.put();
      }
    }, 100);
    // 하던 판으로 돌아온 방장은 친구들의 주소를 알고 있으므로, 두드리기를 기다리지 않고 먼저 부른다
    if (host) for (const s of match.seats || []) if (typeof s?.id === 'string' && s.id !== me && !s.id.startsWith('gone-')) link(s.id);
    /** 중계로 방장을 두드린다. soon: 직접 연결을 조금 더 기다려 보는 동안이라 공개 중계로만 */
    this.knock = (soon) => {
      if (this.mq !== m) return;
      const h = 'subak-' + code,
        c = [...this.conns].find((x) => x.peer === h);
      if (c && !c.put) return; // 기기끼리 이어졌다
      if (!soon) addOwn();
      if (!c) links.get(h) || link(h);
    };
  },
  open(id, ready, fail) {
    this.id = id || 'g' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    const me = this.id;
    let was = false;
    const go = () => {
      if (!was && this.peer === p) {
        was = true;
        this.presence({});
        ready(p);
      }
    };
    if (!libsIn) return whenLibs(() => this.id === me && this.open(id, ready, fail));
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
  /** old: 새로고침하거나 이어받은 뒤 같은 코드로 다시 열 때. take: 방장을 이어받는 중 */
  host(old, tries = 0, take = false) {
    const code = old || Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[(Math.random() * 31) | 0]).join('');
    match.tok = Math.random().toString(36).slice(2);
    match.code = code;
    this.open(
      'subak-' + code,
      () => {
        this.code = code;
        rememberRoom(code, true);
        if (view === 'wait') waitDraw();
      },
      (e) => {
        if (e !== 'unavailable-id') return void (this.code || old || failTo(e));
        if (!old) return hostRoom();
        this.reopen('subak-' + code, take ? 0 : 1);
      },
    );
  },
  /**
   * 주소를 이미 누가 쓰고 있다. 내 옛 연결이 덜 정리된 것이면 곧 비고, 다른 친구가 방장을 이어받은 것이면 계속 차 있다.
   * 중계로는 이미 열려 있으므로 그대로 두고 직접 연결 주소만 다시 잡아 본다. 몇 번 안 되면 그 방에 친구로 들어가 본다
   */
  reopen(id, probe, n = 0) {
    const old = this.peer;
    clearTimeout(this.ro);
    this.ro = setTimeout(() => {
      if (this.peer !== old || !match.host) return;
      if (probe && n >= 2 && !this.conns.size) return stepDown();
      const p = (this.peer = new Peer(id, window.PEER_OPTIONS || {}));
      old.destroy();
      p.on('open', () => this.presence({}));
      p.on('connection', (c) => this.wire(c, p));
      p.on('disconnected', () => setTimeout(() => this.peer === p && !p.destroyed && p.disconnected && p.reconnect(), 1500));
      p.on('error', (e) => this.peer === p && e.type === 'unavailable-id' && this.reopen(id, probe, n + 1));
    }, n ? 2500 : 900);
  },
  join(code) {
    this.tries = 0;
    this.want = code;
    // 직접 연결이 1초 안에 안 되면 공개 중계도 같이 두드리고, 조금 더 지나면 우리 서버도 연다. 직접 연결이 되면 그쪽으로 바뀐다. 도구가 아직 안 왔으면 온 다음에 한다
    const at = match.quick ? 50 : tab.get('fp-via') === 'relay' ? 200 : 1000,
      knock = (soon) => {
        if (libsIn) this.knock?.(soon);
        if (soon || !libsIn) this.rt = setTimeout(knock, libsIn ? 1500 : 300, soon && !libsIn);
      };
    this.rt = setTimeout(knock, at, at === 1000);
    const dial = (p) => {
      if (this.peer !== p || match.to) return;
      // 모르는 사람과는 기기끼리 바로 잇지 않는다. 서로의 인터넷 주소가 보이기 때문이다
      if (match.quick || (NET_ONLY && NET_ONLY !== 'direct')) return this.knock?.();
      this.tries++;
      if (this.tries > 2 && match.wasHost) {
        // 내가 방장이던 방인데 아무도 없다: 다시 방장으로 연다
        const c = code;
        match.wasHost = false;
        this.close();
        match.host = true;
        return resumeHost(c) || hostRoom(c);
      }
      if (this.tries > 6)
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
let wokeAt = Date.now();
addEventListener('visibilitychange', () => (wokeAt = Date.now()));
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
  // 새로고침이나 앱 전환일 수 있으므로 '나갔다'가 아니라 '잠깐 자리를 비웠다'고 알린다. 나가기 단추만 진짜로 나간 것이다
  savePlay(true);
  if (match.host && peerLink.code) rememberRoom(peerLink.code, true);
  if (match.to) tab.set('fp-via', peerLink.status(match.to)); // 중계로 하던 중이었으면 돌아올 때 바로 중계부터
  // 빠른 대전은 돌아오지 않으므로(quick.js) 상대가 기다리지 않게 나갔다고 알린다
  sendState(match.quick ? clean : { aw: 1 });
  for (const c of peerLink.conns) if (c.put) {
    c.put(); // 중계는 원래 0.14초마다 모아 보내므로, 닫히기 전에 바로 보낸다
    c.bye();
  }
  peerLink.mq?.flush();
});
// 직접 연결이 말없이 멈춘 것을 찾는다. 1초마다 상태를 다시 보내고, 7초 동안 아무것도 안 오면 끊긴 것으로 본다
let beatAt = Date.now();
setInterval(() => {
  if (!window.gameReady) return; // 느린 인터넷에서는 뒤따르는 파일이 아직 안 왔다. 여기서 멈추면 켜기 실패로 오해한다
  const now = Date.now();
  if (now - beatAt > 15000) match.slept = now; // 1초마다 돌 것이 한참 쉬었다: 다른 앱을 보다가 돌아왔다
  beatAt = now;
  for (const c of [...peerLink.conns]) {
    if (c.put) continue;
    if (now - (c.sentAt || 0) > 1000 && c.open) {
      peerLink.presence({}); // 시각을 새로 넣어 모두에게 보낸다
    }
    if (now - (c.lastIn || now) > 7000) {
      try {
        c.close();
      } catch {}
      peerLink.drop(c);
    }
  }
  graceCheck(now);
  takeWatch(now);
  if (playKind()) savePlay();
}, 1000);
setInterval(() => {
  if (!window.gameReady || view !== 'wait') return;
  const p = peerLink.peer,
    c = [...peerLink.conns][0];
  const ms = c && peerLink.rtt.get(c.peer);
  $('nst').textContent =
    '연결 상태: ' +
    (c
      ? c.put
        ? '중계로 연결됨'
        : '직접 연결됨'
      : '접속 ' + (p?.open ? '됨' : '안 됨') + ' · 중계 ' + (peerLink.up?.() || '0')) +
    (ms != null ? ` · 지연 ${ms}ms${ms > 400 ? ' (조금 느려요)' : ''}` : '');
}, 700);
addEventListener('pageshow', (e) => e.persisted && peerLink.peer && sendState({ aw: null }));
const GRACE = 20000, // 말없이 끊긴 상대를 기다리는 시간
  GRACE_GAME = 60000, // 1대1 대전 중에는 앱을 다시 켜고 돌아올 때까지 더 기다린다
  graceGame = () => (match.quick ? 20000 : GRACE_GAME); // 빠른 대전은 새로 켜면 돌아올 수 없으니 잠깐 끊긴 것만 기다린다
function graceCheck(now) {
  if (match.host) {
    for (const id in match.lostAt)
      // 1대1 게임 중인 상대는 tickOnline이 무효로 처리한다
      if (now - match.lostAt[id] > (playKind() ? 30000 : GRACE) && !(game && !game.done && id === match.guest)) removeGuest(id, true);
    return;
  }
  if (view === 'wait' && match.full && !match.in && now - match.askAt > 35000) return fullRoom(); // 방장은 끊긴 사람의 자리를 30초까지 비워 둔다
  if (view !== 'wait' || !match.gone || now - match.gone < 45000) return; // 그 전에 누군가 방장을 이어받는다
  leaveRoom();
  $('lState').textContent = '방장과 연결이 끊겼어요. 방 코드로 다시 들어가 보세요.';
}
function fullRoom() {
  leaveRoom();
  $('lState').textContent = '방이 꽉 찼어요. 최대 4명까지 들어갈 수 있어요';
}
/** 방장: 나간 친구를 방에서 뺀다. 경기 중이면 1대1은 거기서 끝나고, 여럿이면 탈락 처리한다. lost: 스스로 나간 것이 아니라 끊긴 채 안 돌아왔다 */
function removeGuest(id, lost = false) {
  match.guests = match.guests.filter((x) => x !== id);
  delete match.lostAt[id];
  delete match.whos[id];
  if (game?.party && !game.done) game.left.add(id);
  if (mini) mini.left.add(id);
  if (match.guest === id) {
    match.guest = null;
    match.gone = 0;
    if (game && !lost && (!game.done || game.mid)) finishGame(0, '상대가 나갔어요', true);
  }
  syncRoster();
}
/** 방장: 방 사람들의 이름, 과일 친구, 준비 상태를 모두에게 알린다 */
function syncRoster() {
  const roster = match.guests.map((id) => {
      const p = findPeer(id)?.presence;
      const old = peerLink.mine.roster?.find((r) => r.id === id);
      return p ? { id, n: nickOf({ presence: p }), c: charOf(p), lv: p.lv | 0, mk: p.mk | 0, r: p.rdy ? 1 : 0, v: p.rv ? 1 : 0, nv: p.nv | 0, fp: /^FP-\d{8}$/.test(p.fp) ? p.fp : '' } : { ...(old || { id, n: '친구', c: 0 }), r: 0, l: 1 };
    }),
    k = JSON.stringify(roster);
  if (k !== match.rosterKey) {
    match.rosterKey = k;
    sendState({ guests: match.guests, roster });
  }
}
const charOf = (p) => Math.min(CHARS.length - 1, Math.max(0, p?.ch | 0));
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
// 이 탭의 이름이 먼저, 없으면 이 기기의 이름, 그것도 없으면 하나 지어서 저장한다(새로고침해도 그대로)
let nick = tab.get('fp-nick');
try {
  nick ||= localStorage.getItem('suika-nick');
} catch {}
if (!nick) {
  const r = (a) => a[(Math.random() * a.length) | 0];
  nick =
    r(['달콤한', '상큼한', '신나는', '졸린', '빠른']) +
    ' ' +
    r(['자두', '귤', '감', '복숭아', '멜론', '딸기']);
  store.text('suika-nick', nick);
}
tab.set('fp-nick', nick);
$('nick').value = nick;
/** 모르는 사람과 하는 빠른 대전(quick.js)에서는 닉네임 대신 그때 지은 별명을 쓴다 */
const myNick = () => match.quick || $('nick').value.trim().slice(0, 10) || '나';
$('nick').oninput = () => {
  tab.set('fp-nick', $('nick').value);
  store.text('suika-nick', $('nick').value);
};
const clean = {
  m: null,
  to: null,
  guests: null,
  roster: null,
  gm: null,
  ms: null,
  mrl: null,
  mout: null,
  mres: null,
  seats: null,
  pl: null,
  rl: null,
  out: null,
  at: null,
  rdy: null,
  rv: null,
  c: null,
  pw: null,
  tg: null,
  aw: null,
  rj: null,
  who: null,
  g: null,
  s: null,
  b: null,
  a: null,
  d: null,
  dq: null,
  f: null,
  x: null,
  e: null,
  v: null,
  res: null,
  round: null,
  seed: null,
  // 팡팡·협동에서 쓰는 값
  st: null,
  tx: null,
  ak: null,
  co: null,
  ci: null,
  cs: null,
  cc: null,
  rq: null,
  ra: null,
  mi: null,
  ml: null,
  gen: null,
  fp: null,
  fq: null,
  wm: null,
  hw: null,
  ht: null,
};
function leaveRoom() {
  if (QUICK.on && !QUICK.moving) QUICK.stop();
  tab.set('fp-room', null); // 스스로 나간 방에는 새로고침해도 저절로 돌아가지 않는다(첫 화면의 돌아가기 단추로만)
  sendState(clean);
  peerLink.close();
  Object.assign(match, {
    host: false,
    guests: [],
    lostAt: {},
    guest: null,
    to: null,
    in: false,
    gone: 0,
    back: null,
    keep: null,
    gen: 0,
    hp: null,
    hostLeft: 0,
    seats: null,
    marks: null,
    who: null,
    regroup: 0,
    wasHost: false,
    code: '',
  });
  store.set('suika-play', null);
  showScreen('lobby');
  lobbyDraw();
}
$('mOnline').onclick = () =>
  withTutorial(() => {
    match.gm = ruleKey === 'classic' ? 'suika' : 'pang';
    showScreen('lobby');
    lobbyDraw();
  });
$('lBack').onclick = () => showScreen('home');
$('wBack').onclick = () => {
  rememberRoom(null); // 스스로 나간 방은 다시 권하지 않는다
  leaveRoom();
};
const hostState = () => ({ ...clean, nick: myNick(), m: 'host', bs: getBest('solo'), fs: match.quick ? undefined : festCard(), gm: match.gm, mi: coopMission, ml: coopLevel, ver: PROTO, nv: NETV, lv: levelNow().l, mk: rankOf(myChar), fp: !match.quick && typeof me_ !== 'undefined' && me_ ? me_.publicId : null, pid: match.quick ? null : PID, gen: match.gen || 0, round: 0, ch: myChar });
/* 대전 중이거나 친구를 기다리는 동안에는 화면이 저절로 꺼지지 않게 한다(꺼지면 연결이 끊긴다) */
let lock = null;
async function keepAwake() {
  if (!window.gameReady) return;
  const want = !document.hidden && (view === 'wait' || view === 'game' || view === 'mplay');
  try {
    if (want && !lock) {
      lock = 1; // 요청하는 동안 겹쳐 부르지 않게
      lock = (await navigator.wakeLock?.request('screen')) || 0;
      lock && lock.addEventListener('release', () => (lock = null));
    } else if (!want && lock && lock !== 1) {
      const l = lock;
      lock = null;
      await l.release();
    }
  } catch {
    lock = null;
  }
}
setInterval(keepAwake, 3000);
setInterval(() => {
  // 방에 있는 동안은 기억을 새것으로 유지한다
  // 지금 쓰고 있는 방이라는 표시이기도 하다: 같은 브라우저의 다른 탭이 이 표를 가져가지 않게 LEASE보다 자주 쓴다
  if (match.host && peerLink.code) rememberRoom(peerLink.code, true);
  else if (match.in && match.to) rememberRoom(match.to.slice(6), false);
}, 3000);
const hostRoom = (old, gen = 0, round = 0) => {
  wins = [0, 0];
  match.picked = false;
  Object.assign(match, {
    host: true,
    guests: [],
    lostAt: {},
    whos: {},
    rosterKey: '',
    gone: 0,
    guest: null,
    guestWho: null,
    keep: null,
    to: null,
    round,
    gen,
    seats: null,
    marks: null,
    hp: null,
    who: match.who || newTicket(),
  });
  sendState({ ...hostState(), round });
  showScreen('wait');
  waitDraw(typeof old === 'string' ? '하던 방을 다시 열고 있어요. 친구도 돌아가기를 누르면 다시 만나요' : undefined);
  peerLink.host(typeof old === 'string' ? old : '');
};
$('mk').onclick = () => hostRoom();
/** 온라인 화면 맨 위의 안내. 작은 화면에서 아래로 내려 봐서 안 보이면 알림으로도 띄운다 */
const lobbySay = (a, b = '') => {
  $('lState').textContent = b ? `${a}. ${b}` : a;
  if ($('lState').getBoundingClientRect().bottom < 8) toast(a, b, 2);
};
const enter = (c, who, rec) => {
  c = c.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length !== 6) {
    lobbySay('방 코드 6자리를 입력해 주세요');
    $('code').focus();
    return;
  }
  if (peerLink.peer) peerLink.close(); // 앞서 하던 연결이 남아 있으면 한 사람이 둘로 보인다
  Object.assign(match, {
    host: false,
    guest: null,
    to: null,
    in: false,
    back: null,
    hp: null,
    hostLeft: 0,
    seats: null,
    gen: 0,
    wasHost: !!rec,
    askAt: Date.now(),
    full: false,
    seenPl: false,
  });
  const p = rec || lastPlay(c),
    same = lastRoom(),
    mine = who || (p && p.who) || (same?.code === c && same.who);
  match.known = !!mine; // 이 방에 있던 사람이다
  match.who = mine || newTicket();
  if (p && !p.lobby) match.back = { ...p, host: false };
  showScreen('wait');
  waitDraw(match.back ? '하던 게임으로 돌아가고 있어요' : undefined);
  peerLink.join(c);
};
$('jn').onclick = () => enter($('code').value);
/** 초대 글이나 링크에서 방 코드를 찾는다. 코드만 있어도 된다 */
const codeIn = (t) => (/[?&]room=([a-z0-9]{6})(?![a-z0-9])/i.exec(t) || /코드\s*:?\s*([a-z0-9]{6})(?![a-z0-9])/i.exec(t) || /^\s*([a-z0-9]{6})\s*$/i.exec(t))?.[1].toUpperCase() || '';
$('code').onpaste = (e) => {
  const c = codeIn(e.clipboardData?.getData('text') || '');
  if (c) e.preventDefault(), ($('code').value = c);
};
// 아이폰은 링크를 누르면 홈 화면 앱이 아니라 사파리로 열린다. 앱에서는 받은 초대를 복사해 와서 이 단추로 들어간다
$('pst').onclick = async () => {
  let t;
  try {
    t = await navigator.clipboard.readText();
  } catch {
    return lobbySay('붙여넣지 못했어요', '코드 칸을 길게 눌러 붙여 넣어 주세요');
  }
  const c = codeIn(t);
  if (c) ($('code').value = c), enter(c);
  else lobbySay('복사한 글에 방 코드가 없어요', '받은 초대를 길게 눌러 복사한 다음 다시 눌러 주세요');
};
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
        title: '후르츠팡팡',
        text: `${myNick()}님이 후르츠팡팡에 초대했어요 (방 코드 ${peerLink.code})`,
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
/** 옛 버전 방장이 지금은 없앤 게임을 골랐다: 알려 주고 첫 화면으로 */
function leaveGone(k) {
  rememberRoom(null);
  leaveRoom();
  showScreen('home');
  notice(`${GONE[k]}는 이제 없어요`, '후르츠팡팡으로 바뀌면서 정리했어요. 방장에게 새로고침한 뒤 다시 초대해 달라고 해 주세요.');
}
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
  match.gen = +h.presence.gen || 0;
  match.wasHost = false;
  // 같은 브라우저에서 탭 두 개로 하면 이름이 같을 수 있다: 이 탭만 숫자를 붙인다
  if (nickOf(h) === myNick()) $('nick').value = (myNick().slice(0, 9) + '2'), tab.set('fp-nick', $('nick').value);
  sendState({
    ...clean,
    who: match.who,
    nick: myNick(),
    m: 'join',
    rj: match.back && !match.back.lobby ? 1 : match.known ? 2 : null, // 있던 사람이 돌아왔다(1 담아 둔 판이 있음, 2 없음): 방장이 옛 연결의 끊김을 기다리지 않고 바로 자리를 넘긴다
    ver: PROTO,
    nv: NETV,
    lv: levelNow().l,
    mk: rankOf(myChar),
    fp: !match.quick && typeof me_ !== 'undefined' && me_ ? me_.publicId : null, pid: match.quick ? null : PID,
    bs: getBest('solo'),
    fs: match.quick ? undefined : festCard(),
    to: id,
    ch: myChar,
    rdy: false,
  });
  showScreen('wait');
  waitDraw(match.back ? '하던 게임으로 돌아가고 있어요' : undefined);
}
function lobbyDraw() {
  $('lState').textContent = '방을 만들고 친구에게 링크를 보내세요';
  $('qk').hidden = !quickOn();
  drawRejoin();
}
/** 대기실 자리: 나부터 차례로. r은 준비 여부, h는 방장, l은 연결이 끊긴 상태 */
function waitSeats() {
  const me = { n: myNick(), c: myChar, lv: levelNow().l, mk: rankOf(myChar), r: !!peerLink.mine.rdy, me: true, h: match.host };
  if (match.host) return [me, ...(peerLink.mine.roster || [])];
  const h = findPeer(match.to);
  if (!match.in) return [me];
  const p = h?.presence;
  return [
    me,
    { n: nickOf(h), c: charOf(p), lv: p?.lv, mk: p?.mk, h: true, l: !p, v: p?.rv, fp: p?.fp },
    ...(Array.isArray(p?.roster) ? p.roster : []).filter((r) => r && r.id !== peerLink.id).slice(0, PARTY_MAX - 2),
  ];
}
/** 대기 화면을 다시 그려야 하는지 가르는 값. 방장이 고른 미션과 난이도가 바뀌어도 친구 화면에 바로 보이게 한다 */
const waitSig = (seats, playing) => {
  const h = !match.host && findPeer(match.to)?.presence;
  return JSON.stringify([seats, playing, roomGame(), h ? [h.mi, h.ml] : 0]);
};
function waitDraw(msg) {
  const seats = waitSeats(),
    friends = seats.length - 1,
    ok = friends > 0,
    host = match.host,
    ready = seats.filter((q) => !q.h && q.r).length,
    playing = !host && findPeer(match.to)?.presence.pl,
    gm = roomGame();
  match.sig = waitSig(seats, playing);
  $('wGl').textContent = host ? '할 게임' : '방장이 고른 게임';
  $('wGame').hidden = !ok && !host;
  $('wGs').innerHTML = Object.keys(MODES)
    .filter((k) => host || k === gm)
    .map((k) => `<button data-g="${k}" aria-pressed="${k === gm}"${host ? '' : ' disabled'}><canvas></canvas>${MODES[k].short}</button>`)
    .join('');
  for (const b of $('wGs').children) drawIcon(b.firstChild, MODES[b.dataset.g].f, { m: b.dataset.g === gm ? 1 : 0 });
  $('wGn').textContent = MODES[gm].sub;
  const co = gm === 'coop' || gm === 'help';
  if (!host && MISSIONS.some((m) => m.id === findPeer(match.to)?.presence.mi)) coopMission = findPeer(match.to).presence.mi;
  if (!host && COOP_LEVELS.some((v) => v.id === findPeer(match.to)?.presence.ml)) coopLevel = findPeer(match.to).presence.ml;
  $('wMis').hidden = !co || $('wGame').hidden;
  if (co) drawMissions($('wMis'));
  for (const b of $('wMis').querySelectorAll('button')) b.disabled = !host;
  // 두 명 전용이거나 새 놀이인데 친구 앱이 옛 버전이면 시작할 수 없다
  const hp = !host && findPeer(match.to)?.presence,
    stop = host ? startBlock(gm) : hp && MODES[gm].neo && !(hp.ver >= PROTO) ? '방장의 앱이 옛 버전이에요. 방장에게 새로고침해 달라고 하거나 클래식을 골라 달라고 해 주세요' : '';
  for (let i = 0; i < PARTY_MAX; i++) {
    const q = seats[i];
    $('d' + i).classList.toggle('off', !q);
    drawChar($('dc' + i), q ? Math.min(CHARS.length - 1, Math.max(0, q.c | 0)) : (i * 2) % CHARS.length, q ? 1 : 0);
    $('n' + i).textContent = q ? String(q.n).slice(0, 10) + (q.me ? ' (나)' : '') + '\n' + CHARS[Math.min(CHARS.length - 1, Math.max(0, q.c | 0))].name : '빈자리';
    setRank($('d' + i), q ? q.mk : 0);
    $('v' + i).textContent = q && q.lv > 0 ? `Lv ${Math.min(99, q.lv | 0)}\n${titleOf(q.lv)}` : '';
    $('r' + i).textContent = !q ? '' : q.l ? '다시 연결 중' : q.v ? '복수전 신청!' : q.h ? '방장' : q.r ? '준비 완료' : '고르는 중';
    $('r' + i).className = q && q.v ? 'on rv' : q && !q.h && q.r ? 'on' : '';
  }
  $('wTitle').textContent = ok
    ? host && friends > 1
      ? `친구 ${friends}명이 들어왔어요`
      : '친구가 들어왔어요'
    : host
      ? peerLink.code
        ? '친구를 기다리고 있어요'
        : '방을 만들고 있어요'
      : '입장하고 있어요';
  if (ok && !host) $('wTitle').textContent = '방에 들어왔어요';
  $('inv').hidden = $('link').hidden = !host || friends >= PARTY_MAX - 1;
  $('inv').disabled = !peerLink.code;
  if ($('qrB')) ($('qrB').hidden = $('inv').hidden || !peerLink.code), $('inv').hidden && ($('qr').hidden = true);
  $('inv').textContent = ok ? '친구 더 초대하기' : '초대 링크 보내기';
  $('link').textContent = peerLink.code ? linkOf() : '방을 만들고 있어요';
  $('codeBox').hidden = !host || friends >= PARTY_MAX - 1 || !peerLink.code;
  $('codeTxt').textContent = peerLink.code;
  $('wPick').hidden = !ok && !host;
  $('wGo').hidden = !host;
  $('wGo').disabled = !ready || !!stop;
  $('wGo').textContent = !ok || ready ? (ready > 1 ? `${ready + 1}명이서 시작하기` : '시작하기') : '친구가 준비하는 중이에요';
  $('wRdy').hidden = host || !ok;
  $('wRdy').disabled = !host && !!stop && !peerLink.mine.rdy;
  $('wRdy').textContent = peerLink.mine.rdy ? '준비 취소' : '준비 완료';
  $('wRdy').classList.toggle('on', !!peerLink.mine.rdy);
  $('wSub').textContent =
    msg ||
    stop ||
    (host
      ? !ok
        ? '최대 4명까지 할 수 있어요. 링크를 보낸 뒤 이 화면으로 돌아와 주세요'
        : !ready
          ? '친구가 준비하면 시작할 수 있어요'
          : ready < friends
            ? '지금 시작하면 준비 안 한 친구는 이번 판을 쉬어요'
            : ready > 1
              ? '모두 준비됐어요. 시작하기를 누르세요'
              : '친구가 준비됐어요. 시작하기를 누르세요'
      : !ok
        ? ''
        : playing
          ? '지금은 게임 중이에요. 끝나면 다음 판부터 같이 해요'
          : peerLink.mine.rdy
            ? '방장이 시작하면 대전이 시작돼요'
            : '과일 친구를 고르고 준비 완료를 눌러 주세요');
  const card = $('duoCard'),
    w = friends === 1 && !match.quick ? whoOf(findPeer(host ? match.guests[0] : match.to)?.presence) : null,
    e = w && friendOf(w),
    twin = w && oldTwin(w);
  card.hidden = !e && !twin;
  if (twin) askTwin(card, w, twin);
  else if (e) friendCard(card, `${w.n}님과`, e);
  const his = friends === 1 && findPeer(host ? match.guests[0] : match.to)?.presence.bs | 0;
  // 이번 주 축제 점수가 있으면 그것을, 없으면 혼자 하기 최고 기록을 견준다
  if (!match.quick) for (const p of host ? match.guests : [match.to]) festMeet(nickOf(findPeer(p)), findPeer(p)?.presence.fs);
  const F = festNow(),
    pal = friends === 1 && !match.quick && festRank(F).find((r) => r[0] === seats[1].n);
  $('bests').hidden = !his && !pal;
  if (pal) $('bests').textContent = `이번 주 ${F.name} · 나 ${festBest(F.id)}점, ${pal[0]} ${pal[1]}점`;
  else if (his) $('bests').textContent = `혼자 하기 최고 기록 · 나 ${getBest('solo')}점, ${seats[1].n} ${his}점`;
  drawWaitPals(seats);
}
/** 이 방에서 할 게임. 친구는 방장이 고른 것을 따른다 */
function roomGame() {
  const k = match.host ? match.gm : findPeer(match.to)?.presence.gm;
  return Object.hasOwn(MODES, k) ? k : 'suika';
}
/** 방장이 직접 고르지 않았는데 둘이 하는 놀이로 되어 있으면, 셋이 되거나 옛 버전 친구가 오면 클래식으로 바꿔 둔다 */
function fitMode() {
  const M = MODES[match.gm];
  if (match.picked || view !== 'wait' || !M?.neo) return;
  if (match.guests.length < M.max && !match.guests.some((id) => findPeer(id) && !(findPeer(id).presence.ver >= PROTO))) return;
  match.gm = 'suika';
  sendState({ gm: 'suika' });
}
/** 방장: 지금 고른 놀이를 시작할 수 없는 까닭. 없으면 빈 글자 */
function startBlock(gm = match.gm) {
  const M = MODES[gm],
    ids = match.guests.filter((id) => findPeer(id)?.presence.rdy);
  if (M.neo && ids.some((id) => !(findPeer(id).presence.ver >= PROTO))) return '친구의 앱이 옛 버전이에요. 새로고침해 달라고 하거나 클래식을 골라 주세요';
  if (ids.length > M.max - 1) return `${M.name}은 ${M.max}명이 하는 놀이예요. 다른 놀이를 골라 주세요`.replace(/(기|스|소)은/, '$1는');
  return '';
}
$('wGs').onclick = (e) => {
  const k = e.target.closest('[data-g]')?.dataset.g;
  if (!k || !match.host) return;
  match.gm = k;
  match.picked = true;
  sendState({ gm: k });
  waitDraw();
};
$('wRdy').onclick = () => {
  if ($('wRdy').disabled) return;
  sendState({ rdy: !peerLink.mine.rdy, ch: myChar });
  sfx('click');
  waitDraw();
};
function hostStart(again) {
  const first = view === 'wait' || again === true;
  if (first && startBlock()) return view === 'wait' ? waitDraw() : undefined;
  match.again = false;
  if (first && match.gm === 'omok') return hostStartOmok();
  if (first && (match.gm === 'coop' || match.gm === 'help')) return hostStartCoop(match.gm);
  const
    ids = first ? match.guests.filter((id) => findPeer(id)?.presence.rdy) : [match.guest]; // 준비한 친구만 시작
  if (!ids.length || !findPeer(ids[0])) return first ? waitDraw() : undefined;
  match.round++;
  const seed = (Math.random() * 1e9) | 0,
    seats = [
      { id: peerLink.id, n: myNick(), c: myChar },
      ...ids.map((id) => ({ id, n: nickOf(findPeer(id)), c: charOf(findPeer(id).presence) })),
    ],
    party = seats.length > 2;
  match.guest = party ? null : ids[0];
  match.pal = party ? null : whoOf(findPeer(ids[0])?.presence);
  match.keep = null;
  match.gone = 0;
  if (first) newSeries([myChar, 0]);
  sendState({
    round: match.round,
    ...setSeats(seats), // 이번 게임에 들어가는 사람들(자리 순서 = 공격 순서)
    pl: 1,
    rv: null,
    gm: match.gm,
    cs: null,
    co: null,
    ms: null,
    mrl: null,
    mout: null,
    mres: null,
    seed,
    mr: series.n, // 3판 2선승 중 몇 번째 라운드인지
    sw: series.wins, // 지금까지 라운드 승수 [방장, 친구]
    ch: myChar,
    res: null,
    out: null,
    rl: null,
    at: null,
    g: match.round,
    s: 0,
    b: '',
    a: 0,
    tg: 1, // 줄다리기를 점수 차이로 하는 버전이라는 표시
    d: null,
    dq: null,
    f: null,
    x: null,
    e: null,
    v: null,
    tx: null,
    ak: null,
  });
  startGame('online', {
    rule: MODES[match.gm].rule,
    seed,
    names: [myNick(), seats[1].n],
    chars: [myChar, seats[1].c],
    party: party ? orderFrom(seats, 0) : null,
  });
}
$('wGo').onclick = hostStart;
function onPeers(ps) {
  roomPeers = ps;
  const myId = peerLink.id;
  if (match.host) {
    welcomeBack(ps, myId);
    ps = roomPeers; // 자리를 넘겨준 옛 주소는 빠져 있다
    for (const id of match.guests) {
      if (!match.guests.includes(id)) continue; // 이 바퀴에서 이미 뺀 사람
      const o = findPeer(id);
      if (o?.presence.aw) match.lostAt[id] ||= Date.now(); // 잠깐 나감: 돌아올 때까지 기다린다
      else if (o && o.presence.to === myId) delete match.lostAt[id];
      else if (o) {
        // 돌아오던 중에 스스로 나갔으면 아직 비워 두고 기다리던 옛 자리도 함께 뺀다
        const w = match.whos[id];
        for (const x of [...match.guests]) if (x === id || (w && match.whos[x] === w)) removeGuest(x);
      } else match.lostAt[id] ||= Date.now();
    }
    match.gone = (match.guest && match.lostAt[match.guest]) || 0;
    if (mini?.mode === 'online' && !mini.done) match.gone = match.regroup > Date.now() && Object.keys(match.lostAt).some((id) => seatOf(id) >= 0 && !mini.left.has(id)) ? Date.now() : 0;
    for (const o of ps)
      if (!o.sameTab && o.presence.m === 'join' && o.presence.to === myId && !match.guests.includes(o.peer) && match.guests.length < PARTY_MAX - 1)
        match.guests = [...match.guests, o.peer];
    fitMode();
    syncRoster();
  } else if (match.to) {
    const h = findPeer(match.to),
      p = h?.presence;
    if (!h || p.aw || p.m !== 'host') {
      if (h && !p.aw && canInherit()) match.hostLeft ||= Date.now();
      else if (h && !p.aw) {
        if (game && (!game.done || game.mid)) {
          if (game.party) finishParty(null, '방장이 나가서 게임이 끝났어요');
          else finishGame(0, '상대가 나갔어요', true);
        }
        abortMini('방장이 나가서 게임이 끝났어요');
        if (view === 'wait') {
          // 내 자리로 돌아가던 참이면 남은 친구가 방을 이어받을 테니 그 방을 다시 찾아간다
          if (match.known && !match.in && !match.quick) return enter(match.to.slice(6), match.who);
          leaveRoom();
          $('lState').textContent = '방장의 연결이 끊겼어요. 방장이 돌아오면 아래 버튼으로 다시 들어갈 수 있어요';
        } else if ((game || mini) && !match.quick) {
          $('again').disabled = true;
          $('again').textContent = '방장이 나갔어요';
        }
      } else match.gone ||= Date.now();
      if (view === 'wait') waitDraw(match.gone ? '방장과 다시 연결하고 있어요' : undefined);
    } else {
      if (match.gone && view === 'wait') {
        match.gone = 0;
        waitDraw();
      }
      match.gone = 0;
      match.hostLeft = 0;
      match.hp = p;
      if ((+p.gen || 0) > match.gen) match.gen = +p.gen;
      if (p.round === match.round) syncSeats(p.seats);
      if (Object.hasOwn(GONE, p.gm) && view === 'wait') return leaveGone(p.gm);
      const gs = Array.isArray(p.guests) ? p.guests : [];
      if (gs.includes(myId)) {
        if (!match.in) rememberRoom(match.to.slice(6), false);
        match.in = true;
        match.full = false;
        if (peerLink.mine.rj && (!match.back || match.back.lobby)) sendState({ rj: null });
      } else if (gs.length >= PARTY_MAX - 1 && view === 'wait' && !match.in) {
        // 있던 사람이면 꽉 찬 것은 내 옛 자리 때문이다. 방장이 그 자리를 넘겨줄 때까지 기다린다
        if (!match.known) return fullRoom();
        match.full = true;
        return waitDraw('내 자리로 돌아가고 있어요');
      }
      const r = +p.round || 0,
        seats = Array.isArray(p.seats) ? p.seats.slice(0, PARTY_MAX) : [];
      if (match.in) resumeGuest(p, seats);
      if (!p.pl && r < match.base) match.base = r; // 방장이 방을 다시 열면서 판 번호가 앞으로 돌아갔다
      // 내 자리는 그대로인데 담아 둔 판이 없다(세는 중이나 라운드 사이에 새로고침): 이번 라운드를 빈 판으로 다시 시작한다
      const k = seats.findIndex((q) => q?.id === myId),
        late = match.known && !match.back && !game && !mini && view === 'wait' && p.pl && r === match.base && k >= 0 && p.res?.r !== r && p.mres?.r !== r && !(Array.isArray(p.out) && p.out.includes(myId)) && !(Array.isArray(p.mout) && p.mout.includes(k));
      if (match.in && (r > match.base || late)) {
        match.base = r;
        if (seats.some((q) => q?.id === myId)) {
          if (Object.hasOwn(GONE, p.gm)) return leaveGone(p.gm);
          if (p.gm === 'omok') guestStartOmok(p, seats, r);
          else if (p.gm === 'coop' || p.gm === 'help') guestStartCoop(p, seats, r);
          else guestStart(h, seats, r), late && skipPast(p);
        }
      }
      if (p.pl && r === match.round) match.seenPl = true;
      if (match.in && lostRound(p, r)) {
        // 혼자 남은 판에 갇히지 않게 방장을 따라 대기실로 간다
        store.set('suika-play', null);
        showScreen('wait');
        waitDraw(p.pl ? undefined : Date.now() - (match.slept || 0) < 20000 ? OVER : '방장이 대기실로 돌아갔어요');
      }
      if (game?.mode === 'online' && !game.party && !game.done && p.res?.r === match.round) {
        readOpp();
        const w = p.res.w === 't' ? 2 : p.res.w === 'g' ? 0 : 1,
          s = p.res.s;
        // 방장이 정한 마지막 점수를 같이 쓴다. 따로 세면 전송이 늦은 만큼 두 화면의 점수가 달라지고, 서버의 친구 기록에서도 빠진다
        if (Array.isArray(s) && s.every((v) => Number.isInteger(v) && v >= 0 && v < 1e6)) [game.rs, game.me.score] = s;
        finishGame(w, whyText(p.res.y | 0, w));
      }
    }
  }
  // 누가 들어오거나 과일을 바꾸거나 준비하면 대기실 화면을 고친다
  if (view === 'wait' && !(match.gone && !match.host)) {
    const playing = !match.host && findPeer(match.to)?.presence.pl;
    if (match.sig !== waitSig(waitSeats(), playing) && (match.host || match.to)) waitDraw();
  }
  if (game?.mode === 'online' && !game.done && !game.party) readOpp();
  drawRematch();
  hearPals();
}
/** 스스로 나간 방장의 방을 남은 친구가 이어받을 수 있는지: 대기실이거나 셋 이상이 하던 판 */
function canInherit() {
  const p = match.hp;
  if (!match.in || !(p?.nv >= NETV)) return false;
  const k = playKind();
  return view === 'wait' || ((k === 'party' || k === 'omok') && (p.guests || []).length > 1);
}
const OVER = '자리를 비운 사이에 그 판은 끝났어요. 준비하면 다시 시작해요';
/** 친구 쪽: 내가 하던 판이 방장에게는 없는지. 방장이 시작하는 중이나 라운드 사이에 새로고침했거나, 오래 끊긴 사이에 나 없이 끝났다 */
function lostRound(p, r) {
  const g = game || mini,
    n = match.round;
  if (!g || (g.mode !== 'online' && g.net !== 'online') || (g.done && !g.mid) || !match.seenPl) return false;
  if (r > n) return true; // 내 자리가 있었으면 위에서 새 판을 시작했다
  if (p.pl) return false;
  return !!g.mid || !(p.res?.r === n || p.mres?.r === n || (p.g === n && p.co?.ph)); // 제대로 끝났으면 결과 화면이 나온다
}
/** 쪽지: 방장이 가끔 보내는 저장본. 방장을 이어받을 때 쓴다 */
function onNote(id, n) {
  if (id !== match.to || !n || typeof n !== 'object') return;
  if (n.snap && n.snap.round === match.round && (+n.snap.gen || 0) >= (match.gen || 0)) match.snap = n.snap;
}
/** 친구 쪽: 방장이 시작한 라운드에 들어간다 */
function guestStart(h, seats, r) {
  const p = h.presence,
    k = seats.findIndex((q) => q?.id === peerLink.id),
    // 내 다음 자리부터 차례로: 이 순서대로 공격이 돌아간다
    others = [...seats.slice(k + 1), ...seats.slice(0, k)]
      .filter((q) => q && typeof q.id === 'string')
      .map((q) => ({ id: q.id, k: seats.indexOf(q), n: nickOf({ presence: { nick: q.n } }), c: charOf({ ch: q.c }) }));
  Object.assign(match, { seats, seat: k, marks: p.wm || [], pal: others.length > 1 ? null : whoOf(p) });
  match.round = r;
  sendState({
    rv: null,
    rdy: false, // 시작되면 다음 경기를 위해 준비를 푼다
    g: r,
    s: 0,
    b: '',
    a: 0,
    tg: 1,
    at: null,
    d: null,
    dq: null,
    f: null,
    x: null,
    e: null,
    v: null,
    tx: null,
    ak: null,
  });
  // 라운드 정보는 방장 것을 따른다(친구 쪽에서는 순서를 뒤집는다)
  const sw = Array.isArray(p.sw) ? p.sw : [0, 0];
  series = {
    wins: [Math.min(2, sw[1] | 0), Math.min(2, sw[0] | 0)],
    n: Math.max(1, p.mr | 0),
    chars: [myChar, charOf(p)],
  };
  startGame('online', {
    rule: MODES[p.gm]?.rule || 'classic',
    seed: p.seed | 0,
    names: [myNick(), nickOf(h)],
    party: others.length > 1 ? others : null,
  });
}
/** 라운드 도중에 빈 판으로 다시 들어왔을 때: 이미 지나간 공격, 방해, 말은 받지 않는다 */
function skipPast(p) {
  const last = (x) => (Array.isArray(x) && +x.at(-1)?.[0]) || 0;
  if (!game) return;
  for (const o of game.party || [game]) {
    const q = game.party ? stateOf(o.id) : p;
    Object.assign(o, { ra: Math.min(9999, (game.party ? q?.at?.[peerLink.id] : q?.a) | 0), rx: last(q?.x), re: (Array.isArray(q?.e) && +q.e[0]) || 0 });
  }
}
/** 받은 판 모양을 지금 그리는 과일들과 이어서 부드럽게 움직이게 한다 */
function mergeRemote(cur, packed) {
  const old = new Map(cur.map((f) => [f.id, f]));
  return unpackBoard(packed).map((f) => {
    const o = old.get(f.id);
    return o && o.l === f.l
      ? Object.assign(o, { tx: f.x, ty: f.y, a: f.a })
      : Object.assign(f, { tx: f.x, ty: f.y });
  });
}
const glideRemote = (fs, dt) => {
  const q = Math.min(1, dt * 14);
  for (const f of fs) {
    f.x += (f.tx - f.x) * q;
    f.y += (f.ty - f.y) * q;
  }
};
/** 상대 화면에 보여 줄 내 상태: 필살 게이지, 피버, 콤보, 위험도, 나에게 올 씨앗, 조합 게이지 */
const foeWire = (b) => [Math.floor(b.isLab ? b.lab : b.sp), b.fever > 0 ? Math.ceil(b.fever) : 0, b.ct > 0 ? b.combo : 0, Math.round(dangerOf(b) * 100), b.pend];
const readFoe = (a) => {
  const n = (i, m) => Math.max(0, Math.min(m, a[i] | 0));
  return { sp: n(0, 100), fever: n(1, 20), combo: n(2, 99), danger: n(3, 100) / 100, pend: n(4, 99) };
};
/** 판이 얼마나 위험한지 0~1. 선까지 찬 정도와 선을 넘긴 시간을 본다 */
function dangerOf(b) {
  let top = b.H;
  for (const f of b.fs) if ((f.age ?? 9) > 0.8) top = Math.min(top, f.y - f.r);
  return Math.max(0, Math.min(1, b.over > 0 ? 0.8 + b.over / 10 : Math.max(0, (b.H - top) / (b.H - b.line) - 0.35) * 1.2));
}
/** 친구 쪽: 멈췄다 이어지면 경기 시계가 조금씩 어긋날 수 있다. 0.4초 넘게 다르면 방장 시계에 맞춘다(카오스 환경이 같은 때 온다) */
function syncClock(p) {
  if (match.host || !Number.isFinite(p?.ht) || !game?.live || game.holdTo > Date.now()) return;
  const d = p.ht + (peerLink.rtt.get(match.to) || 0) / 2000 - game.t;
  if (Math.abs(d) > 0.4 && Math.abs(d) < 120) game.t0 -= d * 1000;
}
function readOpp() {
  const p = findPeer(match.host ? match.guest : match.to)?.presence;
  if (!p || p.g !== match.round || !game) return null;
  syncClock(p);
  game.rs = Math.max(0, Math.min(999999, p.s | 0));
  if (Array.isArray(p.c)) game.rc = p.c;
  if (Array.isArray(p.st)) game.foe = readFoe(p.st);
  if (p.tg) game.rp = game.rs; // 예전 버전은 보내지 않으므로 그때는 줄다리기 없이 한다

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
  if (game.me.skills) {
    // 같은 행동이 여러 번 와도 번호마다 한 번만 처리되고, 답은 다음 전송에 바로 실린다
    if (Array.isArray(p.tx)) for (const t of p.tx.slice(0, 6)) if (t && !game.me.seen.has(t.id)) game.me.handleTx(t), (lastSentAt = 0), (urgent = true);
    if (Array.isArray(p.ak)) for (const q of p.ak) game.me.handleAck(q);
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
    game.remote = mergeRemote(game.remote, p.b);
  }
  return p;
}
/** 판이 끝난 까닭. y: 0 선을 넘음, 1 시간, 2 줄다리기. w: 0 내가 이김, 1 내가 짐, 2 비김. 한 폰으로 둘이 할 때는 이긴 쪽에서 본 말로 쓴다 */
const whyText = (y, w, two = false) =>
  y === 1 ? '시간이 끝났어요'
  : y === 2 ? (w === 1 && !two ? '줄다리기에서 끝까지 끌려갔어요(400점 차이)' : '줄다리기로 끝까지 끌어왔어요(400점 차이)')
  : two ? '과일이 선을 넘었어요' : w === 2 ? '둘 다 거의 같이 선을 넘었어요' : w ? '내 과일이 선을 넘었어요' : '상대 과일이 선을 넘었어요';
let lastSentAt = 0,
  urgent = false; // 답을 바로 보내야 할 때
function tickOnline(now) {
  if (game.party) return tickParty(now);
  // 매 틱
  const b = game.me,
    over = game.t >= LIMIT;
  if (b.dead) game.deadT ??= +game.t.toFixed(2);
  if (now - lastSentAt > 100 || (b.dead && !game.sd)) {
    lastSentAt = now;
    if (b.dead) game.sd = true;
    sendState({
      g: match.round,
      s: b.score,
      b: b.pack(),
      a: b.sent,
      tg: 1,
      tx: b.txWire(),
      ak: b.ackWire(),
      x: game.xs,
      c: [b.merges, b.made[9], b.made[10]], // 함께 미션에 쓰는 내 기록
      v: b.fever > 0 ? 1 : null,
      d: b.dead ? 1 : null,
      dq: game.deadT ?? null, // 탈락한 시각(게임 시계)
      f: over || b.dead ? 1 : null,
      st: foeWire(b),
      ht: match.host && !(game.holdTo > now) ? +game.t.toFixed(2) : null,
    });
    if (urgent || b.out.size) peerLink.flush();
    urgent = false;
  }
  if (game.done) return;
  savePlay();
  if (match.gone && now - match.gone > graceGame())
    return finishGame(3, '연결이 너무 오래 끊겼어요');
  const p = readOpp();
  if (match.host) {
    let w = null,
      y = 0;
    if (b.dead || p?.d) {
      // 거의 동시에 끝났을 수 있으니 상대 소식을 잠깐 기다렸다가 먼저 끝난 쪽을 진 것으로 한다
      game.judgeAt ??= now + Math.min(1200, 350 + (peerLink.rtt.get(match.guest) || 0));
      if (now >= game.judgeAt || (b.dead && p?.d)) {
        if (!(b.dead && p?.d)) w = b.dead ? 'g' : 'h';
        else if (!Number.isFinite(p.dq)) w = 'g';
        else w = Math.abs(p.dq - game.deadT) < 0.3 ? 't' : p.dq > game.deadT ? 'g' : 'h';
      }
    }
    else if (Math.abs(tugNow()) >= 1) {
      y = 2;
      w = tugNow() > 0 ? 'h' : 'g';
    } else if (over && (p?.f || game.t > LIMIT + 2)) {
      y = 1;
      w = b.score === game.rs ? 't' : b.score > game.rs ? 'h' : 'g';
    }
    if (w) {
      sendState({
        res: {
          r: match.round,
          w,
          y,
          s: [b.score, game.rs], // 마지막 점수 [방장, 친구]
        },
      });
      const k = w === 't' ? 2 : w === 'h' ? 0 : 1;
      finishGame(k, whyText(y, k));
    }
  } else {
    // 승패는 방장이 정한다. 방장 판정이 한참 안 오면 그때만 스스로 정한다
    if (b.dead) {
      game.dt ??= now;
      if (now - game.dt > 8000 && !match.gone) finishGame(1, whyText(0, 1));
    } else if (game.t > LIMIT + 8 && !match.gone)
      finishGame(b.score === game.rs ? 2 : b.score > game.rs ? 0 : 1, '시간이 끝났어요');
  }
}


/* ---------- 재대결: 결과 화면에서 바로 ---------- */
/*
 * 둘 다 '한 판 더'를 누르면 대기실을 거치지 않고 시작한다. 친구가 누르는 것이 곧 준비 완료이므로,
 * 친구가 준비하기 전에는 방장이 시작할 수 없다는 규칙은 그대로다. 과일을 바꾸고 싶으면 대기실로 간다
 */
function askRematch() {
  match.again = true;
  const lost = game?.lost;
  rerollChar();
  sendState({ rv: lost ? 1 : null, ch: myChar, ...(match.host ? {} : { rdy: true }) });
  sfx('click');
  drawRematch();
}
/** 결과 화면의 단추를 상황에 맞게 바꾸고, 모두 눌렀으면 방장이 시작한다 */
function drawRematch(mode) {
  const g = game || mini;
  if (mode) (match.again = false), g && (g.net_ = mode);
  if (!g?.done) return;
  const on = (mode || g.net_ || g.mode) === 'online',
    b = $('again');
  delete b.dataset.next;
  $('toRoom').hidden = !on;
  $('toRoom').textContent = match.quick ? '다른 상대 찾기' : '과일이나 놀이 바꾸기';
  if (!on) {
    b.disabled = false;
    b.textContent = '한 판 더';
    return;
  }
  const here = match.host ? match.guests.filter((id) => findPeer(id)) : [],
    ready = here.filter((id) => findPeer(id).presence.rdy),
    alive = match.host ? !!peerLink.code : findPeer(match.to)?.presence.m === 'host',
    foe = match.quick ? '상대' : '친구';
  // 모르는 사이라서 상대가 나가면 기다릴 까닭이 없다: 큰 단추가 바로 다음 상대를 찾는다
  if (match.quick && (!alive || (match.host && !here.length))) {
    $('toRoom').hidden = true;
    b.disabled = false;
    b.textContent = '다른 상대 찾기';
    b.dataset.next = 1;
    return;
  }
  $('toRoom').disabled = !alive;
  b.disabled = !alive || match.again || (match.host && !here.length);
  b.textContent = !alive ? '방장이 나갔어요' : match.host && !here.length ? '친구가 나갔어요' : match.again ? (match.host && here.length > 1 ? `친구를 기다려요 (${ready.length}/${here.length})` : foe + '를 기다려요…') : match.host && ready.length ? foe + '가 한 판 더 하재요!' : g.lost ? '복수전 하기' : '한 판 더';
  if (match.host && match.again && here.length && ready.length === here.length && !$('end').hidden) hostStart(true);
}
const nextFoe = () => (leaveRoom(), startQuick());
$('toRoom').onclick = () => {
  if (match.quick) return nextFoe();
  if (match.again && !match.host) sendState({ rdy: false });
  match.again = false;
  sendState({ rv: game?.lost ? 1 : null });
  showScreen('wait');
  waitDraw();
  rerollChar();
};
setInterval(() => match.again && drawRematch(), 1000);

/* ---------- QR로 초대 ---------- */
function drawQr() {
  const el = $('qr');
  if (!el || typeof qrcode === 'undefined') return;
  const u = linkOf();
  if (el.dataset.u === u) return;
  el.dataset.u = u;
  const q = qrcode(0, 'M');
  q.addData(u);
  q.make();
  const n = q.getModuleCount(),
    c = document.createElement('canvas'),
    k = 8;
  c.width = c.height = (n + 8) * k; // 둘레에 흰 여백 네 칸(규격)
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.width);
  g.fillStyle = '#173a26';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * k, (y + 4) * k, k, k);
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', '방에 들어오는 QR 코드');
  const p = document.createElement('p');
  p.textContent = '친구 휴대폰 카메라로 비추면 바로 들어와요';
  el.replaceChildren(c, p);
}
if ($('qrB'))
  $('qrB').onclick = () => {
    $('qr').hidden = !$('qr').hidden;
    if (!$('qr').hidden) drawQr();
  };
