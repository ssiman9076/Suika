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

/* ---------- 과일 달리기: 자동으로 달리고 점프, 2단 점프, 슬라이드로 피한다 ---------- */
const RUN = { r: 22, jump: 660, jump2: 570, g: 1950, view: 440, at: 92, lives: 3, attackEvery: 80, vMax: 520, stage: 9600, item: { magnet: 7, giant: 5 } };
const runSpeed = (x) => Math.min(RUN.vMax, 250 + x * 0.0085);
// 장애물: 0 상자, 1 높은 상자, 2 잼 웅덩이, 3 벌(뛰지 말기), 4 구덩이, 5 포도 덩굴(슬라이드), 6 두더지, 7 버섯 점프대(좋은 것)
const RUN_OBS = [
  { w: 36, y: 0, h: 38 },
  { w: 36, y: 0, h: 78 },
  { w: 62, y: 0, h: 9 },
  { w: 36, y: 80, h: 30 },
  { w: 70, y: 0, h: 0 },
  { w: 58, y: 34, h: 250 },
  { w: 36, y: 0, h: 44 },
  { w: 46, y: 0, h: 20 },
];
// 코스 조각: [나오기 시작하는 어려움(0~1), 장애물 번호와 앞 장애물에서의 시간(초)…]
const RUN_PARTS = [
  [0, 0], [0, 2], [0, 5], [0, 4], [0, 3], [0, 7],
  [0.04, 6], [0.06, 1], [0.08, 0, 1.0, 0], [0.1, 5, 1.0, 0], [0.12, 0, 1.0, 5], [0.12, 2, 1.0, 2],
  [0.2, 4, 1.0, 4], [0.2, 3, 0.8, 5], [0.25, 7, 1.7, 5], [0.3, 0, 0.95, 0, 0.95, 0], [0.3, 6, 0.95, 5],
  [0.4, 5, 0.9, 4, 1.0, 5], [0.45, 1, 1.05, 5], [0.5, 4, 0.95, 6, 0.95, 2], [0.55, 5, 0.85, 1, 1.05, 5],
  [0.65, 0, 0.88, 4, 0.9, 5, 0.85, 6], [0.75, 1, 1.0, 1, 1.0, 5], [0.8, 4, 0.88, 4, 0.88, 4],
];
// 과일 친구마다 다른 달리기 능력(CHARS 순서)
const RUN_PERK = [
  ['거대 수박', '거대해지는 시간이 3초 더 길어요'],
  ['씨앗 부자', '과일 64개만 모아도 하트나 공격이 나와요'],
  ['든든한 갑옷', '방패를 쓰고 출발해요'],
  ['요정 날개', '공중에서 누르고 있으면 천천히 내려와요'],
  ['자석 마법', '자석이 두 배 오래가요'],
  ['맷집', '부딪힌 뒤 무적 시간이 두 배예요'],
  ['닌자 점프', '공중에서 두 번 더, 3단 점프를 해요'],
  ['알뜰 셰프', '하트를 하나 더 들고 출발해요'],
];
class RunSim {
  constructor(seed, { solo = false, bot = false, ch = -1 } = {}) {
    Object.assign(this, {
      rand: seededRandom(seed), solo, bot, ch, x: 0, y: 0, vy: 0, jumps: 0, inv: 0, t: 0, fruits: 0, dead: false, d: 0,
      obs: [], coins: [], items: [], seeds: [], nextX: 620, nextItem: 2600, id: 0, passed: 0,
      down: false, slide: 0, holdJump: false, shield: ch === 2, magnet: 0, giant: 0, bubble: 0, bounce: 0,
    });
    this.lives = RUN.lives + (ch === 7 ? 1 : 0);
    this.maxLives = this.lives;
    this.every = ch === 1 ? 64 : RUN.attackEvery;
    this.fill();
  }
  get sliding() {
    return this.y <= 0 && this.slide > 0;
  }
  /** 앞쪽 코스를 만든다. 같은 씨앗값이면 모두 같은 코스 */
  fill() {
    while (this.nextX < this.x + 1500) {
      const hard = Math.min(1, this.nextX / 42000),
        list = RUN_PARTS.filter((p) => p[0] <= hard),
        // 갈수록 새로 풀린 어려운 조각이 더 자주 나온다
        p = list[Math.min(list.length - 1, Math.floor(list.length * this.rand() ** (1 - hard * 0.45)))];
      let x = this.nextX,
        v = runSpeed(x);
      const l = (this.rand() * 7) | 0;
      for (let i = 1; i < p.length; i += 2) {
        if (i > 1) x += v * p[i - 1];
        this.place(p[i], x, v, l);
      }
      v = runSpeed(x);
      const gap = v * (1.25 + this.rand() * 0.45 - hard * 0.25) + (p.at(-1) === 7 ? v * 0.75 : 0);
      // 쉬는 구간: 땅 위 과일 줄이나 물결
      const n = Math.floor((gap - v * 0.75) / 34),
        wave = this.rand() < 0.4;
      if (p.at(-1) !== 7) for (let k = 0; k < n; k++) this.coins.push({ x: x + v * 0.52 + k * 34, y: wave ? 34 + Math.sin(k * 0.9) * 16 : 22, l });
      if (x + gap > this.nextItem) {
        const kind = ['magnet', 'giant', 'shield'][(this.rand() * 3) | 0];
        this.items.push({ kind, x: x + gap * 0.6, y: 74 });
        this.nextItem = x + v * (15 + this.rand() * 8);
      }
      this.nextX = x + gap;
    }
  }
  place(k, x, v, l) {
    const o = { k, x, ...RUN_OBS[k], id: this.id++ };
    if (k === 2) o.w += v * 0.07;
    if (k === 4) o.w = 40 + v * 0.17;
    this.obs.push(o);
    const c = x + o.w / 2,
      coin = (dx, y, big) => this.coins.push({ x: c + dx, y, l: big ? 7 : l, big: big ? 1 : 0 });
    if (k === 3) for (let i = -2; i <= 2; i++) coin(i * 32, 20);
    else if (k === 5) for (let i = -2; i <= 2; i++) coin(i * 32, 13);
    else if (k === 7) {
      // 점프대: 튀어 오르는 길을 따라 큰 과일까지
      for (let i = 1; i <= 11; i++) {
        const t = i * 0.085;
        coin(v * t, 980 * t - (RUN.g * t * t) / 2 + 22, i === 6);
      }
    } else {
      // 한 번 뛰는 길을 따라 놓는다(높은 상자는 2단 점프 길)
      const top = k === 1 ? 142 : 108;
      for (let i = -2; i <= 2; i++) coin(i * v * 0.1, top - i * i * 17, k === 1 && !i);
    }
  }
  jump() {
    const max = this.ch === 6 ? 3 : 2;
    this.holdJump = true;
    if (this.dead || this.jumps >= max) return false;
    this.vy = this.jumps ? RUN.jump2 : RUN.jump;
    this.y = Math.max(this.y, 0);
    this.jumps++;
    this.slide = 0;
    this.onJump?.(this.jumps);
    return true;
  }
  /** 점프 단추에서 손을 뗌: 일찍 떼면 낮게 뛴다 */
  release() {
    this.holdJump = false;
    if (this.vy > 300 && !this.bounce) this.vy = 300;
  }
  /** 슬라이드 단추. 공중에서 누르면 빨리 내려와 바로 미끄러진다 */
  duck(on) {
    if (this.dead) return;
    if (on && !this.down) {
      if (this.y > 0) this.vy = Math.min(this.vy, -950);
      this.slide = 0.45;
      this.onSlide?.();
    }
    this.down = on;
  }
  /** 다른 사람이 보낸 수박씨가 오른쪽에서 굴러온다 */
  attacked(n = 1) {
    if (this.dead) return;
    for (let i = 0; i < Math.min(3, n); i++) this.seeds.push({ x: this.x + RUN.view + 40 + i * 260 });
  }
  think() {
    if (this.dead) return;
    const v = runSpeed(this.x);
    if (this.down && !this.obs.some((o) => o.k === 5 && o.x + o.w > this.x - 24 && o.x < this.x + v * 0.24)) this.duck(false);
    if (this.y > 0) {
      if (this.plan2 && this.vy < 80 && this.jumps === 1) {
        this.plan2 = false;
        this.jump();
      }
      const h = this.obs.find((o) => o.k === 5 && !o.off && o.x + o.w > this.x);
      if (h && !this.down && h.x - this.x < v * 0.2 && !this.sawHang(h)) this.duck(true);
      return;
    }
    let o = null;
    for (const q of this.obs) if (q.k !== 3 && q.k !== 7 && !q.off && q.x + q.w > this.x && (!o || q.x < o.x)) o = q;
    for (const q of this.seeds) if (q.x > this.x && (!o || q.x - 16 < o.x)) o = { x: q.x - 16, w: 32, k: 0, sd: q };
    if (!o) return;
    const key = o.sd || o;
    if (o.k === 5) {
      if (o.x - this.x < v * 0.2 && !this.down && !this.sawHang(o)) this.duck(true);
      return;
    }
    if (o.x - this.x > v * 0.16 + 30) return;
    if (this.seen !== key) {
      this.seen = key;
      this.miss = !this.perfect && Math.random() < 0.05 + this.x / 260000;
    }
    if (this.miss || this.down) return;
    this.plan2 = o.k === 1 || (!this.perfect && o.k === 4 && Math.random() < 0.4);
    this.jump();
  }
  /** 컴퓨터가 덩굴을 못 보고 지나치는지(가끔 실수) */
  sawHang(o) {
    if (this.seen !== o) {
      this.seen = o;
      this.miss = !this.perfect && Math.random() < 0.05 + this.x / 260000;
    }
    return this.miss;
  }
  hurt(why) {
    if (this.inv > 0 || this.giant > 0 || this.dead) return;
    this.inv = this.ch === 5 ? 3 : 1.5;
    if (this.shield) {
      this.shield = false;
      return void this.onShield?.();
    }
    this.lives--;
    this.onHit?.(why);
    if (this.lives <= 0) {
      this.dead = true;
      this.d = Math.floor(this.x / 40);
      this.onDead?.();
    }
  }
  take(kind) {
    if (kind === 'shield') this.shield = true;
    else this[kind] = RUN.item[kind] * (kind === 'magnet' && this.ch === 4 ? 2 : 1) + (kind === 'giant' && this.ch === 0 ? 3 : 0);
    this.onItem?.(kind);
  }
  step(dt) {
    if (this.bot) this.think();
    this.t += dt;
    const v = runSpeed(this.x);
    this.x += v * dt; // 탈락한 뒤에도 구경할 수 있게 코스는 계속 흐른다
    for (const k of ['inv', 'magnet', 'bubble']) this[k] = Math.max(0, this[k] - dt);
    if (this.giant > 0 && (this.giant -= dt) <= 0) {
      this.giant = 0;
      this.inv = Math.max(this.inv, 1); // 작아지는 순간에 바로 부딪히지 않게
    }
    if (this.y <= 0) this.slide = Math.max(0, this.slide - dt);
    if (this.down) this.slide = Math.max(this.slide, 0.12); // 톡 누르면 0.45초, 누르고 있으면 계속
    const pit = !this.dead && this.y <= 0 && this.inv <= 0 && !this.giant && this.obs.find((o) => o.k === 4 && this.x > o.x + 8 && this.x < o.x + o.w - 8);
    if (pit && !this.fall) this.fall = pit;
    if (this.fall) {
      // 구덩이: 떨어졌다가 비눗방울을 타고 올라온다
      this.vy -= RUN.g * dt;
      this.y += this.vy * dt;
      if (this.y < -70) {
        this.fall = null;
        this.hurt('pit');
        this.y = 0;
        this.vy = 620;
        this.jumps = 1;
        this.bounce = 1;
        this.bubble = 1.2;
      }
    } else if (this.y > 0 || this.vy > 0) {
      const glide = this.ch === 3 && this.holdJump && this.vy < 0 && !this.down;
      this.vy -= RUN.g * dt * (glide ? 0.3 : 1);
      if (glide) this.vy = Math.max(this.vy, -170);
      if (this.vy <= 0) this.bounce = 0;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = this.vy = 0;
        this.jumps = 0;
        this.onLand?.();
      }
    }
    if (!this.dead) this.d = Math.floor(this.x / 40);
    for (const s of this.seeds) {
      s.x -= 110 * dt;
      // 덩굴 밑에서는 뛸 수 없으므로 그 앞의 씨는 덩굴에 걸려 없어진다
      if (this.obs.some((o) => o.k === 5 && s.x > o.x - 60 && s.x < o.x + o.w + 120)) s.gone = true;
    }
    if (!this.dead) {
      const big = this.giant > 0,
        slid = this.sliding,
        cy = big ? this.y + 46 : slid ? 13 : this.y + RUN.r,
        r = big ? 46 : slid ? 11 : RUN.r - 6;
      for (const o of this.obs) {
        if (o.off || o.x > this.x + 80) continue;
        if (!o.pass && o.x + o.w < this.x - 20) {
          o.pass = 1;
          if (o.k !== 7) this.passed++;
        }
        if (o.k === 4) continue;
        const nx = Math.max(o.x, Math.min(this.x, o.x + o.w)),
          ny = Math.max(o.y, Math.min(cy, o.y + o.h));
        if ((nx - this.x) ** 2 + (ny - cy) ** 2 >= r * r) continue;
        if (o.k === 7) {
          if (this.vy > 200 || o.used) continue;
          o.used = this.t;
          this.vy = 980;
          this.y = Math.max(this.y, 1);
          this.jumps = 1;
          this.slide = 0;
          this.bounce = 1;
          this.onBounce?.();
        } else if (big) {
          o.off = 1;
          this.passed++;
          this.onSmash?.(o);
        } else this.hurt(o);
      }
      for (const s of this.seeds)
        if (!s.gone && (s.x - this.x) ** 2 + (14 - cy) ** 2 < (r + 12) ** 2) {
          s.gone = true;
          big ? this.onSmash?.({ x: s.x, y: 0, h: 20, w: 0, k: 8 }) : this.hurt(s);
        }
      if (this.magnet > 0)
        for (const c of this.coins) {
          const dx = this.x - c.x,
            dy = cy - c.y;
          if (dx < 60 && dx > -240 && Math.abs(dy) < 260) {
            const q = Math.min(1, dt * 11);
            c.x += dx * q + v * dt * 0.9;
            c.y += dy * q;
          }
        }
      const reach = big ? 66 : 34;
      for (const c of this.coins)
        if (!c.got && Math.abs(c.x - this.x) < reach && Math.abs(c.y - cy) < reach + 4) {
          c.got = true;
          for (let n = c.big ? 3 : 1; n--; ) {
            this.fruits++;
            if (this.fruits % this.every === 0) {
              if (this.solo) {
                if (this.lives < this.maxLives) this.lives++;
                this.onHeart?.();
              } else this.onAttack?.();
            }
          }
          this.onFruit?.(c);
        }
      for (const q of this.items)
        if (!q.got && Math.abs(q.x - this.x) < reach + 8 && Math.abs(q.y - cy) < reach + 16) {
          q.got = true;
          this.take(q.kind);
        }
    }
    const back = this.x - 220;
    if (this.obs[0]?.x + this.obs[0]?.w < back) this.obs.shift();
    this.coins = this.coins.filter((c) => !c.got && c.x > back);
    this.items = this.items.filter((c) => !c.got && c.x > back);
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
