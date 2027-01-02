// 별난 과일(rule 'quirk')과 클래식 비교: 같은 두는 법으로 판을 여러 번 돌려 점수, 판 길이, 굴러가는 거리의 예측 가능성을 잰다
// 실행: node tools/bench/traits.mjs [판 수]
import { loadGame, run } from '../../tests/load.mjs';
const N = +(process.argv[2] || 40);
const G = loadGame();
const { Board, RADIUS } = G;
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1],
  mean = (a) => a.reduce((x, y) => x + y, 0) / a.length,
  sd = (a) => Math.sqrt(mean(a.map((v) => (v - mean(a)) ** 2)));
// 가장 가까운 같은 과일 위에, 없으면 가장 낮은 자리에 둔다
const think = (b) => {
  const same = b.fs.filter((f) => f.l === b.cur).sort((p, q) => p.y - q.y)[0];
  if (same) return same.x;
  let best = b.W / 2, low = -1;
  for (let x = 24; x < b.W - 20; x += 16) {
    let top = b.H;
    for (const f of b.fs) if (Math.abs(f.x - x) < f.r + RADIUS[b.cur] * 0.7) top = Math.min(top, f.y - f.r);
    if (top > low) (low = top), (best = x);
  }
  return best;
};
for (const rule of ['classic', 'quirk']) {
  const scores = [], drops = [], drift = [], calm = [], per = {};
  for (let i = 0; i < N; i++) {
    const b = new Board(360, 520, 1000 + i, { solo: true, fair: true, rule });
    let n = 0;
    while (!b.dead && n < 260) {
      const x = Math.max(RADIUS[b.cur] + 1, Math.min(b.W - RADIUS[b.cur] - 1, think(b))), l = b.cur;
      b.aim(x), (b.cool = 0);
      if (!b.drop()) break;
      const f = b.fs.at(-1);
      let t = 0;
      for (; t < 90; t++) { b.step(1 / 60); if (t > 20 && (f.gone || Math.hypot(f.vx, f.vy) < 12)) break; }
      if (!f.gone) drift.push(Math.abs(f.x - x)), (per[l] ||= []).push(Math.abs(f.x - x));
      calm.push(t / 60);
      n++;
    }
    scores.push(b.score), drops.push(n);
  }
  console.log(JSON.stringify({ rule, 판: N, 점수중앙: med(scores), 점수평균: +mean(scores).toFixed(0), 점수편차: +sd(scores).toFixed(0), 떨어뜨린수: +mean(drops).toFixed(0), 굴러간거리px: +mean(drift).toFixed(1), 상위10퍼센트px: +drift.sort((a, b) => a - b)[Math.floor(drift.length * 0.9)].toFixed(1), 멈추기까지초: +mean(calm).toFixed(2), 과일별px: Object.fromEntries(Object.entries(per).map(([l, a]) => [l, +mean(a).toFixed(1)])) }));
}
