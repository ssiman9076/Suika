import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, run } from './load.mjs';

const { BALANCE, aiAim, aiWantsSpecial, LEVELS, Board, unpackBoard, aiChooseX, RADIUS, SEED, BOMB, RAIN } = loadGame();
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
  // 감(5) 두 개가 사과(6)가 되면 씨 2개 공격 → 5개 중 2개를 막는다
  assert.equal(b.pend, 3);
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
  assert.ok(b.items.length > 0 && b.items.every((t) => [0, 1, 2, 6, 7].includes(t)));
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

test('쌓여서 멈춘 과일은 떨지 않는다', (t) => {
  // 떨어뜨릴 때의 작은 무작위 흔들림 때문에 결과가 달라지지 않도록 난수를 고정한다
  let r = 12345;
  t.mock.method(Math, 'random', () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648));
  const b = new Board(360, 520, 5);
  for (let i = 0; i < 30 && !b.dead; i++) {
    b.aim(aiChooseX(b, 70));
    b.drop();
    run(b, 0.6);
  }
  run(b, 3);
  let sum = 0;
  for (let k = 0; k < 60; k++) {
    b.step(1 / 60);
    sum += b.fs.reduce((a, f) => a + Math.hypot(f.vx, f.vy), 0) / b.fs.length;
  }
  assert.ok(sum / 60 < 3, `평균 속도 ${sum / 60}`);
});

test('합칠 때 쉬고 있던 과일이 세게 튕겨 나가지 않는다', () => {
  let kick = 0;
  for (let s = 1; s <= 4; s++) {
    const b = new Board(360, 520, s * 13);
    for (let i = 0; i < 40 && !b.dead; i++) {
      b.aim(aiChooseX(b, 70));
      b.drop();
      for (let k = 0; k < 36; k++) {
        b.step(1 / 60);
        for (const f of b.fs) {
          const v = Math.hypot(f.vx, f.vy);
          if ((f.calm || 0) > 0.5) kick = Math.max(kick, v);
          f.calm = v < 40 ? (f.calm || 0) + 1 / 60 : 0;
        }
      }
    }
  }
  assert.ok(kick <= 800, `최고 ${kick}`);
});

test('쿨타임이 끝나기 직전에 누르면 끝나는 순간 떨어진다', () => {
  const b = new Board(360, 520, 1);
  b.drop();
  run(b, 0.3);
  assert.equal(b.drop(), false);
  run(b, 0.3);
  assert.equal(b.fs.length, 2);
});

test('한 번에 보내는 수박씨는 6개를 넘지 않고, 수박 대폭발만 10개', () => {
  const b = new Board(360, 520, 1);
  const sent = [];
  b.onAtk = (n) => sent.push(n);
  for (const l of [7, 9, 10]) {
    b.fever = 8;
    b.combo = 9;
    b.ct = 1;
    b.merge(b.add(l, 120, 440), b.add(l, 240, 440));
    b.fs.forEach((f) => b.remove(f));
    b.fs = [];
  }
  assert.equal(JSON.stringify(sent), '[6,10,10]');
});

test('떨어진 수박씨는 정해진 시간(20초) 뒤 블루베리로 익는다', () => {
  const b = new Board(360, 520, 1);
  b.held = -99; // 저절로 떨어지는 과일이 섞이지 않게
  b.recv(3);
  b.rain();
  run(b, BALANCE.seedRipe - 1);
  assert.ok(b.fs.every((f) => f.l === SEED));
  run(b, 2);
  assert.ok(b.fs.every((f) => f.l === 0) || b.fs.length < 3);
});

test('쌓여 있는 수박씨는 18개를 넘지 않는다', () => {
  const b = new Board(360, 520, 1);
  b.recv(10);
  b.recv(10);
  assert.equal(b.pend, 18);
});

/* ---------- 필살기, 반격, 판 이벤트 ---------- */
test('필살 게이지가 다 차야 필살기를 쓸 수 있다', () => {
  const b = new Board(360, 520, 1, { ch: 1 });
  assert.equal(b.useSpecial(), false);
  b.sp = 100;
  let sent = 0;
  b.onAtk = (n) => (sent += n);
  assert.equal(b.useSpecial(), true);
  assert.equal(b.sp, 0);
  assert.equal(sent, 7, '귤 폭죽은 수박씨 7개');
});

test('수박 쿵은 내 판의 수박씨를 모두 없앤다', () => {
  const b = new Board(360, 520, 1, { ch: 0 });
  b.recv(4);
  b.rain();
  run(b, 1);
  b.recv(3);
  b.sp = 100;
  b.useSpecial();
  assert.equal(b.fs.filter((f) => f.l === SEED).length, 0);
  assert.equal(b.pend, 0);
  assert.ok(b.magnet > 0);
});

test('자두 방패는 날아온 수박씨와 방해를 되돌려 보낸다(씨는 6개까지)', () => {
  const b = new Board(360, 520, 1, { ch: 2 });
  let back = 0,
    items = [];
  b.onAtk = (n) => (back += n);
  b.onSend = (t) => items.push(t);
  b.sp = 100;
  b.useSpecial();
  b.recv(6);
  b.recv(6);
  b.suffer(4);
  assert.equal(back, 6);
  assert.equal(b.pend, 6);
  assert.deepEqual(Array.from(items), [4]);
  assert.ok(!(b.ice > 0), '얼음은 반사되어 나에게 안 걸린다');
});

test('복숭아 행운은 다음 과일을 판에 가장 많은 과일로 바꾼다', () => {
  const b = new Board(360, 520, 1, { ch: 3 });
  for (let i = 0; i < 5; i++) b.add(3, 40 + i * 60, 480);
  b.sp = 100;
  b.useSpecial();
  assert.equal(b.next, 3);
});

test('수박씨가 떨어지기 직전에 막으면 그만큼 되돌려 보낸다(반격)', () => {
  const make = (wait) => {
    const b = new Board(360, 520, 1);
    let out = 0;
    b.onAtk = (n) => (out += n);
    b.recv(3);
    b.pt = wait; // 씨가 기다린 시간
    b.add(5, 150, 480);
    b.add(5, 220, 480);
    run(b, 0.5);
    return out;
  };
  assert.equal(make(0.5), 0, '일찍 막으면 막기만 한다');
  assert.equal(make(2.8), 2, '직전에 막으면 막은 2개를 되돌려 보낸다');
});

test('꼬마 과일 축제에서는 작은 과일만 나온다', () => {
  const b = new Board(360, 520, 3, { event: 'small' });
  for (let i = 0; i < 40; i++) assert.ok(b.pick() <= 2);
});

test('과일비는 12초마다 작은 과일 3개를 쏟는다', (t) => {
  // 쏟아진 과일끼리 바로 합쳐져 개수가 달라지지 않도록 난수를 고정한다
  let r = 12345;
  t.mock.method(Math, 'random', () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648));
  const b = new Board(360, 520, 1, { event: 'rain' });
  b.held = -99;
  run(b, 12.2);
  assert.equal(b.fs.length, 3);
  assert.ok(b.fs.every((f) => f.l <= 1));
});

test('기울어진 판은 8초마다 기우는 방향이 바뀐다', () => {
  const b = new Board(360, 520, 1, { event: 'tilt' });
  run(b, 8.1);
  const g1 = b.engine.gravity.x;
  run(b, 8);
  assert.ok(g1 !== 0 && Math.sign(b.engine.gravity.x) === -Math.sign(g1));
});

test('사과마법사 뻥튀기 마법: 상대의 가장 큰 과일 2개가 잠시 부풀었다가 돌아온다', () => {
  const me = new Board(360, 520, 1, { ch: 4 }),
    op = new Board(360, 520, 2),
    sent = [];
  op.held = -99;
  me.onSend = (t) => (sent.push(t), op.suffer(t));
  for (const [l, x] of [[7, 70], [6, 210], [5, 305], [1, 340]]) op.add(l, x, 440);
  me.sp = 100;
  assert.ok(me.useSpecial());
  assert.deepEqual(sent, [7]);
  run(op, 3);
  const size = () => op.fs.map((f) => +(f.r / RADIUS[f.l]).toFixed(2)).sort().join();
  assert.equal(size(), '1,1,1.25,1.25');
  run(op, 7);
  assert.equal(size(), '1,1,1,1');
});

test('멜론경비 멜론 철벽: 선을 넘어도 지지 않고 수박씨가 절반으로 준다', () => {
  const b = new Board(360, 520, 3, { ch: 5 });
  b.sp = 100;
  b.useSpecial();
  b.recv(6);
  assert.equal(b.pend, 3);
  const f = b.add(9, 180, b.line - 10);
  f.age = 5;
  b.over = 1.9;
  for (let i = 0; i < 60; i++) {
    b.fs.forEach((q) => (q.vy = 0));
    b.step(1 / 60);
  }
  assert.equal(b.dead, false);
});

test('블루베리닌자 연막: 상대 조준이 흔들리고 다음 과일이 가려진다', () => {
  const me = new Board(360, 520, 1, { ch: 6 }),
    op = new Board(360, 520, 2);
  me.onSend = (t) => op.suffer(t);
  me.sp = 100;
  me.useSpecial();
  assert.ok(op.wobble > 5 && op.blind > 5);
  op.t = 0.2;
  assert.ok(Math.abs(op.wobbleX()) > 10);
});

test('체리셰프 체리 짝꿍: 같은 과일 한 쌍(큰 것부터)이 바로 합쳐진다', () => {
  const b = new Board(360, 520, 3, { ch: 7 });
  for (const [l, x] of [[4, 40], [4, 320], [2, 120], [2, 240], [6, 180]]) b.add(l, x, 480);
  b.sp = 100;
  b.useSpecial();
  assert.equal(JSON.stringify(b.fs.map((f) => f.l).sort((a, b) => b - a)), "[6,5,2,2]");
});

test('얼음: 판 위 과일이 그 자리에 얼어 안 합쳐지고, 녹으면 합쳐진다', () => {
  const b = new Board(360, 520, 3);
  const p = b.add(3, 150, 480),
    q = b.add(3, 150 + p.r * 2 - 2, 480);
  b.suffer(4);
  run(b, 2);
  assert.equal(b.fs.filter((f) => f.l === 3).length, 2);
  assert.ok(Math.abs(p.x - 150) < 1, '얼어서 움직이지 않음');
  run(b, 5);
  assert.equal(b.fs.filter((f) => f.l === 4).length, 1);
});

test('자두 방패는 새 필살기 공격(쪼그리, 연막)도 되돌려 보낸다', () => {
  const b = new Board(360, 520, 3, { ch: 2 });
  let back = [];
  b.onSend = (t) => back.push(t);
  b.sp = 100;
  b.useSpecial();
  b.suffer(7);
  b.suffer(8);
  assert.deepEqual(back, [7, 8]);
  assert.equal(b.wobble, 0);
});

test('대전에서 멜론을 만들면 수박씨 6개와 필살 게이지 가득', () => {
  const b = new Board(360, 520, 3, { ch: 0 });
  let sent = 0;
  b.onAtk = (n) => (sent += n);
  b.merge(b.add(8, 150, 480), b.add(8, 230, 480));
  assert.equal(sent, 6);
  assert.equal(b.sp, 100);
});

test('대전에서 수박을 만들면 대폭발: 수박씨 10개, 상대 흔들기, 내 판 정리, 피버', () => {
  const b = new Board(360, 520, 3, { ch: 1 });
  let sent = 0,
    hit = [];
  b.onAtk = (n) => (sent += n);
  b.onSend = (t) => hit.push(t);
  b.add(SEED, 40, 480);
  b.add(1, 320, 480);
  b.add(5, 300, 400);
  b.pend = 5;
  b.merge(b.add(9, 120, 440), b.add(9, 240, 440));
  assert.equal(sent, 10);
  assert.equal(JSON.stringify(hit), '[9]');
  assert.equal(b.pend, 0);
  assert.equal(b.fs.filter((f) => f.l === SEED || f.l === 1).length, 0);
  assert.equal(b.fs.filter((f) => f.l === 5).length, 1);
  assert.ok(b.fever > 7 && b.sp === 100);
});

test('혼자 하기에서는 멜론·수박 특혜 없이 점수만 쌓인다', () => {
  const b = new Board(360, 520, 3, { solo: true });
  let sent = 0;
  b.onAtk = (n) => (sent += n);
  b.merge(b.add(9, 120, 440), b.add(9, 240, 440));
  assert.equal(sent, 0);
  assert.ok(!(b.fever > 0));
});

test('새 아이템: 자석, 마법봉, 거꾸로, 씨앗 대포', () => {
  const me = new Board(360, 520, 3),
    op = new Board(360, 520, 4);
  let sent = 0;
  me.onSend = (t) => op.suffer(t);
  me.onAtk = (n) => (sent += n);
  me.items = [6, 7, 8, 9];
  for (const [l, x] of [[0, 40], [1, 120], [2, 200], [5, 300]]) me.add(l, x, 480);
  assert.ok(me.use(0));
  assert.equal(me.magnet, 5);
  assert.ok(me.use(0));
  assert.equal(JSON.stringify(me.fs.map((f) => f.l).sort((a, b) => a - b)), '[1,2,3,5]');
  assert.ok(me.use(0));
  assert.equal(op.flip, 6);
  assert.equal(op.steerX(100), 260);
  assert.ok(me.use(0));
  assert.equal(sent, 4);
});

test('혼자 하기에는 상대에게 쓰는 아이템이 나오지 않는다', () => {
  const b = new Board(360, 520, 3, { solo: true });
  for (let i = 0; i < 200; i++) {
    b.items = [];
    b.mg = 99;
    b.merge(b.add(0, 100, 480), b.add(0, 130, 480));
    assert.ok([0, 1, 2, 6, 7].includes(b.items[0]), `아이템 ${b.items[0]}`);
    b.fs.forEach((f) => b.remove(f));
    b.fs = [];
  }
});

test('대전: 5초 넘게 들고 있으면 저절로 떨어지고, 혼자 하기에서는 안 떨어진다', () => {
  for (const solo of [false, true]) {
    const b = new Board(360, 520, 3, { solo });
    run(b, 4.5);
    assert.equal(b.fs.length, 0);
    run(b, 1);
    assert.equal(b.fs.length, solo ? 0 : 1);
  }
});

test('대전: 수박씨를 2개 보낼 때마다 내 판의 가장 작은 과일 하나가 날아간다', () => {
  const b = new Board(360, 520, 3);
  for (const [l, x] of [[0, 30], [2, 330]]) b.add(l, x, 480).age = 2;
  b.merge(b.add(5, 130, 440), b.add(5, 230, 440)); // 사과 → 씨앗 2개
  b.fs = b.fs.filter((f) => !f.gone);
  assert.equal(JSON.stringify(b.fs.map((f) => f.l).sort()), '[2,6]');
});

test('대전에서 만든 수박은 터져서 사라지고, 혼자 하기에서는 남는다', () => {
  for (const solo of [false, true]) {
    const b = new Board(360, 520, 3, { solo });
    b.merge(b.add(9, 120, 420), b.add(9, 240, 420));
    b.fs = b.fs.filter((f) => !f.gone);
    assert.equal(b.fs.filter((f) => f.l === 10).length, solo ? 1 : 0);
    assert.equal(b.made[10], 1);
  }
});

test('벽 옆에서 합쳐져도 벽을 파고들지 않는다', () => {
  const b = new Board(360, 520, 3, { solo: true });
  b.merge(b.add(7, 60, 440), b.add(7, 70, 400));
  let worst = 0;
  for (let i = 0; i < 60; i++) {
    b.step(1 / 60);
    for (const f of b.fs) worst = Math.max(worst, f.r - f.x, f.x + f.r - 360, f.y + f.r - 520);
  }
  assert.ok(worst <= 1.01, `최대 ${worst}`);
});

test('얼음: 자라는 중에 얼었다 녹아도 질량이 크기와 맞는다', () => {
  const b = new Board(360, 520, 3);
  b.held = -99;
  b.merge(b.add(4, 150, 480), b.add(4, 230, 480));
  b.step(1 / 60);
  b.fs = b.fs.filter((f) => !f.gone);
  b.suffer(4);
  run(b, 8);
  const f = b.fs.find((q) => q.l === 5);
  assert.ok(Math.abs(f.body.mass - 0.001 * Math.PI * f.r * f.r) / f.body.mass < 0.03, `질량 ${f.body.mass}, 반지름 ${f.r}`);
});

test('컴퓨터: 같은 과일이 보이면 그 위에 놓는다', () => {
  const b = new Board(360, 520, 3);
  b.cur = 3;
  b.next = 0;
  b.add(3, 280, 488);
  b.add(5, 80, 472);
  for (const deep of [false, true]) assert.ok(Math.abs(aiChooseX(b, 0, deep) - 280) < 67, String(aiChooseX(b, 0, deep)));
});

test('똑똑한 컴퓨터는 쓸모 있을 때 필살기를 쓴다', () => {
  const me = new Board(360, 520, 3, { ch: 5 }),
    foe = new Board(360, 520, 3);
  me.sp = 100;
  assert.equal(aiWantsSpecial(me, foe, true), false);
  me.pend = 8;
  assert.equal(aiWantsSpecial(me, foe, true), true);
});

test('오늘의 도전: 씨앗값이 같으면 과일과 아이템 순서가 같다', () => {
  const go = () => {
    const b = new Board(360, 520, 77, { solo: true, fair: true }),
      o = [];
    for (let i = 0; i < 40; i++) o.push(b.pick(), b.luckOf());
    return o.join();
  };
  assert.equal(go(), go());
});
