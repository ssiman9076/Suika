// 놀이 통계: 이 기기에만 세는 값과 계산
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('../js/metrics.js', import.meta.url), 'utf8');
const make = (saved) => {
  const box = { 'fp-stat': saved };
  let now = Date.UTC(2027, 0, 1, 3);
  const D = class extends Date {
    constructor(...a) { super(...(a.length ? a : [now])); }
    static now() { return now; }
  };
  const ctx = vm.createContext({ Date: D, Math, JSON, Object, Number, setTimeout: (f) => (f(), 0), clearTimeout() {}, localStorage: { setItem: (k, v) => void (box[k] = JSON.parse(v)) }, store: { get: (k, d) => box[k] ?? d, set: (k, v) => ((box[k] = JSON.parse(JSON.stringify(v))), true) }, dayKey: (d) => d.toISOString().slice(0, 10) });
  vm.runInContext(src.slice(0, src.indexOf('const STAT_NAME')), ctx);
  return { STAT: vm.runInContext('STAT', ctx), box, go: (s) => (now += s * 1000), ctx };
};
test('첫 판까지 걸린 시간, 끝낸 판과 나간 판, 논 시간', () => {
  const { STAT, go, box } = make();
  STAT.visit(), go(21), STAT.start('solo'), go(90), STAT.stop(false);
  STAT.start('help'), go(30), STAT.stop(true);
  STAT.add('again');
  const r = STAT.report();
  assert.equal(r.first, 21);
  assert.deepEqual([r.starts, r.ends, r.quit, r.avg, r.again], [2, 1, 0.5, 60, 1]);
  assert.equal(box['fp-stat'].n['quit|help'], 1);
});
test('다음 날·7일 뒤에 왔는지: 아직 그날이 아니면 모른다고 한다', () => {
  const { STAT, go } = make();
  STAT.visit();
  assert.equal(STAT.report().d1, null);
  go(86400), STAT.visit();
  assert.equal(STAT.report().d1, true);
  go(6 * 86400);
  assert.equal(STAT.report().d7, false);
  assert.equal(STAT.report().d30, null);
});
test('비율은 셀 것이 없으면 0%가 아니라 모름이다', () => {
  const r = make().STAT.report();
  for (const k of ['quit', 'avg', 'perDay', 'again', 'invite', 'coop']) assert.equal(r[k], null, k);
});
test('망가진 저장값, 지우기, 이름과 날짜가 끝없이 늘지 않음', () => {
  for (const bad of [5, 'x', [], { v: 1 }, { v: 1, t0: 1, n: { a: -3, b: 'x', c: 2 }, d: [1] }]) assert.ok(make(bad).STAT.report().starts === 0);
  const { STAT, go } = make();
  for (let i = 0; i < 200; i++) STAT.add('k' + i);
  assert.ok(Object.keys(STAT.data.n).length <= 80);
  for (let i = 0; i < 200; i++) STAT.start('solo'), go(86400), STAT.stop(false);
  assert.ok(Object.keys(STAT.data.d).length <= 121);
  STAT.wipe();
  assert.equal(STAT.report().starts, 0);
});
test('이어 하는 판은 새로 시작한 판으로 세지 않고 시간만 잰다', () => {
  const { STAT, go } = make();
  STAT.start('help'), go(40); // 여기서 앱이 꺼졌다 켜졌다
  STAT.start('help', true), go(20), STAT.stop(false);
  const r = STAT.report();
  assert.deepEqual([r.starts, r.ends, r.secs], [1, 1, 20]);
});
test('저장할 자리가 모자라면 이어 할 판을 비우지 않고 통계를 포기한다', () => {
  assert.ok(!/store\.(set|text)\(/.test(src.slice(0, src.indexOf('const STAT_NAME'))));
});
test('어디로도 보내지 않는다', () => {
  assert.ok(!/fetch\(|XMLHttp|sendBeacon|ACCOUNT\.|sendState|supabase/i.test(src));
  const cloud = fs.readFileSync(new URL('../js/cloud.js', import.meta.url), 'utf8');
  assert.ok(!cloud.includes("'fp-stat'"), '계정 저장에도 넣지 않는다');
});
