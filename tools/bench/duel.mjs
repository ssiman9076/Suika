// 자동 대전. 실행: node tools/bench/duel.mjs levels|chars|solo [판 수]
import { loadGame } from '../../tests/load.mjs';
const G = loadGame(), { Board, aiChooseX, aiAim, aiWantsSpecial, aiPickItem, boardFill, LEVELS, AI_STYLE, CHARS } = G;
if (process.env.BALANCE) Object.assign(G.BALANCE, JSON.parse(process.env.BALANCE));
export function duel(A, B, seed, style = true) {
  const mk = (s) => new Board(360, 520, seed, { ch: s.ch ?? -1 }), P = [mk(A), mk(B)], S = [A, B], T = [0.5, 0.7];
  P.forEach((p, i) => ((p.onAtk = (n) => P[1 - i].recv(n)), (p.onSend = (t) => P[1 - i].suffer(t))));
  const st = [{ sp: 0, fever: 0, it: 0 }, { sp: 0, fever: 0, it: 0 }];
  let t = 0;
  let tug = 0;
  while (t < 1200 && !P[0].dead && !P[1].dead) {
    t += 1 / 60;
    const d = P[0].score - P[1].score;
    if (G.BALANCE.tug && Math.abs(d) >= G.BALANCE.tug) {
      tug = 1;
      P[d > 0 ? 1 : 0].dead = true;
      break;
    }
    P.forEach((p, i) => {
      const o = P[1 - i], v = S[i].lv, q = (style && AI_STYLE[p.ch]) || { gap: 1, noise: 1 };
      if ((T[i] -= 1 / 60) <= 0) {
        const it = aiPickItem(p, o, v[5] > 0);
        if (it >= 0 && p.use(it)) st[i].it++;
        if (aiWantsSpecial(p, o, v[5] > 0) && p.useSpecial()) st[i].sp++;
        const h = (p.fog > 0 ? 3 : 1) * (p.flip > 0 ? 2 : 1);
        p.aim(aiAim(p, v, q.noise * h, h > 1 ? 40 : 0));
        p.drop();
        T[i] = v[3] * q.gap * (0.8 + Math.random() * 0.4) * (p.ice > 0 ? 1.6 : 1) * (v[5] && boardFill(p) > 0.8 ? 1.25 : 1);
      }
      p.trail = o.score - p.score > 60;
      const f = p.fever > 0;
      p.step(1 / 60);
      if (!f && p.fever > 0) st[i].fever++;
    });
  }
  return { tug, w: P[0].dead && P[1].dead ? 0.5 : P[0].dead ? 0 : P[1].dead ? 1 : 0.5, t, st, sent: P.map((p) => p.sent), melons: P[0].melons + P[1].melons };
}
const mode = process.argv[2], N = +process.argv[3] || 40, only = process.env.PART;
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
if (mode === 'levels') {
  for (const [a, b] of JSON.parse(process.env.PAIRS || '[[1,0],[2,1],[3,2],[3,1],[1,1],[2,2]]')) {
    let w = 0; const ts = [];
    for (let i = 0; i < N; i++) { const r = duel({ lv: LEVELS[a] }, { lv: LEVELS[b] }, i * 97 + 5); w += r.w; ts.push(r.t); }
    console.log(`${LEVELS[a][0]} 대 ${LEVELS[b][0]}: 승률 ${Math.round((w / N) * 100)}%  한 판 중간 ${Math.round(med(ts))}초 (${Math.round(ts[0])}~${Math.round(ts.at(-1))})`);
  }
} else if (mode === 'solo') {
  for (const v of LEVELS) {
    const s = [], d = [];
    for (let g = 0; g < N; g++) { const b = new Board(360, 520, g * 17 + 3, { solo: true }); let k = 0, n = 0; while (!b.dead && n < 1500) { if (k++ % 45 === 0) b.aim(aiAim(b, v)), b.drop() && n++; b.step(1 / 60); } s.push(b.score); d.push(n); }
    console.log(`${v[0]} 혼자: 점수 중간 ${med(s)}, 과일 ${med(d)}개`);
  }
} else if (mode === 'chars') {
  // 같은 실력끼리 캐릭터만 바꿔 모든 조합을 겨룬다
  const n = CHARS.length, W = Array.from({ length: n }, () => Array(n).fill(null)), use = Array(n).fill(0), ts = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    if (only && (a * n + b) % 2 !== +only) continue;
    if (process.env.REF && [a, b].filter((c) => JSON.parse(process.env.REF).includes(c)).length !== 1) continue; // 기준 캐릭터와만 겨루기
    let w = 0;
    for (let i = 0; i < N; i++) { const sw = i % 2, r = duel({ lv: LEVELS[2], ch: sw ? b : a }, { lv: LEVELS[2], ch: sw ? a : b }, i * 131 + a * 7 + b, false); w += sw ? 1 - r.w : r.w; use[a] += r.st[sw].sp / (N * (process.env.REF ? JSON.parse(process.env.REF).length : n - 1)); use[b] += r.st[1 - sw].sp / (N * (process.env.REF ? JSON.parse(process.env.REF).length : n - 1)); ts.push(r.t); }
    W[a][b] = w / N; W[b][a] = 1 - w / N;
  }
  if (only) { console.log(JSON.stringify({ W, use, ts })); process.exit(); }
  CHARS.forEach((c, i) => { const r = W[i].filter((x) => x != null); console.log(`${c.name.padEnd(8)} 승률 ${(r.reduce((x, y) => x + y, 0) / r.length * 100).toFixed(1)}%  필살기 ${use[i].toFixed(1)}회  | ${W[i].map((x) => (x == null ? ' - ' : String(Math.round(x * 100)).padStart(3))).join(' ')}`); });
  console.log(`한 판 중간 ${Math.round(med(ts))}초`);
}
