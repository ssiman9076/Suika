// 라이벌 기록과 단짝 단계의 규칙
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const B = (() => {
  const ctx = vm.createContext({ Math, JSON, Number, Object, Array });
  vm.runInContext(fs.readFileSync(new URL('../js/bond-rules.js', import.meta.url), 'utf8'), ctx);
  return vm.runInContext('({ cleanStory, addDuel, addTeam, foeFacts, rivalTitle, BOND, bondXp, bondOf })', ctx);
})();
const J = (v) => JSON.parse(JSON.stringify(v));
const duel = (x, w, o = {}) => B.addDuel(x, { at: 1000, w, my: 0, his: 1, gap: 10, low: 0, streak: 0, week: 5, ...o });

test('라이벌: 최근 열 판만 남고, 주가 바뀌면 이번 주 기록이 새로 시작한다', () => {
  let x = null;
  for (let i = 0; i < 14; i++) x = duel(x, i % 3, { at: 1000 + i });
  assert.equal(x.h.length, 10);
  assert.equal(x.h[0][0], 1004);
  assert.equal(x.d, 1000, '처음 만난 때는 그대로');
  assert.deepEqual(J(x.wk), [5, 5, 5, 4]);
  x = duel(x, 0, { week: 6 });
  assert.deepEqual(J(x.wk), [6, 1, 0, 0]);
});
test('라이벌: 연승과 역전은 이긴 판에서만 가장 큰 것을 남긴다', () => {
  let x = duel(null, 1, { low: 300, streak: 9 });
  assert.deepEqual([x.cb, x.bs], [0, 0]);
  x = duel(x, 0, { low: 120, streak: 2 });
  x = duel(x, 0, { low: 40, streak: 3 });
  assert.deepEqual([x.cb, x.bs], [120, 3]);
});
test('라이벌: 친구의 주력과 내가 약한 캐릭터', () => {
  let x = null;
  for (const [w, his] of [[0, 2], [0, 2], [0, 2], [0, 2], [1, 5], [1, 5], [0, 5], [1, 7]]) x = duel(x, w, { his });
  assert.deepEqual(J(B.foeFacts(x)), { main: 2, hard: 5 }, '한 번 진 캐릭터는 약하다고 하지 않는다');
  assert.deepEqual(J(B.foeFacts(null)), { main: -1, hard: -1 });
});
test('라이벌: 망가진 저장값도 다룬다', () => {
  for (const x of [null, 5, [], { h: 3, fc: [1], wk: 'x', cb: NaN }, { h: [[1], null, [5, 9], [7, 1, 2, 3, 4]], fc: { a: [1, 2], 3: [1, 'x'] } }]) {
    const s = B.cleanStory(x);
    assert.ok(Array.isArray(s.h) && s.wk.length === 4 && s.cb === 0);
    assert.ok(duel(x, 0).h.length >= 1);
  }
  assert.equal(B.cleanStory({ h: [[1], [7, 1, 2, 3, 4]] }).h.length, 1);
});
test('별명: 모든 경우에 이름이 있고, 적게 겨뤘으면 함부로 붙이지 않는다', () => {
  assert.equal(B.rivalTitle([1, 0, 0], null), '알아 가는 사이');
  assert.equal(B.rivalTitle([0, 0, 0], null, { c: 4 }), '든든한 한 팀');
  assert.equal(B.rivalTitle([5, 5, 1], null), '영원한 맞수');
  assert.equal(B.rivalTitle([1, 9, 0], null), '넘고 싶은 산');
  for (let w = 0; w < 30; w += 3) for (let l = 0; l < 30; l += 3) assert.ok(B.rivalTitle([w, l, 0], { bs: w, cb: l * 9 }).length > 3);
});
test('단짝: 함께한 만큼 오르고 이긴 수로는 오르지 않는다', () => {
  assert.equal(B.bondXp([10, 0, 0]), B.bondXp([0, 10, 0]));
  assert.equal(B.bondOf(0).lv, 1);
  assert.equal(B.bondOf(59).lv, 1);
  assert.equal(B.bondOf(60).name, '새싹 친구');
  assert.equal(B.bondOf(1e9).lv, 6);
  assert.equal(B.bondOf(1e9).p, 1);
  let last = -1;
  for (const s of B.BOND) assert.ok(s.at > last), (last = s.at);
  const co = { m: 900, p: 10, t: 2400, h: 12, s: 5, g: 4, c: 8 };
  assert.ok(B.bondXp([3, 2, 0], co, 2) > B.bondXp([3, 2, 0], { ...co, c: 7 }, 2));
  assert.equal(B.bondXp([0, 0, 0], { p: -5, t: NaN, c: 'x' }), 0, '이상한 값은 세지 않는다');
});
test('단짝: 협동 한 판의 기록', () => {
  const x = B.addTeam(duel(null, 0), { at: 2000, his: 3, combo: 9 });
  assert.deepEqual([x.d, x.ch, x.cc, x.h.length], [1000, 3, 9, 1]);
  assert.equal(B.addTeam(x, { at: 3000, his: 3, combo: 4 }).cc, 9);
});
