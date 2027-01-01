// 이번 주 축제의 규칙: 차례, 남은 시간, 별, 여덟 가지 판 규칙
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const read = (f) => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8');
const box = (best = {}) => {
  const ctx = vm.createContext({ Matter: createRequire(import.meta.url)('matter-js'), Math: Object.create(Math, Object.getOwnPropertyDescriptors(Math)), JSON, console, Date, setTimeout: () => 0, navigator: {}, matchMedia: () => ({ matches: true }), document: { getElementById: () => ({}) }, localStorage: { getItem: () => null }, addEventListener() {}, sfx() {}, mergeSound() {}, popSound() {}, tone() {}, getBest: (k) => best[k] || 0 });
  ctx.globalThis = ctx;
  vm.runInContext(['core', 'board', 'rules', 'coop-rules', 'fest-rules'].map(read).join('\n'), ctx);
  return vm.runInContext('({ Board, FESTS, FEST_TIME, festNow, festLeft, festStars, festTotal, festOf, weekNo, SEED, specialDay, dayMark, SPECIAL_DAYS, LUNAR_DAYS })', ctx);
};
const G = box(),
  kst = (s) => Date.parse(s + '+09:00'),
  mk = (id, seed = 7) => {
    const b = new G.Board(360, 520, seed, { solo: true, rule: 'classic', round: 1, fair: true });
    if (id) b.setupFest(id);
    return b;
  };

test('축제: 여덟 가지가 한 주에 하나씩, 여덟 주 동안 겹치지 않는다', () => {
  const w = G.weekNo(kst('2027-01-06T12:00:00'));
  assert.equal(new Set(Array.from({ length: 8 }, (_, i) => G.festNow(w + i).id)).size, 8);
  assert.equal(G.festNow(w).id, G.festNow(w + 8).id);
  assert.equal(new Set(G.FESTS.map((f) => f.id)).size, 8);
  for (const f of G.FESTS) assert.ok(f.star.length === 3 && f.star[0] > 0 && f.star[0] < f.star[1] && f.star[1] < f.star[2], f.id + ' 별 점수가 차례로 커진다');
});
test('축제: 남은 시간은 한국 시각 월요일 0시까지', () => {
  assert.equal(G.festLeft(kst('2027-01-10T23:00:00')), 3600e3);
  assert.equal(G.festLeft(kst('2027-01-04T00:00:00')), 7 * 864e5);
  for (const t of ['2027-01-06T12:00:00', '2027-03-01T00:30:00', '2028-02-29T05:00:00']) {
    const ms = kst(t), end = ms + G.festLeft(ms);
    assert.equal(G.weekNo(end - 1), G.weekNo(ms));
    assert.equal(G.weekNo(end), G.weekNo(ms) + 1);
  }
});
test('축제: 별은 최고 점수에서 계산하고, 여덟 축제를 더한다', () => {
  const f = G.FESTS[0];
  assert.deepEqual([0, f.star[0] - 1, f.star[0], f.star[1], f.star[2], 1e6].map((s) => G.festStars(f, s)), [0, 0, 1, 2, 3, 3]);
  assert.equal(box().festTotal(), 0);
  assert.equal(box({ 'fest-moon': 1e6, ['fest-' + G.FESTS[1].id]: G.FESTS[1].star[0], 'fest-없는것': 9999 }).festTotal(), 4);
  assert.equal(G.festOf('없는 축제'), null);
});
test('축제 규칙: 쌍둥이는 둘씩, 큰손은 큰 과일만, 나머지는 과일 순서를 바꾸지 않는다', () => {
  const list = (b, n = 40) => {
    const l = [b.cur, b.next];
    while (l.length < n) l.push(b.pick());
    return l;
  };
  const twin = list(mk('twin'));
  for (let i = 0; i < twin.length; i += 2) assert.equal(twin[i], twin[i + 1], i + '번째 짝');
  assert.ok(new Set(twin).size > 2);
  assert.ok(list(mk('giant')).every((l) => l >= 2 && l <= 5));
  for (const id of ['moon', 'bounce', 'seed', 'boat', 'combo', 'fever']) assert.deepEqual(list(mk(id)), list(mk(null)), id);
  for (const f of G.FESTS) assert.deepEqual(list(mk(f.id, 99)), list(mk(f.id, 99)), f.id + ': 같은 씨앗이면 같은 순서(도전장)');
});
test('축제 규칙: 달나라는 천천히, 흔들배는 기울고, 씨앗은 쏟아지고, 콤보·피버는 더 준다', () => {
  const fall = (b) => {
      const f = b.add(3, 180, 100);
      for (let i = 0; i < 30; i++) b.step(1 / 60);
      return f.y;
    },
    a = mk('moon'), n = mk(null);
  assert.ok(fall(a) < fall(n) - 20);
  const boat = mk('boat');
  let left = 0, right = 0;
  for (let i = 0; i < 60 * 8; i++) boat.step(1 / 60), (left = Math.min(left, boat.engine.gravity.x)), (right = Math.max(right, boat.engine.gravity.x));
  assert.ok(left < -0.35 && right > 0.35);
  const seed = mk('seed');
  let got = 0;
  const recv = seed.recv;
  seed.recv = function (k) { got += k; return recv.call(this, k); };
  for (let i = 0; i < 60 * 37; i++) seed.step(1 / 60);
  assert.equal(got, 9);
  assert.ok(seed.fs.some((f) => f.l === G.SEED) || seed.fs.length > 0);
  const pop = (b) => {
    for (let i = 0; i < 3; i++) b.merge(b.add(2, 100, 400), b.add(2, 130, 400));
    return [b.score, b.gauge, b.ct];
  };
  const [s0, g0, c0] = pop(mk(null)), [s1, , c1] = pop(mk('combo')), [, g2] = pop(mk('fever'));
  assert.ok(s1 > s0 && Number.isInteger(s1));
  assert.ok(Math.abs(c1 - c0 * 2) < 1e-9);
  assert.equal(g2, g0 * 2);
});

test('특별한 날: 그날부터 사흘, 설날과 추석은 해마다 다르고, 표시는 해마다 따로 남는다', () => {
  const day = (y, m, d) => G.specialDay(new Date(y, m - 1, d, 15));
  assert.equal(day(2027, 1, 1).id, 'new');
  assert.equal(day(2027, 1, 3).gap, 2);
  assert.equal(day(2027, 1, 4), null);
  assert.equal(day(2026, 12, 31), null);
  assert.equal(day(2027, 2, 7).id, 'seol');
  assert.equal(day(2027, 2, 6), null, '중국 춘절이 아니라 한국 설날');
  assert.equal(day(2028, 1, 27).id, 'seol');
  assert.equal(day(2027, 9, 15).id, 'moon');
  assert.equal(day(2028, 10, 4).id, 'moon');
  assert.equal(day(2027, 12, 26).id, 'xmas');
  assert.equal(day(2050, 2, 7), null, '표에 없는 해는 조용히 넘어간다');
  assert.equal(G.dayMark(day(2027, 1, 2)), 'd-new-2027');
  assert.equal(new Set(G.SPECIAL_DAYS.map((q) => q.id)).size, 8);
  for (const q of G.SPECIAL_DAYS) assert.match('d-' + q.id + '-2027', /^d-[a-z]+-\d{4}$/);
  for (const [y, [a, b]] of Object.entries(G.LUNAR_DAYS)) assert.ok(a >= '01-20' && a <= '02-21' && b >= '09-07' && b <= '10-09', y);
});
