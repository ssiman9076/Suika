// 협동 미션을 컴퓨터 짝에게 시켜 보는 틀. 게임의 판·차례·미션 판정 코드를 그대로 쓴다.
import { loadFast, seedRandom } from './sim.mjs';
/**
 * 짝의 실력. gap 한 번 놓는 데 걸리는 시간(초) [함께 만들기, 서로 돕기 한 사람], slip 엉뚱한 곳에 놓을 확률, noise 판단 흔들림
 *   game  게임 속 컴퓨터 친구(어려움)와 같은 두뇌와 선물 규칙
 *   human 기준 짝: 목표에 맞춰 두지만 사람처럼 실수한다
 *   best  목표에 맞춰 두고 실수하지 않으며, 놓기 전에 실제 물리로 1초 앞을 굴려 보고 고른다
 */
export const PAIRS = {
  game: { gap: [2.6, 2.2], slip: 0.04, noise: 20, plan: false },
  human: { gap: [2.6, 2.2], slip: 0.08, noise: 40, plan: true, gift: 0.5, look: +(process.env.LOOK || 0) },
  best: { gap: [2.6, 2.2], slip: 0, noise: 4, plan: true, look: 6 },
};
/** 미션마다 두뇌의 가중치를 바꾼다. 콤보는 한 쌍씩 바로 합치지 않고 이어질 짝을 모은다 */
export const PLAN = {
  melon: {}, peach: {}, score: {},
  combo: { merge: 60, chain: 700, step: 40, near: 20 },
};
/** 판을 베껴 후보마다 1초쯤 굴려 보고 가장 좋은 자리를 고른다(시험용 두뇌. 게임에는 없다) */
function lookX(G, b, noise, K) {
  const { Board, aiPlace, aiShape, BRAIN, RADIUS } = G, l = b.cur, r = RADIUS[l];
  if (l > 10) return G.aiChooseX(b, noise, true);
  const at = (i, q, N) => q + ((b.W - 2 * q) * i) / N, plans = [],
    nextBest = (o, list) => { let m = -1e9; for (let i = 0; i <= 18; i++) m = Math.max(m, aiPlace(o, list, b.next, at(i, RADIUS[b.next], 18)).all); return m; };
  for (let i = 0; i <= 36; i++) { const x = at(i, r, 36), p = aiPlace(b, b.fs, l, x); plans.push({ x, v: p.all }); }
  plans.sort((p, q) => q.v - p.v);
  const top = [];
  for (const p of plans) if (top.length < K && !top.some((q) => Math.abs(q.x - p.x) < 14)) top.push(p);
  const now = JSON.stringify(b.save()); // 글자로 바꿔 복사한다. 그냥 넘기면 만든 과일 수(made)를 진짜 판과 함께 쓰게 된다
  let bx = top[0].x, bv = -1e9;
  for (const p of top) {
    const c = new Board(b.W, b.H, 1, { solo: true, rule: 'coop', noItems: true, side: b.side });
    c.load(JSON.parse(now));
    c.aim(p.x);
    c.drop();
    const m0 = c.merges, s0 = c.made.reduce((s, n, L) => s + n * L, 0), R0 = c.rescue, M0 = c.maxCombo = 0;
    for (let i = 0; i < 66; i++) c.step(1 / 60);
    const gain = BRAIN.merge * (c.merges - m0) + BRAIN.level * (c.made.reduce((s, n, L) => s + n * L, 0) - s0) + (c.maxCombo > 1 ? BRAIN.chain * (c.maxCombo - 1) : 0) - (R0 - c.rescue) * 900 - (c.over > 0 ? 700 : 0) - (c.dead ? 5000 : 0),
      v = gain + 0.7 * nextBest(c, c.fs) + 0.3 * aiShape(c, c.fs) + Math.random() * noise;
    if (v > bv) (bv = v), (bx = p.x);
  }
  return bx;
}
export function coopRun(G, S, pair, seed, { maxT = S.time, plan = PLAN[S.mission] } = {}) {
  seedRandom(seed * 104729 + 71);
  const { Board, aiAim, aiChooseX, aiPickItem, LEVELS, RADIUS, BRAIN, boardFill, teamCount, boardCount, coopJudge, missionOf, TurnKeeper } = G,
    M = missionOf(S.mission), shared = S.kind === 'coop', P = PAIRS[pair], keep = { ...BRAIN };
  const bs = (shared ? ['a'] : ['a', 'b']).map((side, i) => new Board(360, 520, seed * 31 + i, { solo: true, rule: 'coop', side, round: 1, noItems: shared }));
  const pace = 0.8 + Math.random() * 0.45; // 짝마다 손 빠르기가 다르다(기준의 0.8~1.25배)
  bs.forEach((b) => b.setupCoop(M, shared, S));
  bs.forEach((b, i) => { const o = bs[1 - i]; if (o) b.onTx = (x) => b.handleAck(o.handleTx(x)); });
  if (P.plan) Object.assign(BRAIN, plan);
  const turn = shared ? new TurnKeeper(0, S.turn) : null, wait = () => pace * (0.75 + Math.random() * 0.5),
    T = bs.map(() => P.gap[shared ? 0 : 1] * wait());
  const can = { key: 'help', min: 0, max: G.HELP.max }, same = (b, l) => b.fs.filter((f) => f.l === l && !f.gone);
  let n = 0, best = 0, ph = null, gifts = 0;
  // HF=1이면 하이파이브도 한다: 열 번에 여덟 번은 마주치고, 그 가운데 넷은 딱 맞는다
  const five = process.env.HF === '1' && G.HighFive ? new G.HighFive() : null;
  let fives = 0, clap = 0;
  // SAVES=1이면 친구 구조도 한다(js/rescue.js와 같은 규칙): 부르면 짝이 합친 것이 밧줄이 되고, 모아 둔 힘도 열에 여덟은 보낸다. 당기기는 열에 아홉
  const life = process.env.SAVES === '1' && G.Lifeline && !shared ? bs.map(() => new G.Lifeline(G.SAVE.max[S.level] ?? 2)) : null,
    rains = life && process.env.STORM !== '0' ? G.stormPlan(seed, S.time) : [], // STORM=0이면 씨앗 소나기를 뺀다
    aid = [null, null], power = [0, 0], seen = [0, 0];
  let saved = 0, missed = 0, storms = 0;
  // 협동 합체가 얼마나 나오는지(js/rescue.js의 tickFusion과 같은 셈). 판에는 영향을 주지 않는다
  const fz = G.FusionWatch ? new G.FusionWatch() : null, duo = [6, 7, 9, 10], had = bs.map(() => duo.map(() => 0)), fused = {};
  let last = 0;
  const lim = Math.round(maxT * 60);
  while (!ph) {
    n++;
    bs.forEach((b, i) => {
      if ((T[i] -= 1 / 60) > 0 || b.cool > 0) return;
      if (b.items.length) { const k = P.plan ? aiPickItem(b, b, true) : 0; if (k >= 0) b.use(k); }
      if (P.plan) b.aim(Math.random() < P.slip ? RADIUS[b.cur] + Math.random() * (b.W - 2 * RADIUS[b.cur]) : P.look ? lookX(G, b, P.noise, P.look) : aiChooseX(b, P.noise, true));
      else b.aim(aiAim(b, LEVELS[2]));
      if (!b.drop()) return;
      if (turn) (last = turn.who), (b.cool = b.cd = 0.8), turn.next();
      T[i] = P.gap[shared ? 0 : 1] * wait();
      if (shared) return;
      const o = bs[1 - i];
      if (!P.plan) {
        // js/coop.js의 컴퓨터 친구와 같은 선물 규칙
        const f = Math.random() < 0.12 && b.fs.find((f) => f.l >= 3 && b.canPick(f, can) && same(o, f.l).length % 2 === 1 && same(b, f.l).length === 1);
        if (f && b.sendHelp(f)) gifts++;
      } else if (!o.incoming.length && boardFill(o) < 0.85) {
        // 짝이 없는 큰 과일을, 친구 판의 같은 과일 가까이에 떨어질 때 넘긴다. 멀면 친구가 넘겨주는 쪽이 나은지 본다
        let pick = null, far = 1e9;
        for (const f of b.fs) {
          if (f.l < 3 || !b.canPick(f, can) || same(b, f.l).length !== 1) continue;
          for (const q of same(o, f.l)) {
            const block = o.fs.some((z) => z !== q && Math.abs(z.x - f.x) < z.r + f.r && z.y < q.y), d = Math.abs(q.x - f.x) + (block ? 90 : 0) - f.l * 25;
            if (d < far) (far = d), (pick = f);
          }
        }
        if (pick && far < 60 && Math.random() < (P.gift ?? 1) && b.sendHelp(pick)) gifts++;
      }
    });
    for (const b of bs) b.step(1 / 60);
    if (fz) {
      const now = n / 60, put = (e) => e && (fused[e.id] = (fused[e.id] || 0) + 1), combo = (b) => (b.ct > 0 ? b.combo : 0);
      bs.forEach((b, i) => duo.forEach((l, j) => b.made[l] > had[i][j] && ((had[i][j] = b.made[l]), put(fz.made(shared ? last : i, l, now)))));
      put(fz.chain(bs.reduce((s, b) => s + combo(b), 0), shared, now));
    }
    if (life) {
      const now = n / 60, work = bs.map((b) => G.workOf(b.made));
      work.forEach((w, i) => ((power[i] = Math.min(G.SAVE.power, power[i] + (w - seen[i]) * 0.4)), (seen[i] = w)));
      life.forEach((L, i) => {
        const b = bs[i], A = () => aid[i], end = (r) => {
          if (r === 'win' || r === 'best') b.liftOff(r === 'best', !!L.why), saved++;
          else if (r === 'miss') missed++;
        };
        const rain = rains.find((s) => !s.done && s.who === i && now >= s.t);
        if (rain && now - rain.t > G.STORM.late) rain.done = 1;
        const call = rain && !rain.done && !b.dead && b.over <= 0 && L.call(now, true);
        if (call) (rain.done = 1), b.storm(Math.round(rain.t * 1000) + i), storms++;
        if (call || (!L.on && b.over > G.SAVE.at && !b.dead && L.call(now))) aid[i] = { base: work[1 - i], used: 0, send: Math.random() < 0.8 ? now + 1 + Math.random() * 2 : 1e9, pull: null };
        b.sos = L.on;
        if (!L.on) return;
        if (L.ph === 1 && now >= A().send) (A().used += power[1 - i]), (power[1 - i] = 0), (A().send = 1e9);
        if (L.help(L.k, (work[1 - i] - A().base) * 1.3 + A().used, now) === 'pull') A().pull = [0, 1].map(() => (Math.random() < 0.9 ? now + 0.5 + Math.random() * 1.5 : 1e9));
        if (L.ph === 2) A().pull.forEach((t, w) => now >= t && end(L.press(w, L.k, now)));
        end(L.tick(now));
      });
    }
    if (five) {
      const sum = teamCount(bs.map(boardCount)).m, now = n / 60;
      if (five.tick(sum, now) === 'open') clap = Math.random() < 0.8 ? now + 1 + Math.random() * 2 : 1e9;
      if (five.ph === 1 && now >= clap) { five.press(0, five.k, now, sum); const r = five.press(1, five.k, now + (Math.random() < 0.4 ? 0.3 : 2), sum); fives++; bs.forEach((b) => b.cheerUp(r === 'best')); }
    }
    best = Math.max(best, M.get(teamCount(bs.map(boardCount))));
    ph = coopJudge({ ...M, goal: S.goal }, best, (lim - n) / 60, bs.some((b) => b.dead));
  }
  Object.assign(BRAIN, keep);
  return { win: ph === 'win', t: n / 60, best, dead: bs.some((b) => b.dead), gifts, fives, saved, missed, storms, fused, rescue: bs.reduce((s, b) => s + b.rescue, 0), drops: bs.reduce((s, b) => s + b.drops, 0) };
}
export { loadFast };
