// 과일 마을 리그의 상대 맞추기: 사람처럼 두는 세 단계가 상대마다 한 라운드를 이기는 비율을 잰다. 3판 2선승 승률은 거기서 계산한다.
// 실행: OUT=결과.jsonl SEEDS=1-40 [ONLY=0,3] [LOST=2] node tools/bench/league.mjs ; 표로 보기: node tools/bench/league.mjs 결과.jsonl
import fs from 'node:fs';
import { loadFast, seedRandom } from './sim.mjs';
/** 사람을 재서 정한 값이 아니라 어림한 값이다. [두는 간격, 실수, 똑똑함, 엉뚱하게 놓을 확률] */
const WHO = { new: [2.1, 200, 0, 0.5], mid: [1.75, 80, 1, 0.22], pro: [1.5, 18, 2, 0.04] };
const G = loadFast(),
  text = fs.readFileSync(new URL('../../js/league.js', import.meta.url), 'utf8'),
  cut = (a, b) => text.slice(text.indexOf(a), text.indexOf(b)),
  RIVALS = new Function('FRUITS', cut('const LG_GOALS', '/**\n * 상대. ch') + cut('const RIVALS', 'const lgHas') + 'return RIVALS')(G.FRUITS);
function round(i, who, ch, seed) {
  seedRandom(seed * 7919 + 13 + i * 31);
  const { Board, AI_STYLE, aiPickItem, aiUseSkill, aiWantsSpecial, aiAim, boardFill, BALANCE } = G, R = RIVALS[i], rule = R.rule || 'pang',
    P = [ch, R.ch].map((c, k) => new Board(360, 520, seed, { ch: c, rule, envSeed: seed, side: k ? 'b' : 'a', round: 1, event: rule === 'chaos' ? null : R.event || null })),
    lv = [['', '', 0, ...WHO[who]], ['', '', 0, ...R.lv]], T = [1, 1];
  P.forEach((p, k) => {
    const o = P[1 - k];
    p.onAtk = (n) => o.recv(n);
    p.onSend = (n) => o.suffer(n);
    p.onTx = (x) => p.handleAck(o.handleTx(x));
    if (p.skills) p.items = [10];
  });
  const op = P[1];
  P[0].score = 60 * (process.env.LOST || 0); // LOST: 같은 상대에게 진 횟수. 응원으로 줄이 당겨진 채 시작한다(league.js의 LG_CHEER)
  if (R.until) for (const p of P) p.evEnd = R.until;
  if (R.items) op.items = [...op.items, ...R.items].slice(0, 3);
  if (R.sp) op.spRate = op.spRate.map((v) => v * R.sp);
  if (R.fill) op.sp = R.fill;
  if (R.guard) op.guard = R.guard;
  let n = 0, sp = 0;
  P[0].onSpecial = () => sp++;
  while (n++ < 60 * 900) {
    const t = n / 60;
    for (let k = 0; k < 2; k++) {
      const p = P[k], o = P[1 - k], v = lv[k];
      p.clock = t;
      p.trail = o.score - p.score > 60;
      if ((T[k] -= 1 / 60) <= 0) {
        const q = k ? AI_STYLE[p.ch] : { gap: 1, noise: 1 }, it = aiPickItem(p, o, v[5] > 0);
        if (it >= 0) p.items[it] >= 10 ? aiUseSkill(p, o, it) : p.use(it);
        if (aiWantsSpecial(p, o, v[5] > 0)) p.useSpecial();
        const h = (p.fog > 0 ? 3 : 1) * (p.flip > 0 ? 2 : 1);
        p.aim(aiAim(p, v, q.noise * h, h > 1 ? 40 : 0));
        p.drop();
        T[k] = v[3] * q.gap * (0.8 + Math.random() * 0.4) * (p.ice > 0 ? 1.6 : 1) * (v[5] && boardFill(p) > 0.8 ? 1.25 : 1);
      }
      p.step(1 / 60);
    }
    const gap = P[0].score - P[1].score;
    if (Math.abs(gap) >= BALANCE.tug || P[0].dead || P[1].dead) return { i, who, ch, seed, win: Math.abs(gap) >= BALANCE.tug ? gap > 0 : !P[0].dead, t: Math.round(t), sent: P[0].sent, combo: P[0].maxCombo, top: P[0].topL, sp };
  }
  return { i, who, ch, seed, win: P[0].score > P[1].score, t: 900, sent: P[0].sent, combo: P[0].maxCombo, top: P[0].topL, sp };
}
if (process.argv[2]) {
  const R = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(JSON.parse), best3 = (p) => p * p * (3 - 2 * p), pct = (x) => `${Math.round(x * 100)}%`.padStart(4);
  for (const i of [...new Set(R.map((r) => r.i))].sort())
    console.log(`${i + 1} ${RIVALS[i].name}`.padEnd(12), Object.keys(WHO).map((w) => {
      const a = R.filter((r) => r.i === i && r.who === w), p = a.filter((r) => r.win).length / a.length, m = (f) => (a.reduce((s, r) => s + f(r), 0) / a.length).toFixed(1);
      return a.length ? `${w} 라운드${pct(p)} 경기${pct(best3(p))} (${a.length}판, ${Math.round(m((r) => r.t))}초, 씨앗 ${Math.round(m((r) => r.sent))}, 콤보 ${m((r) => r.combo)}, 과일 ${m((r) => r.top)}, 필살 ${m((r) => r.sp)})` : '';
    }).join(' | '));
} else {
  const E = process.env, [a, z] = (E.SEEDS || '1-8').split('-').map(Number), ids = E.ONLY ? E.ONLY.split(',').map(Number) : RIVALS.map((_, i) => i), who = E.WHO ? E.WHO.split(',') : Object.keys(WHO);
  for (let s = a; s <= z; s++) for (const i of ids) for (const w of who) fs.appendFileSync(E.OUT, JSON.stringify(round(i, w, (s + i) % 8, s)) + '\n');
}
