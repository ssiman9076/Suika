/**
 * 협동 규칙(화면과 관계없는 계산만): 차례, 미션, 협동 전용 수박 성장
 */
const COOP_TURN = 12; // 한 번 떨어뜨리는 제한 시간(초). 지나면 지금 조준한 자리에 저절로 떨어진다
/** 번갈아 떨어뜨리는 차례. 방장만 가지고 있고, 번호가 맞는 입력만 한 번 받는다 */
class TurnKeeper {
  constructor(first = 0) {
    this.who = first;
    this.n = 1;
    this.left = COOP_TURN;
  }
  /** who가 n번째 차례의 입력을 보냈다. 받아들일 수 있으면 true */
  ok(who, n) {
    return who === this.who && n === this.n;
  }
  next() {
    this.who ^= 1;
    this.n++;
    this.left = COOP_TURN;
  }
}
// id는 저장에 쓰이므로 바꾸거나 다시 쓰지 않는다. time은 [함께 만들기, 서로 돕기] 제한 시간(초)
const MISSIONS = [
  { id: 'melon', name: '둘이 수박 하나', desc: '힘을 합쳐 수박을 1개 만들어요', f: 10, goal: 1, time: [600, 420], unit: '개', get: (c) => c.w },
  { id: 'peach', name: '복숭아 다섯', desc: '복숭아를 모두 5개 만들어요', f: 7, goal: 5, time: [390, 240], unit: '개', get: (c) => c.p },
  { id: 'score', name: '함께 1,000점', desc: '둘의 점수를 합쳐 1,000점을 넘겨요', f: 9, goal: 1000, time: [360, 200], unit: '점', get: (c) => c.s },
  { id: 'combo', name: '합동 콤보 5', desc: '둘의 콤보를 합쳐 한 번에 5콤보', f: 4, goal: 5, time: [240, 150], unit: '콤보', get: (c) => c.c },
];
const missionOf = (id) => MISSIONS.find((m) => m.id === id) || MISSIONS[0];
/** 두 판(함께 만들기는 한 판)의 기록을 합친다. 상대 판은 받은 숫자만 믿고 범위를 자른다 */
function teamCount(list) {
  const n = (x, m) => (Number.isFinite(x) ? Math.max(0, Math.min(m, Math.trunc(x))) : 0);
  return list.reduce((o, q) => ({ s: o.s + n(q.s, 99999), p: o.p + n(q.p, 99), w: o.w + n(q.w, 9), c: o.c + n(q.c, 30) }), { s: 0, p: 0, w: 0, c: 0 });
}
const boardCount = (b) => ({ s: b.score, p: b.made[7], w: b.made[10], c: b.ct > 0 ? b.combo : 0 });
/** 'win' 성공, 'lose' 실패, null 아직. 같은 순간이면 성공이 먼저다 */
function coopJudge(mission, best, left, dead) {
  if (best >= mission.goal) return 'win';
  return dead || left <= 0 ? 'lose' : null;
}

/* ---------- 협동 전용 성장: 공동 목표를 이룰 때마다 별이 쌓이고, 별로 새 수박이 열린다 ---------- */
const STAGES = [
  { id: 'gold', name: '황금수박', art: 20, need: 1, hint: '미션을 한 번 성공하면' },
  { id: 'rainbow', name: '무지개수박', art: 21, need: 3, hint: '함께 세 번 성공하면' },
  { id: 'crystal', name: '크리스탈수박', art: 22, need: 6, hint: '함께 여섯 번 성공하면' },
  { id: 'king', name: '왕수박', art: 23, need: 10, hint: '함께 열 번 성공하면' },
];
const cleanGrow = (o) => {
  const ok = o && o.v === 1 && Number.isFinite(o.stars);
  return { v: 1, stars: ok ? Math.max(0, o.stars | 0) : 0, claimed: ok && Array.isArray(o.claimed) ? o.claimed.filter((x) => typeof x === 'string').slice(-200) : [], at: ok && o.at && typeof o.at === 'object' ? { ...o.at } : {} };
};
/** 경기 번호마다 한 번만 별을 준다. {grow, got, open}: 새 저장값, 받았는지, 새로 열린 단계 */
function claimStar(grow, matchId, now = Date.now()) {
  const g = cleanGrow(grow);
  if (typeof matchId !== 'string' || !matchId || g.claimed.includes(matchId)) return { grow: g, got: false, open: null };
  g.claimed = [...g.claimed, matchId].slice(-200);
  g.stars++;
  const open = STAGES.find((s) => s.need === g.stars) || null;
  if (open) g.at[open.id] = now;
  return { grow: g, got: true, open };
}
const topStage = (stars) => [...STAGES].reverse().find((s) => stars >= s.need) || null;

/* ---------- 서로 돕기: 과일 보내기와 부탁 ---------- */
const HELP = { max: 9, cool: 3, ask: 12 }; // 멜론까지 보낼 수 있다. 부탁은 12초 뒤 저절로 없어진다
Object.assign(Board.prototype, {
  /** 협동은 몇 번 봐준다(함께 만들기 4번, 서로 돕기는 각자 2번): 선을 넘으면 작은 과일을 치우고 이어 간다 */
  useRescue() {
    this.rescue--;
    this.over = 0;
    for (const f of this.fs)
      if (f.l <= 3) this.remove(f), this.burst(f.x, f.y, 14, FRUITS[f.l][3], 5, '#ffffff');
    this.fs = this.fs.filter((f) => !f.gone);
    this.say(this.rescue ? `괜찮아요! ${this.rescue}번 더 봐줄게요` : '마지막으로 봐줬어요!');
    this.snd && sfx('shield');
  },
  /** 협동 판을 준비한다. 수박 미션은 큰 과일 몇 개를 깔고 시작한다(둘이 해도 시간 안에 될 만하게) */
  setupCoop(mission, shared) {
    this.rescue = shared ? 4 : 2;
    if (mission.id !== 'melon') return;
    for (const l of shared ? [9, 8] : [this.side === 'a' ? 9 : 8]) {
      const f = this.add(l, l === 9 ? RADIUS[9] + 3 : this.W - RADIUS[8] - 3, this.H - RADIUS[l]);
      f.age = 3;
      f.hit = true;
    }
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
