/* ---------- 게임판: 물리(Matter.js)와 규칙 ---------- */
/*
 * 과일 한 개(fruit)의 필드
 *   l      과일 종류 번호 (FRUITS의 순서, SEED·BOMB·RAIN은 특수 조각)
 *   x, y   중심 위치(px), a 회전 각도, r 현재 반지름
 *   vx, vy 속도(px/초), body는 Matter.js 몸체
 *   sq, sv, sn  말랑하게 찌그러지는 정도, 그 속도, 찌그러지는 방향
 *   z, zv  합쳐질 때 뿅 하고 커지는 배율과 그 속도
 *   joy    웃는 표정이 남은 시간, still 가만히 있던 시간, age 태어난 뒤 시간
 */
const { Engine, Bodies, Body, Composite, Events } = Matter;
const STEP = 1 / 60; // 물리는 항상 60분의 1초씩 진행한다
const GRAVITY = 1500; // px/초²
/* 밸런스 수치: 컴퓨터끼리 대전시켜 맞춘 값(README의 밸런스 표 참고) */
const BALANCE = {
  attackFrom: 4, // 귤(4)부터 공격
  comboBonus: [0, 0, 0, 1, 1, 2], // 콤보 수별 추가 수박씨(3콤보 1개, 5콤보부터 2개)
  maxPerMerge: 6, // 한 번에 보내는 최대 수박씨(수박끼리 합치기는 8)
  feverAttack: 1.5, // 피버 중 공격 배율(점수는 2배)
  maxPending: 18, // 쌓여 있을 수 있는 최대 수박씨
  itemEvery: 12, // 이만큼 합치면 아이템 하나
  itemEveryBehind: 8, // 지고 있을 때
  attackPower: 1, // 보내는 수박씨 배율(소수점은 모아 뒀다가 보낸다)
  // 과일 줄다리기: 밧줄은 점수 차이 그대로 움직인다. 점수가 tug점 앞서면 그 판을 이긴다(0이면 끔)
  tug: 400,
  spScore: [10, 30, 15, 25, 10, 50, 25, 5], // 대전에서 필살기를 쓰면 받는 점수(자동 대전 승률을 보고 맞춤)
  relief: 2, // 수박씨를 이만큼 보낼 때마다 내 판의 가장 작은 과일 하나가 같이 날아간다. 0이면 끔
  holdMax: 5, // 대전: 이 시간(초) 넘게 들고 있으면 저절로 떨어진다. 0이면 끔
  holdMin: 3, // 시간이 지나면 여기까지 짧아진다
  comboWindow: 0.9, // 이 시간 안에 또 합치면 콤보
  seedRipe: 20, // 떨어진 수박씨는 이 시간 뒤 블루베리로 익어 합칠 수 있게 된다
  counterFrom: 2.6, // 수박씨가 떨어지기 직전(대기 2.6~4초) 막으면 그만큼 되돌려 보낸다(반격)
  rainDelay: 0.8, // 과일을 놓은 뒤 씨앗이 쏟아지기까지(초). 이 사이에 합치면 막거나 반격한다. 바닥까지 떨어지는 데 0.67초 걸리므로 그보다 길어야 한다. 클래식은 예전처럼 놓자마자 쏟아진다(rules.js의 parry)
  puff: 1.25, // 뻥튀기 마법: 반지름 배율
  // 캐릭터마다 필살 게이지가 차는 속도(자동 대전 승률을 보고 맞춤). CHARS 순서
  spRate: [0.78, 1.35, 0.97, 0.76, 0.65, 1.55, 1.9, 0.355],
  spPerMerge: 4, // 필살 게이지: 합칠 때마다 기본
  spPerSize: 3, // 귤보다 한 단계 클수록 더
  spPerSeed: 3, // 수박씨를 받을 때마다(지는 쪽이 더 빨리 찬다)
  melonAttack: 6, // 대전: 멜론을 만들면 수박씨 6개 + 필살 게이지 가득
  melonFever: 8, // 피버 중 멜론
  watermelonAttack: 10, // 대전: 수박 대폭발(수박씨 10개 + 상대 판 흔들기 + 내 판 정리 + 필살·피버)
};
/* 판 이벤트(2·3라운드): rain 과일비, tilt 기울어진 판, small 꼬마 과일 축제, slip 미끌미끌 */
const MAX_SPEED = 760; // 합칠 때 주변 과일이 튕겨 나가지 않게 막는 최고 속도(px/초)

const WALL_SLOP = 1; // 이만큼(px)은 벽에 눌려도 그대로 둔다. 말랑해 보이고 떨림도 없다
/** 과일 재질. 값을 바꿀 때는 tools/bench/physics.mjs로 전후를 잰다 */
const FRUIT = { friction: 0.5, frictionStatic: 0.9, wall: 0.6 }; // 예전 0.12, 0.6, 0.2: 바닥에서 구르지 않고 미끄러졌다
const seededRandom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

class Board {
  /**
   * @param {number} W 판 너비
   * @param {number} H 판 높이
   * @param {number} seed 과일 순서를 정하는 씨앗값(대전 상대와 같게)
   * @param {object} options snd(소리 냄), demo(장식용), solo(혼자 하기) 등
   */
  constructor(W, H, seed, options = {}) {
    Object.assign(
      this,
      {
        W,
        H,
        line: 86, // 이 선 위로 과일이 2초 넘게 있으면 진다
        fs: [], // 과일들
        fx: [], // 효과(파편, 글자, 고리)
        score: 0,
        drops: 0, // 떨어뜨린 과일 수
        sent: 0, // 지금까지 보낸 수박씨 수
        pend: 0, // 나에게 떨어질 수박씨 수
        pt: 0, // 수박씨가 대기한 시간
        combo: 0,
        ct: 0, // 콤보가 이어지는 남은 시간
        cool: 0, // 다음 과일을 떨어뜨리기까지 남은 시간
        over: 0, // 선을 넘은 채 지난 시간
        dead: false,
        x: W / 2, // 조준 위치
        dx: W / 2, // 화면에 그리는 조준 위치(부드럽게 따라감)
        id: 0,
        t: 0,
        shake: 0,
        flash: 0,
        thud: 0,
        items: [], // 가진 아이템(최대 3개)
        mg: 0, // 다음 아이템까지 합친 횟수
        gauge: 0, // 피버 게이지(0~100)
        fever: 0, // 피버 남은 시간
        fog: 0,
        ice: 0,
        trail: false, // 지고 있는지(아이템이 빨리 생김)
        ch: -1, // 고른 과일 친구(-1이면 필살기 없음)
        event: null, // 이번 라운드 판 이벤트
        rule: 'classic', // 규칙 묶음(rules.js)
        sp: 0, // 필살 게이지(0~100)
        shield: 0, // 자두 방패 남은 시간
        reflectLeft: 0, // 방패가 되돌려 보낼 수 있는 남은 수박씨
        magnet: 0, // 수박 쿵: 같은 과일끼리 끌어당기는 남은 시간
        luck: 0, // 복숭아 행운: 남은 행운 과일 수
        guard: 0, // 멜론 철벽 남은 시간
        flip: 0, // 거꾸로: 조준이 좌우 반대인 남은 시간
        wobble: 0, // 블루베리 연막: 조준이 흔들리는 남은 시간
        blind: 0, // 블루베리 연막: 다음 과일이 안 보이는 남은 시간
        evT: 0, // 이벤트 시계
        tilt: 0, // 기울기 방향(-1, 0, 1)
        topL: -1, // 이번 판에 만든 가장 큰 과일
        maxCombo: 0,
        melons: 0, // 만든 수박 수
        merges: 0,
        rainT: 0, // 과일을 놓은 뒤 씨앗이 쏟아지기까지 남은 시간(0이면 아직 놓지 않음)
        held: 0, // 지금 과일을 들고 있은 시간
        tidy: 0, // 공격으로 쌓인 정리 점수
        carry: 0, // 아직 안 보낸 수박씨의 소수점
      },
      options,
    );
    this.rand = seededRandom(seed);
    this.made = new Array(11).fill(0); // 만든 과일 수(단계별)
    this.chain = new Array(11).fill(0); // 그 과일을 만들 때 이어져 있던 가장 긴 콤보(도감에 남긴다)
    // 오늘의 도전은 아이템 순서까지 모두 같게 한다
    const luck = this.fair ? seededRandom(seed ^ 0x5bd1e995) : Math.random;
    this.lucks = 0;
    this.luckOf = () => (this.lucks++, luck());
    this.cur = this.pick();
    this.next = this.pick();
    this.hits = [];
    this.engine = Engine.create({
      gravity: { x: 0, y: GRAVITY / 1000 },
      positionIterations: 10,
      velocityIterations: 8,
    });
    const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true, friction: FRUIT.wall ?? 0.2 });
    this.walls = [wall(-30, H / 2, 60, H * 4), wall(W + 30, H / 2, 60, H * 4), wall(W / 2, H + 30, W + 120, 60)];
    Composite.add(this.engine.world, this.walls);
    const collect = (e) => {
      for (const p of e.pairs) this.hits.push([p.bodyA.plugin.fruit, p.bodyB.plugin.fruit]);
    };
    Events.on(this.engine, 'collisionStart', collect);
    Events.on(this.engine, 'collisionActive', collect);
    this.setupRule();
  }
  pick() {
    this.picks = (this.picks || 0) + 1;
    // 두 사람의 과일 순서가 어긋나지 않게 항상 난수를 하나 쓰고 나서 바꾼다
    let l = Math.floor(this.rand() * 5);
    if (this.event === 'small') l = Math.min(l, 2);
    if (this.luck > 0) {
      this.luck--;
      const n = [0, 0, 0, 0, 0];
      for (const f of this.fs) if (f.l <= 4) n[f.l]++;
      const best = n.indexOf(Math.max(...n));
      if (n[best] > 0) l = best;
    }
    return l;
  }
  add(l, x, y, grow = 1) {
    const r = RADIUS[l] * grow;
    const body = Bodies.circle(x, y, r, this.bodyOf(l));
    const f = {
      l,
      x,
      y,
      vx: 0,
      vy: 0,
      a: 0,
      px: x, // 지난 물리 단계의 위치(그릴 때 부드럽게 이어 주는 데 쓴다)
      py: y,
      pa: 0,
      r,
      body,
      hit: false,
      ox: 0,
      oy: 0,
      sq: 0,
      sv: 0,
      sn: -TAU / 4,
      z: 1,
      zv: 0,
      joy: 0,
      ouch: 0, // 세게 부딪혀 찡그리는 남은 시간
      still: 0,
      age: 0,
      id: (this.id = (this.id + 1) % 1296),
    };
    body.plugin.fruit = f;
    Composite.add(this.engine.world, body);
    this.fs.push(f);
    return f;
  }
  /** 이 시간이 지나면 저절로 떨어진다. 혼자 하기는 0(제한 없음) */
  get holdLimit() {
    return this.solo || this.demo || !BALANCE.holdMax ? 0 : Math.max(BALANCE.holdMin, BALANCE.holdMax - this.t / 60);
  }
  /** 속도를 px/초로 바꾼다 */
  push(f, vx, vy) {
    f.vx = vx;
    f.vy = vy;
    Body.setVelocity(f.body, { x: vx * STEP, y: vy * STEP });
  }
  remove(f) {
    f.gone = true;
    Composite.remove(this.engine.world, f.body);
  }
  aim(x) {
    const r = RADIUS[this.cur];
    this.x = Math.max(r, Math.min(this.W - r, x));
  }
  /** 얼음: 판 위 과일을 그 자리에 꽁꽁 얼리거나(움직이지 않음) 녹인다 */
  freeze(on) {
    this.iced = on;
    for (const f of this.fs) {
      if (f.gone || f.l === SEED || f.body.isStatic === on) continue;
      Body.setStatic(f.body, on);
      if (!on) Body.setVelocity(f.body, { x: 0, y: 0 });
    }
  }
  /** 블루베리 연막으로 조준이 흔들리는 양 */
  wobbleX() {
    return this.wobble > 0 ? Math.sin(this.t * 7) * this.W * 0.09 : 0;
  }
  drop() {
    if (this.dead || this.frozen) return false;
    // 쿨타임이 거의 끝났을 때 누르면 버리지 않고 끝나는 순간 떨어뜨린다
    if (this.cool > 0) {
      if (this.cool < 0.3) this.queued = true;
      return false;
    }
    this.queued = false;
    this.held = 0;
    this.drops++;
    this.aim(this.x);
    // 블루베리 연막: 화면에 보이는 흔들림에 작은 무작위가 더해진다
    const wob = this.wobble > 0 ? this.wobbleX() + (Math.random() - 0.5) * this.W * 0.1 : 0,
      r0 = RADIUS[this.cur],
      dx = Math.max(r0, Math.min(this.W - r0, this.x + wob));
    const f = this.add(this.cur, dx + Math.random() * 3 - 1.5, this.line - RADIUS[this.cur] - 8);
    this.push(f, 0, 200);
    this.cur = this.next;
    this.next = this.pick();
    this.cool = this.cd = this.ice > 0 ? 1.25 : 0.5;
    if (this.pend && this.pt > 1) this.parry ? (this.rainT ||= BALANCE.rainDelay) : this.rain();
    this.snd && sfx('drop', { vol: 0.7, rate: 1.15 - RADIUS[f.l] / 300 });
    this.snd && buzz(8);
    return true;
  }
  get need() {
    return this.trail ? BALANCE.itemEveryBehind : BALANCE.itemEvery;
  }
  /** 아이템 0 폭탄, 1 무지개, 2 흔들기, 6 자석, 7 마법봉은 나에게,
   *  3 안개, 4 얼음, 5 거대 사과, 8 거꾸로, 9 씨앗 대포는 상대에게 */
  use(i) {
    const t = this.items[i];
    if (t == null || this.dead || this.frozen || (t < 2 && this.cur >= SEED)) return false;
    if (t >= 10) return this.beginSkill(i);
    this.items.splice(i, 1);
    if (t === 0) this.cur = BOMB;
    else if (t === 1) this.cur = RAIN;
    else if (t === 2) {
      this.shake = 0.8;
      for (const f of this.fs)
        this.push(f, f.vx + (Math.random() - 0.5) * 700, f.vy - 260 - Math.random() * 340);
      this.say('흔들흔들!');
    } else if (t === 6) {
      this.magnet = 5;
      this.say('자석 발동!');
    } else if (t === 7) {
      const n = this.growSmallest(3);
      this.say(n ? '마법봉 뿅!' : '키울 과일이 없어요');
    } else if (t === 9) {
      this.sent += 4;
      this.onAtk?.(4);
      this.label(this.W / 2, this.line + 60, '씨앗 4개 발사!');
    } else this.onSend?.(ITEM_HIT[t]);
    this.aim(this.x);
    if (this.snd) {
      sfx('use');
    }
    return true;
  }
  /** 필살기: 0 수박 쿵, 1 귤 폭죽, 2 자두 방패, 3 복숭아 행운 */
  useSpecial() {
    if (this.sp < 100 || this.dead || this.frozen || this.ch < 0) return false;
    this.sp = 0;
    const c = this.ch;
    if (c === 0) {
      for (const f of this.fs)
        if (f.l === SEED) {
          this.remove(f);
          this.burst(f.x, f.y, 14, '#8b7465', 6, '#5fcf72');
        }
      this.fs = this.fs.filter((f) => !f.gone);
      this.pend = 0;
      this.magnet = 2;
      this.fx.push({ ring: 1, x: this.W / 2, y: this.H * 0.7, r: this.W * 0.45, t: 0, life: 0.6 });
    } else if (c === 1) {
      this.sent += 7;
      this.onAtk?.(7);
      this.onSend?.(6);
      for (let i = 0; i < 4; i++) this.burst(this.W * (0.2 + i * 0.2), this.H * 0.35, 24, '#ffc04a', 12, '#ff6b3d');
    } else if (c === 2) {
      this.shield = 6;
      this.reflectLeft = 6;
    } else if (c === 3) {
      this.luck = 4;
      this.lighten(); // 가장 작은 과일 하나도 치워 준다
      this.next = this.pick();
    } else if (c === 4 || c === 6) {
      this.onSend?.(c === 4 ? 7 : 8);
      if (c === 6) {
        // 연막 속에서 수박씨도 던진다
        this.sent += 3;
        this.onAtk?.(3);
      }
    } else if (c === 5) {
      this.guard = 8;
    } else if (c === 7) {
      this.pairUp(1);
    }
    this.fx.push({ spx: c, t: 0, life: 1, gold: this.gold });
    this.say(CHARS[c].sp);
    this.flash = 0.35;
    this.shake = c === 0 ? 0.5 : 0.2;
    this.onSpecial?.(c);
    const bonus = this.solo ? 0 : BALANCE.spScore[c] || 0;
    if (bonus) {
      this.score += bonus;
      this.label(this.W / 2, this.H * 0.42 + 44, `+${bonus}점`);
    }
    this.snd && sfx('special', { vol: 0.5 });
    return true;
  }
  /** 마법봉: 가장 작은 과일 n개를 한 단계 키운다(수박씨, 수박은 빼고) */
  growSmallest(n) {
    const small = this.fs.filter((f) => f.l <= 9 && !f.gone).sort((a, b) => a.l - b.l).slice(0, n);
    for (const f of small) {
      const g = this.add(f.l + 1, f.x, f.y - 2);
      g.age = f.age;
      g.z = 0.6;
      this.remove(f);
      this.burst(f.x, f.y, 12, '#ffd84a', 7, '#ffffff');
    }
    this.fs = this.fs.filter((f) => !f.gone);
    return small.length;
  }
  /** 거꾸로를 맞았을 때 손가락 위치를 좌우 반대로 바꾼다 */
  steerX(x) {
    return this.flip > 0 ? this.W - x : x;
  }
  /** 공격이 통하면 내 판의 가장 작은 과일이 씨앗을 따라 날아간다: 적극적으로 공격할수록 내 판도 가벼워진다 */
  lighten() {
    let k = null;
    for (const f of this.fs) if (!f.gone && f.age > 0.6 && (f.l <= 5 || f.l === SEED) && (!k || (f.l === SEED ? -1 : f.l) < (k.l === SEED ? -1 : k.l))) k = f;
    if (!k) return;
    this.remove(k);
    this.burst(k.x, k.y, k.r, k.l === SEED ? '#8b7465' : FRUITS[k.l][3], 8, '#ffffff', true);
    this.fx.push({ fly: 1, l: k.l, x: k.x, y: k.y, r: k.r, t: 0, life: 0.45 });
  }
  /** 수박 대폭발: 내 판의 수박씨와 작은 과일(블루베리·체리·딸기)을 치우고, 떨어질 예정인 씨도 없앤다 */
  bigClean(x, y) {
    let n = 0;
    for (const f of this.fs)
      if (!f.gone && (f.l === SEED || f.l <= 2)) {
        this.remove(f);
        n++;
        this.burst(f.x, f.y, 14, f.l === SEED ? '#8b7465' : FRUITS[f.l][3], 6, '#ffd84a');
      }
    this.fs = this.fs.filter((f) => !f.gone);
    this.pend = 0;
    this.score += n * 3;
    if (n) this.label(x, y + 40, `판 정리 ${n}개`);
    return n;
  }
  /** 체리 짝꿍: 같은 과일끼리 가장 가까운 쌍을 큰 과일부터 n쌍 바로 합친다 */
  pairUp(n) {
    let done = 0;
    for (let l = 9; l >= 0 && done < n; l--) {
      const same = this.fs.filter((f) => f.l === l && !f.gone);
      while (same.length >= 2 && done < n) {
        let bi = 0,
          bj = 1,
          bd = 1e9;
        for (let i = 0; i < same.length; i++)
          for (let j = i + 1; j < same.length; j++) {
            const d = Math.hypot(same[i].x - same[j].x, same[i].y - same[j].y);
            if (d < bd) [bi, bj, bd] = [i, j, d];
          }
        const a = same[bi],
          b = same[bj];
        this.fx.push({ ring: 1, x: a.x, y: a.y, r: a.r * 1.6, t: 0, life: 0.4 });
        this.fx.push({ ring: 1, x: b.x, y: b.y, r: b.r * 1.6, t: 0, life: 0.4 });
        this.merge(a, b);
        same.splice(bj, 1);
        same.splice(bi, 1);
        done++;
      }
    }
    this.fs = this.fs.filter((f) => !f.gone);
    if (!done) this.label(this.W / 2, this.line + 60, '짝꿍이 없어요');
    return done;
  }
  /** 뻥튀기 마법을 맞으면: 가장 큰 과일 n개가 잠시 부풀어 자리를 차지한다 */
  puffBiggest(n) {
    const big = this.fs.filter((f) => f.l <= 10 && !f.gone).sort((a, b) => b.l - a.l).slice(0, n);
    for (const f of big) {
      f.puff = 8;
      this.burst(f.x, f.y, f.r * 0.8, '#c9a7ff', 10, '#ffffff', true);
    }
    return big.length;
  }
  suffer(t) {
    if (this.dead) return;
    // 자두 방패: 방해를 그대로 되돌려 보낸다
    if (this.shield > 0 && t >= 3 && t <= 10) {
      // 팡팡: 마법과 연막 필살기는 막기만 한다. 되돌리기까지 하면 사과마법사가 자두기사를 이길 길이 없다(자동 대전 32%)
      if (this.skills && (t === 7 || t === 8)) {
        this.label(this.W / 2, this.line + 60, '막았다!');
        this.snd && sfx('shield');
        return;
      }
      // 둘 다 방패를 켰을 때 같은 방해가 끝없이 오가지 않게, 방금 되돌린 것이 다시 오면 여기서 없어진다
      if (this.t - (this.bounceAt?.[t] ?? -9) < 1.5) return;
      (this.bounceAt ||= {})[t] = this.t;
      this.label(this.W / 2, this.line + 60, '반사!');
      this.snd && sfx('shield');
      if (t === 6) {
        this.sent += 6;
        this.onAtk?.(6);
      } else this.onSend?.(t);
      return;
    }
    if (t === 6) {
      // 귤 폭죽을 맞으면 판이 크게 흔들린다(수박씨는 따로 온다)
      this.shake = 0.9;
      for (const f of this.fs) this.push(f, f.vx + (Math.random() - 0.5) * 260, f.vy - 120 - Math.random() * 160);
      this.say('귤 폭죽을 맞았어요!');
      this.snd && sfx('hit');
      return;
    }
    if (t === 10) {
      this.flip = 6;
      this.say('조준이 거꾸로!');
      this.shake = 0.25;
      this.snd && sfx('hit');
      return;
    }
    if (t === 9) {
      // 상대의 수박 대폭발: 판이 크게 흔들린다(수박씨는 따로 온다)
      this.shake = 1;
      this.flash = 0.3;
      for (const f of this.fs) if (!f.body.isStatic) this.push(f, f.vx + (Math.random() - 0.5) * 320, f.vy - 160 - Math.random() * 200);
      this.say('수박 대폭발을 맞았어요!');
      this.snd && sfx('hit');
      return;
    }
    if (t === 7) {
      this.puffBiggest(2);
      this.say('과일이 부풀었어요!');
      this.shake = 0.4;
      this.snd && sfx('hit');
      return;
    }
    if (t === 8) {
      this.wobble = this.blind = 6;
      this.say('연막에 휩싸였어요!');
      this.shake = 0.25;
      this.snd && sfx('hit');
      return;
    }
    if (t === 3) {
      this.fog = 6;
      this.say('안개가 꼈어요!');
    } else if (t === 4) {
      this.ice = 6;
      this.freeze(true);
      this.say('꽁꽁 얼었어요!');
    } else if (t === 5) {
      this.next = 6;
      this.say('거대 사과가 와요!');
    }
    this.shake = 0.25;
    this.snd && sfx('hit');
  }
  /** 떠오르는 글자를 넣는다. 가까운 글자는 위로 밀어 겹치지 않게 한다 */
  label(x, y, txt) {
    if (this.demo) return;
    for (const e of this.fx) if (e.txt && !e.big && Math.abs(e.y - y) < 30 && Math.abs(e.x - x) < 160) e.y -= 30;
    this.fx.push({ x, y, t: 0, txt });
  }
  say(txt) {
    if (this.demo) return;
    // 큰 글자가 겹치지 않게 아직 떠 있는 큰 글자를 위로 밀어 올린다
    for (const e of this.fx) if (e.big && e.t < 1 && Math.abs(e.y - this.H * 0.42) < 60) e.y -= 56;
    this.fx.push({ x: this.W / 2, y: this.H * 0.42, t: 0, big: 1, txt });
  }
  boom(b) {
    this.remove(b);
    let n = 0;
    for (const f of this.fs)
      if (!f.gone && Math.hypot(f.x - b.x, f.y - b.y) < f.r + 58) {
        this.remove(f);
        n++;
        this.burst(f.x, f.y, f.r * 0.7, FRUITS[f.l][3], 6, FRUITS[f.l][2]);
      }
    this.score += n * 3;
    this.burst(b.x, b.y, 30, '#ffb52e', 16, '#ff6b3d');
    this.fx.push(
      { ring: 1, x: b.x, y: b.y, r: 80, t: 0, life: 0.45 },
      { x: b.x, y: Math.max(140, b.y - 30), t: 0, big: 1, txt: '펑!' },
    );
    this.shake = 0.4;
    this.flash = 0.35;
    this.snd && (duck(0.5), sfx('bomb'));
  }
  rain() {
    const n = Math.min(6, this.pend);
    this.pend -= n;
    this.pt = this.rainT = 0;
    const w = this.W / n;
    for (let i = 0; i < n; i++) {
      const x = Math.max(12, Math.min(this.W - 12, w * (i + 0.2 + 0.6 * Math.random())));
      this.push(this.add(SEED, x, -20 - Math.random() * 50), 0, 250);
    }
    this.shake = 0.3;
    this.snd && sfx('seed', { vol: 0.9 });
  }
  recv(n) {
    if (this.dead || n <= 0) return;
    // 자두 방패가 있으면 날아온 수박씨를 되돌려 보낸다(한 번에 10개까지)
    if (this.shield > 0 && this.reflectLeft > 0) {
      const r = Math.min(n, this.reflectLeft);
      this.reflectLeft -= r;
      this.sent += r;
      this.onAtk?.(r);
      this.label(this.W / 2, this.line + 60, `반사! 씨앗 ${r}개`);
      this.snd && sfx('shield');
      n -= r;
      if (n <= 0) return;
    }
    // 멜론 철벽: 날아오는 수박씨가 절반으로 줄어든다
    if (this.guard > 0) {
      const cut = Math.floor(n / 2);
      if (cut) this.label(this.W / 2, this.line + 60, `철벽! 씨앗 ${cut}개 막음`);
      n -= cut;
    }
    if (this.ch >= 0) this.sp = Math.min(100, this.sp + n * BALANCE.spPerSeed * (this.spRate || BALANCE.spRate)[this.ch]);
    if (!this.pend) this.pt = 0;
    this.pend = Math.min(BALANCE.maxPending, this.pend + n);
    this.snd && sfx('hit', { vol: 0.45, rate: 1.4 });
  }
  merge(a, b) {
    this.merges++;
    const x = (a.x + b.x) / 2,
      y = (a.y + b.y) / 2,
      l = a.l;
    this.remove(a);
    this.remove(b);
    this.fx.push({ ghost: 1, l, a: [a.x, a.y, a.a], b: [b.x, b.y, b.a], x, y, r: a.r, t: 0, life: 0.09 });
    const L = l + 1;
    // 대전에서 만든 수박은 그 자리에서 터지며 자리를 비워 준다. 혼자 하기에서는 판에 남는다
    if (l < 9 || (l === 9 && (this.solo || this.keepMelon))) {
      const f = this.add(L, x, y, 0.72);
      this.push(f, (a.vx + b.vx) / 4, (a.vy + b.vy) / 4);
      f.age = 0.5;
      f.z = 0.7;
      f.zv = 6;
      f.joy = L === 10 ? 3.5 : 1;
    }
    for (const q of this.fs)
      if (!q.gone && Math.hypot(q.x - x, q.y - y) < (RADIUS[L] || 105) + q.r + 26) {
        q.joy = Math.max(q.joy, 0.6);
        q.still = 0;
        q.sv += 2.2;
      }
    if (this.skills) this.giftCounter(a, b, x, y);
    this.chargeLab(L);
    this.combo = this.ct > 0 ? this.combo + 1 : 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.topL = Math.max(this.topL, Math.min(L, 10));
    this.ct = BALANCE.comboWindow * (this.comboLong || 1);
    if (L <= 10) this.made[L]++, (this.chain[L] = Math.max(this.chain[L], this.combo));
    if (L >= 10) this.melons++;
    const cheer = { 5: '대단해요!', 7: '환상적이에요!', 10: '전설이에요!' }[this.combo];
    if (cheer) this.say(cheer);
    const was = this.score;
    this.score += Math.round((l < 10 ? (L * (L + 1)) / 2 : 100) * (this.fever > 0 ? 2 : 1) * (1 + (this.comboPay || 0) * Math.min(9, this.combo - 1)));
    if (this.fever <= 0) {
      this.gauge += (3 + Math.min(6, this.combo) * 4) * (this.feverFast || 1);
      if (this.gauge >= 100) {
        this.gauge = 0;
        this.fever = 8;
        this.say('피버 타임!');
        this.flash = 0.4;
        this.snd && sfx('fever');
      }
    }
    if (!(a.tame && b.tame) && !this.noItems && ++this.mg >= this.need && this.items.length < 3) {
      this.mg = 0;
      // 혼자 하기는 나에게 쓰는 아이템만(폭탄, 무지개, 흔들기, 자석, 마법봉)
      const pool = this.solo ? [0, 1, 2, 6, 7] : this.skills ? PANG_POOL : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
      this.items.push(pool[(this.luckOf() * pool.length) | 0]);
      this.snd &&
        setTimeout(() => sfx('item'), 160);
    }
    const rr = l < 10 ? RADIUS[L] : RADIUS[10] * 1.2;
    // 얻은 점수가 합쳐진 자리에서 톡 튀어 오른다(작은 것은 어지러워서 뺀다)
    if (this.snd && !this.demo && L > 2) this.fx.push({ pt: 1, n: this.score - was, L: Math.min(L, 10), x, y: y - rr * 0.7, t: 0, life: 0.8 });
    for (const s of this.fs)
      if (s.l === SEED && !s.gone && Math.hypot(s.x - x, s.y - y) < rr + s.r + 14) {
        this.remove(s);
        this.burst(s.x, s.y, 14, '#8b7465', 5);
      }
    this.burst(x, y, rr * 0.8, FRUITS[l][3], 7 + l, FRUITS[l][2], true);
    if (L >= 10) this.melonParty(x, y);
    // L은 만든 과일, n은 이어진 콤보: 과일이 크고 콤보가 길수록 연출이 커진다(js/boardfx.js의 drawMergeWave)
    this.fx.push({ ring: 1, x, y, r: rr, t: 0, life: L < 4 ? 0.36 : L < 7 ? 0.5 : 0.62, c: FRUITS[Math.min(L, 10)][2], L, n: this.combo });
    if (L > 6) {
      this.shake = 0.35;
      this.flash = 0.3;
      // 이름은 얼굴을 가리지 않게 과일 위쪽에. 대전에서는 공격 글자와 겹치므로 띄우지 않는다
      if (l !== 9 && this.solo) this.fx.push({ x, y: y - rr * 0.8, t: 0, big: 1, txt: l < 10 ? FRUITS[L][0] + '!' : '수박 두 개!' });
    }
    // 귤(4) 이상을 만들거나 콤보가 3 이상이면 상대에게 수박씨를 보낸다
    // 과일이 클수록 많이: 귤·감 1, 사과·복숭아 2, 배·멜론 3, 수박 4, 수박끼리 8
    let n = L >= BALANCE.attackFrom ? Math.floor((L - BALANCE.attackFrom) / 2) + 1 : 0;
    if (n) n += BALANCE.comboBonus[Math.min(this.combo, 5)];
    if (this.fever > 0) n = Math.ceil(n * BALANCE.feverAttack);
    n = l === 10 ? 8 : Math.min(BALANCE.maxPerMerge, n);
    if (this.solo || this.peace) n = 0;
    if (this.ch >= 0 && !this.solo)
      this.sp = Math.min(100, this.sp + (BALANCE.spPerMerge + BALANCE.spPerSize * Math.max(0, L - 3)) * (this.spRate || BALANCE.spRate)[this.ch]);
    // 대전 특혜: 멜론과 수박은 만들기 어려운 만큼 크게 보상한다
    if (!this.solo && L === 9) {
      n = this.fever > 0 ? BALANCE.melonFever : BALANCE.melonAttack;
      if (this.peace) n = 0;
      if (this.ch >= 0) this.sp = 100;
      this.label(x, y - rr * 0.4 - 32, this.ch >= 0 ? '멜론 보너스! 필살기 준비' : '멜론 보너스!');
    }
    if (!this.solo && L >= 10 && this.keepMelon) n = this.peace ? 0 : l === 10 ? 8 : 6;
    else if (!this.solo && L >= 10) {
      n = BALANCE.watermelonAttack;
      this.bigClean(x, y);
      if (this.ch >= 0) this.sp = 100;
      this.gauge = 0;
      this.fever = 8;
      this.onSend?.(9);
      this.say('수박 대폭발!');
      this.fx.push({ ring: 1, x, y, r: this.W * 0.7, t: 0, life: 0.8, c: '#ffd84a' });
      this.flash = 0.6;
      this.shake = 0.6;
      this.snd && (duck(1.2, 0.3), sfx('fever'));
    }
    if (n && BALANCE.attackPower !== 1) {
      const p = n * BALANCE.attackPower + this.carry;
      n = Math.floor(p);
      this.carry = p - n;
    }
    if (n) {
      const blocked = Math.min(n, this.pend),
        counter = blocked > 0 && this.pt >= BALANCE.counterFrom; // 떨어지기 직전에 막으면 반격
      this.pend -= blocked;
      const out = n - blocked + (counter ? blocked : 0);
      if (counter) {
        this.label(x, y - rr * 0.4 - 32, `반격! +${blocked}`);
        this.flash = 0.25;
        this.snd && sfx('counter');
        this.onCounter?.(blocked);
      }
      this.sent += out;
      this.label(x, y - rr * 0.4, out ? `씨앗 ${out}개 공격!` : '막았어요!');
      if (out) {
        this.onAtk?.(out);
        if (BALANCE.relief) {
          this.tidy += out;
          while (this.tidy >= BALANCE.relief) this.tidy -= BALANCE.relief, this.lighten();
        }
      }
    }
    if (this.snd) {
      mergeSound(L, this.combo);
      // 작은 합체는 아주 짧게 톡, 큰 과일은 묵직하게, 멜론과 수박은 저마다의 박자로
      buzz(L > 9 ? [40, 40, 90] : L === 9 ? [30, 35, 50] : L > 5 ? 14 + (L - 5) * 5 : L > 2 ? 7 : 5);
    }
  }
  /** 수박을 만들었을 때: 혼자 할 때도 크게 축하한다 */
  melonParty(x, y) {
    if (this.solo) this.say('수박 완성!');
    for (const [q, life] of [[0.45, 0.6], [0.75, 0.9]]) this.fx.push({ ring: 1, x, y, r: this.W * q, t: 0, life });
    this.burst(x, y, 90, '#ff5a6a', 16, '#5fcf72', true);
    this.onMelon?.();
  }
  /** 파편을 뿌린다. juice면 과즙 방울과 반짝이가 섞인다 */
  burst(x, y, r, c, n, c2, juice = false) {
    if (reducedMotion.matches || this.demo && n > 9) return;
    if (!OPT.fx || perf.low) n = Math.ceil(n / 2);
    if (juice && OPT.fx && !perf.low)
      for (let i = 0; i < 3 + r / 30; i++) {
        const a = Math.random() * TAU,
          d = r * (0.7 + Math.random() * 0.7);
        this.fx.push({ star: 1, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: 5 + Math.random() * 6, t: -i * 0.03, life: 0.5, c: c2 || c });
      }
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        v = 90 + Math.random() * (120 + r * 2.2);
      this.fx.push({
        p: 1,
        x: x + Math.cos(a) * r * 0.6,
        y: y + Math.sin(a) * r * 0.6,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 120,
        r: 2.5 + Math.random() * (2 + r * 0.07),
        t: 0,
        life: 0.45 + Math.random() * 0.35,
        c: c2 && i % 2 ? c2 : c,
        j: juice, // 과즙: 날아가는 쪽으로 길쭉한 방울
      });
    }
  }
  /** 부딪힌 과일끼리 합치기, 무지개 바꾸기, 폭탄 터뜨리기 */
  resolveHits() {
    for (const [a, b] of this.hits) {
      if (a) a.hit = true;
      if (b) b.hit = true;
      for (const f of [a, b]) if (f && f.l === BOMB && !f.gone) this.boom(f);
      if (!a || !b || a.gone || b.gone) continue;
      if (a.l === RAIN && b.l < SEED) a.l = b.l;
      else if (b.l === RAIN && a.l < SEED) b.l = a.l;
      // 얼음: 꽁꽁 언 동안은 같은 과일끼리 닿아도 합쳐지지 않는다(녹으면 바로 합쳐짐)
      // 끝난 판(closed)에서는 마무리 연출로 과일이 움직여도 더 합쳐지지 않는다(점수가 바뀌면 안 된다)
      if (a.l === b.l && a.l < SEED && !this.closed && !(this.ice > 0) && !(a.wait > 0) && !(b.wait > 0)) this.merge(a, b);
    }
    this.hits.length = 0;
    if (this.fs.some((f) => f.gone)) this.fs = this.fs.filter((f) => !f.gone);
  }
  step(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.cool -= dt;
    this.ct -= dt;
    this.shake -= dt;
    if (this.pend) {
      this.pt += dt;
      if (this.rainT > 0) this.rainT -= dt;
      // 떨어지고 있는 과일이 있으면 닿을 때까지 기다려 준다. 기다리는 4초가 다 됐어도 마찬가지다
      if ((this.rainT < 0 || (!this.rainT && this.pt > 4)) && !this.frozen) this.rain();
    } else this.rainT = 0;
    this.flash -= dt;
    this.thud -= dt;
    this.shield -= dt;
    this.magnet -= dt;
    this.guard -= dt;
    this.flip -= dt;
    this.wobble -= dt;
    this.blind -= dt;
    if (!this.frozen && !this.dead && this.event) {
      this.evT += dt;
      if (this.evEnd > 0 && (this.evEnd -= dt) <= 0) {
        this.event = null;
        this.say('이제 큰 과일도 나와요!');
      }
      if (this.event === 'rain' && this.evT >= 12) {
        this.evT = 0;
        for (let i = 0; i < 3; i++) {
          const f = this.add((Math.random() * 2) | 0, 30 + Math.random() * (this.W - 60), -30 - i * 30);
          this.push(f, 0, 200);
          f.age = -1; // 쏟아진 과일 때문에 바로 지지 않게
        }
        this.say('과일비!');
      }
      if (this.event === 'tilt' && this.evT >= 8) {
        this.evT = 0;
        this.tilt = this.tilt === 1 ? -1 : 1;
        this.engine.gravity.x = this.tilt * 0.22;
      }
    }
    this.fever -= dt;
    this.fog -= dt;
    this.ice -= dt;
    if (this.iced && !(this.ice > 0)) this.freeze(false);
    if (!this.frozen) this.gauge = Math.max(0, this.gauge - dt * 2);
    this.dx += (this.x - this.dx) * Math.min(1, dt * 40);
    if (this.queued && this.cool <= 0) this.drop();
    // 대전에서는 너무 오래 들고 있으면 저절로 떨어진다(가만히 버티는 쪽이 유리해지지 않게)
    if (this.holdLimit && this.cool <= 0 && !this.frozen && !this.dead && !this.sel && !this.labSel) {
      this.held += dt;
      if (this.held >= this.holdLimit) this.drop();
    }
    for (const e of this.fx) {
      e.t += dt;
      if (e.p) {
        e.vy += 900 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
    }
    this.fx = this.fx.filter((e) => e.t < (e.life || 1.1));
    if (this.dead) return;

    for (const f of this.fs) {
      f.age += dt;
      f.ox = f.vx;
      f.oy = f.vy;
      f.joy -= dt;
      f.ouch -= dt;
      f.wasHit = f.hit; // 떨어지는 중이 아니라 다른 과일에 닿아 있던 과일만 속도를 제한한다
      f.hit = false;
      f.px = f.x;
      f.py = f.y;
      f.pa = f.a;
      if (f.puff > 0) f.puff -= dt;
      const full = RADIUS[f.l] * (f.puff > 0 ? BALANCE.puff : 1);
      // 얼어 있는(고정된) 동안 크기를 바꾸면 녹을 때 질량이 어긋나므로 녹은 뒤에 마저 자란다
      if (f.r !== full && !f.body.isStatic) {
        // 부풀었다가 돌아올 때는 천천히 줄어든다
        const r = f.r < full ? Math.min(full, f.r + full * dt * (f.puff > 0 ? 0.6 : 2.2)) : Math.max(full, f.r - full * dt * 1.5);
        Body.scale(f.body, r / f.r, r / f.r);
        f.r = r;

      }
    }
    if (this.env) this.stepEnv(dt);
    if (this.fest && !this.frozen) this.stepFest(dt);
    if (this.skills || this.incoming.length || this.out.size || this.coolOf.help > 0) this.stepSkills(dt);
    if (this.isLab) this.stepLab(dt);
    if (this.traits) this.stepTraits();
    // 수박 쿵: 가까운 같은 과일끼리 서로 끌어당긴다
    if (this.magnet > 0 || (this.env?.on && this.env.k === 'magnet'))
      for (let i = 0; i < this.fs.length; i++)
        for (let j = i + 1; j < this.fs.length; j++) {
          const a = this.fs[i],
            b = this.fs[j];
          if (a.l !== b.l || a.l >= SEED) continue;
          const dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy) || 1;
          if (d > (a.r + b.r) * 2.4) continue;
          const k = 0.0009;
          Body.applyForce(a.body, a.body.position, { x: (dx / d) * k * a.body.mass, y: (dy / d) * k * a.body.mass });
          Body.applyForce(b.body, b.body.position, { x: (-dx / d) * k * b.body.mass, y: (-dy / d) * k * b.body.mass });
        }
    Engine.update(this.engine, dt * 1000);
    // 자라는 과일이나 눌린 과일이 벽과 바닥을 파고들면 바로 안쪽으로 되돌린다.
    // 벽 쪽으로 향하는 속도만 없애고 나머지 움직임은 그대로 둔다
    for (const f of this.fs) {
      if (f.body.isStatic) continue;
      const p = f.body.position,
        x = Math.max(f.r - WALL_SLOP, Math.min(this.W - f.r + WALL_SLOP, p.x)),
        y = Math.min(this.H - f.r + WALL_SLOP, p.y);
      if (x === p.x && y === p.y) continue;
      const v = f.body.velocity;
      Body.setPosition(f.body, { x, y });
      Body.setVelocity(f.body, { x: x > p.x ? Math.max(0, v.x) : x < p.x ? Math.min(0, v.x) : v.x, y: y < p.y ? Math.min(0, v.y) : v.y });
    }
    for (const f of this.fs) {
      const p = f.body.position,
        v = f.body.velocity;
      f.x = p.x;
      f.y = p.y;
      f.a = f.body.angle;
      f.vx = v.x / STEP;
      f.vy = v.y / STEP;
      const sp = Math.hypot(f.vx, f.vy);
      if (sp > MAX_SPEED && f.age > 0.4 && f.wasHit) {
        const k = MAX_SPEED / sp;
        this.push(f, f.vx * k, f.vy * k);
      }
      if (Math.abs(f.body.angularVelocity) > 0.3) Body.setAngularVelocity(f.body, Math.sign(f.body.angularVelocity) * 0.3);
    }
    this.resolveHits();

    // 속도가 확 바뀐 과일은 말랑하게 찌그러진다
    for (const f of this.fs) {
      const x = f.vx - f.ox,
        y = f.vy - f.oy - GRAVITY * dt,
        m = Math.hypot(x, y);
      if (m > 110) {
        f.sn = Math.atan2(y, x);
        f.sv += Math.min(5.5, m / 130);
        if (m > 260 && f.wasHit !== f.hit && f.joy <= 0) f.ouch = 0.35;
        if (m > 330 && this.snd && this.thud < 0) {
          this.thud = 0.09;
          hitSound(f.l, Math.min(0.9, m / 900), 1.5 - f.r / 140);
        }
      }
      f.sv += (-f.sq * 560 - f.sv * 13) * dt;
      f.sq = Math.max(-0.16, Math.min(0.24, f.sq + f.sv * dt));
      f.zv += ((1 - f.z) * 420 - f.zv * 15) * dt;
      f.z += f.zv * dt;
      f.still = Math.hypot(f.vx, f.vy) < 22 ? f.still + dt : 0;
    }
    // 오래된 수박씨는 블루베리로 익는다(씨에 깔려 지기만 하는 일을 줄이고, 버티는 실력을 살린다)
    for (const f of this.fs)
      if (f.l === SEED && f.age > BALANCE.seedRipe) {
        f.l = 0;
        f.joy = 1;
        f.z = 0.6;
        f.zv = 5;
        this.burst(f.x, f.y, 10, '#7f93ff', 6, '#ffffff');
      }
    if (this.demo) return;
    const up = this.fs.some((f) => f.age > 1.2 && f.y - f.r < this.line && Math.abs(f.vy) < 120);
    this.over = up && !(this.guard > 0) ? this.over + dt : Math.max(0, this.over - dt * 2);
    if (this.sos) this.over = Math.min(this.over, SAVE.hold); // 구조를 기다리는 동안에는 끝나지 않는다(협동의 서로 돕기에서만 켜진다)
    if (this.over > 2 && this.rescue > 0) return this.useRescue();
    if (this.over > 2) {
      this.dead = true;
      this.snd && sfx('hit', { rate: 0.6 });
    }
  }
  /** 새로고침하거나 앱이 꺼져도 이어 할 수 있게 판 전체를 담는다 */
  save() {
    const o = { made: this.made, chain: this.chain, items: this.items };
    for (const k in this) if (typeof this[k] === 'number' || typeof this[k] === 'boolean') o[k] = Number.isFinite(this[k]) || typeof this[k] === 'boolean' ? this[k] : 0;
    delete o.frozen;
    delete o.alpha;
    // 주고받던 과일과 이미 처리한 행동 번호까지 담아야 돌아온 뒤에도 한 번만 처리된다
    o.trade = { in: this.incoming, out: [...this.out.values()], seen: [...this.seen.values()], owed: this.owed };
    o.fs = this.fs.map((f) => [f.l, f.x, f.y, f.a, f.vx, f.vy, f.r, f.age, f.puff || 0, f.body.angularVelocity, f.id, f.gift || 0].map((v) => +(+v || 0).toFixed(3)));
    return o;
  }
  /** save로 담은 판을 되살린다. 같은 씨앗값으로 새로 만든 판에 부른다 */
  load(o) {
    for (const f of this.fs) this.remove(f);
    this.fs = [];
    // 과일 순서가 상대와 어긋나지 않게 그때까지 꺼낸 만큼 넘긴다
    for (let i = this.picks; i < o.picks; i++) this.rand();
    for (let i = this.lucks; i < (o.lucks || 0); i++) this.luckOf(); // 아이템 운도 이어서
    for (const k in o) if (k !== 'fs' && k !== 'iced' && k !== 'snd' && k !== 'trade') this[k] = o[k];
    for (const [l, x, y, a, vx, vy, r, age, puff, w, id, gift] of o.fs) {
      const f = this.add(l, x, y, r / RADIUS[l]);
      Body.setAngle(f.body, a);
      Object.assign(f, { a, pa: a, age, puff });
      if (w) Body.setAngularVelocity(f.body, w);
      if (id != null) f.id = id; // 상대가 고른 과일 번호가 이어한 뒤에도 맞게
      if (gift) f.gift = gift;
      this.push(f, vx, vy);
    }
    if (o.id != null) this.id = o.id;
    if (o.trade) {
      this.incoming = o.trade.in || [];
      this.out = new Map((o.trade.out || []).map((q) => [q.id, q]));
      this.seen = new Map((o.trade.seen || []).map((q) => [q.id, q]));
      this.owed = o.trade.owed || [];
    }
    if (this.tilt) this.engine.gravity.x = this.tilt * 0.22;
    if (this.ice > 0) this.freeze(true);
  }
  /** 온라인 상대에게 보낼 판 모양: 과일 하나에 8글자 */
  pack() {
    const p = (v, n) =>
      Math.max(0, Math.min(36 ** n - 1, Math.round(v)))
        .toString(36)
        .padStart(n, '0');
    return this.fs
      .slice(0, 130)
      .map(
        (f) =>
          p(f.l, 1) +
          p(f.id, 2) +
          p(f.x, 2) +
          p(f.y + 100, 2) +
          p(((((f.a % TAU) + TAU) % TAU) / TAU) * 35, 1),
      )
      .join('');
  }
}
const unpackBoard = (s) => {
  const o = [];
  if (typeof s !== 'string' || s.length > 1100 || /[^0-9a-z]/.test(s)) return o;
  for (let i = 0; i + 8 <= s.length; i += 8) {
    const p = (a, n) => parseInt(s.substr(i + a, n), 36),
      l = p(0, 1);
    if (l <= RAIN)
      o.push({ l, id: p(1, 2), x: p(3, 2), y: p(5, 2) - 100, a: (p(7, 1) / 35) * TAU, r: RADIUS[l] });
  }
  return o;
};

/** x에 반지름 r 과일을 떨어뜨리면 어디에 닿는지(중심 y) */
const landingY = (b, x, r) => {
  let y = b.H - r;
  for (const f of b.fs) {
    const q = r + f.r,
      d = Math.abs(f.x - x);
    if (d < q) y = Math.min(y, f.y - Math.sqrt(q * q - d * d));
  }
  return y;
};

/* ---------- 컴퓨터 상대 ---------- */
/** 컴퓨터 두뇌의 가중치. tools/bench/tune.mjs가 혼자 하기 점수를 기준으로 찾은 값 */
const BRAIN = { merge: 365, level: 9, chain: 100, high: 250, cover: 19, near: 60, step: 9, odd: 6.5, side: 25, count: 0.8, next: 0.7 };
/** 판 모양이 얼마나 좋은지: 낮고, 큰 과일이 작은 과일을 덮지 않고, 비슷한 크기끼리 모여 있을수록 높다 */
function aiShape(b, list) {
  const w = BRAIN;
  let s = 0,
    top = b.H,
    boss = null;
  for (const f of list) {
    if (f.y - f.r < top) top = f.y - f.r;
    if (f.l <= 10 && (!boss || f.l > boss.l)) boss = f;
  }
  const fill = Math.max(0, (b.H - top) / (b.H - b.line));
  s -= w.high * fill * fill * fill * (fill > 0.93 ? 3 : 1) + w.count * list.length;
  const left = boss && boss.x < b.W / 2; // 가장 큰 과일이 있는 쪽으로 큰 것부터 줄 세운다
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.l > 10) continue;
    s += (w.side * (p.l - 3) * (left ? b.W / 2 - p.x : p.x - b.W / 2)) / b.W / 5;
    for (let j = i + 1; j < list.length; j++) {
      const q = list[j];
      if (q.l > 10) continue;
      const dx = q.x - p.x,
        dy = q.y - p.y,
        d = p.l - q.l;
      if (d) {
        const [big, small, up] = d > 0 ? [p, q, dy] : [q, p, -dy]; // up > 0: 큰 과일이 위에 있다
        if (up > 0 && Math.abs(dx) < big.r * 0.9 && up < big.r + small.r + 60) s -= w.cover * Math.abs(d);
      }
      const gap = Math.sqrt(dx * dx + dy * dy) - p.r - q.r;
      if (d === 0) s += w.near * Math.max(0, 1 - gap / 160);
      else if (gap < 8) s += Math.abs(d) === 1 ? w.step : -w.odd * (Math.abs(d) - 1);
    }
  }
  return s;
}
/** list 위에 l을 x로 떨어뜨렸을 때의 점수와 그 뒤의 판 모양. 연쇄로 합쳐지는 것까지 따라간다 */
function aiPlace(b, list, l, x) {
  const r = RADIUS[l],
    w = BRAIN;
  let y = b.H - r;
  for (const f of list) {
    const q = r + f.r,
      d = Math.abs(f.x - x);
    if (d < q) y = Math.min(y, f.y - Math.sqrt(q * q - d * d));
  }
  let s = y - r < b.line + 8 ? -900 : 0,
    left = list,
    L = l,
    X = x,
    Y = y,
    chain = 0;
  for (;;) {
    const m = L < 10 && left.find((f) => f.l === L && Math.hypot(f.x - X, f.y - Y) - (RADIUS[L] + f.r) < 2);
    if (!m) break;
    left = left.filter((f) => f !== m && !(f.l === SEED && Math.hypot(f.x - X, f.y - Y) < RADIUS[L + 1] + 25));
    X = (X + m.x) / 2;
    Y = (Y + m.y) / 2;
    L++;
    s += w.merge + L * w.level + chain * w.chain;
    chain++;
  }
  const R = RADIUS[L];
  left = [...left, { l: L, x: Math.max(R, Math.min(b.W - R, X)), y: Math.min(Y, b.H - R), r: R }];
  return { s, list: left, all: s + aiShape(b, left) };
}
/** 떨어뜨릴 x 위치를 고른다. noise가 클수록 실수가 많고, deep이면 다음 과일까지 내다본다 */
const aiChooseX = (b, noise, deep = false) => {
  const l = b.cur,
    r = RADIUS[l],
    N = 36,
    at = (i, q) => q + ((b.W - 2 * q) * i) / N;
  let best = -1e9,
    bx = b.W / 2;
  if (l === BOMB || l === RAIN) {
    for (let i = 0; i <= N; i++) {
      const x = at(i, r);
      let s = Math.random() * noise;
      if (l === BOMB) {
        // 폭탄은 과일이 가장 높이 쌓인 곳에
        let hi = 0;
        for (const f of b.fs) if (Math.abs(f.x - x) < f.r + 30) hi = Math.max(hi, b.H - f.y + f.r);
        s += hi;
      } else {
        // 무지개는 닿을 과일이 클수록 좋다
        const y = landingY(b, x, r);
        for (const f of b.fs) if (f.l < SEED && Math.hypot(f.x - x, f.y - y) < r + f.r + 6) s += 60 + f.l * 40;
      }
      if (s > best) (best = s), (bx = x);
    }
    return bx;
  }
  const plans = [];
  for (let i = 0; i <= N; i++) {
    const x = at(i, r),
      p = aiPlace(b, b.fs, l, x);
    plans.push({ x, s: p.s, all: p.all + Math.random() * noise, list: p.list });
  }
  plans.sort((p, q) => q.all - p.all);
  if (!deep || b.next >= SEED || b.blind > 0) return plans[0].x;
  for (const p of plans.slice(0, 10)) {
    let nx = -1e9;
    for (let i = 0; i <= 18; i++) nx = Math.max(nx, aiPlace(b, p.list, b.next, at(i * 2, RADIUS[b.next])).all);
    const s = p.s + nx * BRAIN.next + (p.all - p.s) * (1 - BRAIN.next);
    if (s > best) (best = s), (bx = p.x);
  }
  return bx;
};
/** 판이 얼마나 찼는지: 0 비어 있음, 1 선까지 참 */
const boardFill = (b) => {
  let top = b.H;
  for (const f of b.fs) if (f.age > 0.8) top = Math.min(top, f.y - f.r);
  return Math.max(0, (b.H - top) / (b.H - b.line));
};
/** 컴퓨터가 지금 필살기를 쓸지. 똑똑한 상대는 효과가 클 때까지 기다린다 */
function aiWantsSpecial(b, foe, smart) {
  if (b.sp < 100) return false;
  if (!smart) return Math.random() < 0.5;
  const fill = boardFill(b),
    seeds = b.fs.filter((f) => f.l === SEED).length + b.pend;
  switch (b.ch) {
    case 0: return seeds >= 5 || fill > 0.75;
    case 1: return boardFill(foe) > 0.45 || fill > 0.8;
    case 2: return b.pend >= 3 || foe.items.length > 0 || foe.fever > 0;
    case 4: return boardFill(foe) > 0.6;
    case 5: return fill > 0.8 || b.pend >= 6 || b.over > 0.2;
    case 6: return boardFill(foe) > 0.5;
    case 7: return new Set(b.fs.map((f) => f.l)).size + 2 <= b.fs.filter((f) => f.l < SEED).length;
    default: return true;
  }
}
/** 지금 쓰면 좋은 아이템의 칸 번호, 없으면 -1 */
function aiPickItem(b, foe, smart) {
  if (!b.items.length || b.cur >= SEED) return -1;
  if (!smart) return Math.random() < 0.4 ? 0 : -1;
  const fill = boardFill(b),
    foeFill = boardFill(foe);
  let best = -1,
    top = b.items.length === 3 ? -1 : 0.5; // 세 칸이 다 차면 아무거나라도 쓴다
  b.items.forEach((t, i) => {
    if (t >= 10) {
      // 팡팡 스킬: 마땅한 대상이 있을 때만
      if (!(b.coolOf[t] > 0) && !(foe.guardT > 0 && t <= 12) && aiTargets(b, foe, t) && 0.95 > top) (top = 0.95), (best = i);
      return;
    }
    const v = [fill > 0.6 ? 1 + fill : 0, fill > 0.35 ? 0.9 : 0.4, fill > 0.7 ? 0.7 : 0, foeFill > 0.4 ? 0.9 : 0.3, foeFill > 0.45 ? 1.2 : 0.3, 0.8, b.fs.length > 12 ? 1 : 0.2, b.fs.length > 6 ? 0.9 : 0.2, foeFill > 0.4 ? 1 : 0.4, b.pend ? 0.4 : 0.9][t];
    if (v > top) (top = v), (best = i);
  });
  return best;
}
/** 이름, 소개, 얼굴 과일, 두는 간격(초), 실수(클수록 많음), 똑똑함(1 필살기와 아이템 판단, 2 다음 과일까지 봄), 엉뚱하게 놓을 확률 */
const LEVELS = [
  ['느긋한 블루베리', '쉬움 · 여기저기 떨어뜨려요', 0, 1.45, 300, 0, 0.85],
  ['꾸준한 귤', '보통 · 적당히 공격해요', 4, 1.45, 100, 0, 0.35],
  ['매서운 수박', '어려움 · 정확하고 필살기도 잘 써요', 10, 1.45, 20, 1, 0.04],
  ['과일 도사', '전문가 · 다음 과일까지 내다봐요', 9, 1.6, 4, 2, 0],
];
/** 캐릭터마다 다른 버릇: gap 두는 속도, noise 실수 */
/** 컴퓨터가 이번에 놓을 x. 난이도에 따라 가끔 엉뚱한 곳에 놓는다 */
const aiAim = (b, v, mul = 1, add = 0) =>
  Math.random() < Math.min(0.7, v[6] * mul) ? RADIUS[b.cur] + Math.random() * (b.W - 2 * RADIUS[b.cur]) : aiChooseX(b, v[4] * mul + add, v[5] > 1);
const AI_STYLE = [
  { gap: 1.05, noise: 0.8 }, // 수박대장: 침착
  { gap: 0.88, noise: 1.3 }, // 귤폭탄: 급하고 거침없음
  { gap: 1.08, noise: 0.8 }, // 자두기사: 신중
  { gap: 1, noise: 1 }, // 복숭아요정
  { gap: 1, noise: 1 }, // 사과마법사
  { gap: 1.12, noise: 0.7 }, // 멜론경비: 느리고 꼼꼼
  { gap: 0.9, noise: 1.2 }, // 블루베리닌자: 재빠름
  { gap: 0.97, noise: 1 }, // 체리셰프
];
$('lvs').innerHTML = LEVELS.map(
  (v, i) =>
    `<button data-lv="${i}"><canvas data-f="${v[2]}"></canvas><span><b>${v[0]}</b><span class="sub">${v[1]}</span></span></button>`,
).join('');
