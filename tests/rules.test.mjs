import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadGame, run } from './load.mjs';
import { playClassic, CASES } from './classic.mjs';
const G = loadGame();
const { Board, SKILLS, RADIUS, SEED, BALANCE, TX_WAIT, aiUseSkill, ENVS, ENV_TIME, envAt, RECIPES, findRecipe, FRUIT, SOFT } = G;
const mk = (o = {}) => Object.assign(new Board(360, 520, 5, { rule: 'pang', side: 'a', ch: 0, round: 1, ...o }), { cool: 1e9 }); // 들고 있는 과일이 저절로 떨어지지 않게
const put = (b, l, x, y = 520 - RADIUS[l]) => Object.assign(b.add(l, x, y), { age: 2 });
/** 두 판을 바로 잇는다 */
const link = (a, b) => {
  for (const [p, q] of [[a, b], [b, a]]) (p.onTx = (tx) => p.handleAck(q.handleTx(JSON.parse(JSON.stringify(tx))))), (p.onAtk = (n) => q.recv(n)), (p.onSend = (t) => q.suffer(t));
};
const total = (...bs) => bs.reduce((n, b) => n + b.fs.length + b.incoming.length, 0);

test('클래식: 예전 버전과 과일 하나까지 똑같이 움직인다', () => {
  const gold = JSON.parse(fs.readFileSync(new URL('./classic-golden.json', import.meta.url)));
  CASES.forEach((c, i) => assert.deepEqual(playClassic(G, c), gold[i], JSON.stringify(c)));
});
test('클래식: 스킬 아이템이 나오지 않고 연구소·환경도 켜지지 않는다', () => {
  const b = new Board(360, 520, 5, { ch: 0 });
  for (let i = 0; i < 400; i++) (b.mg = 99), b.merge(put(b, 0, 100), put(b, 0, 130)), assert.ok(b.items.every((t) => t < 10)), (b.items.length = 0), b.fs.forEach((f) => b.remove(f)), (b.fs = []);
  assert.equal(b.lab, 0);
  assert.equal(b.env, null);
});

test('배달: 과일과 아이템이 하나씩만 옮겨 가고, 예고 뒤에 도착한다', () => {
  const a = mk(), b = mk({ side: 'b' });
  link(a, b);
  const f = put(a, 1, 90);
  put(a, 5, 250);
  a.items = [10];
  assert.ok(a.use(0));
  assert.deepEqual([...a.items], [10], '고르는 동안에는 아이템이 그대로');
  assert.ok(a.pickFor('me', f));
  assert.equal(a.items.length, 0);
  assert.equal(a.fs.length, 1);
  assert.equal(b.incoming.length, 1);
  assert.ok(Math.abs(b.incoming[0].x - 90) < 1);
  run(b, 1);
  assert.equal(b.fs.length, 0, '예고 중');
  run(b, 3);
  assert.equal(b.fs.length, 1);
  assert.equal(b.fs[0].l, 1);
  assert.equal(a.out.size, 0);
});
test('배달: 받은 과일을 금방 합치면 반격 씨앗이 간다', () => {
  const a = mk(), b = mk({ side: 'b' });
  link(a, b);
  put(b, 1, 90);
  const f = put(a, 1, 90);
  a.items = [10];
  a.use(0);
  a.pickFor('me', f);
  run(b, 4.5);
  assert.equal(b.gifts, 1);
  assert.equal(b.made[2], 1, '상대의 합체를 도왔다');
  assert.equal(a.pend, 2);
});
test('배달: 고르다 취소하거나 시간이 지나면 과일 수와 아이템이 그대로다', () => {
  const a = mk();
  put(a, 1, 90);
  a.items = [10, 12];
  a.use(0);
  assert.ok(a.cancelSkill());
  assert.deepEqual([[...a.items], a.fs.length, a.out.size], [[10, 12], 1, 0]);
  a.use(1);
  assert.ok(a.pickFor('me', a.fs[0]), '첫 번째까지 골라도');
  run(a, SKILLS[12].time + 0.2);
  assert.equal(a.sel, null);
  assert.deepEqual([[...a.items], a.fs.length], [[10, 12], 1]);
});
test('보호: 수박, 씨앗, 큰 과일, 자라는 중인 과일은 고를 수 없다', () => {
  const a = mk();
  const S = SKILLS[10];
  for (const l of [10, SEED, 5]) assert.equal(a.canPick(put(a, l, 150), S), false, 'l=' + l);
  const f = a.add(1, 200, 300, 0.5);
  f.age = 1;
  assert.equal(a.canPick(f, S), false);
  a.dead = true;
  a.items = [10];
  assert.equal(a.use(0), false);
});
test('같은 행동이 여러 번, 순서가 바뀌어 와도 한 번만 처리한다', () => {
  const a = mk(), b = mk({ side: 'b' });
  const sent = [];
  a.onTx = (tx) => sent.push(JSON.parse(JSON.stringify(tx)));
  for (const [l, x] of [[0, 60], [1, 200]]) {
    a.items = [10];
    a.coolOf = {};
    const f = put(a, l, x);
    a.use(0);
    assert.ok(a.pickFor('me', f));
  }
  const acks = [sent[1], sent[0], sent[1], sent[0], sent[0]].map((t) => b.handleTx(t));
  assert.equal(b.incoming.length, 2);
  assert.deepEqual(acks.map((q) => q.r), [1, 1, 1, 1, 1]);
  assert.ok(a.handleAck(acks[0]));
  assert.equal(a.handleAck(acks[2]), false, '같은 답은 한 번만');
  assert.ok(a.handleAck(acks[1]));
  assert.equal(a.out.size, 0);
});
test('낚시: 상대가 먼저 합쳐 버린 과일이면 아이템을 돌려받는다', () => {
  const a = mk(), b = mk({ side: 'b' });
  link(a, b);
  const f = put(b, 1, 90), ghost = { id: f.id, l: 1, x: 90, y: 500 };
  b.merge(f, put(b, 1, 120));
  b.fs = b.fs.filter((q) => !q.gone);
  a.items = [11];
  a.use(0);
  assert.ok(a.pickFor('op', ghost));
  run(a, 0.1);
  assert.deepEqual([...a.items], [11]);
  assert.equal(b.fs.length, 1);
  assert.equal(total(a, b), 1);
});
test('낚시: 하나만 옮겨 가고, 곧바로 또 당하지 않게 보호된다', () => {
  const a = mk(), b = mk({ side: 'b' });
  link(a, b);
  const p = put(b, 2, 90), q = put(b, 3, 250);
  a.items = [11, 12];
  a.use(0);
  a.pickFor('op', p);
  run(a, 1.5);
  assert.deepEqual([a.fs.length, b.fs.length, a.fs[0].l], [1, 1, 2]);
  run(a, 1);
  a.use(0);
  assert.ok(a.pickFor('me', a.fs[0]));
  a.pickFor('op', q);
  run(a, 0.6);
  assert.deepEqual([...a.items], [12], '보호 중이라 돌려받음');
  assert.equal(total(a, b), 2);
});
test('맞바꾸기: 두 판이 동시에 서로를 골라도 과일 수가 맞는다', () => {
  const a = mk(), b = mk({ side: 'b' });
  const qa = [], qb = [];
  a.onTx = (t) => qa.push(JSON.parse(JSON.stringify(t)));
  b.onTx = (t) => qb.push(JSON.parse(JSON.stringify(t)));
  const x = put(a, 1, 90), y = put(b, 3, 250);
  for (const [p, m, o] of [[a, x, y], [b, y, x]]) (p.items = [12]), p.use(0), p.pickFor('me', m), p.pickFor('op', { id: o.id, l: o.l, x: o.x, y: o.y });
  // 둘 다 자기 과일을 이미 내놓았으므로 서로 실패하고 전부 돌려받는다
  a.handleAck(b.handleTx(qa[0]));
  b.handleAck(a.handleTx(qb[0]));
  run(a, 0.5), run(b, 0.5);
  assert.deepEqual([a.fs[0].l, b.fs[0].l, a.items[0], b.items[0]], [1, 3, 12, 12]);
});
test('연결이 끊겨 답이 없으면 취소를 요청하고, 늦게 닿은 행동은 처리되지 않는다', () => {
  const a = mk(), b = mk({ side: 'b' });
  let wire;
  a.onTx = () => (wire = a.txWire());
  a.items = [10];
  const f0 = put(a, 1, 90);
  a.use(0);
  a.pickFor('me', f0);
  run(a, TX_WAIT + 0.5);
  assert.equal(wire[0].c, 1);
  assert.equal(a.fs.length, 0, '답이 올 때까지는 맡아 둔다');
  a.handleAck(b.handleTx(wire[0]));
  assert.equal(b.handleTx({ ...wire[0], c: undefined }).r, 0, '늦게 도착한 원래 행동');
  run(a, 0.5);
  assert.deepEqual([a.fs.length, a.items[0], b.incoming.length], [1, 10, 0]);
});
test('끝난 판, 방패, 이상한 값', () => {
  const a = mk(), b = mk({ side: 'b' });
  link(a, b);
  b.shield = 5;
  a.items = [10];
  const f0 = put(a, 1, 90);
  a.use(0);
  a.pickFor('me', f0);
  assert.equal(a.incoming.length, 1, '방패에 막히면 과일만 한 번 돌아온다');
  run(a, 2);
  assert.deepEqual([a.fs.length, a.items.length, b.incoming.length], [1, 0, 0]);
  b.dead = true;
  a.items = [10];
  a.coolOf = {};
  a.use(0);
  a.fs[0].age = 2;
  a.pickFor('me', a.fs[0]);
  run(a, 0.5);
  assert.deepEqual([a.fs.length, a.items[0]], [1, 10]);
  const c = mk();
  for (const t of [null, {}, { id: 'x', k: 'd', l: 10, x: 0.5 }, { id: 'y', k: 'd', l: 1, x: 9 }, { id: 'z', k: 'q' }, { id: 'w', k: 's', f: 1, fl: 1, l: 99 }]) c.handleTx(t);
  assert.equal(c.incoming.length + c.fs.length, 0);
});
test('분열과 자리 바꾸기: 개수가 맞고 판 밖으로 나가지 않는다', () => {
  const a = mk();
  a.items = [13, 14];
  const f = put(a, 4, 30 + 40);
  a.use(0);
  a.pickFor('me', f);
  assert.equal(a.fs.map((q) => q.l).join(), '3,3');
  run(a, 1.2);
  assert.equal(a.merges, 0, '나뉘자마자 다시 합쳐지지 않는다');
  const p = put(a, 7, 280), s = put(a, 1, 200, 400);
  a.use(0);
  a.pickFor('me', s);
  a.pickFor('me', p);
  run(a, 3);
  assert.equal(a.items.length, 0);
  for (const q of a.fs) assert.ok(q.x > 0 && q.x < 360 && q.y < 520);
});
test('이어하기: 저장하고 되살려도 주고받던 과일이 한 번만 처리된다', () => {
  const a = mk(), b = mk({ side: 'b' });
  let tx;
  a.onTx = (t) => (tx = JSON.parse(JSON.stringify(t)));
  a.items = [10];
  const f0 = put(a, 1, 90);
  a.use(0);
  a.pickFor('me', f0);
  const ack = b.handleTx(tx),
    a2 = mk(), b2 = mk({ side: 'b' });
  a2.load(JSON.parse(JSON.stringify(a.save())));
  b2.load(JSON.parse(JSON.stringify(b.save())));
  assert.equal(JSON.stringify(b2.handleTx(tx)), JSON.stringify(ack));
  assert.equal(b2.incoming.length, 1);
  assert.ok(a2.handleAck(ack));
  assert.equal(a2.out.size, 0);
});
test('팡팡 물리: 과일이 가득해도 판을 벗어나거나 영원히 떨지 않는다', () => {
  let r = 3;
  const rnd = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (const env of [null, 'ice', 'space', 'beach', 'wind', 'magnet', 'volcano']) {
    const b = new Board(360, 520, 5, { rule: 'pang', solo: true });
    b.over = -1e9;
    for (let i = 0; i < 40; i++) {
      const l = [0, 0, 6, 7, 3, 9, 1, 5][i % 8];
      if (b.fs.length < 14) b.add(l, 40 + rnd() * 280, -30);
      if (env) (b.env = { seed: 1, k: env, on: true, left: 1, at: 0 }), b.applyEnv(), (b.stepEnv = () => {});
      run(b, 0.4);
      for (const f of b.fs) assert.ok(f.x > -5 && f.x < 365 && f.y < 530 && Number.isFinite(f.y), `${env} ${f.x} ${f.y}`);
    }
    b.env = null;
    b.applyEnv();
    run(b, 14);
    const at = b.fs.map((f) => [f, f.x, f.y]);
    run(b, 2);
    const v = Math.max(...at.filter(([f]) => !f.gone).map(([f, x, y]) => Math.hypot(f.x - x, f.y - y)));
    assert.ok(v < 3, `${env}: 2초 동안 ${v}만큼 움직임`);
  }
});
test('팡팡 물리: 블루베리는 더 튀고, 사과는 더 무겁고, 복숭아는 덜 튀긴다', () => {
  const up = (rule, l) => {
    const b = new Board(360, 520, 5, { rule, solo: true }), f = b.add(l, 180, 200);
    run(b, 0.72);
    let top = 520;
    for (let i = 0; i < 60; i++) b.step(1 / 60), (top = Math.min(top, i > 5 ? f.y : 520));
    return 520 - RADIUS[l] - top;
  };
  assert.ok(up('pang', 0) > up('classic', 0) + 15);
  const w = (rule) => new Board(360, 520, 5, { rule }).add(6, 100, 100).body.mass;
  assert.ok(w('pang') > w('classic') * 1.7);
});
test('컴퓨터도 스킬을 쓸 수 있고 과일 수가 맞는다', () => {
  const a = mk(), b = mk({ side: 'b' });
  link(a, b);
  put(a, 1, 60), put(a, 3, 200), put(b, 3, 100), put(b, 0, 300);
  for (const t of [10, 11, 12, 14]) (a.items = [t]), (a.coolOf = {}), (b.guardT = 0), aiUseSkill(a, b, 0), run(a, 1.6), run(b, 3);
  const n = [...a.fs, ...b.fs].filter((f) => f.l !== SEED).length + a.merges + b.merges + a.incoming.length + b.incoming.length;
  assert.equal(n, 4);
});

test('카오스: 같은 씨앗값이면 시간표가 같고, 여섯 환경이 한 번씩 나온다', () => {
  const one = ENV_TIME.calm + ENV_TIME.warn + ENV_TIME.on;
  for (const s of [1, 77, 123456]) {
    const ks = [0, 1, 2, 3, 4, 5].map((i) => envAt(s, i * one + 1).k);
    assert.equal(new Set(ks).size, 6);
    assert.deepEqual(envAt(s, 500.25), envAt(s, 500.25));
  }
  assert.equal(envAt(3, ENV_TIME.calm + 1).phase, 'warn');
  assert.equal(envAt(3, -3).phase, 'calm');
});
test('카오스: 모든 환경이 끝나면 중력과 마찰이 처음 값으로 돌아온다', () => {
  const b = new Board(360, 520, 5, { rule: 'chaos', envSeed: 9, solo: true });
  b.over = -1e9;
  for (let i = 0; i < 6; i++) b.add(i % 5, 50 + i * 50, 300);
  const base = () => [b.engine.gravity.x, b.engine.gravity.y, ...b.walls.map((w) => [w.friction, w.frictionStatic]).flat()],
    before = JSON.stringify(base()),
    seen = new Set();
  const one = ENV_TIME.calm + ENV_TIME.warn + ENV_TIME.on;
  run(b, 0.1);
  for (let n = 0; n < 6; n++) {
    run(b, one - 0.5);
    seen.add(b.env.k);
    assert.ok(b.env.on);
    run(b, 0.5);
    assert.equal(b.env.on, false);
    assert.equal(JSON.stringify(base()), before);
    for (const f of b.fs) assert.deepEqual([f.body.friction, f.body.frictionStatic], [FRUIT.friction, FRUIT.frictionStatic]);
  }
  assert.equal(seen.size, 6);
});
test('카오스: 두 판이 같은 시계를 쓰면 같은 환경이 켜진다', () => {
  const a = new Board(360, 520, 5, { rule: 'chaos', envSeed: 4, ch: 0 }), b = new Board(360, 520, 5, { rule: 'chaos', envSeed: 4, ch: 3 });
  for (let T = 0; T < 200; T += 1 / 20) {
    a.clock = b.clock = T;
    a.step(1 / 60), b.step(1 / 60);
    assert.deepEqual([a.env.k, a.env.on], [b.env.k, b.env.on]);
  }
});

const lab = (o = {}) => Object.assign(new Board(360, 520, 5, { rule: 'lab', solo: true, ...o }), { lab: 100 });
test('연구소: 여섯 조합 모두 순서와 관계없이 찾고, 재료와 게이지는 한 번만 쓴다', () => {
  assert.equal(RECIPES.length, 6);
  for (const R of RECIPES)
    for (const [p, q] of [[R.a, R.b], [R.b, R.a]]) {
      const b = lab(), found = [];
      b.onDiscover = (r) => found.push(r.id);
      const f = put(b, p, 110), g = put(b, q, 250);
      assert.ok(b.labStart());
      b.labPick(f), b.labPick(g);
      assert.equal(b.labLook().r.id, R.id);
      assert.equal(b.lab, 100, '미리보기는 게이지를 쓰지 않는다');
      assert.equal(b.labConfirm().id, R.id);
      assert.equal(b.labConfirm(), null, '두 번 눌러도 한 번만');
      assert.deepEqual([b.lab, b.fs.length, found.join()], [0, 0, R.id]);
    }
});
test('연구소: 틀린 조합, 취소, 사라진 과일은 게이지를 쓰지 않는다', () => {
  const b = lab(), f = put(b, 0, 60), g = put(b, 1, 150), h = put(b, 1, 175), k = put(b, 2, 300);
  b.labStart();
  b.labPick(f), b.labPick(g);
  assert.equal(b.labLook().r, undefined);
  assert.equal(b.labConfirm(), null);
  b.labPick(f), b.labPick(k);
  assert.equal(b.labLook().r.id, 'love');
  b.merge(g, h); // 확인을 누르기 직전에 합쳐짐
  assert.equal(b.labConfirm(), null);
  assert.ok(b.labCancel());
  assert.equal(b.lab, 100);
  assert.equal(findRecipe(1, 1), null);
});
test('연구소: 효과로 이어진 합체는 게이지를 채우지 않는다', () => {
  const b = lab();
  put(b, 2, 40), put(b, 2, 330);
  const f = put(b, 0, 120), g = put(b, 4, 200);
  b.labStart(), b.labPick(f), b.labPick(g), b.labConfirm();
  assert.equal(b.merges, 1, '한 쌍이 바로 합쳐짐');
  assert.equal(b.lab, 0);
  run(b, 5);
  b.merge(put(b, 1, 60), put(b, 1, 90));
  assert.ok(b.lab > 0);
});
test('연구소: 효과가 소용없으면 미리 알려 주고, 핑크애플은 4개까지만 키운다', () => {
  const b = lab(), f = put(b, 6, 120), g = put(b, 7, 240);
  b.labStart(), b.labPick(f), b.labPick(g);
  assert.match(b.labLook().warn, /키울 과일/);
  for (let i = 0; i < 6; i++) put(b, 0, 130 + i * 14, 380);
  assert.equal(b.labLook().warn, '');
  b.labConfirm();
  assert.equal(b.fs.filter((q) => q.l === 1).length, 4);
  assert.equal(b.fs.filter((q) => q.l === 0).length, 2);
});
test('연구소: 대전에서도 수박이 판에 남아 황금수박을 만들 수 있고, 씨앗 8개로 공격한다', () => {
  const b = lab({ solo: false, ch: -1 });
  b.merge(put(b, 9, 100), put(b, 9, 250));
  const w = b.fs.find((f) => f.l === 10), m = put(b, 9, 260, 100);
  assert.ok(w);
  const sent = b.sent;
  b.lab = 100;
  b.labStart(), b.labPick(w), b.labPick(m);
  assert.equal(b.labConfirm().id, 'gold');
  assert.equal(b.sent - sent, 8);
});

test('자두 방패끼리: 같은 방해가 끝없이 오가지 않고 한 번 되돌린 뒤 사라진다', () => {
  const G2 = loadGame(), a = new G2.Board(360, 520, 1, { ch: 2, rule: 'pang', side: 'a' }), b = new G2.Board(360, 520, 1, { ch: 2, rule: 'pang', side: 'b' });
  let n = 0;
  a.shield = b.shield = 6;
  a.onSend = (t) => (n++, b.suffer(t));
  b.onSend = (t) => (n++, a.suffer(t));
  a.onAtk = (k) => (n++, b.recv(k)), b.onAtk = (k) => (n++, a.recv(k));
  for (const t of [3, 6, 9, 10]) a.suffer(t);
  assert.ok(n > 0 && n < 20, String(n));
});

/* ---------- 반격의 시간 ---------- */
/** 씨앗 3개가 pt초째 기다리는 판에서, 짝(높이 lift) 바로 위에 과일 l을 놓는다. 2초 안에 먼저 일어난 일을 돌려준다 */
function parry(rule, l, pt, lift = 0, mate = true) {
  const b = Object.assign(new Board(360, 520, 5, { rule, side: 'a', round: 1, ch: 0 }), { items: [], cur: l, cool: 0, pend: 3, pt });
  let back = 0,
    rained = null;
  b.onCounter = (n) => (back += n);
  const rain = b.rain;
  b.rain = function () { rained = b.pt; return rain.call(this); };
  const q = put(b, mate ? l : 9, 180, 520 - lift - RADIUS[mate ? l : 9]);
  G.Matter.Body.setStatic(q.body, true);
  b.aim(180);
  assert.ok(b.drop());
  for (let i = 0; i < 120 && !back && rained === null; i++) b.step(1 / 60);
  return { back, rained, pend: b.pend };
}
test('반격: 짝이 바닥에 있어도 씨앗이 쏟아지기 전에 닿는다(팡팡·카오스·연구소)', () => {
  // 바닥까지 떨어지는 데 0.67초가 걸리는데 예전에는 0.6초 만에 쏟아져, 안내대로 해도 반격이 되지 않았다
  for (const rule of ['pang', 'chaos', 'lab'])
    for (const l of [3, 4, 5, 6])
      for (const pt of [2.6, 3, 3.5, 3.9])
        for (const lift of [0, 120, 240]) {
          const r = parry(rule, l, pt, lift);
          assert.ok(r.back > 0 && r.rained === null, `${rule} 과일 ${l}, 기다린 지 ${pt}초, 높이 ${lift}: ${JSON.stringify(r)}`);
        }
});
test('반격: 짝이 아닌 곳에 놓으면 0.8초 뒤, 놓지 않으면 4초에 쏟아진다. 클래식은 예전처럼 놓자마자', () => {
  const miss = parry('pang', 4, 2, 0, false);
  assert.equal(miss.back, 0);
  assert.ok(Math.abs(miss.rained - 2 - BALANCE.rainDelay) < 0.05, String(miss.rained));
  const b = mk();
  b.pend = 3;
  let at = null;
  const rain = b.rain;
  b.rain = function () { at = b.pt; return rain.call(this); };
  for (let i = 0; i < 300 && at === null; i++) b.step(1 / 60);
  assert.ok(Math.abs(at - 4) < 0.05, String(at));
  const c = Object.assign(new Board(360, 520, 5, { side: 'a', round: 1, ch: 0 }), { items: [], cool: 0, pend: 3, pt: 2 });
  c.drop();
  assert.equal(c.pend, 0);
});
