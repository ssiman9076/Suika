/**
 * 협동 규칙(화면과 관계없는 계산만): 차례, 미션, 협동 전용 수박 성장
 */
const COOP_TURN = 12; // 한 번 떨어뜨리는 제한 시간(초). 지나면 지금 조준한 자리에 저절로 떨어진다
/** 번갈아 떨어뜨리는 차례. 방장만 가지고 있고, 번호가 맞는 입력만 한 번 받는다 */
class TurnKeeper {
  constructor(first = 0, turn = COOP_TURN) {
    this.who = first;
    this.n = 1;
    this.turn = turn;
    this.left = turn;
  }
  /** who가 n번째 차례의 입력을 보냈다. 받아들일 수 있으면 true */
  ok(who, n) {
    return who === this.who && n === this.n;
  }
  next() {
    this.who ^= 1;
    this.n++;
    this.left = this.turn;
  }
}
// id는 저장에 쓰이므로 바꾸거나 다시 쓰지 않는다. time은 [함께 만들기, 서로 돕기] 제한 시간(초)
const MISSIONS = [
  { id: 'melon', name: '둘이 수박 하나', desc: '힘을 합쳐 수박을 1개 만들어요', f: 10, goal: 1, time: [290, 230], unit: '개', get: (c) => c.w },
  { id: 'peach', name: '복숭아 다섯', desc: '복숭아를 모두 5개 만들어요', f: 7, goal: 5, time: [375, 158], unit: '개', get: (c) => c.p },
  { id: 'score', name: '함께 1,000점', desc: '둘의 점수를 합쳐 1,000점을 넘겨요', f: 9, goal: 1000, time: [295, 127], unit: '점', get: (c) => c.s },
  { id: 'combo', name: '합동 콤보 5', desc: '둘의 콤보를 합쳐 한 번에 5콤보', f: 4, goal: 5, time: [205, 74], unit: '콤보', get: (c) => c.c },
  { id: 'melons', name: '멜론 둘', desc: '둘이 멜론을 모두 2개 만들어요', f: 9, goal: 2, time: [576, 360], unit: '개', get: (c) => c.l },
  { id: 'merge', name: '쉴 틈 없이 합체', desc: '둘이 합쳐 과일을 80번 합쳐요', f: 2, goal: 80, time: [281, 122], unit: '번', get: (c) => c.m },
  { id: 'kinds', name: '과일 바구니', desc: '감·사과·복숭아·배를 하나씩 만들어요', f: 8, goal: 4, time: [209, 96], unit: '가지', get: (c) => [1, 2, 4, 8].filter((x) => c.k & x).length },
];
/* ---------- 난이도 네 단계 ---------- */
// 별은 깼을 때 받는 수. turn은 '함께 만들기'에서 한 번 떨어뜨리는 제한 시간(초)
const COOP_LEVELS = [
  { id: 'easy', name: '쉬움', star: 1, turn: 15, desc: '느긋하게, 많이 봐줘요' },
  { id: 'normal', name: '보통', star: 2, turn: 12, desc: '둘이 손발을 맞춰요' },
  { id: 'hard', name: '어려움', star: 3, turn: 10, desc: '도움이 줄고 시간이 빠듯해요' },
  { id: 'expert', name: '전문가', star: 5, turn: 8, desc: '거의 봐주지 않아요' },
];
/*
 * 미션·방식·난이도마다 다른 값(자동 플레이로 맞춤: docs/BALANCE_REPORT.md)
 *   time 제한 시간(초), rescue 봐주는 횟수(서로 돕기는 한 사람마다), line 위험선 높이(클수록 판이 좁다. 처음 값 86)
 *   sweep 봐줄 때 치워 주는 가장 큰 과일(처음 값 3 자두까지), pool 다음 과일 다섯 칸(난수 0~4를 이 과일로 바꾼다. 귤까지만)
 *   start 깔고 시작하는 과일. 서로 돕기는 [내 판(a), 친구 판(b)]
 */
const COOP_BASE = {
  melon: {
    coop: {
      easy: { time: 300, rescue: 8, sweep: 5, line: 76, start: [[9, 8]], pool: [2, 2, 3, 3, 4] },
      normal: { time: 290, rescue: 5, sweep: 4, start: [[9, 8]], pool: [1, 2, 2, 3, 4] },
      hard: { time: 235, rescue: 3, start: [[9, 8]] },
      expert: { time: 172, rescue: 2, start: [[9, 8]], line: 96 },
    },
    help: {
      easy: { time: 240, rescue: 3, start: [[8], [8]], pool: [2, 2, 3, 3, 4] },
      normal: { time: 230, rescue: 2, start: [[8], [8]] },
      hard: { time: 122, rescue: 1, start: [[8], [8]] },
      expert: { time: 105, rescue: 1, start: [[8], [8]], line: 96 },
    },
  },
  peach: {
    coop: {
      easy: { time: 430, rescue: 6 },
      normal: { time: 375, rescue: 4 },
      hard: { time: 320, rescue: 2 },
      expert: { time: 285, rescue: 1, line: 96 },
    },
    help: {
      easy: { time: 180, rescue: 3 },
      normal: { time: 158, rescue: 2 },
      hard: { time: 142, rescue: 1 },
      expert: { time: 120, rescue: 1, line: 96 },
    },
  },
  score: {
    coop: {
      easy: { time: 345, rescue: 6 },
      normal: { time: 295, rescue: 4 },
      hard: { time: 263, rescue: 2 },
      expert: { time: 232, rescue: 1, line: 96 },
    },
    help: {
      easy: { time: 148, rescue: 3 },
      normal: { time: 127, rescue: 2 },
      hard: { time: 116, rescue: 1 },
      expert: { time: 100, rescue: 1, line: 96 },
    },
  },
  combo: {
    coop: {
      easy: { time: 325, rescue: 6, pool: [0, 1, 2, 3, 3] },
      normal: { time: 205, rescue: 4 },
      hard: { time: 142, rescue: 2 },
      expert: { time: 93, rescue: 1, line: 96 },
    },
    help: {
      easy: { time: 130, rescue: 3, pool: [0, 1, 2, 3, 3] },
      normal: { time: 74, rescue: 2 },
      hard: { time: 50, rescue: 1 },
      expert: { time: 40, rescue: 1, line: 96 },
    },
  },
  melons: {
    coop: {
      easy: { time: 600, rescue: 8, sweep: 5, line: 76, start: [[8, 8]], pool: [2, 2, 3, 3, 4] },
      normal: { time: 576, rescue: 6, sweep: 4, start: [[8]] },
      hard: { time: 482, rescue: 4, sweep: 4, start: [[8]] },
      expert: { time: 412, rescue: 3, start: [[8]], line: 96 },
    },
    help: {
      easy: { time: 380, rescue: 3, pool: [1, 2, 2, 3, 4] },
      normal: { time: 360, rescue: 2 },
      hard: { time: 273, rescue: 1 },
      expert: { time: 220, rescue: 1, line: 96 },
    },
  },
  merge: {
    coop: { easy: { time: 304, rescue: 6 }, normal: { time: 281, rescue: 4 }, hard: { time: 251, rescue: 2 }, expert: { time: 222, rescue: 1, line: 96 } },
    help: { easy: { time: 128, rescue: 3 }, normal: { time: 122, rescue: 2 }, hard: { time: 111, rescue: 1 }, expert: { time: 98, rescue: 1, line: 96 } },
  },
  kinds: {
    coop: { easy: { time: 246, rescue: 6 }, normal: { time: 209, rescue: 4 }, hard: { time: 180, rescue: 2 }, expert: { time: 138, rescue: 1, line: 96 } },
    help: { easy: { time: 110, rescue: 3 }, normal: { time: 96, rescue: 2 }, hard: { time: 77, rescue: 1 }, expert: { time: 60, rescue: 1, line: 96 } },
  },
};
/** 미션 하나의 설정을 모두 모아 준다. kind 'coop' 함께 만들기, 'help' 서로 돕기. 모르는 난이도는 보통으로 */
function coopSetup(missionId, kind = 'coop', levelId = 'normal') {
  const m = missionOf(missionId),
    k = kind === 'help' ? 'help' : 'coop',
    v = COOP_LEVELS.find((q) => q.id === levelId) || COOP_LEVELS[1],
    c = COOP_BASE[m.id]?.[k]?.[v.id] || {};
  return {
    mission: m.id, kind: k, level: v.id, name: v.name, stars: v.star, turn: v.turn, goal: m.goal,
    time: c.time || 600, rescue: c.rescue ?? (k === 'coop' ? 4 : 2), line: c.line || 86, sweep: c.sweep ?? 3, start: c.start || [[], []], pool: c.pool || null,
  };
}
const missionOf = (id) => MISSIONS.find((m) => m.id === id) || MISSIONS[0];
/** 두 판(함께 만들기는 한 판)의 기록을 합친다. 상대 판은 받은 숫자만 믿고 범위를 자른다 */
function teamCount(list) {
  const n = (x, m) => (Number.isFinite(x) ? Math.max(0, Math.min(m, Math.trunc(x))) : 0);
  return list.reduce((o, q) => ({ s: o.s + n(q.s, 99999), p: o.p + n(q.p, 99), w: o.w + n(q.w, 9), c: o.c + n(q.c, 30), l: o.l + n(q.l, 30), m: o.m + n(q.m, 999), k: o.k | n(q.k, 15) }), { s: 0, p: 0, w: 0, c: 0, l: 0, m: 0, k: 0 });
}
const boardCount = (b) => ({ s: b.score, p: b.made[7], w: b.made[10], c: b.ct > 0 ? b.combo : 0, l: b.made[9], m: b.merges, k: [5, 6, 7, 8].reduce((a, v, i) => a | (b.made[v] > 0 ? 1 << i : 0), 0) });
/** 'win' 성공, 'lose' 실패, null 아직. 같은 순간이면 성공이 먼저다 */
function coopJudge(mission, best, left, dead) {
  if (best >= mission.goal) return 'win';
  return dead || left <= 0 ? 'lose' : null;
}

/* ---------- 협동 전용 성장: 공동 목표를 이룰 때마다 별이 쌓이고, 별로 새 수박이 열린다 ---------- */
// 난이도마다 별을 1~5개 받으므로 1·3·6·10이던 문턱을 넓혔다. id는 저장에 쓰이므로 바꾸지 않는다
const STAGES = [
  { id: 'gold', name: '황금수박', art: 20, need: 1, hint: '함께 미션을 처음 성공하면' },
  { id: 'rainbow', name: '무지개수박', art: 21, need: 4, hint: '별을 4개 모으면' },
  { id: 'crystal', name: '크리스탈수박', art: 22, need: 10, hint: '별을 10개 모으면' },
  { id: 'king', name: '왕수박', art: 23, need: 20, hint: '별을 20개 모으면' },
  { id: 'galaxy', name: '은하수박', art: 24, need: 40, hint: '별을 40개 모으면' },
  { id: 'phoenix', name: '불새수박', art: 25, need: 70, hint: '별을 70개 모으면' },
];
const cleanGrow = (o) => {
  const ok = o && o.v === 1 && Number.isFinite(o.stars),
    at = ok && o.at && typeof o.at === 'object' ? { ...o.at } : {};
  // 문턱이 낮던 때 이미 연 수박은 닫히지 않게, 별을 그 수박의 문턱까지 올려 준다
  const had = ok ? Math.max(0, ...STAGES.filter((s) => at[s.id]).map((s) => s.need)) : 0;
  const g = { v: 1, stars: ok ? Math.max(0, had, Math.min(99999, o.stars | 0)) : 0, claimed: ok && Array.isArray(o.claimed) ? o.claimed.filter((x) => typeof x === 'string').slice(-200) : [], at };
  if (ok && o.rec && typeof o.rec === 'object') g.rec = { ...o.rec }; // 미션·난이도별 성공 횟수('melon|easy')와 함께 만든 가장 큰 과일('top')
  return g;
};
/**
 * 경기 번호마다 한 번만 별을 준다. stars는 난이도의 별(1~5)
 * {grow 새 저장값, got 받았는지, open 새로 열린 가장 높은 단계(없으면 null), opens 이번에 열린 단계 모두, stars 받은 별}
 */
function claimStar(grow, matchId, now = Date.now(), stars = 1) {
  const g = cleanGrow(grow);
  if (typeof matchId !== 'string' || !matchId || g.claimed.includes(matchId)) return { grow: g, got: false, open: null, opens: [], stars: 0 };
  g.claimed = [...g.claimed, matchId].slice(-200);
  const n = Math.max(1, Math.min(5, stars | 0)),
    was = g.stars;
  g.stars += n;
  const opens = STAGES.filter((s) => s.need > was && s.need <= g.stars);
  for (const s of opens) g.at[s.id] = now;
  return { grow: g, got: true, open: opens.at(-1) || null, opens, stars: n };
}
const topStage = (stars) => [...STAGES].reverse().find((s) => stars >= s.need) || null;

/* ---------- 합동 찬스(하이파이브) ---------- */
/*
 * 둘이 과일을 합칠 때마다 마음이 모이고, 다 차면 잠깐 하이파이브 단추가 나온다. 한 사람이 손을 들면 친구가 마주칠 때까지 기다린다.
 * 둘 다 누르면 작은 과일이 한 단계씩 자라고, 거의 동시에 눌렀으면 더 많이 자라고 짝도 하나 맺어 준다. 판정은 방장이 한다
 *   need 마음이 차는 합체 수, open 단추가 나와 있는 시간(초), sync 이 안에 마주치면 '딱 맞음', keep 놓쳤을 때 남는 마음
 */
const FIVE = { need: 12, open: 7, sync: 0.8, keep: 0.5, grow: 3, best: 6 };
class HighFive {
  constructor(o) {
    this.k = o?.k | 0; // 몇 번째 찬스인지
    this.base = o?.base | 0; // 이때부터 센다
    this.ph = 0; // 0 모으는 중, 1 단추가 나옴, 2 성공, 3 놓침
    this.at = 0;
    this.hit = [null, null];
  }
  /** 모인 정도(0~1). total은 둘이 지금까지 합친 수 */
  fill(total) {
    return this.ph === 1 ? 1 : Math.max(0, Math.min(1, (total - this.base) / FIVE.need));
  }
  /** 매 틱. 단추가 나오면 'open', 시간이 지나면 'miss' */
  tick(total, now) {
    if (this.ph === 1) {
      if (now - this.at <= FIVE.open) return null;
      this.ph = 3;
      this.base = total - Math.floor(FIVE.need * FIVE.keep);
      return 'miss';
    }
    if (total - this.base < FIVE.need) return null;
    Object.assign(this, { k: this.k + 1, ph: 1, at: now, hit: [null, null] });
    return 'open';
  }
  /** who(0 방장·첫째, 1 친구·둘째)가 k번째 찬스에 손을 들었다. 'wait' 친구를 기다림, 'win' 마주침, 'best' 딱 맞음 */
  press(who, k, now, total) {
    if (this.ph !== 1 || k !== this.k || this.hit[who] !== null) return null;
    this.hit[who] = now;
    const o = this.hit[1 - who];
    if (o === null) return 'wait';
    this.ph = 2;
    this.base = total;
    return (this.won = now - o <= FIVE.sync ? 'best' : 'win');
  }
  save() {
    return { k: this.k, base: this.base };
  }
}

/* ---------- 이번 주 합동 미션 ---------- */
/** 한국 시각 월요일 0시에 바뀌는 주 번호. 모두에게 같다 */
const weekNo = (ms = Date.now()) => Math.floor((Math.floor((ms + 9 * 3600e3) / 864e5) + 3) / 7);
const WEEK_STARS = 3; // 한 주에 한 번 더 받는 별
/** 그 주의 미션과 난이도. 미션 일곱 개가 차례로 돌고, 쉬움·보통이 번갈아 나온다 */
const weekMission = (w = weekNo()) => ({ week: w, mission: MISSIONS[((w * 3) % 7 + 7) % 7].id, level: w % 2 ? 'normal' : 'easy' });

/* ---------- 서로 돕기: 과일 보내기와 부탁 ---------- */
const HELP = { max: 9, cool: 3, ask: 12 }; // 멜론까지 보낼 수 있다. 부탁은 12초 뒤 저절로 없어진다
Object.assign(Board.prototype, {
  /** 협동은 몇 번 봐준다(함께 만들기 4번, 서로 돕기는 각자 2번): 선을 넘으면 작은 과일을 치우고 이어 간다 */
  useRescue() {
    this.rescue--;
    this.over = 0;
    for (const f of this.fs)
      if (f.l <= (this.sweep ?? 3)) this.remove(f), this.burst(f.x, f.y, 14, FRUITS[f.l][3], 5, '#ffffff');
    this.fs = this.fs.filter((f) => !f.gone);
    this.say(this.rescue ? `괜찮아요! ${this.rescue}번 더 봐줄게요` : '마지막으로 봐줬어요!');
    this.snd && sfx('shield');
  },
  /**
   * 협동 판을 준비한다. level은 COOP_LEVELS의 id(빼면 보통), coopSetup의 결과를 바로 줘도 된다
   * 서로 돕기에서는 판의 side(a, b)에 따라 다른 과일이 깔린다. 준비에 쓴 설정을 돌려준다
   */
  setupCoop(mission, shared, level = 'normal') {
    const S = typeof level === 'object' && level ? level : coopSetup(mission.id, shared ? 'coop' : 'help', level);
    this.rescue = S.rescue;
    this.line = S.line;
    this.sweep = S.sweep;
    if (S.pool) {
      // 난수는 그대로 하나씩 쓰므로 두 사람의 과일 순서가 어긋나지 않는다
      const mix = (l) => S.pool[l] ?? l;
      this.pick = () => mix(Board.prototype.pick.call(this));
      this.cur = mix(this.cur);
      this.next = mix(this.next);
    }
    const list = S.start[this.side === 'b' ? 1 : 0] || [];
    let L = 0,
      R = this.W;
    // 큰 것부터 왼쪽 벽, 오른쪽 벽, 그 안쪽 순서로 놓는다. 바닥에 자리가 없으면 두 과일 사이에 얹는다
    list.forEach((l, i) => {
      const r = RADIUS[l],
        room = R - L > 2 * r + 6,
        x = !room ? (L + R) / 2 : i % 2 ? R - r - 3 : L + r + 3;
      if (room && i % 2) R = x - r;
      else if (room) L = x + r;
      Object.assign(this.add(l, x, landingY(this, x, r)), { age: 3, hit: true });
    });
    return S;
  },
  /** 하이파이브 성공: 작은 과일부터 한 단계씩 자란다. 딱 맞으면 더 많이 자라고 가장 가까운 한 쌍도 합쳐진다 */
  cheerUp(best) {
    const n = this.growSmallest(best ? FIVE.best : FIVE.grow);
    if (best && this.fs.some((f, i) => f.l <= 9 && this.fs.some((q, j) => j > i && q.l === f.l))) this.pairUp(1);
    return n;
  },
  /** 친구에게 과일 f를 보낸다. 아이템은 쓰지 않는다 */
  sendHelp(f) {
    if (this.dead || this.frozen || this.coolOf.help > 0 || !this.canPick(f, { key: 'help', min: 0, max: HELP.max })) return false;
    const tx = { id: `${this.round || 0}-${this.side || 'a'}-${++this.txn}`, k: 'd', h: 1, l: f.l, x: +(f.x / this.W).toFixed(3), back: { l: f.l, x: f.x, y: f.y }, wait: 0 };
    this.coolOf.help = HELP.cool;
    this.takeOut(f);
    this.out.set(tx.id, tx);
    this.onTx?.(tx);
    this.snd && sfx('use');
    return true;
  },
});
