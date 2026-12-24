import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './load.mjs';
const G = loadGame();
const { OMOK_N: N, omokBoard, omokWin, omokTurn, omokMove, RunSim, TowerSim, TOWER } = G;
const at = (x, y, p) => (y * N + x) * 4 + p;
const seeded = (t) => {
  let r = 7;
  t.mock.method(Math, 'random', () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648));
};

test('오목: 네 방향 모두 다섯 개면 이기고, 네 개는 아니며, 줄이 판 끝을 넘어가지 않는다', () => {
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const log = [0, 1, 2, 3, 4].map((k) => at(3 + dx * k, 6 + dy * k, 1));
    assert.equal(omokWin(omokBoard(log), log[2] >> 2, 1).length, 5);
    assert.equal(omokWin(omokBoard(log.slice(0, 4)), log[2] >> 2, 1), null);
  }
  const wrap = [at(11, 2, 0), at(12, 2, 0), at(0, 3, 0), at(1, 3, 0), at(2, 3, 0)];
  assert.equal(omokWin(omokBoard(wrap), wrap[2] >> 2, 0), null);
});
test('오목: 차례는 돌아가고 나간 사람은 건너뛴다', () => {
  assert.equal(omokTurn([], 3, 2), 2);
  assert.equal(omokTurn([at(1, 1, 2)], 3, 2), 0);
  assert.equal(omokTurn([at(1, 1, 2)], 3, 2, [0]), 1);
});
test('오목 컴퓨터: 네 개면 이기고, 상대 네 개는 막는다(보통, 어려움)', () => {
  for (const lv of [1, 2]) {
    const mine = [0, 1, 2, 3].map((k) => at(2 + k, 5, 1)),
      foe = [0, 1, 2, 3].map((k) => at(2 + k, 8, 0));
    const w = omokMove(omokBoard([...mine, ...foe]), 1, [0], lv);
    assert.ok([at(1, 5, 0) >> 2, at(6, 5, 0) >> 2].includes(w));
    const b = omokMove(omokBoard([...foe, at(1, 8, 1)]), 1, [0], lv);
    assert.equal(b, at(6, 8, 0) >> 2);
  }
});
test('오목 컴퓨터: 어려움이 쉬움을 대부분 이긴다', (t) => {
  seeded(t);
  let win = 0;
  for (let g = 0; g < 12; g++) {
    const b = new Array(N * N).fill(-1);
    for (let k = 0, p = g % 2; k < N * N; k++, p ^= 1) {
      const c = omokMove(b, p, [p ^ 1], p ? 2 : 0);
      assert.equal(b[c], -1);
      b[c] = p;
      if (omokWin(b, c, p)) {
        win += p;
        break;
      }
    }
  }
  assert.ok(win >= 11, `${win}/12`);
});
test('달리기: 같은 씨앗값이면 같은 코스, 가만히 있으면 세 번 부딪혀 탈락', () => {
  const a = new RunSim(5), b = new RunSim(5);
  for (let i = 0; i < 60 * 30; i++) a.step(1 / 60), i % 40 === 0 && b.jump(), b.step(1 / 60);
  assert.equal(a.x, b.x);
  assert.equal(JSON.stringify(a.obs.map((o) => [o.k, o.x])), JSON.stringify(b.obs.map((o) => [o.k, o.x])));
  assert.ok(a.dead && a.lives === 0);
});
test('달리기: 점프는 공중에서 한 번 더까지, 과일 80개마다 공격(혼자면 하트)', () => {
  const s = new RunSim(5);
  assert.ok(s.jump());
  s.step(1 / 60);
  assert.ok(s.jump());
  assert.ok(!s.jump());
  for (const solo of [true, false]) {
    const q = new RunSim(5, { solo });
    let hit = 0;
    q.onAttack = () => hit++;
    q.lives = 2;
    q.obs = [];
    q.coins = Array.from({ length: 80 }, () => ({ x: q.x + 2, y: 22, l: 0 }));
    q.step(1 / 60);
    assert.deepEqual([hit, q.lives], solo ? [0, 3] : [1, 2]);
  }
});
test('달리기: 실수 없이 하면 모든 코스를 다 피할 수 있다', () => {
  for (let g = 0; g < 25; g++) {
    const s = new RunSim(g * 31 + 9, { bot: true });
    s.perfect = true;
    while (!s.dead && s.t < 180) s.step(1 / 60);
    assert.equal(s.lives, 3, `코스 ${g}`);
  }
});
test('달리기: 덩굴은 슬라이드로만, 구덩이에 빠지면 하트 하나, 거대화는 부순다', () => {
  const go = (k, fn, o = {}) => {
    const s = new RunSim(5, o);
    s.obs = [{ k, x: 60, ...(k === 5 ? { w: 58, y: 34, h: 250 } : k === 4 ? { w: 110, y: 0, h: 0 } : { w: 36, y: 0, h: 78 }) }];
    s.coins = [];
    s.nextX = 9000;
    fn(s);
    for (let i = 0; i < 90; i++) s.step(1 / 60);
    return s;
  };
  assert.equal(go(5, () => {}).lives, 2);
  assert.equal(go(5, (s) => s.jump()).lives, 2);
  assert.equal(go(5, (s) => s.duck(true)).lives, 3);
  assert.equal(go(4, () => {}).lives, 2);
  assert.equal(go(1, (s) => s.take('giant')).lives, 3);
  assert.equal(go(1, () => {}, { ch: 2 }).lives, 3); // 자두기사는 방패를 쓰고 출발
  assert.equal(new RunSim(5, { ch: 7 }).lives, 4);
});
test('달리기: 일찍 떼면 낮게 뛴다', () => {
  const top = (hold) => {
    const s = new RunSim(5);
    let m = 0;
    s.jump();
    for (let i = 0; i < 60; i++) i === hold && s.release(), s.step(1 / 60), (m = Math.max(m, s.y));
    return m;
  };
  assert.ok(top(3) < top(99) * 0.75);
});
test('달리기 컴퓨터: 너무 빨리도 너무 오래도 아니게 버틴다', (t) => {
  seeded(t);
  const ts = [];
  for (let g = 0; g < 40; g++) {
    const s = new RunSim(g * 77 + 1, { bot: true });
    while (!s.dead && s.t < 300) s.step(1 / 60);
    ts.push(s.t);
  }
  ts.sort((a, b) => a - b);
  t.diagnostic(`생존 시간 중앙값 ${ts[20].toFixed(0)}초, 최소 ${ts[0].toFixed(0)}, 최대 ${ts[39].toFixed(0)}`);
  assert.ok(ts[20] > 25 && ts[20] < 110, `중앙값 ${ts[20]}`);
});
const put = (s, x) => {
  s.cool = 0;
  s.drop = { x, y: 0, vy: 0, l: 0 };
  s.land();
};
test('탑: 딱 맞으면 콤보와 공격, 빗나가면 하트가 줄어든다', () => {
  const s = new TowerSim(3);
  let atk = 0;
  s.onAttack = () => atk++;
  put(s, 0), put(s, 3), put(s, -4);
  assert.deepEqual([s.blocks.length, s.combo, atk, s.lives], [3, 3, 1, 3]);
  assert.ok(s.blocks.every((b) => b.x === 0));
  put(s, 80);
  assert.deepEqual([s.blocks.length, s.combo, s.lives], [3, 0, 2]);
});
test('탑: 한쪽으로만 쌓으면 무게중심이 벗어나 무너지고, 최고 층은 남는다', () => {
  const s = new TowerSim(3);
  let fell = 0;
  s.onCollapse = () => fell++;
  for (const x of [0, 30, 60, 90, 120]) if (!fell) put(s, x);
  assert.equal(fell, 1);
  assert.equal(s.lives, 2);
  assert.ok(s.blocks.length < 4 && s.top >= 3);
  assert.ok(s.lean().v <= 1);
});
test('탑: 여럿이면 90초에 끝나고 컴퓨터도 적당히 쌓는다', (t) => {
  seeded(t);
  const hs = [];
  for (let g = 0; g < 30; g++) {
    const s = new TowerSim(g + 1, { bot: true });
    while (!s.dead && s.t < 200) s.step(1 / 60);
    assert.ok(s.t < TOWER.time + 2);
    hs.push(s.top);
  }
  hs.sort((a, b) => a - b);
  t.diagnostic(`컴퓨터 탑 높이 중앙값 ${hs[15]}층 (${hs[0]}~${hs[29]})`);
  assert.ok(hs[15] >= 8 && hs[15] <= 40, `중앙값 ${hs[15]}`);
});
