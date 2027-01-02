// 오늘의 명장면: 담기(고리 기록), 찾기(점수), 잇기(담은 모습 사이). 화면 없이 돌린다. 화면은 tests/e2e/replay.py
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const c = vm.createContext({ matchMedia: () => ({ matches: false }), addEventListener() {}, document: { getElementById: () => ({}) }, navigator: {}, localStorage: { getItem: () => null, setItem() {} } });
vm.runInContext(read('js/core.js') + read('js/coop-rules.js').match(/const FUSIONS = \[[\s\S]*?\n\];/)[0] + read('js/replay.js') + ';globalThis.X={REPLAY,RADIUS,FRUITS}', c);
const { REPLAY: V, RADIUS } = c.X, { HZ, SEC, MAX, KEYS } = V;
const plain = (v) => JSON.parse(JSON.stringify(v));
const F = (id, l, x, y, a = 0) => ({ id, l, x, y, a, r: RADIUS[l] });
const B = (o) => ({ score: 0, ...o });
/** 프레임마다 fs를 돌려주는 함수로 기록을 만들고 떼어 낸다 */
const film = (n, at, line = 86) => {
  const T = new V.Tape(1);
  for (let i = 0; i < n; i++) T.put(i / HZ, [{ fs: at(i), b: B() }]);
  const s = T.take(0, n / HZ);
  Object.assign(s.sides[0], { W: 360, H: 520, line });
  return s;
};
/** 신호를 차례로 넣고 찾은 일을 모은다 */
const base = { pts: 0, foe: null, combo: 0, over: 0, dead: false, top: 3, melon: 0, big: 0, counter: 0, sp: 0, five: 0, left: Infinity };
const watch = (list, each = 1 / HZ) => {
  const S = V.newSpotter(), out = [];
  let t = 0, s = { ...base };
  for (const q of list) out.push(...V.spot(S, (s = { ...s, ...q, t: (t += q.dt ?? each) })));
  return out;
};
const best = (l) => l.reduce((a, b) => (V.better(a, b) ? b : a), null);

test('담기: 정해 둔 메모리보다 늘지 않고, 마지막 12초만 남는다', () => {
  const T = new V.Tape(2), was = T.bytes, many = Array.from({ length: 140 }, (_, i) => F(i, i % 11, i * 2, 300));
  for (let i = 0; i < 1000; i++) T.put(i / HZ, [{ fs: many, b: B({ score: i }) }, { fs: [F(1, 2, 50, 60)], b: B() }]);
  assert.equal(T.bytes, was);
  assert.ok(was < 400e3, `${was}바이트`);
  const s = T.take(0, 1e9);
  assert.equal(s.t.length, HZ * SEC);
  assert.equal(s.sides[0].cell.length, HZ * SEC * MAX * 6); // 한 장에 100개까지만
  assert.equal(s.sides[1].cell.length, HZ * SEC * 6);
  assert.equal(s.sides[0].head[1 + KEYS.indexOf('score')], 1000 - HZ * SEC);
});
test('담기: 자리와 각도가 거의 그대로 돌아오고, 판 밖(위)의 과일과 여러 바퀴 돈 각도도 담는다', () => {
  const src = [F(7, 9, 123.456, 400.5, 1.234), F(8, 0, -12.5, -140.25, 20), { ...F(9, 6, 359.9, 519, -9), r: 57 * 1.25 }, { ...F(10, 1, 5, 5), gone: true }],
    got = V.poseAt(film(6, () => src).sides[0], 2, 0);
  assert.equal(got.length, 3); // 사라지는 중인 과일은 담지 않는다
  got.forEach((g, i) => {
    assert.ok(Math.abs(g.x - src[i].x) < 0.04 && Math.abs(g.y - src[i].y) < 0.04 && Math.abs(g.r - src[i].r) < 0.02, JSON.stringify(g));
    assert.ok(Math.abs(Math.sin(g.a) - Math.sin(src[i].a)) < 2e-4 && Math.abs(Math.cos(g.a) - Math.cos(src[i].a)) < 2e-4);
  });
});
test('담기: 너무 짧은 경기는 장면이 없다', () => {
  const T = new V.Tape(1);
  for (let i = 0; i < 4; i++) T.put(i / HZ, [{ fs: [], b: B() }]);
  assert.equal(T.take(0, 9), null);
});
test('찾기: 선을 넘었다가 살아남음. 가장 아슬아슬했던 때를 가리키고, 더 아슬아슬할수록 값이 높다', () => {
  const ride = (top) => [...Array(Math.ceil(top * HZ))].map((_, i) => ({ over: Math.min(top, (i + 1) / HZ) })).concat([{ over: top / 2 }, { over: 0 }]);
  const [e] = watch([{}, {}, ...ride(1.8)]);
  assert.equal(e.k, 'save');
  assert.ok(Math.abs(e.n - 0.2) < 0.01 && e.t < (2 + 22 + 1) / HZ && e.from < e.t, JSON.stringify(e));
  assert.ok(e.v > watch([{}, ...ride(1.1)])[0].v);
  assert.deepEqual(watch([{}, ...ride(0.6)]), []); // 잠깐 스친 것은 아니다
  assert.deepEqual(watch([{}, { over: 1.5 }, { over: 2, dead: true }, { over: 0, dead: true }]), []); // 결국 끝난 판도 아니다
});
test('찾기: 연쇄는 다섯 번부터, 길수록 높고 마지막 합체가 가운데가 된다', () => {
  const run = (n) => [{}, ...[...Array(n)].map((_, i) => ({ combo: i + 1, dt: 0.5 }))];
  assert.deepEqual(watch(run(4)), []);
  const l = watch(run(8));
  assert.deepEqual(l.map((e) => e.n), [5, 6, 7, 8]);
  assert.equal(best(l).n, 8);
  assert.ok(best(l).from < best(l).t - 3, '이야기가 시작된 때까지 담는다');
  const [a, b] = V.spanOf(best(l));
  assert.ok(b - a <= 7.5 && a <= best(l).t - 2.8);
});
test('찾기: 짧은 사이 점수 급등', () => {
  const l = watch([{}, { pts: 60, dt: 1 }, { pts: 120, dt: 0.8 }, { pts: 190, dt: 0.8 }]);
  assert.deepEqual(l.map((e) => [e.k, e.n]), [['burst', 190]]);
  assert.deepEqual(watch([{}, { pts: 90, dt: 2 }, { pts: 180, dt: 2 }, { pts: 260, dt: 2 }]), []); // 천천히 오른 것은 아니다
});
test('찾기: 반격은 막은 씨앗이 많을수록, 하이파이브는 성공할 때마다', () => {
  const [a] = watch([{}, { counter: 2 }]), [b] = watch([{}, { counter: 7 }]);
  assert.ok(a.k === 'counter' && a.n === 2 && b.v > a.v);
  assert.deepEqual(watch([{}, { five: 1 }, { five: 1 }, { five: 2 }]).map((e) => [e.k, e.n]), [['five', 1], ['five', 2]]);
});
test('찾기: 역전은 80점 넘게 지다가 앞설 때만. 한 번 뒤집으면 다시 그만큼 져야 한다', () => {
  assert.deepEqual(watch([{ foe: 0 }, { foe: 79 }, { pts: 80 }]), []);
  const l = watch([{ foe: 0 }, { foe: 200 }, { pts: 120, dt: 9 }, { pts: 205, dt: 9 }, { foe: 210, dt: 9 }, { pts: 215, dt: 9 }]);
  assert.deepEqual(l.map((e) => [e.k, e.n]), [['turn', 200]]);
  assert.deepEqual(watch([{ foe: null }, { pts: 500, dt: 9 }]).filter((e) => e.k === 'turn'), []); // 혼자 할 때는 없다
});
test('찾기: 지다가 필살기를 쓰고 곧 앞서면 필살기로 뒤집은 것', () => {
  const l = watch([{ foe: 0 }, { foe: 60 }, { sp: 1 }, { pts: 70, dt: 2 }]);
  assert.deepEqual(l.map((e) => [e.k, e.n]), [['sp', 60]]);
  assert.deepEqual(watch([{ foe: 0 }, { foe: 60 }, { sp: 1 }, { pts: 70, dt: 9 }]), []); // 한참 뒤의 일은 필살기 덕이 아니다
  const s = watch([{}, { over: 0.5 }, { over: 1.4, sp: 1 }, { over: 0 }]);
  assert.equal(s[0].k, 'spsave');
});
test('찾기: 큰 과일. 수박은 웬만한 일보다 높고, 사과·복숭아·배는 다른 것이 없을 때만', () => {
  const [m] = watch([{}, { melon: 1, top: 9 }]), [w] = watch([{}, { big: 1, top: 10 }]), [b] = watch([{}, { top: 8 }]);
  assert.deepEqual([m.k, m.n, w.k, w.n, b.k, b.n], ['melon', 9, 'melon', 10, 'top', 8]);
  assert.ok(w.v > m.v && m.v > b.v && b.v > V.finalWorth({ w: 1 }));
  assert.deepEqual(watch([{}, { top: 5 }]), []);
});
test('찾기: 처음 본 신호는 이미 있던 값이므로 일어난 일로 세지 않는다(이어 하는 판)', () => {
  assert.deepEqual(watch([{ pts: 900, foe: 0, big: 3, melon: 4, top: 10, five: 2, counter: 5 }, {}]), []);
});
test('고르기: 한 경기에서 하나만. 값이 같으면 나중 것', () => {
  assert.equal(best([{ v: 60, id: 1 }, { v: 84, id: 2 }, { v: 70, id: 3 }, { v: 84, id: 4 }]).id, 4);
  const close = V.finalWorth({ w: 0, near: 12, last: true }), easy = V.finalWorth({ w: 0, near: 300 }), lost = V.finalWorth({ w: 1 });
  assert.ok(close > easy && easy > lost);
});
test('잇기: 같은 과일 둘이 사라진 자리에 한 단계 큰 과일이 생기면 합쳐진 것', () => {
  const s = film(6, (i) => (i < 3 ? [F(1, 4, 100, 470), F(2, 4, 160, 470), F(3, 2, 300, 490)] : [F(9, 5, 130, 465), F(3, 2, 300, 490)])).sides[0], st = V.stepAt(s, 2);
  assert.equal(st.born.get(9), 'join');
  assert.deepEqual(plain(st.joins), [{ x: 130, y: 465, l: 5, r: 48 }]);
  const mid = V.poseAt(s, 2, 0.3).filter((f) => f.l === 4);
  assert.ok(mid.length === 2 && mid[0].x > 100 && mid[1].x < 160, '가운데로 모인다');
  const late = V.poseAt(s, 2, 0.9);
  assert.deepEqual(plain(late.map((f) => f.id).sort()), [3, 9]);
  assert.ok(late.find((f) => f.id === 9).z > 0.9);
});
test('잇기: 대전의 수박은 과일로 남지 않아도 합쳐진 자리를 안다', () => {
  const s = film(6, (i) => (i < 3 ? [F(1, 9, 100, 430), F(2, 9, 270, 430)] : [])).sides[0];
  assert.deepEqual(plain(V.stepAt(s, 2).joins), [{ x: 185, y: 430, l: 10, r: 105 }]);
});
test('잇기: 새로 떨어진 과일은 손에서 놓은 자리부터 내려오고, 터진 과일은 작아지며 사라진다', () => {
  const s = film(6, (i) => (i < 3 ? [F(1, 6, 200, 460)] : [F(5, 1, 80, 110)])).sides[0], st = V.stepAt(s, 2);
  assert.equal(st.born.get(5), 'drop');
  assert.equal(st.joins.length, 0);
  const q = V.poseAt(s, 2, 0.2), d = q.find((f) => f.id === 5), g = q.find((f) => f.id === 1);
  assert.ok(d.y < 70 && d.y >= 86 - 19 - 8 && g.z < 1 && g.z > 0, JSON.stringify([d, g]));
});
test('잇기: 담은 모습을 정확히 지나고, 그 사이에서 벗어나거나 되돌아가지 않는다', () => {
  const y = [100, 130, 210, 330, 480, 501, 499, 501, 501], s = film(9, (i) => [F(1, 1, 50 + i * 9, y[i], i * 1.9)]).sides[0];
  for (let i = 0; i < 8; i++) {
    const [lo, hi] = [Math.min(y[i], y[i + 1]), Math.max(y[i], y[i + 1])];
    assert.ok(Math.abs(V.poseAt(s, i, 0)[0].y - y[i]) < 0.05 && Math.abs(V.poseAt(s, i, 1)[0].y - y[i + 1]) < 0.05);
    for (let q = 0; q <= 1; q += 0.1) assert.ok(V.poseAt(s, i, q)[0].y >= lo - 0.05 && V.poseAt(s, i, q)[0].y <= hi + 0.05);
  }
});
test('느리게: 결정적 순간 앞뒤로만 느려지고, 느리게를 켜면 내내 느리다', () => {
  assert.equal(V.paceAt(0, 3), 1);
  assert.equal(V.paceAt(3, 3), 0.3);
  assert.equal(V.paceAt(4.5, 3), 1);
  for (let t = 0; t < 5; t += 0.1) assert.ok(V.paceAt(t, 3, true) <= 0.4 && V.paceAt(t, 3, true) > 0);
});
test('글: 모든 명장면에 짧은 해요체 제목과 카드 색이 있다', () => {
  const E = { save: { n: 0.4 }, spsave: {}, chain: { n: 7 }, burst: { n: 128 }, counter: { n: 4 }, turn: { n: 120 }, sp: { n: 60 }, melon: { n: 10 }, five: {}, top: { n: 8 }, rescue: { n: 1 }, fuse: { n: 0 }, final: { w: 0, near: 12 } };
  // 찾는 종류마다 카드 색이 있어야 한다. 없으면 그 장면만 저장이 되지 않는다
  const kinds = new Set([...read('js/replay.js').matchAll(/\badd\(\s*'(\w+)'/g)].map((m) => m[1]));
  assert.ok(kinds.has('rescue') && kinds.has('fuse'));
  for (const k of [...kinds, ...Object.keys(E)]) assert.equal(V.TONE[k]?.length, 2, k);
  for (const k in V.TONE) {
    const [a, b] = V.titleOf({ k, ...E[k] });
    assert.ok(a.length <= 16 && /요$/.test(a) && /요$/.test(b) && !/undefined|NaN/.test(a + b), `${k}: ${a} / ${b}`);
  }
  assert.deepEqual([9, 10].map((n) => V.titleOf({ k: 'melon', n })[0]), ['멜론을 만들었어요', '수박을 만들었어요']);
  assert.deepEqual([6, 7, 8].map((n) => V.titleOf({ k: 'top', n })[0]), ['사과를 만들었어요', '복숭아를 만들었어요', '배를 만들었어요']);
  for (const e of [{ w: 1 }, { w: 2 }, { w: null }, { w: 0, coop: true }, { w: 1, coop: true }, { w: 0, foeDown: true }]) assert.match(V.titleOf({ k: 'final', near: 99, ...e })[0], /요$/);
});
