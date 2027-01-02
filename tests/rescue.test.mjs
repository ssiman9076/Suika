// 과일 구조대와 협동 합체의 규칙
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const R = (() => {
  const read = (f) => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'),
    ctx = vm.createContext({ Matter: createRequire(import.meta.url)('matter-js'), Math, JSON, console, setTimeout: () => 0, navigator: {}, matchMedia: () => ({ matches: true }), document: { getElementById: () => ({}) }, addEventListener() {} });
  vm.runInContext(['core', 'board', 'rules', 'coop-rules'].map(read).join('\n'), ctx);
  return vm.runInContext('({ Board, RADIUS, SEED, SAVE, STORM, stormPlan, workOf, Lifeline, FUSIONS, FUSE_REST, FUSE_KEEP, FusionWatch, addFused, fusedOf, cleanGrow, claimStar })', ctx);
})();
const { Board, RADIUS, SEED, SAVE, STORM, stormPlan, workOf, Lifeline, FUSIONS, FusionWatch, addFused, fusedOf, cleanGrow, claimStar } = R;
const same = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m);

test('구조: 부르고, 밧줄을 채우고, 함께 당기면 구한다', () => {
  const L = new Lifeline(2);
  assert.ok(L.call(10));
  assert.equal(L.call(11), false, '부르는 중에는 또 부르지 않는다');
  assert.equal(L.help(1, 40, 12), null);
  assert.equal(L.help(1, 30, 12.5), null, '늦게 온 작은 값은 무시한다');
  assert.equal(L.got, 40);
  assert.equal(L.help(1, 130, 13), 'pull');
  assert.equal(L.got, SAVE.need);
  assert.equal(L.press(0, 1, 13.5), 'wait');
  assert.equal(L.press(0, 1, 13.6), null, '한 사람은 한 번만');
  assert.equal(L.press(1, 1, 14), 'best', '0.8초 안에 함께 당기면 딱 맞음');
  assert.equal(L.ph, 3);
});
test('구조: 따로 당기면 보통, 아무도 안 당겨도 밧줄이 찼으면 구한다', () => {
  const a = new Lifeline(3);
  a.call(0), a.help(1, 100, 1), a.press(1, 1, 1.2);
  assert.equal(a.press(0, 1, 3), 'win');
  const b = new Lifeline(3);
  b.call(0), b.help(1, 100, 2);
  assert.equal(b.tick(2 + SAVE.pull), null);
  assert.equal(b.tick(2.1 + SAVE.pull), 'win');
});
test('구조: 시간이 지나면 놓치고, 쉬는 시간과 횟수를 지킨다', () => {
  const L = new Lifeline(2);
  L.call(0);
  L.help(1, 99, 5);
  assert.equal(L.tick(SAVE.time + 0.1), 'miss');
  assert.equal(L.press(0, 1, 11), null, '놓친 뒤에는 못 당긴다');
  assert.equal(L.help(1, 100, 11), null, '놓친 뒤에 온 도움은 늦은 것이다');
  assert.equal(L.call(SAVE.time + 1), false, '바로 다시 부르지 못한다');
  assert.ok(L.call(SAVE.time + 0.2 + SAVE.cool));
  assert.equal(L.k, 2);
  L.tick(99);
  assert.equal(L.call(200), false, '횟수를 다 썼다');
  assert.equal(L.left, 0);
});
test('씨앗 소나기: 두 기기가 같은 때를 알고, 한 사람에 한 번씩 번갈아 온다', () => {
  let first = 0;
  for (let seed = 1; seed < 400; seed++) {
    const p = stormPlan(seed * 7919, 207);
    same(p, JSON.parse(JSON.stringify(stormPlan(seed * 7919, 207))));
    assert.equal(p.length, 2);
    assert.notEqual(p[0].who, p[1].who);
    assert.ok(p[0].t > 207 * 0.23 && p[1].t < 207 * 0.67 && p[1].t - p[0].t > 30, JSON.stringify(p));
    first += p[0].who;
    assert.equal(stormPlan(seed, 69).length, 1, '짧은 경기에는 한 번');
  }
  assert.ok(first > 140 && first < 260, `먼저 맞는 사람이 고르게: ${first}`);
});
test('씨앗 소나기: 구조 횟수를 쓰지 않고, 구하면 씨앗만 모두 걷어 간다', () => {
  const L = new Lifeline(0);
  assert.equal(L.call(1), false, '횟수가 없으면 보통 구조는 못 부른다');
  assert.ok(L.call(1, true));
  assert.equal(L.used, 0);
  assert.equal(new Lifeline(0, L.save()).why, 1, '다시 이어 해도 소나기로 부른 것을 안다');
  L.help(1, 100, 2), L.press(0, 1, 3), L.press(1, 1, 3.2);
  assert.equal(L.call(5, true), false, '쉬는 시간은 똑같이 지킨다');
  const b = new Board(360, 520, 7, { solo: true, rule: 'coop', side: 'a', round: 1 }),
    line = [b.cur, b.next];
  for (const [l, x] of [[0, 40], [3, 100], [5, 200], [2, 300]]) Object.assign(b.add(l, x, 520 - RADIUS[l]), { age: 5, hit: true });
  b.storm(12345);
  const c = new Board(360, 520, 7, { solo: true, rule: 'coop', side: 'a', round: 1 });
  same([b.cur, b.next, b.pick(), b.pick()], JSON.parse(JSON.stringify([...line, c.pick(), c.pick()])), '과일 순서는 그대로');
  for (let i = 0; i < 200; i++) b.step(1 / 60);
  assert.equal(b.fs.filter((f) => f.l === SEED).length, STORM.n, '모두 판 안에 떨어진다');
  assert.ok(b.fs.every((f) => f.x > 0 && f.x < 360 && f.y > 0 && f.y < 520));
  const n = b.fs.filter((f) => f.l !== SEED).length;
  b.liftOff(false, true);
  assert.equal(b.fs.filter((f) => f.l === SEED).length, 0);
  assert.equal(b.fs.length, n, '키우던 과일은 그대로');
});
test('구조: 지난 번호의 도움과 당기기는 받지 않는다', () => {
  const L = new Lifeline(3);
  L.call(0), L.tick(20), L.call(40);
  assert.equal(L.help(1, 100, 41), null);
  assert.equal(L.help(2, 100, 41), 'pull');
  assert.equal(L.press(1, 1, 41.5), null);
  assert.equal(L.press(1, 2, 41.5), 'wait');
});
test('구조: 저장했다 되살리면 그대로 이어지고, 이상한 저장본은 처음으로', () => {
  const L = new Lifeline(3);
  L.call(5), L.help(1, 60, 6);
  const M = new Lifeline(3, JSON.parse(JSON.stringify(L.save())));
  same([M.k, M.ph, M.at, M.got, M.used], [1, 1, 5, 60, 1]);
  assert.equal(M.help(1, 100, 7), 'pull');
  for (const x of [null, {}, { ph: 7 }, { ph: 1, at: 'x' }, { k: 2, used: 1, next: NaN, hit: 3 }]) {
    const Q = new Lifeline(2, x);
    assert.equal(Q.ph, 0);
    assert.ok(Q.call(1000));
  }
});
test('구조: 작은 과일과 씨앗만 정해진 수까지 들어 올리고, 큰 과일은 남긴다', () => {
  for (const best of [false, true]) {
    const b = new Board(360, 520, 5, { rule: 'coop', solo: true }),
      [top, n] = best ? SAVE.best : SAVE.lift;
    for (let i = 0; i < 24; i++) b.add(i % 8, 30 + ((i * 37) % 300), 100 + i * 15);
    b.over = 1.9;
    b.sos = true;
    const big = b.fs.filter((f) => f.l > top).length,
      up = b.liftOff(best);
    assert.ok(up.length > 0 && up.length <= n);
    assert.ok(up.every((f) => f.l <= top));
    assert.equal(b.fs.filter((f) => f.l > top).length, big, '큰 과일은 그대로');
    assert.ok(b.over < 0 && !b.sos, '숨 돌릴 틈이 생긴다');
  }
});
test('구조를 기다리는 동안에는 지지 않고, 끝나면 평소대로 진다', () => {
  const b = new Board(360, 520, 5, { rule: 'coop', solo: true }),
    hold = () => {
      b.over = Math.max(b.over, 0.5);
      for (const f of b.fs) f.y = b.line - f.r + 4, (f.body.position.y = f.y), (f.vy = 0), (f.age = 9);
    };
  for (const x of [60, 180, 300]) b.add(5, x, b.line);
  b.sos = true;
  for (let i = 0; i < 600; i++) hold(), b.step(1 / 60);
  assert.ok(!b.dead && b.over <= SAVE.hold + 1 / 30, '10초를 넘겨도 버틴다');
  b.sos = false;
  for (let i = 0; i < 240 && !b.dead; i++) hold(), b.step(1 / 60);
  assert.ok(b.dead);
});
test('합친 힘: 큰 과일일수록 크고 늘기만 한다', () => {
  assert.equal(workOf([0, 0, 0]), 0);
  assert.equal(workOf([5, 1]), 12, '블루베리는 떨어뜨리는 것이라 세지 않는다');
  assert.ok(workOf([0, 0, 0, 0, 0, 0, 0, 1]) > workOf([0, 1]));
});

test('협동 합체: 시간 안에 둘이 같은 과일을 만들면 태어난다', () => {
  const F = new FusionWatch();
  assert.equal(F.made(0, 6, 10), null);
  same(F.signal(12), { id: 'twin', who: 0, left: 12, at: 10 });
  const ev = F.made(1, 6, 20);
  same([ev.id, ev.n], ['twin', 1]);
  assert.equal(F.signal(20), null, '합쳐지면 신호가 사라진다');
});
test('협동 합체: 혼자 둘을 만들거나 늦으면 안 된다', () => {
  const F = new FusionWatch();
  F.made(0, 7, 0);
  assert.equal(F.made(0, 7, 5), null, '혼자 둘은 안 된다');
  assert.equal(F.made(1, 7, 26), null, '마지막으로 만든 때부터 20초가 지났다');
  assert.equal(F.made(0, 7, 30).id, 'heart', '늦게 만든 것도 새 신호가 된다');
  assert.equal(F.made(1, 5, 31), null, '감은 정해진 과일이 아니다');
});
test('협동 합체: 콤보로 만드는 과일은 쉬는 시간이 있다', () => {
  const F = new FusionWatch();
  assert.equal(F.chain(7, false, 10), null);
  assert.equal(F.chain(8, false, 10).id, 'chain');
  assert.equal(F.chain(12, false, 15), null);
  assert.equal(F.chain(5, true, 10 + R.FUSE_REST).id, 'chain', '한 판에서는 5콤보');
  assert.equal(F.n, 2);
});
test('협동 합체: 저장했다 되살려도 번호와 신호가 이어진다', () => {
  const F = new FusionWatch();
  F.made(0, 6, 1), F.made(1, 6, 2), F.made(0, 9, 3);
  const G = new FusionWatch(JSON.parse(JSON.stringify(F.save())));
  assert.equal(G.signal(4).id, 'aurora');
  assert.equal(G.made(1, 9, 5).n, 2);
});
test('특별한 과일은 연구소·성장 과일과 그림도 번호도 겹치지 않는다', () => {
  const ids = FUSIONS.map((f) => f.id),
    art = FUSIONS.map((f) => f.art);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(art.every((a) => a >= 26));
});
test('기록: 같은 열쇠는 한 번만 세고, 처음 것과 최근 것이 남는다', () => {
  let all = {};
  const add = (k, a) => {
    const r = addFused(all, k, { n: '바다', a, s: a, m: '미션' });
    all = r.all;
    return r;
  };
  assert.ok(add('twin|m1~1', 100).first);
  assert.equal(add('twin|m1~1', 100).added, false, '다시 이어 해도 두 번 세지 않는다');
  for (let i = 2; i <= 30; i++) assert.equal(add(`twin|m${i}~1`, 100 + i).first, false);
  assert.ok(add('heart|m1~2', 500).first, '과일마다 따로 센다');
  const t = fusedOf(all, 'twin');
  assert.equal(t.n, 30);
  assert.equal(t.first.a, 100);
  assert.equal(t.last.a, 130);
  assert.ok(t.list.length <= R.FUSE_KEEP + 1);
  assert.equal(fusedOf(all, 'cosmos'), null);
  assert.equal(fusedOf(undefined, 'twin'), null);
});
test('기록: 협동의 별을 받아도 함께 만든 과일이 지워지지 않는다', () => {
  const g = cleanGrow({ v: 1, stars: 3, claimed: [], at: {}, fu: { 'twin|a~1': { n: '바다', a: 1, s: 5, c: 1 } } });
  assert.ok(g.fu['twin|a~1']);
  assert.ok(claimStar(g, 'zz-kx3f9a2b', 5, 2).grow.fu['twin|a~1']);
  assert.equal(cleanGrow({ v: 1, stars: 0 }).fu, undefined);
});
