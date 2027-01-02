/**
 * 우리 서버(Supabase 실시간)로 가는 중계 길. 직접 연결이 안 되고 공개 중계(MQTT)도 막혔을 때 쓰는 네 번째 길이다.
 * mqtt 클라이언트와 같은 모양(connected, on, subscribe, publish, end)으로 감싸서 online.js의 중계 코드가 구별 없이 쓴다.
 * 방 하나가 통로 하나를 쓰고, 받는 사람 주소는 내용 옆에 적는다. 내용은 공개 중계와 똑같이 방 코드로 잠겨 있다(seal.js).
 * 무료 요금제는 1초에 100개까지라서, 판 모양은 0.2초에 한 번만 보내고 늦은 것은 새것으로 바꿔 보낸다
 */
const OWN_GAP = 200;
class OwnRelay {
  constructor({ url, anonKey }, room) {
    this.own = true;
    this.connected = false;
    this.fn = {};
    this.subs = new Set();
    this.held = new Map(); // 주소마다 보낼 차례를 기다리는 판 모양
    this.timers = new Map();
    this.sentAt = new Map();
    this.ref = 0;
    this.tries = 0;
    this.sent = 0;
    this.topic = 'realtime:fp-' + room;
    this.url = url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(anonKey) + '&vsn=1.0.0';
    this.dial();
  }
  on(ev, f) {
    this.fn[ev] = f;
    return this;
  }
  raw(event, payload, topic = this.topic) {
    const w = this.ws;
    if (w?.readyState === 1) w.send(JSON.stringify({ topic, event, payload, ref: String(++this.ref), join_ref: topic === this.topic ? '1' : undefined }));
  }
  dial() {
    if (this.dead) return;
    let w;
    try {
      w = this.ws = new WebSocket(this.url);
    } catch {
      return;
    }
    w.onopen = () => {
      this.ref = 0;
      this.raw('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } });
      clearInterval(this.beat);
      this.beat = setInterval(() => this.raw('heartbeat', {}, 'phoenix'), 25000);
    };
    w.onmessage = (e) => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.topic !== this.topic) return;
      if (m.event === 'phx_reply' && m.ref === '1') {
        if (m.payload?.status !== 'ok') return w.close();
        this.connected = true;
        this.tries = 0;
        this.fn.connect?.();
      } else if (m.event === 'phx_error' || m.event === 'phx_close') w.close();
      else if (m.event === 'broadcast' && m.payload?.event === 'm') {
        const p = m.payload.payload;
        if (p && typeof p.b === 'string' && p.b.length < 40000 && this.subs.has(p.t))
          try {
            this.fn.message?.(p.t, Uint8Array.from(atob(p.b), (c) => c.charCodeAt(0)));
          } catch {}
      }
    };
    w.onclose = () => {
      if (this.ws !== w) return;
      this.connected = false;
      clearInterval(this.beat);
      if (!this.dead) this.again = setTimeout(() => this.dial(), [2000, 5000, 15000][Math.min(this.tries++, 2)]);
    };
  }
  subscribe(topics, done) {
    for (const t of [].concat(topics)) this.subs.add(t);
    done?.();
  }
  /** soon: 바로 보내야 하는 것(나가기, 쪽지). 판 모양은 주소마다 0.2초에 한 번, 가장 새것만 */
  publish(t, bytes, soon = true) {
    const wait = (this.sentAt.get(t) || 0) + OWN_GAP - Date.now(),
      old = this.held.get(t);
    if (!soon && wait > 0) {
      this.held.set(t, bytes);
      if (!this.timers.has(t))
        this.timers.set(t, setTimeout(() => {
          const b = this.held.get(t);
          this.drop(t);
          if (b && this.connected) this.put(t, b); // 만드는 함수면 보내는 지금 만든다
        }, wait));
      return;
    }
    this.drop(t); // 예약해 둔 것을 지우지 않으면 예약이 둘이 되어 두 배로 보낸다
    // 급한 것은 기다리던 소식 뒤에 나가야 한다(나가기 바로 앞의 '잠깐 자리 비움'이 사라지지 않게). 판 모양은 새것만 보내면 된다
    if (soon && old) this.put(t, old);
    this.put(t, bytes);
  }
  /** 기다리던 것이 있으면 지금 내보낸다 */
  settle(t) {
    const b = this.held.get(t);
    this.drop(t);
    if (b && this.connected) this.put(t, b);
  }
  drop(t) {
    clearTimeout(this.timers.get(t));
    this.timers.delete(t);
    this.held.delete(t);
  }
  put(t, bytes) {
    if (typeof bytes === 'function') bytes = bytes();
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    this.sentAt.set(t, Date.now());
    this.sent++;
    this.raw('broadcast', { type: 'broadcast', event: 'm', payload: { t, b: btoa(s) } });
  }
  end() {
    this.dead = true;
    this.connected = false;
    for (const t of [...this.timers.keys()]) this.drop(t);
    clearTimeout(this.again);
    clearInterval(this.beat);
    this.ws?.close();
  }
}
