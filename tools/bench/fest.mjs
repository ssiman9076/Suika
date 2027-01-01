// 이번 주 축제의 별 점수 정하기: 혼자 하기 판을 축제 규칙으로 바꿔 3분씩 굴린다.
// 실행: OUT=결과.jsonl SEEDS=1-40 [ONLY=moon,twin] node tools/bench/fest.mjs ; 표로 보기: node tools/bench/fest.mjs 결과.jsonl
import fs from 'node:fs';
import { loadFast, seedRandom } from './sim.mjs';
/** 사람처럼 두는 세 단계. gap 놓는 간격(초), noise 판단 흔들림, slip 엉뚱한 곳에 놓을 확률. 사람을 재서 정한 값이 아니라 어림한 값이다 */
const WHO = { new: { gap: 2.3, noise: 120, slip: 0.16 }, mid: { gap: 1.6, noise: 45, slip: 0.07 }, pro: { gap: 1.1, noise: 8, slip: 0.01 } };
const G = loadFast();
export function play(id, who, seed) {
  seedRandom(seed * 7919 + 31);
  const P = WHO[who], { Board, RADIUS, aiChooseX, aiPickItem } = G, b = new Board(360, 520, seed * 17 + 3, { solo: true, rule: 'classic', round: 1 });
  if (id !== 'none') b.setupFest(id);
  let T = P.gap, n = 0;
  const pace = 0.85 + Math.random() * 0.35, stop = G.FEST_TIME * 60;
  while (n < stop && !b.dead) {
    n++;
    if ((T -= 1 / 60) <= 0 && b.cool <= 0) {
      if (b.items.length) { const k = aiPickItem(b, b, true); if (k >= 0) b.use(k); }
      b.aim(Math.random() < P.slip ? RADIUS[b.cur] + Math.random() * (b.W - 2 * RADIUS[b.cur]) : aiChooseX(b, P.noise, true));
      b.drop();
      T = P.gap * pace * (0.75 + Math.random() * 0.5);
    }
    b.step(1 / 60);
  }
  return { id, who, seed, score: b.score, dead: b.dead, t: Math.round(n / 60), combo: b.maxCombo, top: b.topL };
}
const q = (a, p) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
if (process.argv[2]) {
  const R = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(JSON.parse);
  for (const id of [...new Set(R.map((r) => r.id))]) {
    const row = Object.keys(WHO).map((w) => { const a = R.filter((r) => r.id === id && r.who === w), s = a.map((r) => r.score); return `${w} ${q(s, 0.25)}/${q(s, 0.5)}/${q(s, 0.75)} 넘침 ${Math.round((a.filter((r) => r.dead).length / a.length) * 100)}%`; });
    console.log(id.padEnd(7), row.join(' | '));
  }
} else {
  const E = process.env, [a, z] = (E.SEEDS || '1-10').split('-').map(Number), ids = E.ONLY ? E.ONLY.split(',') : ['none', ...G.FESTS.map((f) => f.id)];
  for (let s = a; s <= z; s++) for (const id of ids) for (const w of Object.keys(WHO)) fs.appendFileSync(E.OUT, JSON.stringify(play(id, w, s)) + '\n');
}
