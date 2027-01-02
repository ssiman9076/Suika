// 우리 서버(Supabase 실시간) 길: 얼마나 자주, 어떤 순서로 보내는지. 가짜 시계와 가짜 소켓으로 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code = fs.readFileSync(new URL('../js/relay.js', import.meta.url), 'utf8');

/** 시계를 손으로 돌리는 OwnRelay. sent에는 [보낸 시각, 주소, 내용]이 쌓인다 */
function make() {
  let now = 1e6,
    id = 0;
  const jobs = new Map(),
    sent = [];
  class Sock {
    constructor() {
      this.readyState = 1;
      Sock.last = this;
    }
    send(s) {
      const m = JSON.parse(s);
      if (m.event === 'broadcast') sent.push([now - 1e6, m.payload.payload.t, atob(m.payload.payload.b)]);
    }
    close() {}
  }
  const ctx = vm.createContext({
    WebSocket: Sock, atob, btoa, encodeURIComponent, JSON, Math, Map, Set, String, Uint8Array, Object,
    Date: { now: () => now },
    setTimeout: (f, ms) => (jobs.set(++id, [now + Math.max(0, ms), f]), id),
    clearTimeout: (i) => jobs.delete(i),
    setInterval: () => 0, clearInterval() {},
  });
  vm.runInContext(code + ';globalThis.OwnRelay=OwnRelay', ctx);
  const r = new ctx.OwnRelay({ url: 'http://x', anonKey: 'k' }, 'room');
  Sock.last.onopen();
  Sock.last.onmessage({ data: JSON.stringify({ topic: r.topic, event: 'phx_reply', ref: '1', payload: { status: 'ok' } }) });
  assert.equal(r.connected, true);
  return {
    r, sent,
    say: (t, s, soon) => r.publish(t, new TextEncoder().encode(s), soon),
    /** ms만큼 흐르게 하고, 그사이 예약된 일을 제때 한다 */
    pass(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...jobs].filter(([, [at]]) => at <= end).sort((a, b) => a[1][0] - b[1][0])[0];
        if (!next) break;
        jobs.delete(next[0]);
        now = Math.max(now, next[1][0]);
        next[1][1]();
      }
      now = end;
    },
  };
}

test('판 모양은 아무리 자주 바뀌어도 한 주소로 1초에 다섯 번까지, 늘 가장 새것을 보낸다', () => {
  const k = make();
  for (let i = 0; i < 200; i++) k.say('h', 's' + i, false), k.pass(50);
  assert.ok(k.sent.length <= 51 && k.sent.length >= 45, String(k.sent.length));
  const no = k.sent.map((x) => +x[2].slice(1));
  assert.deepEqual(no, [...no].sort((a, b) => a - b));
  k.pass(300);
  assert.equal(k.sent.at(-1)[2], 's199');
});

test('급한 말이 자주 끼어도 판 모양이 두 배로 나가지 않는다', () => {
  const k = make();
  let soon = 0;
  for (let i = 0; i < 200; i++) {
    k.say('h', 's' + i, false);
    if (i % 20 === 7) k.say('h', 'note', true), soon++;
    k.pass(50);
  }
  const states = k.sent.filter((x) => x[2] !== 'note');
  assert.equal(k.sent.length - states.length, soon);
  assert.ok(states.length <= 51 + soon, `${states.length}번`);
  // 급한 말 둘레를 빼면 판 모양끼리는 0.2초씩 떨어진다
  const gaps = states.slice(1).map((x, i) => x[0] - states[i][0]);
  assert.ok(gaps.filter((g) => g < 200).length <= soon, String(gaps));
});

test('나가기 바로 앞에 기다리던 소식은 사라지지 않고 나가기보다 먼저 간다', () => {
  const k = make();
  k.say('h', 'a', false);
  k.pass(20);
  k.say('h', 'aw', false); // 차례를 기다린다
  k.say('h', 'bye', true);
  assert.deepEqual(k.sent.map((x) => x[2]), ['a', 'aw', 'bye']);
  k.pass(1000);
  assert.equal(k.sent.length, 3);
});

test('예약한 때가 조금 늦어도 옛 모양을 덤으로 보내지 않는다', () => {
  const k = make();
  k.say('h', 'a', false);
  k.pass(50);
  k.say('h', 'b', false);
  // 느린 휴대폰: 예약이 제때 안 불리고 다음 모양이 먼저 왔다
  const late = k.r.timers.get('h');
  assert.ok(late);
  k.r.sentAt.set('h', 0);
  k.say('h', 'c', false);
  k.pass(1000);
  assert.deepEqual(k.sent.map((x) => x[2]), ['a', 'c']);
});

test('끝내면 예약한 것도 나가지 않는다', () => {
  const k = make();
  k.say('h', 'a', false);
  k.say('h', 'b', false);
  k.r.end();
  k.pass(1000);
  assert.deepEqual(k.sent.map((x) => x[2]), ['a']);
});
test('판 모양은 차례를 기다렸다가 보내는 순간에 만든다(묵은 시각과 판을 보내지 않는다)', () => {
  const k = make();
  let n = 0;
  k.r.publish('t', () => new TextEncoder().encode('a' + ++n), false);
  for (let i = 0; i < 5; i++) k.r.publish('t', () => new TextEncoder().encode('a' + ++n), false);
  assert.equal(n, 1); // 기다리는 동안은 만들지 않는다
  k.pass(1000);
  assert.deepEqual([k.sent.map((m) => m[2]), n], [['a1', 'a2'], 2]);
});
