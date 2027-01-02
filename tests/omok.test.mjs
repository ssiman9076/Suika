import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadGame } from './load.mjs';
const G = loadGame();
const { OMOK_N: N, omokBoard, omokWin, omokTurn, omokMove, omokLegal } = G;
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
test('오목: 판 가장자리와 두 대각선 끝에서도 다섯 개면 이긴다', () => {
  const E = N - 1;
  for (const cells of [
    [0, 1, 2, 3, 4].map((k) => [k, 0]), [0, 1, 2, 3, 4].map((k) => [E - k, E]), [0, 1, 2, 3, 4].map((k) => [0, E - k]), [0, 1, 2, 3, 4].map((k) => [E, k]),
    [0, 1, 2, 3, 4].map((k) => [E - k, E - k]), [0, 1, 2, 3, 4].map((k) => [k, E - k]),
  ]) {
    const log = cells.map(([x, y]) => at(x, y, 0));
    for (const e of log) assert.equal(omokWin(omokBoard(log), e >> 2, 0).length, 5);
  }
});
test('오목: 이미 둔 자리, 남의 차례, 판 밖, 끝난 뒤에는 둘 수 없다', () => {
  const log = [at(6, 6, 0)];
  assert.equal(omokLegal(log, 2, 0, [], at(6, 6, 0) >> 2, 1), false, '중복');
  assert.equal(omokLegal(log, 2, 0, [], at(7, 6, 0) >> 2, 0), false, '남의 차례');
  assert.equal(omokLegal(log, 2, 0, [], at(7, 6, 0) >> 2, 1), true);
  for (const c of [-1, N * N, 1.5, NaN]) assert.equal(omokLegal(log, 2, 0, [], c, 1), false);
  const won = [];
  for (let k = 0; k < 5; k++) won.push(at(k, 0, 0)), k < 4 && won.push(at(k, 5, 1));
  assert.equal(omokLegal(won, 2, 0, [], at(9, 9, 0) >> 2, 1), false, '끝난 뒤');
  assert.equal(omokLegal([], 3, 1, [1], 5, 2), true, '나간 사람 건너뛰기');
});

/* ---------- 컴퓨터의 수 읽기, 이어하기, 색 ---------- */
const O = (() => {
  const ctx = vm.createContext({ Math, performance });
  vm.runInContext(fs.readFileSync(new URL('../js/omok-rules.js', import.meta.url), 'utf8'), ctx);
  return vm.runInContext('({ OmokMind, omokThink, omokMove, omokWin, omokSnap, omokPack, omokUnpack, OMOK_SEAT, OMOK_THEMES, OMOK_BUDGET, OMOK_LONG, OMOK_WALL, omokAttack, omokClock, omokNote, omokNotes, OMOK_KEEP, omokBoard })', ctx);
})();
const cell = (x, y) => y * N + x,
  xy = (c) => [c % N, (c / N) | 0];
/** 그림으로 판을 만든다: 왼쪽 위 칸이 (ox, oy). o는 컴퓨터(1), x는 상대(0) */
const draw = (rows, ox = 0, oy = 0) => {
  const b = new Array(N * N).fill(-1);
  rows.forEach((r, y) => [...r].forEach((q, x) => q !== '.' && (b[cell(ox + x, oy + y)] = q === 'o' ? 1 : 0)));
  return b;
};
const has = (list, c, m) => assert.ok(list.some(([x, y]) => cell(x, y) === c), `${m}: ${xy(c)}`);
/** 어려움이 두고, 상대가 위협을 끊는 모든 자리와 넷으로 버티는 모든 자리로 받아도 끝내 이기는지 */
const alwaysWins = (from, me, plies = 10, lv = 2) => {
  const b = [...from],
    foe = me ^ 1,
    c = O.omokMove(b, me, [foe], lv, () => 0.5);
  b[c] = me;
  if (O.omokWin(b, c, me)) return true;
  if (!plies) return false;
  const m = new O.OmokMind(b);
  if (m.cnt[foe][8]) return false;
  const five = m.cells(me, 8),
    back = five.length ? five.slice(0, 1) : [...new Set([...m.cells(me, 6), ...m.cells(foe, 6)])];
  return (
    back.length > 0 &&
    back.every((j) => {
      const n = [...b];
      n[j] = foe;
      return alwaysWins(n, me, plies - 1, lv);
    })
  );
};

test('오목 컴퓨터: 막기보다 이기는 다섯이 먼저다(보통, 어려움)', () => {
  const b = draw(['.oooo.', '......', '.xxxx.'], 3, 4),
    gap = draw(['oo.oo', '.....', 'xxxx.'], 3, 4);
  for (const lv of [1, 2]) {
    for (let i = 0; i < 20; i++) has([[3, 4], [8, 4]], O.omokMove(b, 1, [0], lv), '다섯');
    has([[5, 4]], O.omokMove(gap, 1, [0], lv), '사이가 빈 다섯');
  }
});
test('오목 컴퓨터: 사이가 빈 넷도 막는다(보통, 어려움)', () => {
  const b = draw(['x.xxx', '.....', 'oo...'], 3, 4);
  for (const lv of [1, 2]) for (let i = 0; i < 20; i++) has([[4, 4]], O.omokMove(b, 1, [0], lv), '막기');
});
test('오목 컴퓨터: 열린 셋이면 열린 넷을 만들어 이긴다(보통, 어려움)', () => {
  const b = draw(['..ooo..', '.......', '..xx...', '..x....'], 3, 4);
  for (const lv of [1, 2]) has([[4, 4], [8, 4]], O.omokMove(b, 1, [0], lv), '열린 넷');
});
test('오목 컴퓨터: 상대의 열린 셋을 막는다(보통은 열에 여덟 넘게, 어려움은 늘)', (t) => {
  seeded(t);
  const b = draw(['..xxx..', '.......', '...oo..'], 3, 5),
    ok = [[4, 5], [8, 5], [3, 5], [9, 5]];
  let n = 0;
  for (let i = 0; i < 100; i++) n += ok.some(([x, y]) => cell(x, y) === O.omokMove(b, 1, [0], 1));
  assert.ok(n >= 80, `${n}/100`);
  for (let i = 0; i < 3; i++) has(ok, O.omokMove(b, 1, [0], 2), '열린 셋');
});
/** 겹치는 자리: 쌍삼은 (8,6), 삼사는 (8,5) */
const SHAPE = {
  쌍삼: (c) => draw([`.....`, `.${c}${c}..`, `...${c}.`, `...${c}.`, `.....`], 5, 5),
  삼사: (c) => draw([`${c === 'o' ? 'x' : 'o'}${c}${c}${c}.`, `....${c}`, `....${c}`, `.....`], 4, 5),
};
test('오목 컴퓨터: 어려움은 쌍삼과 삼사를 찾아, 어떻게 받아도 이긴다', () => {
  for (const [name, spot, kind] of [['쌍삼', [8, 6], 2], ['삼사', [8, 5], 3]]) {
    const b = SHAPE[name]('o');
    for (const [x, y] of [[1, 1], [11, 2], [1, 11]]) b[cell(x, y)] = 0;
    assert.equal(new O.OmokMind(b).threat(cell(...spot), 1), kind, name);
    assert.ok(alwaysWins(b, 1), name);
  }
});
test('오목 컴퓨터: 어려움은 상대의 겹친 위협(쌍삼, 삼사)을 미리 끊는다', () => {
  // 막을 길이 있는 판이다(안전한 자리가 두 곳 이상). 가까이에 내 돌이 없으면 어떻게 두어도 진다
  for (const [name, mine] of [['쌍삼', [[7, 7], [9, 8], [6, 8]]], ['쌍삼', [[7, 7], [7, 8], [5, 5]]], ['삼사', [[7, 7], [7, 8], [9, 7]]]]) {
    const b = SHAPE[name]('x');
    for (const [x, y] of mine) b[cell(x, y)] = 1;
    const c = O.omokMove(b, 1, [0], 2, () => 0.5);
    b[c] = 1;
    const T = { nodes: 0, used: 0, from: O.omokClock(), end: 5000, slice: Infinity, stop: false, fail: new Map() },
      r = O.omokAttack(T, new O.OmokMind(b), 0, 1, 5, true).next();
    assert.ok(r.done && !T.stop, '끝까지 읽음');
    assert.equal(r.value, -1, `${name}: ${xy(c)}에 둔 뒤에도 상대가 이긴다`);
  }
});
test('오목 컴퓨터: 여섯 개도 이긴 것이고 금지된 수가 없다', () => {
  const b = draw(['ooo.oo', '......', 'xxxx..'], 3, 4);
  for (const lv of [1, 2]) has([[6, 4]], O.omokMove(b, 1, [0], lv), '장목');
});
test('오목 컴퓨터: 놓고 무르기를 되풀이해도 모양 셈이 처음부터 센 것과 같다', () => {
  let r = 5;
  const rnd = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let g = 0; g < 20; g++) {
    const b = new Array(N * N).fill(-1),
      m = new O.OmokMind(b, 3),
      done = [];
    for (let i = 0; i < 90; i++) {
      if (done.length && rnd() < 0.3) {
        const c = done.pop();
        m.undo(c);
        b[c] = -1;
      } else {
        const c = (rnd() * N * N) | 0;
        if (b[c] !== -1) continue;
        m.put(c, (b[c] = (rnd() * 3) | 0));
        done.push(c);
      }
    }
    const f = new O.OmokMind(b, 3);
    assert.equal(m.hash, f.hash);
    for (let p = 0; p < 3; p++) {
      assert.equal(m.cnt[p].join(), f.cnt[p].join());
      assert.equal(m.sum[p], f.sum[p]);
      for (let c = 0; c < N * N; c++) {
        if (b[c] !== -1) continue;
        b[c] = p; // 다섯이 되는 자리는 실제 승리 규칙과 같다
        assert.equal(m.top(c, p) === 8, !!O.omokWin(b, c, p));
        b[c] = -1;
      }
    }
  }
});
test('오목 컴퓨터: 나눠서 생각해도 정한 시간 안에 끝나고, 판을 건드리지 않는다', () => {
  const b = draw(['x..o.x.', '.xo.o..', '..xox..', '.o.x.o.', 'x..o..x'], 3, 4),
    before = b.join(),
    t = O.omokThink(b, 1, [0], 2);
  while (!t.run(4));
  assert.ok(t.info.used <= O.OMOK_BUDGET + 60, `${t.info.used}ms`); // 여유는 시험 컴퓨터가 바쁠 때를 위한 것
  assert.equal(b[t.move], -1);
  assert.equal(b.join(), before);
  assert.equal(t.run(), true);
  // 시간이 거의 없어도 꼭 막을 자리와 규칙에 맞는 수는 나온다
  for (const c of [draw(['xxxx.', 'o....'], 0, 4), b]) {
    const s = O.omokThink(c, 1, [0], 2, Math.random, 0);
    s.run();
    assert.equal(c[s.move], -1);
    if (c !== b) assert.equal(s.move, cell(4, 4));
  }
});
test('오목 컴퓨터: 셋, 넷이 할 때도 판이 찰 때까지 빈자리에만 둔다', () => {
  let r = 3;
  const rnd = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (const n of [3, 4])
    for (const lv of [0, 1, 2]) {
      const b = new Array(N * N).fill(-1);
      for (let k = 0; k < N * N; k++) {
        const p = k % n,
          c = O.omokMove(b, p, [0, 1, 2, 3].slice(0, n).filter((i) => i !== p), lv, rnd);
        assert.equal(b[c], -1);
        b[c] = p;
      }
    }
});

/* ---------- 도사(3): 어려움보다 오래 생각한다 ---------- */
test('오목 도사: 이길 다섯을 먼저 두고, 다음으로 상대의 넷을 막고, 열린 셋이면 열린 넷을 만든다', () => {
  const both = draw(['.oooo.', '......', '.xxxx.'], 3, 4);
  for (let i = 0; i < 5; i++) has([[3, 4], [8, 4]], O.omokMove(both, 1, [0], 3), '다섯');
  has([[5, 4]], O.omokMove(draw(['oo.oo', '.....', 'xxxx.'], 3, 4), 1, [0], 3), '사이가 빈 다섯');
  has([[7, 4]], O.omokMove(draw(['oxxxx.', '......', '..oo..'], 2, 4), 1, [0], 3), '상대의 넷');
  has([[4, 4]], O.omokMove(draw(['x.xxx', '.....', 'oo...'], 3, 4), 1, [0], 3), '사이가 빈 넷');
  has([[4, 4], [8, 4]], O.omokMove(draw(['..ooo..', '.......', '..xx...', '..x....'], 3, 4), 1, [0], 3), '열린 넷');
});
test('오목 도사: 상대의 열린 셋(붙은 셋, 한 칸 띈 셋)을 막는다', () => {
  for (let i = 0; i < 3; i++) has([[4, 5], [8, 5], [3, 5], [9, 5]], O.omokMove(draw(['..xxx..', '.......', '...oo..'], 3, 5), 1, [0], 3), '붙은 셋');
  has([[4, 5], [7, 5], [9, 5]], O.omokMove(draw(['..xx.x..', '........', '...oo...'], 3, 5), 1, [0], 3), '띈 셋');
});
test('오목 도사: 쌍삼과 삼사를 찾아 어떻게 받아도 이기고, 상대의 것은 미리 끊는다', () => {
  for (const name of ['쌍삼', '삼사']) {
    const b = SHAPE[name]('o');
    for (const [x, y] of [[1, 1], [11, 2], [1, 11]]) b[cell(x, y)] = 0;
    assert.ok(alwaysWins(b, 1, 10, 3), name);
  }
  for (const [name, mine] of [['쌍삼', [[7, 7], [9, 8], [6, 8]]], ['삼사', [[7, 7], [7, 8], [9, 7]]]]) {
    const b = SHAPE[name]('x');
    for (const [x, y] of mine) b[cell(x, y)] = 1;
    const c = O.omokMove(b, 1, [0], 3, () => 0.5);
    b[c] = 1;
    const T = { nodes: 0, used: 0, from: O.omokClock(), end: 5000, due: Infinity, slice: Infinity, stop: false, fail: new Map() },
      r = O.omokAttack(T, new O.OmokMind(b), 0, 1, 5, true).next();
    assert.equal(r.value, -1, `${name}: ${xy(c)}에 둔 뒤에도 상대가 이긴다`);
  }
});
/** 넷을 이어서만 이기는 판. 넷을 만들 때마다 상대가 막을 자리는 하나뿐이고, 마지막에 두 곳이 한꺼번에 생긴다 */
const CHAIN = ['......x....', '.xooo......', '......o....', '...........', '......o.o..', '..xoo..o...', '...........', '........o..', '.....x..x..'];
test('오목 도사: 넷을 거듭 만들어 몰아가는 수(연속 공격)를 끝까지 읽어 이긴다', () => {
  const b = draw(CHAIN, 1, 2);
  for (const [x, y] of [[0, 12], [12, 12], [12, 0], [0, 0]]) b[cell(x, y)] = 0;
  const m = new O.OmokMind(b),
    T = (end) => ({ nodes: 0, used: 0, from: O.omokClock(), end, due: Infinity, slice: Infinity, stop: false, fail: new Map() });
  assert.equal(m.cnt[1][8] + m.cnt[1][7], 0, '한 수로 끝나는 판이 아니다');
  assert.equal(O.omokAttack(T(5000), m, 1, 0, 0, false).next().value, -1);
  assert.ok(O.omokAttack(T(5000), m, 1, 0, 8, false).next().value >= 0, '넷만으로 이기는 길이 있다');
  for (const lv of [2, 3]) assert.ok(alwaysWins(b, 1, 10, lv), `세기 ${lv}`);
});
test('오목 도사: 나눠서 생각해도 정한 시간 안에 끝나고, 쉬는 시간이 길어도 한 수가 늘어지지 않는다', () => {
  // 아직 승부가 보이지 않아 정한 시간을 다 쓰는 판
  const b = draw(['ox..', 'xo..', 'x.o.', '.o.x'], 5, 3),
    t = O.omokThink(b, 1, [0], 3);
  while (!t.run(5));
  assert.ok(t.info.used >= O.OMOK_LONG * 0.9 && t.info.used <= O.OMOK_LONG + 80, `${t.info.used}ms`);
  assert.equal(b[t.move], -1);
  // 화면이 느려 한 조각마다 오래 쉬는 것을 흉내 낸다: 쉰 시간까지 더해 정한 때에 멈춘다
  let now = 0;
  const S = (() => {
    const c = vm.createContext({ Math, performance: { now: () => (now += 0.02) } });
    vm.runInContext(fs.readFileSync(new URL('../js/omok-rules.js', import.meta.url), 'utf8'), c);
    return vm.runInContext('({ omokThink })', c);
  })();
  const s = S.omokThink(b, 1, [0], 3);
  let n = 0;
  while (!s.run(5)) (now += 60), n++;
  assert.ok(now <= O.OMOK_WALL + 200, `${now}ms`);
  assert.ok(n > 10 && b[s.move] === -1);
});

test('오목 누르기: 가장 가까운 빈자리를 고르고, 돌 위와 판 밖은 고르지 않는다', () => {
  const b = new Array(N * N).fill(-1);
  b[cell(6, 6)] = 0;
  assert.equal(O.omokSnap(b, 6.5, 6.5), -1, '돌 한가운데');
  assert.equal(O.omokSnap(b, 6.95, 6.5), cell(7, 6), '돌 가장자리면 옆 칸');
  assert.equal(O.omokSnap(b, 5.4, 6.5), cell(5, 6));
  assert.equal(O.omokSnap(b, -0.3, 0.5), cell(0, 0), '판 가장자리를 살짝 벗어남');
  assert.equal(O.omokSnap(b, 13.4, 12.9), cell(12, 12));
  for (const [x, y] of [[-0.6, 5], [5, -0.6], [13.6, 5], [5, 14], [NaN, 5]]) assert.equal(O.omokSnap(b, x, y), -1, '판 밖');
  // 떨림: 방금 고른 자리는 경계를 조금 넘어도 그대로, 많이 넘으면 옮긴다
  assert.equal(O.omokSnap(b, 4.08, 3.5, cell(3, 3)), cell(3, 3));
  assert.equal(O.omokSnap(b, 4.2, 3.5, cell(3, 3)), cell(4, 3));
  assert.equal(O.omokSnap(b, 4.08, 3.5), cell(4, 3));
});

const saved = (more) => ({
  mode: 'online', my: 1, seats: [{ id: 'a', n: '가', c: 0, x: 1 }, { id: 'b', n: '나', c: 3 }, { id: 'c', n: '다', c: 5 }],
  seed: 77, first: 1, log: [at(6, 6, 1), at(7, 6, 2), at(6, 7, 0)], out: [], live: true, turnAt: 10000, ...more,
});
test('오목 이어하기: 담았다가 꺼내면 같은 판이고 남은 시간도 이어진다', () => {
  const p = O.omokPack(saved(), 22500),
    q = O.omokUnpack(JSON.parse(JSON.stringify(p)));
  assert.equal(q.left, 17.5);
  assert.equal(JSON.stringify(q), JSON.stringify(p));
  assert.equal(omokTurn(q.log, 3, q.first, q.out), 1);
  assert.equal(O.omokUnpack(O.omokPack(saved({ turnAt: 0 }), 99999)).left, 30, '아직 시작 전');
  assert.equal(O.omokPack(saved(), 99999).left, 0);
  const out = saved({ log: [at(6, 6, 1), at(6, 7, 0), at(5, 5, 1)], out: [2] }); // 나간 사람을 건너뛴 기록
  assert.ok(O.omokUnpack(O.omokPack(out, 11000)));
  assert.equal(O.omokUnpack(O.omokPack({ ...out, out: [] }, 11000)), null);
});
test('오목 이어하기: 한 기기에서 고른 시간과 앉은 쪽도 이어지고, 온라인에는 섞이지 않는다', () => {
  const local = { mode: 'local', my: 0, seats: [{ id: 'me', n: '1번', c: 0 }, { id: 'p2', n: '2번', c: 1 }], seed: 3, first: 0, log: [at(6, 6, 0)], out: [], live: true, turnAt: 500, lim: 60, spent: 12.34, face: true },
    p = O.omokPack(local, 99999),
    q = O.omokUnpack(JSON.parse(JSON.stringify(p)));
  assert.equal(q.left, 47.7);
  assert.equal(q.lim, 60);
  assert.equal(q.face, 1);
  assert.equal(JSON.stringify(q), JSON.stringify(p));
  assert.equal(O.omokUnpack({ ...p, lim: 45 }).lim, undefined, '없는 시간');
  assert.equal(O.omokUnpack({ ...p, mode: 'ai', lv: 3 }).lv, 3);
  assert.equal(O.omokUnpack({ ...p, mode: 'ai', lv: 4 }), null);
  const on = O.omokPack(saved({ lim: 30, spent: 9 }), 12000);
  assert.deepEqual(['lim' in on, 'face' in on, 'lim' in O.omokUnpack({ ...on, lim: 60, face: 1 })], [false, false, false]);
});
test('오목 지난 판: 끝난 판을 남기면 그대로 돌아오고, 최근 열 판만, 망가진 판은 건너뛴다', () => {
  const M = { mode: 'ai', my: 0, o: { lv: 3 }, seats: [{ id: 'me', n: '나', c: 0 }, { id: 'b0', n: '과일 도사', c: 5 }], log: [at(6, 6, 0), at(7, 7, 1), at(6, 7, 0)], rank: [1, 0], tie: false },
    one = O.omokNote(M, 1000),
    back = O.omokNotes(JSON.parse(JSON.stringify({ v: 1, g: [one] })));
  assert.equal(JSON.stringify(back), JSON.stringify([one]));
  assert.deepEqual([one.lv, one.q, one.t, one.r.join()], [3, 0, 0, '1,0']);
  const many = Array.from({ length: 14 }, (_, i) => ({ ...one, at: i }));
  assert.equal(O.omokNotes({ v: 1, g: many }).map((g) => g.at).join(), [13, 12, 11, 10, 9, 8, 7, 6, 5, 4].join());
  for (const bad of [
    null, 'x', { ...one, l: [] }, { ...one, l: [at(6, 6, 0), at(6, 6, 1)] }, { ...one, l: [at(6, 6, 2)] }, { ...one, l: ['1'] }, { ...one, l: [N * N * 4] }, { ...one, s: [['나', 0]] }, { ...one, s: [['나', 0], ['너', 8]] },
    { ...one, s: [['나', 0], [3, 1]] }, { ...one, r: [0, 0] }, { ...one, r: [1] }, { ...one, m: 'run' }, { ...one, my: 2 }, { ...one, at: 'x' },
  ])
    assert.equal(O.omokNotes({ v: 1, g: [bad, one] }).length, 1, JSON.stringify(bad)?.slice(0, 80));
  for (const bad of [null, undefined, [], 'x', { v: 2, g: [one] }, { v: 1, g: {} }]) assert.equal(O.omokNotes(bad).length, 0);
  assert.equal(O.omokNotes({ v: 1, g: [{ ...one, r: null }] }).length, 1, '승부를 못 낸 판도 볼 수 있다');
});
test('오목 이어하기: 망가졌거나 규칙에 맞지 않는 기록은 받지 않는다', () => {
  const ok = O.omokPack(saved(), 12000),
    five = [];
  for (let k = 0; k < 5; k++) five.push(at(k, 0, 1), at(k, 5, 2), at(k, 9, 0));
  for (const bad of [
    null, {}, 'x', { ...ok, v: 2 }, { ...ok, mode: 'solo' }, { ...ok, log: [at(6, 6, 1), at(6, 6, 2)] }, { ...ok, log: [at(6, 6, 0)] }, { ...ok, log: [-1] }, { ...ok, log: [N * N * 4 + 1] },
    { ...ok, log: ['1'] }, { ...ok, first: 3 }, { ...ok, my: -1 }, { ...ok, seats: ok.seats.slice(0, 1) }, { ...ok, seats: [null, null, null] }, { ...ok, out: [9] }, { ...ok, mode: 'ai' }, { ...ok, log: five },
  ])
    assert.equal(O.omokUnpack(bad), null, JSON.stringify(bad)?.slice(0, 80));
  assert.ok(O.omokUnpack({ ...ok, log: five.slice(0, 13) }), '다섯을 이은 바로 그 수까지는 받는다');
});

test('오목 색: 모든 판에서 두 자리의 돌과 줄이 또렷하다', () => {
  const lum = (h) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    },
    ct = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05),
    [dark, light] = O.OMOK_SEAT;
  assert.ok(ct(dark.bg, light.bg) >= 7, '진한 돌과 밝은 돌');
  for (const [k, t] of Object.entries(O.OMOK_THEMES))
    for (const bg of [t.a, t.b]) {
      assert.ok(ct(t.line, bg) >= 3, `${k} 줄 ${ct(t.line, bg)}`);
      // 돌의 바탕이나 테두리 가운데 하나는 판과 3:1 이상(색이 함께 다른 셋째, 넷째 자리는 2.3)
      O.OMOK_SEAT.forEach((s, i) => assert.ok(Math.max(ct(s.bg, bg), ct(s.edge, bg)) >= (i < 2 ? 3 : 2.3), `${k} ${s.bg} ${Math.max(ct(s.bg, bg), ct(s.edge, bg))}`));
    }
});
