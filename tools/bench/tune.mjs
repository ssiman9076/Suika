// 컴퓨터 두뇌 가중치 탐색: 혼자 하기 점수가 좋아지는 쪽으로 무작위로 바꿔 본다. 실행: node tools/bench/tune.mjs 씨앗 초
import { loadGame } from '../../tests/load.mjs';
const { Board, aiChooseX, BRAIN } = loadGame();
const [seed, secs] = process.argv.slice(2).map(Number);
let r = seed * 7919 + 1;
Math.random = () => ((r = (Math.imul(r, 48271) >>> 0) % 2147483647) / 2147483647);
const rnd = Math.random;
function score(n, off) {
  let t = 0;
  for (let g = 0; g < n; g++) {
    const b = new Board(360, 520, (g + off) * 17 + 3, { solo: true });
    b.items.push = () => 0;
    let k = 0, d = 0;
    while (!b.dead && d < 500) { if (k++ % 40 === 0) b.aim(aiChooseX(b, 4)), b.drop() && d++; b.step(1 / 60); }
    t += Math.sqrt(b.score);
  }
  return (t / n) ** 2;
}
const end = Date.now() + secs * 1000;
let best = { ...BRAIN }, bs = score(10, 0);
console.log('처음', bs.toFixed(0));
while (Date.now() < end) {
  const c = { ...best };
  for (const k in c) if (k !== 'next' && rnd() < 0.4) c[k] = Math.max(0, c[k] * Math.exp((rnd() - 0.5) * 1.6) + (k === 'count' ? rnd() * 4 : 0));
  Object.assign(BRAIN, c);
  const off = 0;
  const s = score(10, off);
  if (s > bs) { const v = score(14, 100); Object.assign(BRAIN, best); const o = score(14, 100); if (v > o) { best = c; bs = s; console.log(s.toFixed(0), '검증', o.toFixed(0), '→', v.toFixed(0), JSON.stringify(Object.fromEntries(Object.entries(c).map(([k, x]) => [k, +x.toFixed(1)])))); } }
}
