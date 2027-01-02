// 로그인한 기기에서 친구와의 이야기(x), 연승(st), 함께 만든 과일(fu)이 맞추는 동안 옛것으로 돌아가거나 사라지지 않는지
// v33을 내기 전 따로 한 검증에서 나온 결함들이다. 게임이 쓰는 함수를 그대로 불러 쓴다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { root } from './harness.mjs';
const read = (f) => fs.readFileSync(root + 'js/' + f, 'utf8');
const plain = (x) => JSON.parse(JSON.stringify(x));
const KEY = ['e30', Buffer.from('{"role":"anon"}').toString('base64url'), 'x'].join('.');
/** 휴대폰 한 대: store.js, people.js, bond-rules.js, 협동 합체 규칙, 그리고 맞추기 */
function phone(t = 1.8e12) {
  const bag = new Map([['sb-x-auth-token', '{}']]),
    ls = new Proxy({ getItem: (k) => bag.get(k) ?? null, setItem: (k, v) => void bag.set(k, String(v)), removeItem: (k) => void bag.delete(k) }, { ownKeys: () => [...bag.keys()], getOwnPropertyDescriptor: (_, k) => (bag.has(k) ? { enumerable: true, configurable: true, value: bag.get(k) } : undefined) }),
    clock = { t };
  class FakeDate extends Date {
    constructor(...a) { super(...(a.length ? a : [clock.t])); }
    static now() { return clock.t; }
  }
  const w = {
    FP_SUPABASE: { url: 'https://x.supabase.co', anonKey: KEY }, supabase: { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: {} } } }), signOut: async () => ({}) }, rpc: async () => ({ data: null, error: null }) }) },
    URL, URLSearchParams, atob, crypto: webcrypto, console, Date: FakeDate, Uint8Array, location: { search: '', hash: '', origin: 'https://g', pathname: '/' }, localStorage: ls,
    setTimeout: () => 1, clearTimeout: () => {}, addEventListener: () => {}, match: {}, game: null,
  };
  w.window = w;
  vm.createContext(w);
  const run = (s) => vm.runInContext(s, w),
    rules = read('coop-rules.js'),
    take = (from, to) => rules.slice(rules.indexOf(from), rules.indexOf(to));
  run(read('store.js') + ';globalThis.store=store');
  run(take('const FUSIONS = [', 'class FusionWatch') + take('const FUSE_KEEP', '/* ---------- 이번 주 합동 미션') + ';globalThis.F={FUSIONS,addFused,trimFused,fusedOf}');
  run(read('account.js')), run(read('cloud.js'));
  run('{const set=store.set;store.set=(k,v)=>{set.call(store,k,v);if(/^suika-rec$|^fp-coop$/.test(k))CLOUD.touch();}}'); // session.js와 같은 연결
  run('const nickOf=(p)=>p?.presence?.nick||"친구";const findPeer=()=>null;' + read('people.js') + read('bond-rules.js') + ';' + read('extra.js').match(/const addStreak = .*\n/)[0] + ';globalThis.X={editRec,whoOf,addDuel,addStreak,friendsList,bondXp,bondOf}');
  const P = { w, X: w.X, F: w.F, clock, who: w.X.whoOf({ nick: '민수', pid: 'a'.repeat(16) }), rec: () => plain(Object.values(w.store.get('suika-rec', {}))[0] || null) };
  /** 대전 한 판. js/game.js의 finishMatch와 같은 차례: 전적 → 연승 → 이야기 */
  P.duel = (r, his, low = 0) => {
    clock.t += 600000;
    w.X.editRec(P.who, (e) => void (e.r[r]++, (e.at = clock.t)));
    w.X.addStreak(P.who, r);
    w.X.editRec(P.who, (e) => void (e.x = w.X.addDuel(e.x, { at: clock.t, w: r, my: 0, his, gap: 5, low, streak: e.st?.w === 0 ? e.st.n : 0, week: 2900 })));
  };
  P.fuse = (id, n, name = '민수', p = '@' + 'a'.repeat(16)) => {
    const g = w.store.get('fp-coop', { v: 1, stars: 0, claimed: [], at: {} }),
      r = w.F.addFused(g.fu, `${id}|g${n.toString(36)}~1`, { n: name, p, a: clock.t + n, s: 1, m: '복숭아' });
    w.store.set('fp-coop', { ...g, fu: r.all });
  };
  return P;
}
test('한 경기가 전적·연승·이야기를 차례로 적어도, 맞춘 뒤 마지막에 적은 것이 남는다', () => {
  // 이기고 지는 차례와 친구의 캐릭터를 바꿔 가며. 예전에는 글자가 더 큰 옛것이 이겨 되돌아갔다
  for (const list of [[[0, 7], [1, 1]], [[0, 5], [0, 2], [1, 7], [0, 3], [1, 1], [0, 6], [0, 0], [1, 4]], Array.from({ length: 12 }, () => [0, 9])]) {
    const P = phone();
    for (const [r, his] of list) {
      P.duel(r, his);
      const was = P.rec();
      P.w.CLOUD.apply({ v: 2, epoch: 0 }); // 5초 뒤 저절로 맞추기와 같은 일
      const now = P.rec();
      assert.deepEqual([now.r, now.st, now.x], [was.r, was.st, was.x]);
    }
  }
});
test('두 기기에서 따로 놀아도 이야기를 잃지 않는다. 어느 쪽부터 몇 번 맞춰도 같다', () => {
  const A = phone(1.8e12), B = phone(1.8e12 + 7000);
  A.duel(0, 3, 120), A.duel(0, 3), A.duel(1, 5);
  B.duel(1, 2), B.duel(0, 1, 40);
  const a = plain(A.w.CLOUD.collect()), b = plain(B.w.CLOUD.collect());
  for (let i = 0; i < 2; i++) A.w.CLOUD.apply(b), B.w.CLOUD.apply(a);
  const x = A.rec().x;
  assert.deepEqual(x, B.rec().x);
  assert.equal(x.h.length, 5, '다섯 경기가 모두 남는다');
  assert.ok(x.h.every((v, i) => !i || v[0] > x.h[i - 1][0]), '때 차례대로');
  assert.deepEqual([x.cb, x.bs, x.fc], [120, 2, { 1: [1, 0], 2: [0, 1], 3: [2, 0], 5: [0, 1] }]);
  assert.deepEqual(A.rec().r, [3, 2, 0]);
  assert.equal(x.d, 1.8e12 + 600000, '처음 만난 날은 이른 쪽');
});
test('함께 만든 과일의 기록은 아무리 오래 해도 끝없이 늘지 않고, 처음 것과 최근 것은 남는다', () => {
  const A = phone(), B = phone();
  for (let n = 0; n < 1200; n++) A.fuse(A.F.FUSIONS[n % 5].id, n);
  const size = (P) => JSON.stringify(P.w.CLOUD.collect()).length,
    n = (P) => Object.keys(P.w.store.get('fp-coop').fu).length;
  assert.ok(size(A) < 20000, `${size(A)}바이트(서버 한도는 262,144)`);
  const was = n(A);
  B.w.CLOUD.apply(plain(A.w.CLOUD.collect())), A.w.CLOUD.apply(plain(B.w.CLOUD.collect()));
  assert.deepEqual([n(A), n(B)], [was, was], '맞춰도 되살아나지 않는다');
  const f = A.F.fusedOf(A.w.store.get('fp-coop').fu, 'twin');
  assert.equal(f.first.a, 1.8e12);
  assert.equal(f.n, 240, '모두 몇 번인지는 그대로 센다');
});
test('다른 친구와 많이 만들어도, 이 친구와 처음 만든 기록은 남는다', () => {
  const A = phone();
  A.fuse('twin', 1, '가가', '@' + 'b'.repeat(16));
  A.fuse('twin', 2, '나나', '@' + 'c'.repeat(16));
  for (let n = 3; n < 60; n++) A.fuse('twin', n);
  const fu = Object.values(A.w.store.get('fp-coop').fu);
  assert.deepEqual([...new Set(fu.map((v) => v.n))].sort(), ['가가', '나나', '민수']);
  assert.ok(fu.length <= 12);
});
test('함께 만들기만 한 친구도 친구 목록에 나오고 단짝 단계가 쌓인다', () => {
  const A = phone();
  A.X.editRec(A.who, (e) => void (e.co = { m: 0, l: 0, w: 0, p: 4, c: 4, t: 900 })); // 그림만 보는 쪽: 합체 수를 모를 수 있다
  const s = A.X.friendsList()[0];
  assert.equal(s?.n, '민수');
  assert.ok(A.X.bondOf(A.X.bondXp(s.r, s.co)).lv >= 2);
});
