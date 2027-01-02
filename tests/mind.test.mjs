// 살아있는 과일: 표정과 몸짓은 그림일 뿐이고, 경기 결과는 한 점도 바꾸지 않는다. 성격마다 알맞은 감정이 나오는지도 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const Matter = createRequire(import.meta.url)('matter-js');
// 떨어뜨릴 때 1~2px 흔들리는 것처럼 판이 쓰는 우연도 늘 같은 순서로 나오게 한다
let luck = 1;
const SeededMath = Object.create(Math, { random: { value: () => (luck = (luck * 16807) % 2147483647) / 2147483647 } });
const load = () => {
  let clock = 0;
  const read = (f) => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'),
    ctx = vm.createContext({
      Matter, Math: SeededMath, JSON, console, setTimeout: () => 0, navigator: {}, document: { getElementById: () => ({}) }, addEventListener() {},
      matchMedia: () => ({ matches: false }),
      performance: { now: () => clock },
    });
  // 그리는 데 쓰는 것 가운데 계산에 필요한 것만 있는 척한다
  vm.runInContext('var OPT = { fx: true, shake: true }, perf = { low: false };', ctx);
  vm.runInContext(['core', 'board', 'rules', 'coop-rules', 'mind'].map(read).join('\n').replace(/const OPT =/g, 'OPT =').replace(/const perf =/g, 'perf ='), ctx);
  const G = vm.runInContext('({ Board, RADIUS, SEED, MOOD, NATURE, artOfBoard, artOfFruit, liveFruits, FRUIT_ART })', ctx);
  return { ...G, tick: (ms) => (clock += ms), now: () => clock / 1000 };
};
const G = load(),
  { Board, RADIUS, MOOD, NATURE } = G;
const fresh = (o = {}) => {
  Matter.Common._nextId = Matter.Common._seed = 0;
  luck = 1;
  return new Board(360, 520, 11, { solo: true, fair: true, ...o });
};
const put = (b, l, x, y, o = {}) => Object.assign(b.add(l, x, y), { age: 5, hit: true, still: 1, ...o });
/** 물리는 그대로 두고 그림만 sec초 흐르게 한다 */
const watch = (b, sec = 0.5, each) => {
  const A = G.artOfBoard(b);
  for (let i = 0; i < sec * 60; i++) G.tick(1000 / 60), each?.(i), G.liveFruits(b, A);
  return A;
};
const mood = (f) => G.FRUIT_ART.get(f).m;

test('표정을 그리든 말든 경기 결과가 같다', () => {
  const play = (draw) => {
    const b = fresh(),
      A = G.artOfBoard(b),
      log = [];
    for (let i = 0; i < 90; i++) {
      b.aim(40 + ((i * 97) % 280));
      b.cool = 0;
      b.drop();
      for (let k = 0; k < 24; k++) {
        b.step(1 / 60);
        if (draw) G.tick(1000 / 60), G.liveFruits(b, A);
      }
      if (b.dead) break;
      log.push([b.score, b.merges, ...b.fs.map((f) => `${f.l}:${f.x.toFixed(3)}:${f.y.toFixed(3)}:${f.a.toFixed(3)}`)].join());
    }
    return log;
  };
  const a = play(false),
    b = play(true);
  assert.ok(a.length > 20);
  assert.deepEqual(b, a);
});
test('성격이 과일마다 하나씩 있고 졸음과 버릇이 다르다', () => {
  assert.equal(NATURE.length, 11);
  assert.equal(new Set(NATURE.map((n) => n.who)).size, 11);
});
test('감은 금세 졸고, 부딪히면 깬다', () => {
  const b = fresh(),
    f = put(b, 5, 180, 470, { still: 30 });
  b.cool = 99;
  watch(b, 1);
  assert.equal(mood(f), MOOD.SLEEP);
  f.vx = 260;
  watch(b, 0.05);
  f.vx = 0;
  watch(b, 0.1);
  assert.equal(mood(f), MOOD.SHOCK);
  // 바닥에 앉아 꿈쩍 않아도 위에서 맞으면 깬다. 언제 떨어뜨리든(짝 목록을 새로 만드는 차례와 상관없이) 놓치지 않는다
  for (let late = 0; late < 6; late++) {
    const c = fresh(),
      z = put(c, 5, 180, 520 - RADIUS[5], { still: 30 }),
      A = G.artOfBoard(c);
    c.cool = 1e9;
    watch(c, 1 + late / 60);
    assert.equal(mood(z), MOOD.SLEEP);
    put(c, 3, 180, 200, { hit: false, still: 0, age: 1 });
    let woke = false;
    for (let i = 0; i < 90 && !woke; i++) {
      c.step(1 / 60);
      c.alpha = 0.1 + ((i * 37 + late * 11) % 90) / 100; // 실제 화면처럼 두 단계 사이를 이어 그린다
      G.tick(1000 / 60);
      G.liveFruits(c, A);
      woke = [MOOD.SHOCK, MOOD.WINCE].includes(mood(z));
    }
    assert.ok(woke, `${late}번 늦게 떨어뜨렸을 때 깨지 않음`);
  }
  const g = put(b, 4, 60, 480, { still: 99 });
  watch(b, 1);
  assert.notEqual(mood(g), MOOD.SLEEP, '귤은 기운이 넘쳐 졸지 않는다');
});
test('같은 딸기가 가까우면 얼굴이 빨개지고, 다른 과일은 눈이 반짝인다', () => {
  const b = fresh();
  b.cool = 99;
  const p = put(b, 2, 100, 490),
    q = put(b, 2, 100 + RADIUS[2] * 2 + 8, 490),
    r = put(b, 3, 250, 480),
    s = put(b, 3, 250 + RADIUS[3] * 2 + 6, 480);
  watch(b, 0.6);
  assert.equal(mood(p), MOOD.BLUSH);
  assert.equal(mood(q), MOOD.BLUSH);
  assert.equal(mood(r), MOOD.SPARKLE);
  assert.equal(mood(s), MOOD.SPARKLE);
});
test('자두는 세게 부딪혀도 무심하고, 배는 안경이 삐뚤어진다', () => {
  const b = fresh(),
    plum = put(b, 3, 80, 480),
    pear = put(b, 8, 250, 440);
  b.cool = 99;
  watch(b, 0.3);
  plum.vy = pear.vy = 700;
  watch(b, 0.02);
  plum.vy = pear.vy = 0;
  watch(b, 0.1);
  assert.equal(mood(plum), MOOD.COOL);
  assert.ok(Math.abs(G.FRUIT_ART.get(pear).tilt) > 0.5);
  watch(b, 2.5);
  assert.ok(Math.abs(G.FRUIT_ART.get(pear).tilt) < 0.1, '잠시 뒤 고쳐 쓴다');
});
test('큰 과일이 떨어지면 눈을 감고, 블루베리는 움츠러든다', () => {
  const b = fresh(),
    berry = put(b, 0, 180, 505),
    apple = put(b, 6, 60, 460);
  b.cool = 99;
  const big = put(b, 7, 180, 300, { hit: false, vy: 500, still: 0 });
  watch(b, 0.3);
  assert.ok(G.FRUIT_ART.get(berry).cower > 0.5);
  assert.notEqual(mood(apple), MOOD.WINCE, '옆에 있는 과일은 괜찮다');
  big.y = 400;
  watch(b, 0.15);
  assert.equal(mood(berry), MOOD.WINCE);
});
test('위험선에 가까운 과일의 긴장이 둘레로 번진다', () => {
  const b = fresh(),
    hi = put(b, 5, 180, b.line + 40),
    near = put(b, 7, 250, b.line + 120),
    far = put(b, 7, 60, 470);
  b.cool = 99;
  watch(b, 0.8);
  assert.ok([MOOD.SWEAT, MOOD.NERVOUS].includes(mood(hi)));
  assert.ok(G.FRUIT_ART.get(near).tense > G.FRUIT_ART.get(far).tense);
});
test('큰 과일 둘 사이에 낀 작은 과일은 답답해한다', () => {
  const b = fresh();
  b.cool = 99;
  const s = put(b, 1, 180, 440),
    R = RADIUS[1] + RADIUS[7];
  put(b, 7, 180 - R - 1, 440), put(b, 8, 180 + RADIUS[1] + RADIUS[8] + 1, 440);
  watch(b, 0.6);
  assert.equal(mood(s), MOOD.STUFFY);
});
test('눌린 사과는 버티고, 다른 과일은 끙끙댄다', () => {
  for (const [l, want] of [[6, MOOD.STURDY], [3, MOOD.PRESSED]]) {
    const b = fresh();
    b.cool = 99;
    const f = put(b, l, 180, 520 - RADIUS[l]);
    put(b, 9, 180, 520 - RADIUS[l] * 2 - RADIUS[9]);
    put(b, 10, 180, 520 - RADIUS[l] * 2 - RADIUS[9] * 2 - RADIUS[10]);
    watch(b, 1.2);
    assert.ok([want, MOOD.NERVOUS, MOOD.SWEAT].includes(mood(f)), `${l}: ${mood(f)}`);
  }
});
test('수박이 태어나면 판 전체가 환호한다', () => {
  const b = fresh(),
    list = [0, 1, 3, 5].map((l, i) => put(b, l, 40 + i * 90, 500 - RADIUS[l]));
  b.cool = 99;
  watch(b, 0.3);
  put(b, 10, 180, 300, { joy: 3.5, z: 0.7, age: 0.5 });
  watch(b, 0.6);
  for (const f of list) assert.equal(mood(f), MOOD.WIN);
  assert.ok(list.every((f) => G.FRUIT_ART.get(f).hand > 0.5), '손을 들어 만세를 부른다');
});
test('남의 판에 막 도착한 과일은 놀랐다가 두리번거리며 손을 흔든다', () => {
  const b = fresh();
  b.cool = 99;
  const f = put(b, 4, 180, 200, { age: -1, hit: false, vy: 300, still: 0 });
  watch(b, 0.3);
  assert.equal(mood(f), MOOD.FLUSTER);
  assert.ok(G.FRUIT_ART.get(f).hand > 0.5);
  Object.assign(f, { hit: true, age: 0.2, vy: 0, y: 480 });
  watch(b, 0.9);
  assert.equal(mood(f), MOOD.FOCUS);
});
test('정해진 표정 번호 밖으로 나가지 않는다', () => {
  const ok = new Set(Object.values(MOOD));
  const b = fresh(),
    A = G.artOfBoard(b);
  for (let i = 0; i < 60; i++) {
    b.aim(40 + ((i * 61) % 280)), (b.cool = 0), b.drop();
    for (let k = 0; k < 12; k++) b.step(1 / 60), G.tick(17), G.liveFruits(b, A);
    for (const f of b.fs) assert.ok(ok.has(mood(f)) && Number.isFinite(G.FRUIT_ART.get(f).lx) && Number.isFinite(G.FRUIT_ART.get(f).sq));
  }
});
