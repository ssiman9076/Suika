import test from 'node:test';
import assert from 'node:assert/strict';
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
