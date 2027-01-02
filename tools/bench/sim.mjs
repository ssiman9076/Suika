// 빠른 자동 대전 틀. 실제 게임 코드(js/*.js)를 그대로 불러오고, 규칙은 하나도 바꾸지 않는다.
// 시험용 loadGame과 다른 점은 vm 대신 함수로 감싸 불러와 전역 변수 찾기가 빨라진 것뿐이다.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fastMatter } from './fastmatter.mjs';
const require = createRequire(import.meta.url);
const root = process.env.GAME_DIR ? new URL(`file://${process.env.GAME_DIR}/`) : new URL('../../', import.meta.url);

export function loadFast({ fast = true } = {}) {
  const Matter = require('matter-js');
  if (fast) fastMatter(Matter);
  const src = ['core', 'board', 'rules', 'coop-rules', 'fest-rules'].filter((f) => fs.existsSync(new URL(`js/${f}.js`, root))).map((f) => fs.readFileSync(new URL(`js/${f}.js`, root), 'utf8')).join('\n');
  const no = () => {};
  const names = 'STORM stormPlan FusionWatch Lifeline SAVE workOf HighFive FIVE FRUITS FRUIT BALANCE CHARS LEVELS Board aiChooseX aiAim aiPlace aiShape BRAIN aiWantsSpecial aiPickItem boardFill AI_STYLE RADIUS SEED BOMB RAIN RULES SKILLS aiTargets aiUseSkill MISSIONS teamCount boardCount coopJudge HELP COOP_TURN TurnKeeper'.split(' ');
  const extra = 'coopSetup COOP_LEVELS missionOf PANG_POOL FESTS FEST_TIME'.split(' ').map((n) => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`);
  return new Function('Matter', 'document', 'matchMedia', 'navigator', 'setTimeout', 'addEventListener', 'tone', 'sfx', 'mergeSound', 'popSound', 'localStorage',
    `${src}\nreturn { ${names.join(', ')}, ${extra.join(', ')} };`)(Matter, { getElementById: () => ({}) }, () => ({ matches: true }), {}, no, no, no, no, no, no, { getItem: () => null });
}
/** 되풀이할 수 있는 난수. 판마다 Math.random을 이것으로 바꿔 같은 씨앗이면 같은 판이 나온다 */
export function seedRandom(seed) {
  let s = seed | 0;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/**
 * 한 라운드. A, B는 {ch, lv}. 결과에는 이긴 쪽과 두 판의 기록이 들어 있다.
 * 순서와 간격은 js/game.js의 컴퓨터 상대 그대로이고, 양쪽 다 컴퓨터가 둔다(버릇 AI_STYLE은 style일 때만).
 */
export function duel(G, rule, A, B, seed, { style = false, maxT = 1200 } = {}) {
  seedRandom(seed * 7919 + 13);
  const { Board, BALANCE, LEVELS, AI_STYLE, aiPickItem, aiUseSkill, aiWantsSpecial, aiAim, boardFill } = G,
    S = [A, B],
    P = S.map((s, i) => new Board(360, 520, seed, { ch: s.ch, rule, side: i ? 'b' : 'a', round: 1 })),
    st = P.map(() => ({ sp: 0, item: 0, itemKinds: {}, counter: 0, recv: 0, block: 0, low: 0, fever: 0 })),
    T = [0.6 + Math.random() * 0.4, 0.6 + Math.random() * 0.4];
  let first = -1, t = 0, end = 'time', n = 0;
  P.forEach((p, i) => {
    const o = P[1 - i];
    p.onAtk = (k) => { if (first < 0) first = i; st[1 - i].recv += k; o.recv(k); };
    p.onSend = (k) => o.suffer(k);
    p.onTx = (x) => p.handleAck(o.handleTx(x));
    p.onCounter = () => st[i].counter++;
    p.onSpecial = () => st[i].sp++;
    if (p.skills) p.items = [10];
    // 합쳐서 막아 낸 수박씨 세기(보기만 하고 값은 그대로 둔다)
    const merge = p.merge;
    p.merge = (a, b) => {
      const q = p.pend, f = p.fever > 0;
      merge.call(p, a, b);
      if (p.pend < q) st[i].block += q - p.pend;
      if (!f && p.fever > 0) st[i].fever++;
    };
  });
  const stop = maxT * 60;
  while (n < stop) {
    n++;
    t = n / 60;
    const gap = P[0].score - P[1].score;
    if (gap < st[0].low) st[0].low = gap;
    if (-gap < st[1].low) st[1].low = -gap;
    for (let i = 0; i < 2; i++) {
      const p = P[i], o = P[1 - i], v = LEVELS[S[i].lv];
      p.trail = o.score - p.score > 60;
      if ((T[i] -= 1 / 60) <= 0) {
        const q = style ? AI_STYLE[p.ch] : { gap: 1, noise: 1 },
          it = aiPickItem(p, o, v[5] > 0);
        if (it >= 0) {
          const k = p.items[it];
          if (k >= 10 ? aiUseSkill(p, o, it) : p.use(it)) st[i].item++, (st[i].itemKinds[k] = (st[i].itemKinds[k] || 0) + 1);
        }
        if (aiWantsSpecial(p, o, v[5] > 0)) p.useSpecial();
        const h = (p.fog > 0 ? 3 : 1) * (p.flip > 0 ? 2 : 1);
        p.aim(aiAim(p, v, q.noise * h, h > 1 ? 40 : 0));
        p.drop();
        T[i] = v[3] * q.gap * (0.8 + Math.random() * 0.4) * (p.ice > 0 ? 1.6 : 1) * (v[5] && boardFill(p) > 0.8 ? 1.25 : 1);
      }
      p.clock = t;
    }
    P[0].step(1 / 60);
    P[1].step(1 / 60);
    const d = P[0].score - P[1].score;
    if (BALANCE.tug && Math.abs(d) >= BALANCE.tug) { end = 'tug'; break; }
    if (P[0].dead || P[1].dead) { end = 'line'; break; }
  }
  const d = P[0].score - P[1].score,
    w = end === 'tug' ? (d > 0 ? 1 : 0) : end === 'line' ? (P[0].dead && P[1].dead ? 0.5 : P[0].dead ? 0 : 1) : 0.5;
  return { w, t, end, first, p: P.map((p, i) => ({ ch: p.ch, score: p.score, combo: p.maxCombo, sent: p.sent, drops: p.drops, merges: p.merges, melons: p.melons, gifts: p.gifts | 0, ...st[i] })) };
}
