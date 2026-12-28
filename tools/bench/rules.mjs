// 규칙별 한 라운드 길이: 같은 실력(어려움)의 컴퓨터끼리. node tools/bench/rules.mjs [판 수]
import { loadGame } from '../../tests/load.mjs';
const G = loadGame(), { Board, LEVELS, aiAim, aiPickItem, aiWantsSpecial, aiUseSkill, BALANCE, AI_STYLE } = G, N = +process.argv[2] || 12;
const med = (a) => [...a].sort((p, q) => p - q);
for (const rule of process.argv[3] ? [process.argv[3]] : ['classic', 'pang', 'chaos']) {
  const T = []; let gave = 0, drop = 0;
  for (let g = 0; g < N; g++) {
    const mk = (s, ch) => new Board(360, 520, 31 + g, { ch, rule, side: s, envSeed: g, round: 1 }), a = mk('a', g % 8), b = mk('b', (g * 3 + 1) % 8), v = LEVELS[2];
    for (const [p, q] of [[a, b], [b, a]]) (p.onAtk = (n) => q.recv(n)), (p.onSend = (t) => q.suffer(t)), (p.onTx = (x) => p.handleAck(q.handleTx(x))), rule === 'pang' && (p.items = [10]), (p.ai = 2);
    let t = 0;
    for (; t < 900 && !a.dead && !b.dead && Math.abs(a.score - b.score) < BALANCE.tug; t += 1 / 60)
      for (const [p, q] of [[a, b], [b, a]]) {
        p.clock = t; p.trail = q.score - p.score > 60;
        if ((p.ai -= 1 / 60) <= 0) {
          const st = AI_STYLE[p.ch], i = aiPickItem(p, q, true);
          if (i >= 0) p.items[i] >= 10 ? aiUseSkill(p, q, i) : p.use(i);
          if (aiWantsSpecial(p, q, true)) p.useSpecial();
          p.aim(aiAim(p, v, st.noise * (p.fog > 0 ? 3 : 1) * (p.flip > 0 ? 2 : 1))); p.drop();
          p.ai = v[3] * st.gap * (0.8 + Math.random() * 0.4);
        }
        p.step(1 / 60);
      }
    T.push(t); gave += (a.gave | 0) + (b.gave | 0) + (a.gifts | 0) + (b.gifts | 0); drop += a.drops + b.drops;
  }
  const s = med(T);
  console.log(`${rule}: ${N}판 중앙값 ${Math.round(s[N >> 1])}초 (${Math.round(s[0])}~${Math.round(s[N - 1])}), 배달+반격 한 판 평균 ${(gave / N).toFixed(1)}번`);
}
