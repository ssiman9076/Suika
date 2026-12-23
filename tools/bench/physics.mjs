// 물리 측정: 겹침, 벽 관통, 떨림, 합칠 때 튕김, 구르기. 실행: node tools/bench/physics.mjs [판 수]
import { loadGame } from '../../tests/load.mjs';
const G = loadGame(), { Board, aiChooseX, SEED } = G;
const N = +process.argv[2] || 12;
Object.assign(G.FRUIT, JSON.parse(process.env.FRUIT || '{}'));
// 같은 조건으로 전후를 비교하도록 난수를 고정한다
let r = 1;
Math.random = () => ((r = (Math.imul(r, 48271) >>> 0) % 2147483647) / 2147483647);
const q = (a, p) => (a.length ? a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0);
const S = { pen: [], penMax: [], wall: 0, rest: [], restA: [], kick: [], settle: [], slip: [], drops: [], out: 0, nan: 0, ms: 0, steps: 0 };
for (let g = 0; g < N; g++) {
  r = g * 7919 + 1;
  const b = new Board(360, 520, g * 31 + 7, { solo: true });
  let drops = 0;
  const step = () => {
    const t0 = performance.now();
    b.step(1 / 60);
    S.ms += performance.now() - t0;
    S.steps++;
    for (const f of b.fs) {
      if (!Number.isFinite(f.x + f.y + f.a)) S.nan++;
      if (f.x < -f.r || f.x > b.W + f.r || f.y > b.H + f.r) S.out++;
      if (f.age > 0.4) S.wall = Math.max(S.wall, f.r - f.x, f.x + f.r - b.W, f.y + f.r - b.H);
      if (f.wasHit && f.age > 0.4 && f.l < SEED) {
        const w = f.body.angularVelocity * 60 * f.r;
        if (Math.abs(f.vx) > 40 && f.y + f.r > b.H - 3) S.slip.push(Math.abs(f.vx - w) / Math.abs(f.vx));
      }
    }
  };
  while (!b.dead && drops < 90) {
    b.aim(aiChooseX(b, 80));
    if (b.drop()) drops++;
    const n0 = b.score;
    for (let i = 0; i < 40; i++) {
      const s = b.score;
      step();
      if (b.score > s) for (const f of b.fs) if (f.wasHit && f.age > 1) S.kick.push(Math.hypot(f.vx, f.vy));
    }
    // 가끔 멈출 때까지 기다려 쉬는 상태를 잰다
    if (drops % 10 === 0 && !b.dead) {
      let t = 0;
      while (t < 6 && b.fs.some((f) => Math.hypot(f.vx, f.vy) > 12)) step(), (t += 1 / 60);
      S.settle.push(t);
      for (let i = 0; i < 60; i++) {
        const s = b.score;
        step();
        if (b.score !== s) break; // 뒤늦게 합쳐지면 쉬는 상태가 아니다
        for (const f of b.fs) S.rest.push(Math.hypot(f.vx, f.vy)), S.restA.push(Math.abs(f.body.angularVelocity * 60));
      }
      let mx = 0;
      for (let i = 0; i < b.fs.length; i++)
        for (let j = i + 1; j < b.fs.length; j++) {
          const p = b.fs[i].r + b.fs[j].r - Math.hypot(b.fs[i].x - b.fs[j].x, b.fs[i].y - b.fs[j].y);
          if (p > 0) S.pen.push(p), (mx = Math.max(mx, p));
        }
      S.penMax.push(mx);
    }
  }
  S.drops.push(drops);
}
const f = (x) => x.toFixed(2);
console.log(`과일끼리 겹침(px)      중간 ${f(q(S.pen, 0.5))}  상위5% ${f(q(S.pen, 0.95))}  최대 ${f(q(S.penMax, 1))}`);
console.log(`벽·바닥 파고듦(px)     최대 ${f(S.wall)}  밖으로 나감 ${S.out}  잘못된 값 ${S.nan}`);
console.log(`쉴 때 떨림(px/초)      중간 ${f(q(S.rest, 0.5))}  상위5% ${f(q(S.rest, 0.95))}  최대 ${f(q(S.rest, 1))}`);
console.log(`쉴 때 회전(rad/초)     상위5% ${f(q(S.restA, 0.95))}`);
console.log(`멈추는 데(초)          중간 ${f(q(S.settle, 0.5))}  상위5% ${f(q(S.settle, 0.95))}`);
console.log(`합칠 때 이웃 속도      상위5% ${f(q(S.kick, 0.95))}  최대 ${f(q(S.kick, 1))}`);
console.log(`바닥에서 미끄러짐 비율  중간 ${f(q(S.slip, 0.5))} (0이면 완전히 구름, 1이면 완전히 미끄러짐)`);
// 난이도 기준: 같은 컴퓨터가 끝까지 했을 때 점수와 버틴 과일 수
const D = [], P = [];
for (let g = 0; g < N * 2; g++) {
  r = g * 104729 + 3;
  const b = new Board(360, 520, g * 17 + 3, { solo: true });
  let d = 0, k = 0;
  while (!b.dead && d < 700) {
    if (k++ % 42 === 0) b.aim(aiChooseX(b, 90)), b.drop() && d++;
    b.step(1 / 60);
  }
  D.push(d), P.push(b.score);
}
console.log(`난이도(끝까지)          과일 중간 ${q(D, 0.5)}개  점수 중간 ${q(P, 0.5)}  평균 ${Math.round(P.reduce((x, y) => x + y) / P.length)}`);
console.log(`판당 떨어뜨린 과일     중간 ${q(S.drops, 0.5)}  |  물리 한 단계 ${f(S.ms / S.steps)}ms`);
