import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, run } from './load.mjs';

const { Board, unpackBoard, aiChooseX, RADIUS, SEED, BOMB, RAIN } = loadGame();
// vm 안에서 만든 배열은 이 파일의 배열과 종류가 달라서 Array.from으로 옮긴다
const kinds = (b) => Array.from(b.fs, (f) => f.l).sort((x, y) => x - y);

test('같은 과일 두 개가 닿으면 다음 과일 하나가 된다', () => {
  const b = new Board(360, 520, 1);
  b.add(2, 150, 490);
  b.add(2, 198, 490);
  run(b, 1);
  assert.deepEqual(kinds(b), [3]);
  assert.ok(b.score > 0);
});

test('다른 과일끼리는 합쳐지지 않는다', () => {
  const b = new Board(360, 520, 1);
  b.add(2, 150, 490);
  b.add(3, 210, 490);
  run(b, 1);
  assert.deepEqual(kinds(b), [2, 3]);
});

test('과일이 판 밖으로 빠져나가지 않는다', () => {
  const b = new Board(360, 520, 7);
  for (let i = 0; i < 40 && !b.dead; i++) {
    b.aim(aiChooseX(b, 80));
    b.drop();
    run(b, 0.6);
  }
  for (const f of b.fs) {
    assert.ok(f.x >= f.r - 2 && f.x <= b.W - f.r + 2, `x=${f.x}`);
    assert.ok(f.y <= b.H - f.r + 2, `y=${f.y}`);
  }
});

test('폭탄은 닿은 주변 과일을 터뜨린다', () => {
  const b = new Board(360, 520, 1);
  [3, 4, 5].forEach((l, i) => b.add(l, 90 + i * 90, 470));
  run(b, 1);
  b.items = [0];
  b.use(0);
  assert.equal(b.cur, BOMB);
  b.aim(180);
  b.drop();
  run(b, 2);
  assert.ok(b.fs.length < 3);
  assert.ok(!b.fs.some((f) => f.l === BOMB));
});

test('무지개는 닿은 과일과 같은 종류가 되어 합쳐진다', () => {
  const b = new Board(360, 520, 1);
  b.add(6, 180, 460);
  run(b, 1);
  b.items = [1];
  b.use(0);
  assert.equal(b.cur, RAIN);
  b.aim(180);
  b.drop();
  run(b, 2);
  assert.deepEqual(kinds(b), [7]);
});

test('선을 넘은 채 2초가 지나면 진다', () => {
  const b = new Board(360, 200, 1);
  for (let i = 0; i < 5; i++) b.add(9, 60 + i * 60, 100 - i * 40);
  run(b, 6);
  assert.equal(b.dead, true);
});

test('판 모양을 글자로 바꿨다가 되돌릴 수 있다', () => {
  const b = new Board(360, 520, 1);
  b.add(4, 100, 400);
  b.add(SEED, 300, 480);
  const back = unpackBoard(b.pack());
  assert.equal(back.length, 2);
  assert.deepEqual(Array.from(back, (f) => f.l), [4, SEED]);
  assert.ok(Math.abs(back[0].x - 100) <= 1);
  assert.equal(unpackBoard("<script>").length, 0);
});

test('같은 씨앗값이면 두 사람에게 같은 과일이 나온다', () => {
  const a = new Board(360, 520, 42),
    b = new Board(360, 520, 42),
    seq = (x) => Array.from({ length: 20 }, () => x.pick());
  assert.deepEqual(seq(a), seq(b));
});

test('나에게 오던 수박씨는 내 공격으로 먼저 막는다', () => {
  const b = new Board(360, 520, 1);
  let sent = 0;
  b.onAtk = (n) => (sent += n);
  b.recv(5);
  b.add(5, 150, 480);
  b.add(5, 220, 480);
  run(b, 1);
  // 감(5) 두 개가 사과(6)가 되면 씨 3개 공격 → 5개 중 3개를 막는다
  assert.equal(b.pend, 2);
  assert.equal(sent, 0);
});

test('혼자 하기에서는 수박씨를 보내지 않고 공격 아이템도 안 나온다', () => {
  const b = new Board(360, 520, 1, { solo: true });
  let sent = 0;
  b.onAtk = (n) => (sent += n);
  for (let i = 0; i < 30; i++) {
    b.add(6, 150, 480);
    b.add(6, 230, 480);
    run(b, 0.4);
    b.fs.forEach((f) => b.remove(f));
    b.fs = [];
  }
  assert.equal(sent, 0);
  assert.ok(b.items.length > 0 && b.items.every((t) => t < 3));
});

test('피버 타임에는 점수가 2배다', () => {
  const plain = new Board(360, 520, 1),
    fever = new Board(360, 520, 1);
  fever.fever = 8;
  for (const b of [plain, fever]) {
    b.add(1, 150, 500);
    b.add(1, 180, 500);
    run(b, 0.5);
  }
  assert.equal(fever.score, plain.score * 2);
});
