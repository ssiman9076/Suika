import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, run } from './load.mjs';
const G = loadGame();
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
test('성장: 같은 경기 번호로는 별을 한 번만 받고, 1·3·6·10개에서 열린다', () => {
  let g = null, open = [];
  for (let i = 0; i < 10; i++)
    for (let again = 0; again < 3; again++) {
      const r = claimStar(g, 'match-' + i, 1000 + i);
      assert.equal(r.got, again === 0);
      if (r.open) open.push(r.open.id + r.grow.stars);
      g = JSON.parse(JSON.stringify(r.grow));
    }
  assert.equal(open.join(), 'gold1,rainbow3,crystal6,king10');
  assert.equal(g.stars, 10);
  assert.equal(g.at.gold, 1000);
  assert.equal(topStage(5).id, 'rainbow');
  assert.equal(claimStar(g, '').got, false);
  for (const bad of [null, 5, [], { v: 9 }, { v: 1, stars: 'x' }]) assert.equal(cleanGrow(bad).stars, 0);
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
