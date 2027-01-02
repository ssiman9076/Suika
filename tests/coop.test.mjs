import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { loadGame, run } from './load.mjs';
const G = loadGame();
// 난이도 표는 load.mjs가 내보내지 않으므로 여기서 같은 파일들을 한 번 더 불러와 꺼낸다
const C = (() => {
  const read = (f) => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'),
    ctx = vm.createContext({ Matter: createRequire(import.meta.url)('matter-js'), Math, JSON, console, setTimeout: () => 0, navigator: {}, matchMedia: () => ({ matches: true }), document: { getElementById: () => ({}) }, addEventListener() {} });
  vm.runInContext(['core', 'board', 'rules', 'coop-rules'].map(read).join('\n'), ctx);
  return vm.runInContext('({ Board, RADIUS, MISSIONS, COOP_LEVELS, coopSetup, TurnKeeper, claimStar, cleanGrow, STAGES, HELP, HighFive, FIVE, weekNo, weekMission, WEEK_STARS })', ctx);
})();
const { Board, RADIUS, TurnKeeper, MISSIONS, teamCount, boardCount, coopJudge, STAGES, cleanGrow, claimStar, topStage, HELP, TX_WAIT } = G;
const mk = (side = 'a') => new Board(360, 520, 5, { rule: 'coop', solo: true, side, round: 1 });
const put = (b, l, x) => Object.assign(b.add(l, x, 520 - RADIUS[l]), { age: 2 });

test('차례: 맞는 사람과 번호만 받고, 같은 번호는 한 번만', () => {
  const t = new TurnKeeper(0);
  assert.ok(t.ok(0, 1));
  assert.equal(t.ok(1, 1), false, '남의 차례');
  t.next();
  assert.equal(t.ok(0, 1), false, '지난 번호');
  assert.equal(t.ok(1, 1), false);
  assert.ok(t.ok(1, 2));
  t.next();
  assert.deepEqual([t.who, t.n], [0, 3]);
});
test('미션: 두 판을 더하고, 상대가 보낸 이상한 숫자는 자른다', () => {
  const a = mk(), b = mk('b');
  a.score = 700, b.score = 310, a.made[7] = 2, b.made[7] = 3;
  const c = teamCount([boardCount(a), boardCount(b)]);
  assert.deepEqual([c.s, c.p, c.w], [1010, 5, 0]);
  assert.equal(coopJudge(MISSIONS.find((m) => m.id === 'score'), c.s, 10, false), 'win');
  assert.equal(teamCount([{ s: 1e12, p: -5, w: NaN, c: 'x' }]).s, 99999);
  assert.equal(coopJudge(MISSIONS[0], 0, 0, false), 'lose');
  assert.equal(coopJudge(MISSIONS[0], 0, 5, true), 'lose');
  assert.equal(coopJudge(MISSIONS[0], 1, 0, true), 'win', '같은 순간이면 성공이 먼저');
  assert.equal(coopJudge(MISSIONS[0], 0, 5, false), null);
});
test('성장: 같은 경기 번호로는 별을 한 번만 받고, 1·4·10·20개에서 열린다', () => {
  let g = null, open = [];
  for (let i = 0; i < 20; i++)
    for (let again = 0; again < 3; again++) {
      const r = claimStar(g, 'match-' + i, 1000 + i);
      assert.equal(r.got, again === 0);
      if (r.open) open.push(r.open.id + r.grow.stars);
      g = JSON.parse(JSON.stringify(r.grow));
    }
  assert.equal(open.join(), 'gold1,rainbow4,crystal10,king20');
  assert.equal(g.stars, 20);
  assert.equal(g.at.gold, 1000);
  assert.equal(topStage(5).id, 'rainbow');
  assert.equal(claimStar(g, '').got, false);
  for (const bad of [null, 5, [], { v: 9 }, { v: 1, stars: 'x' }]) assert.equal(cleanGrow(bad).stars, 0);
});
test('성장: 난이도의 별을 한꺼번에 받고, 지나친 단계를 모두 연다', () => {
  let r = claimStar(null, 'a', 7, 5);
  assert.deepEqual([r.grow.stars, r.stars, r.open.id, r.opens.map((s) => s.id).join()], [5, 5, 'rainbow', 'gold,rainbow']);
  assert.deepEqual([r.grow.at.gold, r.grow.at.rainbow], [7, 7]);
  r = claimStar(r.grow, 'a', 8, 5);
  assert.deepEqual([r.got, r.stars, r.opens.length, r.grow.stars], [false, 0, 0, 5]);
  assert.equal(claimStar(null, 'b', 1, 999).grow.stars, 5, '5개보다 많이 줄 수 없다');
  for (const bad of [0, -3, NaN, 'x', undefined]) assert.equal(claimStar(null, 'c', 1, bad).grow.stars, 1);
});
test('성장: 문턱이 낮던 때 이미 연 수박은 그대로 열려 있다', () => {
  const old = { v: 1, stars: 6, claimed: ['x'], at: { gold: 1, rainbow: 2, crystal: 3 } }, g = cleanGrow(old);
  assert.equal(topStage(g.stars).id, 'crystal');
  assert.deepEqual([g.stars, cleanGrow(g).stars, g.claimed.length], [10, 10, 1], '여러 번 읽어도 더 늘지 않는다');
});
test('난이도: 네 단계가 모든 미션과 방식에 있고, 별은 1·2·3·5개', () => {
  assert.equal(C.COOP_LEVELS.map((v) => v.id + v.star).join(), 'easy1,normal2,hard3,expert5');
  for (const m of C.MISSIONS)
    for (const kind of ['coop', 'help']) {
      const S = C.COOP_LEVELS.map((v) => C.coopSetup(m.id, kind, v.id));
      S.forEach((q, i) => {
        assert.equal(q.goal, m.goal);
        assert.ok(q.time >= 30 && q.time <= 600, `${m.id} ${kind} ${q.time}`);
        assert.ok(q.start.flat().every((l) => l >= 0 && l < 10), '수박을 깔아 두지 않는다');
        if (q.pool) assert.ok(q.pool.length === 5 && q.pool.every((l) => l >= 0 && l <= 4), '친구 화면은 귤까지만 그린다');
        if (!i) return;
        assert.ok(q.rescue <= S[i - 1].rescue && q.line >= S[i - 1].line && q.turn < S[i - 1].turn && q.stars > S[i - 1].stars, `${m.id} ${kind} ${q.level}: 어려울수록 덜 봐준다`);
      });
      assert.equal(m.time[kind === 'coop' ? 0 : 1], S[1].time, '미션 표의 시간은 보통 난이도와 같다');
    }
  assert.deepEqual(C.coopSetup('없음', '없음', '없음'), C.coopSetup('melon', 'coop', 'normal'));
});
test('난이도: 판을 준비하면 값이 들어가고, 난이도를 빼면 보통', () => {
  const mk2 = (side) => new C.Board(360, 520, 5, { rule: 'coop', solo: true, side, round: 1 });
  for (const m of C.MISSIONS)
    for (const shared of [true, false])
      for (const v of C.COOP_LEVELS)
        for (const side of shared ? ['a'] : ['a', 'b']) {
          const b = mk2(side), S = b.setupCoop(m, shared, v.id), want = S.start[side === 'b' ? 1 : 0] || [];
          assert.deepEqual([b.rescue, b.line, b.fs.map((f) => f.l).join()], [S.rescue, S.line, want.join()]);
          for (const f of b.fs) for (const q of b.fs) assert.ok(f === q || Math.hypot(f.x - q.x, f.y - q.y) >= f.r + q.r - 1, '겹쳐 놓지 않는다');
          if (S.pool) for (let i = 0; i < 40; i++) assert.ok(S.pool.includes(b.cur) && S.pool.includes(b.next)), (b.cur = b.next), (b.next = b.pick());
          run(b, 3);
          assert.ok(!b.dead && b.rescue === S.rescue && b.merges === 0, '가만히 두면 아무 일도 없다');
        }
  const a = mk2('a'), b = mk2('a');
  a.setupCoop(C.MISSIONS[0], true), b.setupCoop(C.MISSIONS[0], true, 'normal');
  assert.deepEqual(a.fs.map((f) => [f.l, f.x, f.y]), b.fs.map((f) => [f.l, f.x, f.y]));
});
test('난이도: 과일 종류를 바꿔도 난수는 하나씩만 쓰고, 저장했다가 이어도 순서가 같다', () => {
  const mk2 = () => { const b = new C.Board(360, 520, 9, { rule: 'coop', solo: true, side: 'a', round: 1 }); b.setupCoop(C.MISSIONS[0], true, 'easy'); return b; }, a = mk2(), b = mk2();
  for (let i = 0; i < 5; i++) (a.cool = 0), a.drop(), run(a, 0.6);
  b.load(JSON.parse(JSON.stringify(a.save())));
  const seq = (q) => Array.from({ length: 12 }, () => q.pick()).join();
  assert.deepEqual([a.cur, a.next, seq(a)], [b.cur, b.next, seq(b)]);
});
test('차례 시간은 난이도에 따라 다르다', () => {
  const t = new C.TurnKeeper(0, 8);
  t.left = 1;
  t.next();
  assert.equal(t.left, 8);
  assert.equal(new C.TurnKeeper().left, 12);
});
test('서로 돕기: 한 번 보낸 뒤 3초가 지나면 또 보낼 수 있다', () => {
  const a = mk(), b = mk('b');
  for (const [p, q] of [[a, b], [b, a]]) p.onTx = (t) => p.handleAck(q.handleTx(JSON.parse(JSON.stringify(t))));
  assert.ok(a.sendHelp(put(a, 3, 100)));
  run(a, HELP.cool + 0.5);
  assert.ok(a.sendHelp(put(a, 5, 200)), '쉬는 시간이 끝났다');
});
test('성장: 협동의 황금수박과 연구소의 황금수박은 그림과 출처가 다르다', () => {
  assert.notEqual(STAGES[0].art, G.RECIPES.find((r) => r.id === 'gold').art);
});
test('서로 돕기: 멜론을 보내 수박을 만들고, 못 받으면 돌아온다', () => {
  const a = mk(), b = mk('b');
  for (const [p, q] of [[a, b], [b, a]]) p.onTx = (t) => p.handleAck(q.handleTx(JSON.parse(JSON.stringify(t))));
  put(b, 9, 100);
  assert.ok(a.sendHelp(put(a, 9, 110)));
  assert.equal(a.sendHelp(put(a, 0, 300)), false, '잠깐 쉬었다가');
  run(b, 5);
  assert.equal(b.made[10], 1);
  assert.equal(b.fs.filter((f) => f.l === 10).length, 1, '수박이 판에 남는다');
  a.coolOf.help = 0;
  b.busy = true;
  const n = a.fs.length;
  assert.ok(a.sendHelp(a.fs[0]));
  run(a, 0.5);
  assert.deepEqual([a.fs.length, b.incoming.length, a.items.length], [n, 0, 0], '아이템이 생기지 않는다');
  assert.equal(a.sendHelp({ gone: true, l: 1 }), false);
});
test('협동 판: 공격이 없고, 한 번은 봐준다', () => {
  const a = mk();
  let atk = 0;
  a.onAtk = () => atk++;
  a.rescue = 1;
  for (let i = 0; i < 3; i++) a.merge(put(a, 5, 100), put(a, 5, 200));
  assert.equal(atk, 0);
  a.over = 3;
  Object.assign(a.add(6, 180, 60), { age: 3 });
  a.step(1 / 60);
  assert.deepEqual([a.dead, a.rescue], [false, 0]);
});

test('하이파이브: 합체가 모이면 열리고, 둘 다 눌러야 성공, 늦으면 놓치고 마음이 반 남는다', () => {
  const { HighFive, FIVE } = C;
  const F = new HighFive();
  assert.equal(F.tick(FIVE.need - 1, 10), null);
  assert.ok(F.fill(FIVE.need / 2) === 0.5);
  assert.equal(F.press(0, 1, 10, 0), null, '열리기 전에는 눌러도 아무 일 없음');
  assert.equal(F.tick(FIVE.need, 11), 'open');
  assert.equal(F.press(0, 0, 11, FIVE.need), null, '지난 번호');
  assert.equal(F.press(0, 1, 11.5, FIVE.need), 'wait');
  assert.equal(F.press(0, 1, 11.6, FIVE.need), null, '같은 사람이 두 번 눌러도 한 번');
  assert.equal(F.press(1, 1, 11.5 + FIVE.sync + 0.1, 20), 'win', '늦게 마주쳐도 성공');
  assert.equal(F.press(1, 1, 13, 20), null, '끝난 찬스');
  assert.equal(F.tick(20 + FIVE.need - 1, 20), null);
  assert.equal(F.tick(20 + FIVE.need, 21), 'open');
  F.press(1, 2, 21.2, 40);
  assert.equal(F.press(0, 2, 21.2 + FIVE.sync / 2, 40), 'best', '거의 동시에');
  assert.equal(F.tick(40 + FIVE.need, 30), 'open');
  F.press(0, 3, 31, 60);
  assert.equal(F.tick(60, 30 + FIVE.open + 0.1), 'miss');
  assert.equal(F.fill(60), Math.floor(FIVE.need * FIVE.keep) / FIVE.need);
  // 저장했다가 되살려도 이어진다
  const G2 = new HighFive(JSON.parse(JSON.stringify(F.save())));
  assert.equal(G2.tick(60 + FIVE.need, 50), 'open');
  assert.equal(G2.k, 4);
});
test('하이파이브: 어느 순간에 새로고침해도 남은 시간과 든 손이 그대로고, 두 번 주지 않는다', () => {
  const { HighFive, FIVE } = C, again = (F) => new HighFive(JSON.parse(JSON.stringify(F.save())));
  let F = new HighFive();
  F.tick(FIVE.need, 100); // 열림
  F = again(F);
  assert.deepEqual([F.ph, F.k, FIVE.open - (103 - F.at)], [1, 1, FIVE.open - 3]);
  assert.equal(F.press(1, 1, 103, 12), 'wait');
  F = again(F); // 한 사람이 손을 든 채로
  assert.equal(F.press(1, 1, 103.2, 12), null, '이미 든 손');
  assert.equal(F.press(0, 1, 103.5, 12), 'best', '동시에 누른 것도 그대로 잰다');
  F = again(F); // 성공한 뒤
  assert.deepEqual([F.ph, F.won, F.press(0, 1, 103.6, 12), F.press(1, 1, 103.6, 12)], [2, 'best', null, null]);
  // 시간이 지난 뒤에는 닫는 순서와 관계없이 받지 않는다
  const L = new HighFive();
  L.tick(FIVE.need, 10);
  L.press(0, 1, 11, 12);
  assert.equal(L.press(1, 1, 10 + FIVE.open + 0.01, 12), null);
  assert.equal(L.tick(12, 10 + FIVE.open + 0.01), 'miss');
  // 예전 저장본(번호와 기준만)도 읽는다
  assert.deepEqual([new HighFive({ k: 3, base: 40 }).ph, new HighFive({ k: 3, base: 40 }).k, new HighFive({ k: 1, ph: 9, at: 'x' }).ph], [0, 3, 0]);
});
test('협동의 별: 아무리 많이 한 뒤에도 같은 경기로 두 번 받지 못한다', () => {
  const id = (i) => 'abc' + i.toString(36) + '-' + (1.79e12 + i * 300000).toString(36);
  let g = null;
  for (let i = 0; i < 450; i++) g = claimStar(g, id(i), 1, 1).grow;
  assert.equal(g.stars, 450);
  assert.ok(g.claimed.length <= 201, '남기는 번호 ' + g.claimed.length);
  for (const i of [0, 1, 200, 249, 250, 449]) assert.equal(claimStar(g, id(i)).got, false, i + '번째 경기');
  const back = JSON.parse(JSON.stringify(g)); // 저장했다가 읽어도
  assert.equal(claimStar(back, id(3)).got, false);
  assert.equal(claimStar(back, id(451)).got, true);
  // 시각이 없는 번호(주간 미션 등)는 지우지 않는다
  g = claimStar(null, 'week-9').grow;
  for (let i = 0; i < 300; i++) g = claimStar(g, id(i)).grow;
  for (let i = 0; i < 260; i++) g = claimStar(g, 'match-' + i).grow;
  assert.deepEqual([claimStar(g, 'week-9').got, claimStar(g, 'match-0').got, claimStar(g, id(0)).got], [false, false, false]);
});
test('하이파이브 보상: 작은 과일부터 한 단계씩 자라고 과일이 사라지지 않는다', () => {
  for (const best of [false, true]) {
    const b = new C.Board(360, 520, 5, { rule: 'coop', solo: true, side: 'a', round: 1 });
    [0, 1, 2, 3, 6, 7].forEach((l, i) => Object.assign(b.add(l, 30 + i * 60, 400 - (i % 2) * 120), { age: 2, hit: true }));
    const mass = () => b.fs.reduce((a, f) => a + 2 ** f.l, 0),
      was = mass(), n = b.fs.length;
    b.cheerUp(best);
    assert.ok(mass() > was);
    assert.ok(b.fs.length >= n - 1);
    assert.equal(b.fs.filter((f) => f.gone).length, 0);
  }
});
test('이번 주 합동 미션: 월요일 0시(한국)에 바뀌고, 일곱 주 동안 겹치지 않고, 별은 한 주에 한 번', () => {
  const { weekNo, weekMission, claimStar, cleanGrow, WEEK_STARS } = C;
  const t = (s) => Date.parse(s + '+09:00');
  assert.equal(weekNo(t('2027-01-03T23:59:59')) + 1, weekNo(t('2027-01-04T00:00:00')));
  assert.equal(weekNo(t('2027-01-04T00:00:00')), weekNo(t('2027-01-10T23:59:59')));
  const w = weekNo(t('2027-01-02T12:00:00'));
  assert.equal(new Set(Array.from({ length: 7 }, (_, i) => weekMission(w + i).mission)).size, 7);
  assert.ok(Array.from({ length: 30 }, (_, i) => weekMission(w + i)).every((m) => MISSIONS.some((q) => q.id === m.mission) && ['easy', 'normal'].includes(m.level)));
  let g = cleanGrow(null);
  const a = claimStar(g, 'week-' + w, 1, WEEK_STARS);
  assert.deepEqual([a.got, a.grow.stars], [true, WEEK_STARS]);
  assert.equal(claimStar(a.grow, 'week-' + w, 2, WEEK_STARS).got, false);
});
