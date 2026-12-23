/**
 * 미니게임 규칙(화면과 관계없는 계산만): 과일 오목, 과일 달리기, 과일탑 쌓기
 */
/* ---------- 과일 오목: 13×13, 다섯 개 이상 먼저 이으면 승리. 2~4명 ---------- */
const OMOK_N = 13;
const OMOK_DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
/** 기록 한 칸은 자리번호*4 + 사람번호 */
const omokBoard = (log) => {
  const b = new Array(OMOK_N * OMOK_N).fill(-1);
  for (const e of log) b[e >> 2] = e & 3;
  return b;
};
/** cell에 놓은 p의 돌이 다섯 개 이상 이어졌으면 그 자리들을, 아니면 null */
function omokWin(b, cell, p) {
  const x = cell % OMOK_N,
    y = (cell / OMOK_N) | 0;
  for (const [dx, dy] of OMOK_DIRS) {
    const line = [cell];
    for (const s of [1, -1])
      for (let k = 1; ; k++) {
        const X = x + dx * k * s,
          Y = y + dy * k * s;
        if (X < 0 || Y < 0 || X >= OMOK_N || Y >= OMOK_N || b[Y * OMOK_N + X] !== p) break;
        line.push(Y * OMOK_N + X);
      }
    if (line.length >= 5) return line;
  }
  return null;
}
/** 다음 차례: 마지막에 둔 사람 다음부터, 나간 사람은 건너뛴다 */
function omokTurn(log, n, first, out = []) {
  let i = log.length ? ((log.at(-1) & 3) + 1) % n : first;
  for (let k = 0; k < n && out.includes(i); k++) i = (i + 1) % n;
  return i;
}
/** cell에 p가 두면 얼마나 좋은지: cell을 지나는 다섯 칸짜리 줄마다 내 돌 수를 본다 */
function omokScore(b, cell, p) {
  const W = [1, 12, 130, 1700, 200000],
    x = cell % OMOK_N,
    y = (cell / OMOK_N) | 0;
  let sum = 0;
  for (const [dx, dy] of OMOK_DIRS)
    for (let s = -4; s <= 0; s++) {
      let c = 0;
      for (let k = 0; k < 5; k++) {
        const X = x + dx * (s + k),
          Y = y + dy * (s + k);
        if (X < 0 || Y < 0 || X >= OMOK_N || Y >= OMOK_N) {
          c = -1;
          break;
        }
        const q = b[Y * OMOK_N + X];
        if (q === p) c++;
        else if (q !== -1) {
          c = -1;
          break;
        }
      }
      if (c >= 0) sum += W[c];
    }
  return sum;
}
/** p가 cell에 두면 바로 다섯이 되는지 */
const omokFive = (b, cell, p) => omokScore(b, cell, p) >= 200000;
/** 넷을 계속 만들어 반드시 이기는 수순이 있으면 첫 수를, 없으면 -1을 돌려준다 */
let omokUntil = Infinity; // 느린 폰에서 화면이 멈추지 않게, 이 시각이 지나면 깊은 수 읽기를 그만둔다
function omokForce(b, me, others, depth = 6) {
  if (Date.now() > omokUntil) return -1;
  const free = [];
  for (let i = 0; i < b.length; i++) if (b[i] === -1) free.push(i);
  for (const i of free) if (omokFive(b, i, me)) return i;
  if (!depth) return -1;
  for (const i of free) {
    if (omokScore(b, i, me) < 1700) continue; // 셋이 있는 줄만 넷이 된다
    b[i] = me;
    const wins = free.filter((j) => j !== i && omokFive(b, j, me));
    let ok = false;
    // 상대가 먼저 다섯을 만들 수 있으면 통하지 않는다
    if (wins.length && !free.some((j) => b[j] === -1 && others.some((o) => omokFive(b, j, o)))) {
      if (wins.length > 1) ok = others.length === 1;
      else if (others.length === 1) {
        b[wins[0]] = others[0];
        ok = omokForce(b, me, others, depth - 1) >= 0;
        b[wins[0]] = -1;
      }
    }
    b[i] = -1;
    if (ok) return i;
  }
  return -1;
}
/** 컴퓨터가 둘 자리. level 0 쉬움(자주 실수), 1 보통, 2 어려움(이기는 수순을 찾고 막는다) */
function omokMove(b, me, others, level = 1, rnd = Math.random) {
  if (b.every((q) => q === -1)) return ((OMOK_N * OMOK_N) / 2) | 0;
  const cells = [];
  for (let i = 0; i < b.length; i++) {
    if (b[i] !== -1) continue;
    const x = i % OMOK_N,
      y = (i / OMOK_N) | 0;
    let near = false;
    for (let Y = Math.max(0, y - 2); Y <= Math.min(OMOK_N - 1, y + 2) && !near; Y++)
      for (let X = Math.max(0, x - 2); X <= Math.min(OMOK_N - 1, x + 2); X++) if (b[Y * OMOK_N + X] !== -1) near = true;
    if (near) cells.push(i);
  }
  if (!cells.length) return b.indexOf(-1);
  const win = cells.find((i) => omokFive(b, i, me)),
    block = cells.find((i) => others.some((o) => omokFive(b, i, o)));
  if (win != null && (level || rnd() < 0.8)) return win;
  if (block != null && (level || rnd() < 0.7)) return block;
  omokUntil = Date.now() + 120;
  if (level === 2) {
    const f = omokForce(b, me, others);
    if (f >= 0) return f;
  }
  const own = [1.1, 1.2, 1.5][level],
    spread = [1.2, 0.3, 0.05][level],
    list = cells
      .map((i) => [(omokScore(b, i, me) * own + Math.max(0, ...others.map((o) => omokScore(b, i, o)))) * (1 + rnd() * spread), i])
      .sort((p, q) => q[0] - p[0]);
  if (level === 0 && rnd() < 0.25) return list[Math.min(list.length - 1, (rnd() * 8) | 0)][1];
  if (level === 2 && others.length === 1) {
    const foe = others[0];
    // 어떻게 막아도 이기는 수순이 남는 공격(쌍삼, 삼사)을 찾는다
    for (const [, i] of list.slice(0, 10)) {
      b[i] = me;
      let sure = omokForce(b, me, others, 3) >= 0 && omokForce(b, foe, [me], 3) < 0 && Date.now() < omokUntil;
      if (sure)
        for (const j of cells) {
          if (b[j] !== -1 || omokScore(b, j, me) + omokScore(b, j, foe) < 250) continue;
          b[j] = foe;
          if (omokForce(b, me, others, 3) < 0) sure = false;
          b[j] = -1;
          if (!sure) break;
        }
      b[i] = -1;
      if (sure) return i;
    }
  }
  if (level === 2 && others.length === 1)
    // 두고 나서도 상대에게 이기는 수순이 남는 자리는 피한다
    for (const [, i] of list.slice(0, 8)) {
      b[i] = me;
      const bad = omokForce(b, others[0], [me], 4) >= 0;
      b[i] = -1;
      if (!bad) return i;
    }
  return list[0][1];
}

/* ---------- 과일 달리기: 자동으로 달리고, 누르면 점프(공중에서 한 번 더) ---------- */
const RUN = { r: 22, jump: 640, jump2: 560, g: 1900, view: 440, at: 84, lives: 3, attackEvery: 15, vMax: 620 };
const runSpeed = (x) => Math.min(RUN.vMax, 240 + x * 0.014);
class RunSim {
  constructor(seed, { solo = false, bot = false } = {}) {
    Object.assign(this, { rand: seededRandom(seed), solo, bot, x: 0, y: 0, vy: 0, jumps: 0, lives: RUN.lives, inv: 0, t: 0, fruits: 0, dead: false, d: 0, obs: [], coins: [], seeds: [], nextX: 620, fx: [], id: 0 });
    this.fill();
  }
  /** 앞쪽 코스를 만든다. 같은 씨앗값이면 모두 같은 코스 */
  fill() {
    while (this.nextX < this.x + 1200) {
      const v = runSpeed(this.nextX),
        q = this.rand(),
        x = this.nextX,
        hard = Math.min(1, x / 9000);
      const k = q < 0.42 - hard * 0.12 ? 0 : q < 0.62 ? 1 : q < 0.82 ? 2 : 3;
      const o = [
        { w: 34, y: 0, h: 38 }, // 상자
        { w: 34, y: 0, h: 76 }, // 두 칸 상자
        { w: 62 + v * 0.07, y: 0, h: 10 }, // 잼 웅덩이
        { w: 34, y: 78, h: 30 }, // 벌: 뛰지 말고 지나가기
      ][k];
      this.obs.push({ k, x, ...o, id: this.id++ });
      const l = (this.rand() * 5) | 0;
      for (let i = -1; i <= 1; i++)
        this.coins.push({ x: x + o.w / 2 + i * 44, y: k === 3 ? 20 : (k === 1 ? 128 : 96) - Math.abs(i) * 26, l });
      const gap = v * (1.0 + this.rand() * (0.75 - hard * 0.25));
      if (gap > v * 1.3) for (let i = 0; i < 2; i++) this.coins.push({ x: x + gap / 2 + i * 34, y: 22, l });
      this.nextX = x + o.w + gap;
    }
  }
  jump() {
    if (this.dead || this.jumps >= 2) return false;
    this.vy = this.jumps ? RUN.jump2 : RUN.jump;
    this.jumps++;
    this.onJump?.(this.jumps);
    return true;
  }
  /** 다른 사람이 보낸 수박씨가 오른쪽에서 굴러온다 */
  attacked(n = 1) {
    if (this.dead) return;
    for (let i = 0; i < Math.min(3, n); i++) this.seeds.push({ x: this.x + RUN.view + 40 + i * 260 });
  }
  think() {
    if (this.y > 0 || this.dead) {
      if (this.plan2 && this.vy < 60 && this.jumps === 1) {
        this.plan2 = false;
        this.jump();
      }
      return;
    }
    const v = runSpeed(this.x);
    let o = null;
    for (const q of this.obs) if (q.k < 3 && q.x + q.w > this.x && (!o || q.x < o.x)) o = q;
    for (const q of this.seeds) if (q.x > this.x && (!o || q.x - 16 < o.x)) o = { x: q.x - 16, w: 32, k: 0, sd: q };
    if (!o) return;
    const key = o.sd || o;
    if (o.x - this.x > v * 0.17 + 30) return;
    if (this.seen !== key) {
      this.seen = key;
      this.miss = Math.random() < 0.05 + this.x / 300000;
    }
    if (this.miss) return;
    this.plan2 = o.k === 1 || (o.k === 2 && Math.random() < 0.5);
    this.jump();
  }
  hurt() {
    if (this.inv > 0 || this.dead) return;
    this.lives--;
    this.inv = 1.5;
    this.onHit?.();
    if (this.lives <= 0) {
      this.dead = true;
      this.d = Math.floor(this.x / 40);
      this.onDead?.();
    }
  }
  step(dt) {
    if (this.bot) this.think();
    this.t += dt;
    const v = runSpeed(this.x);
    this.x += v * dt; // 탈락한 뒤에도 구경할 수 있게 코스는 계속 흐른다
    this.inv -= dt;
    if (this.y > 0 || this.vy > 0) {
      this.vy -= RUN.g * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = this.vy = 0;
        this.jumps = 0;
      }
    }
    if (!this.dead) this.d = Math.floor(this.x / 40);
    for (const s of this.seeds) s.x -= 110 * dt;
    if (!this.dead) {
      const cy = this.y + RUN.r,
        r = RUN.r - 6;
      for (const o of this.obs) {
        const nx = Math.max(o.x, Math.min(this.x, o.x + o.w)),
          ny = Math.max(o.y, Math.min(cy, o.y + o.h));
        if ((nx - this.x) ** 2 + (ny - cy) ** 2 < r * r) this.hurt();
      }
      for (const s of this.seeds)
        if (!s.gone && (s.x - this.x) ** 2 + (14 - cy) ** 2 < (r + 12) ** 2) {
          s.gone = true;
          this.hurt();
        }
      for (const c of this.coins)
        if (!c.got && Math.abs(c.x - this.x) < 34 && Math.abs(c.y - cy) < 38) {
          c.got = true;
          this.fruits++;
          this.onFruit?.(c);
          if (this.fruits % RUN.attackEvery === 0) {
            if (this.solo) {
              if (this.lives < RUN.lives) this.lives++;
              this.onHeart?.();
            } else this.onAttack?.();
          }
        }
    }
    const back = this.x - 200;
    if (this.obs[0]?.x < back - 120) this.obs.shift();
    this.coins = this.coins.filter((c) => !c.got && c.x > back);
    this.seeds = this.seeds.filter((s) => !s.gone && s.x > back);
    this.fill();
  }
}

/* ---------- 과일탑 쌓기: 흔들리는 과일을 떨어뜨려 높이 쌓는다 ---------- */
const TOWER = { w: 92, h: 62, amp: 122, lives: 3, time: 90, perfect: 6, drop: 210 };
class TowerSim {
  constructor(seed, { solo = false, bot = false } = {}) {
    Object.assign(this, { rand: seededRandom(seed), solo, bot, blocks: [], ph: 0, t: 0, lives: TOWER.lives, top: 0, pts: 0, combo: 0, wind: 0, dead: false, drop: null, cool: 0, wait: 0, fallen: [] });
    this.cur = this.pick();
  }
  pick() {
    return (this.rand() * 11) | 0;
  }
  get speed() {
    return Math.min(3.5, 1.5 + this.blocks.length * 0.05) * (this.wind > 0 ? 1.7 : 1);
  }
  get craneX() {
    return Math.sin(this.ph) * TOWER.amp;
  }
  get topX() {
    return this.blocks.at(-1)?.x ?? 0;
  }
  release() {
    if (this.dead || this.drop || this.cool > 0) return false;
    this.drop = { x: this.craneX, y: TOWER.drop, vy: 0, l: this.cur };
    this.onDrop?.();
    return true;
  }
  attacked() {
    if (!this.dead) this.wind = 5;
  }
  /** 가장 위험한 곳: 어느 층 위쪽 무게중심이 그 층 폭을 얼마나 벗어나는지(1이 넘으면 무너짐) */
  lean() {
    let sum = 0,
      worst = { v: 0, i: -1, s: 1 };
    for (let i = this.blocks.length - 1; i > 0; i--) {
      sum += this.blocks[i].x;
      const off = sum / (this.blocks.length - i) - this.blocks[i - 1].x,
        v = Math.abs(off) / (TOWER.w / 2);
      if (v > worst.v) worst = { v, i, s: Math.sign(off) };
    }
    return worst;
  }
  lose() {
    this.lives--;
    this.combo = 0;
    if (this.lives <= 0) this.die();
  }
  die() {
    if (this.dead) return;
    this.dead = true;
    this.drop = null;
    this.onDead?.();
  }
  land() {
    const d = this.drop,
      first = !this.blocks.length,
      off = d.x - this.topX,
      n = this.blocks.length;
    this.drop = null;
    this.cool = 0.32;
    this.wait = 0;
    this.cur = this.pick();
    if (Math.abs(off) > (first ? 78 : TOWER.w * 0.62)) {
      this.fallen.push({ x: d.x, y: n * TOWER.h, l: d.l, s: Math.sign(off) || 1, t: 0 });
      this.onMiss?.();
      return this.lose();
    }
    const perfect = Math.abs(off) <= TOWER.perfect;
    this.blocks.push({ x: perfect ? this.topX : d.x, l: d.l, at: this.t });
    this.combo = perfect ? this.combo + 1 : 0;
    this.pts += perfect ? 20 + this.combo * 5 : 10;
    this.onLand?.(perfect, this.combo);
    if (perfect && this.combo % 3 === 0) this.onAttack?.();
    const w = this.lean();
    if (w.v > 1) {
      // 위쪽 무게중심이 받치는 과일을 벗어났다: 그 위가 통째로 무너진다
      this.blocks.splice(w.i).forEach((b, k) => this.fallen.push({ x: b.x, y: (w.i + k) * TOWER.h, l: b.l, s: w.s, t: -k * 0.04 }));
      this.onCollapse?.();
      this.lose();
    }
    this.top = Math.max(this.top, this.blocks.length);
  }
  think() {
    if (this.drop || this.cool > 0) return;
    if (this.target == null) {
      const g = Math.random() + Math.random() + Math.random() - 1.5;
      this.target = this.topX * 0.85 + g * 42;
      this.hold = 0.5 + Math.random() * 1.3;
    }
    if (this.wait > this.hold && Math.abs(this.craneX - this.target) < 7) {
      this.target = null;
      this.release();
    }
  }
  step(dt) {
    this.t += dt;
    for (const f of this.fallen) f.t += dt;
    this.fallen = this.fallen.filter((f) => f.t < 1.4);
    if (this.dead) return;
    this.cool -= dt;
    this.wait += dt;
    this.wind -= dt;
    this.ph += this.speed * dt;
    if (this.bot) this.think();
    if (this.drop) {
      this.drop.vy += 2300 * dt;
      this.drop.y -= this.drop.vy * dt;
      if (this.drop.y <= 0) this.land();
    }
    if (!this.solo && this.t >= TOWER.time && !this.drop) this.die();
  }
}
