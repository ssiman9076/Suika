/**
 * 오늘의 명장면: 경기 중 판의 모습을 잠깐씩 담아 두고, 가장 좋은 순간 하나를 결과 화면에서 다시 보여 준다.
 * 담는 방법 셋을 견줘 '모습 담기'를 골랐다
 *  - 사건 기록(누른 자리와 씨앗만 남기고 물리를 다시 돌리기): 가장 작지만 프레임 간격과 소수점 계산이 기기마다 달라 같은 판이 나온다는 보장이 없다.
 *    온라인 상대의 판은 물리가 아예 없어서 돌릴 수도 없다
 *  - 화면 프레임(캔버스를 사진이나 영상으로): 보이는 그대로지만 한 장이 수십 KB이고, 경기 중에 줄이느라 화면이 밀린다. 크게 보면 흐리다
 *  - 모습 담기(과일마다 종류·번호·자리·각도·크기): 한 장이 1KB 안팎이고 담는 일이 배열에 숫자를 적는 것뿐이다. 그릴 때는 어떤 크기로도 또렷하다
 * 물리를 다시 돌리지 않는다. 담은 모습 사이를 번호로 이어 그리므로 실제로 있었던 일만 보인다.
 * 메모리 상한: 고리 기록은 한 판에 183KB(초당 12장 × 12초 × 과일 100개까지), 두 판이면 366KB로 정해 두고 더 늘지 않는다.
 * 고른 장면은 실제 과일만 옮겨 담고 많아야 둘이다. 보통 7~27KB, 과일이 60개씩인 두 판을 가장 길게(7.5초) 담으면 144KB.
 * 경기 중 부담: 한 장 담고 살피는 데 0.02~0.05ms, 1초에 열두 번. 담지 않는 프레임은 0.001ms(tests/e2e/replay.py의 cost가 잰다)
 * 찾기(spot, 점수)와 담기(Tape), 잇기(poseAt)는 화면을 모르므로 시험에서 그대로 돌린다(tests/replay.test.mjs)
 */
const REPLAY = (() => {
  const HZ = 12, // 1초에 담는 장 수
    SEC = 12, // 돌려 쓰는 길이(초)
    MAX = 100, // 한 판에서 담는 과일 수. 보통 20~60개
    CELL = 6, // 과일 하나: 종류, 번호, x, y, 각도, 반지름
    LONG = 7.5, // 장면 하나의 가장 긴 길이(초)
    PRE = 2.8, // 결정적 순간 앞뒤로 보여 주는 길이(초)
    POST = 1.5,
    // 판마다 같이 담는 값. 화면을 가리는 안개와 연막, 번쩍임은 일부러 뺐다
    KEYS = ['score', 'combo', 'ct', 'over', 'fever', 'pend', 'pt', 'cur', 'next', 'x', 'dx', 'cool', 'cd', 'ice', 'shield', 'guard', 'magnet', 'shake', 'melons', 'frozen', 'dead', 'won', 'lost'],
    FLAG = ['frozen', 'dead', 'won', 'lost'],
    HEAD = KEYS.length + 1,
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
    hypot = Math.hypot;

  /* ---------- 담기 ---------- */
  /** 돌려 쓰는 기록. 처음에 한 번 크기를 정하고 더 늘리지 않는다 */
  class Tape {
    constructor(sides = 1) {
      this.n = HZ * SEC;
      this.sides = sides;
      this.cell = new Int16Array(this.n * sides * MAX * CELL);
      this.head = new Float32Array(this.n * sides * HEAD);
      this.time = new Float64Array(this.n);
      this.end = 0;
    }
    get bytes() {
      return this.cell.byteLength + this.head.byteLength + this.time.byteLength;
    }
    /** 한 장을 담는다. rows[판] = { fs 과일들, b 값을 읽을 곳 } */
    put(t, rows) {
      const i = this.end++ % this.n,
        { cell, head } = this;
      this.time[i] = t;
      for (let s = 0; s < this.sides; s++) {
        const { fs, b } = rows[s],
          at = (i * this.sides + s) * MAX * CELL;
        let p = at,
          h = (i * this.sides + s) * HEAD + 1;
        for (const f of fs) {
          if (f.gone) continue;
          if (p >= at + MAX * CELL) break;
          cell[p++] = f.l;
          cell[p++] = f.id;
          cell[p++] = f.x * 32;
          cell[p++] = f.y * 32;
          cell[p++] = (f.a - TAU * Math.round(f.a / TAU)) * 1e4; // 여러 바퀴 돈 각도도 한 바퀴 안으로
          cell[p++] = f.r * 64;
        }
        head[h - 1] = (p - at) / CELL;
        for (const k of KEYS) head[h++] = +b[k] || 0;
      }
    }
    /** from~to초를 따로 떼어 낸다. 실제 과일만 옮겨 담는다. 너무 짧으면 null */
    take(from, to) {
      const pick = [];
      for (let k = Math.max(0, this.end - this.n); k < this.end; k++) {
        const t = this.time[k % this.n];
        if (t >= from - 1e-6 && t <= to + 1e-6) pick.push(k % this.n);
      }
      if (pick.length < 5) return null;
      const t0 = this.time[pick[0]],
        sides = [];
      for (let s = 0; s < this.sides; s++) {
        const at = new Uint32Array(pick.length + 1);
        pick.forEach((i, j) => (at[j + 1] = at[j] + this.head[(i * this.sides + s) * HEAD] * CELL));
        const cell = new Int16Array(at[pick.length]),
          head = new Float32Array(pick.length * HEAD);
        pick.forEach((i, j) => {
          const p = (i * this.sides + s) * MAX * CELL,
            h = (i * this.sides + s) * HEAD;
          cell.set(this.cell.subarray(p, p + at[j + 1] - at[j]), at[j]);
          head.set(this.head.subarray(h, h + HEAD), j * HEAD);
        });
        sides.push({ at, cell, head });
      }
      return { t0, t: Float32Array.from(pick, (i) => this.time[i] - t0), sides, bytes: sides.reduce((n, q) => n + q.at.byteLength + q.cell.byteLength + q.head.byteLength, pick.length * 4) };
    }
  }

  /* ---------- 명장면 찾기: 화면을 모르는 순수 함수 ---------- */
  const TURN = 80, // 이만큼 지다가 앞서면 역전(경기 중의 '역전!'과 같다)
    newSpotter = () => ({ p: null, low: 0, lowAt: 0, peak: 0, peakAt: 0, up: 0, run: 0, sp: -99, spGap: 0, log: [], burst: 0 });
  /**
   * 지금의 신호를 보고 명장면이 될 만한 일을 찾는다.
   * s = { t, pts 내 점수, foe 상대 점수(없으면 null), combo, over 선을 넘은 시간, dead, top 가장 큰 과일, melon 만든 멜론, big 만든 수박, counter 되돌린 씨앗, sp 쓴 필살기, five 하이파이브, left 남은 시간 }
   * 돌려주는 것: [{ k 종류, v 점수(0~100), t 결정적 순간, from 이야기가 시작된 때, n 글에 쓸 숫자 }]
   */
  function spot(S, s) {
    const p = S.p,
      out = [],
      late = s.left < 12 ? 8 : 0, // 마지막 몇 초에 해낸 일은 더 멋지다
      gap = s.foe == null ? 0 : s.pts - s.foe,
      add = (k, v, more) => out.push({ k, v: Math.min(100, Math.round(v + late)), t: s.t, from: s.t, ...more });
    S.p = { ...s };
    S.log.push([s.t, s.pts]);
    if (!p) {
      S.low = Math.min(0, gap);
      return out;
    }
    if (s.sp > p.sp) (S.sp = s.t), (S.spGap = gap);
    // 연쇄: 다섯 번 넘게 이어지면. 이어질수록 높아져 마지막 합체가 장면의 가운데가 된다
    if (s.combo > 0 && (s.combo < p.combo || !p.combo)) S.run = s.t;
    if (s.combo > p.combo && s.combo >= 5) add('chain', Math.min(90, 38 + (s.combo - 5) * 9), { n: s.combo, from: S.run });
    // 짧은 사이에 점수가 확 오름
    while (S.log[0][0] < s.t - 3) S.log.shift();
    const got = s.pts - S.log[0][1];
    if (got < 100) S.burst = 0;
    else if (got >= 150 && got > S.burst && s.pts > p.pts) (S.burst = got), add('burst', Math.min(74, 34 + (got - 150) / 5), { n: got, from: S.log[0][0] });
    // 선을 넘었다가 살아남음: 다시 내려와 안전해졌을 때, 가장 아슬아슬했던 때를 가리킨다
    if (s.over > 0 && !p.over) (S.peak = 0), (S.up = s.t);
    if (s.over > S.peak) (S.peak = s.over), (S.peakAt = s.t);
    if (!s.over && p.over > 0 && !s.dead && S.peak >= 0.9) {
      const q = clamp((S.peak - 0.9) / 1.05),
        magic = S.sp >= S.up - 0.2;
      add(magic ? 'spsave' : 'save', 46 + 40 * q + (magic ? 8 : 0), { n: Math.max(0, 2 - S.peak), t: S.peakAt, from: S.up });
    }
    if (!s.over) S.peak = 0;
    // 반격: 떨어지기 직전의 씨앗을 막거나, 배달받은 과일을 합쳐 되갚음
    if (s.counter > p.counter) add('counter', Math.min(84, 48 + 5 * (s.counter - p.counter)), { n: s.counter - p.counter });
    // 역전
    if (s.foe != null) {
      if (gap < S.low) (S.low = gap), (S.lowAt = s.t);
      const magic = s.t - S.sp < 6 && S.spGap <= -30;
      if (gap > 0 && (S.low <= -TURN || magic)) {
        add(magic ? 'sp' : 'turn', magic ? 54 + Math.min(32, -S.low / 8) : 46 + Math.min(42, (-S.low - TURN) / 5), { n: -S.low });
        S.low = 0;
        S.spGap = 0;
      }
    }
    // 큰 과일
    if (s.big > p.big) add('melon', s.big - p.big > 1 || s.top > 10 ? 90 : 84, { n: 10 });
    else if (s.melon > p.melon) add('melon', 64, { n: 9 });
    else if (s.top > p.top && s.top >= 6 && s.top < 9) add('top', [14, 22, 32][s.top - 6], { n: s.top });
    // 협동: 하이파이브 성공
    if (s.five > p.five) add('five', 66 + Math.min(12, s.five * 3), { n: s.five });
    // 협동: 친구를 구하거나 구해짐, 둘이 만든 특별한 과일(옛 시험에는 값이 없으므로 없으면 넘어간다)
    if (s.saves > p.saves) add('rescue', 82, { n: 0, from: s.t - 3 });
    else if (s.saved > p.saved) add('rescue', 80, { n: 1, from: s.t - 3 });
    if (s.fused > p.fused) add('fuse', 86, { n: s.fuse });
    return out;
  }
  /** 같은 값이면 나중 것 */
  const better = (a, b) => !a || b.v >= a.v;
  /** 경기가 끝난 순간의 값. w 0 이김, 1 짐, 2 비김, null 혼자. near 점수 차이, last 마지막 라운드까지 감, foeDown 상대 판이 넘쳐서 끝남 */
  const finalWorth = ({ w, near = 999, last = false, foeDown = false, coop = false }) =>
    w === 0 ? 42 + (coop ? 10 : 0) + (last ? 12 : 0) + (foeDown ? 6 : near <= 30 ? 20 : 0) : w === 2 ? 34 : 8;
  /** 장면의 처음과 끝. 이야기가 길면(긴 콤보, 오래 버팀) 앞을 늘린다 */
  const spanOf = (e) => {
    const to = e.t + POST;
    return [Math.max(to - LONG, Math.min(e.t - PRE, e.from - 0.8)), to];
  };

  /* ---------- 글 ---------- */
  const eul = (w) => w + (/[귤감멜론박]$/.test(w) ? '을' : '를'),
    SAY = {
      save: (e) => ['아슬아슬하게 살아남았어요', e.n < 0.15 ? '끝나기 바로 전이었어요' : `${e.n.toFixed(1)}초만 더 늦었으면 끝났어요`],
      spsave: () => ['필살기로 살아남았어요', '끝날 뻔한 판을 살려 냈어요'],
      chain: (e) => [`${e.n}번 연속으로 합쳤어요`, '쉬지 않고 이어졌어요'],
      burst: (e) => [`3초에 ${e.n}점을 얻었어요`, '점수가 쭉 올라간 순간이에요'],
      counter: (e) => ['반격에 성공했어요', `씨앗 ${e.n}개를 돌려보냈어요`],
      turn: (e) => [`${e.n}점 차이를 뒤집었어요`, '지다가 앞서기 시작했어요'],
      sp: (e) => ['필살기로 뒤집었어요', `${e.n}점을 지고 있었어요`],
      melon: (e) => [`${eul(FRUITS[e.n][0])} 만들었어요`, e.n > 9 ? '가장 큰 과일이에요' : '수박 바로 앞까지 왔어요'],
      five: () => ['둘이 하이파이브했어요', '손발이 딱 맞았어요'],
      rescue: (e) => (e.n ? ['친구가 나를 구해 줬어요', '밧줄이 딱 맞게 닿았어요'] : ['위험한 친구를 구했어요', '둘이 함께 당겼어요']),
      fuse: (e) => [`둘이 ${eul(FUSIONS[e.n]?.name || '특별한 과일')} 만들었어요`, '협동할 때만 태어나는 과일이에요'],
      top: (e) => [`${eul(FRUITS[e.n][0])} 만들었어요`, '이 판에서 가장 큰 과일이에요'],
      final: (e) => (e.coop ? (e.w ? ['마지막까지 함께했어요', '다음에는 꼭 해낼 거예요'] : ['미션을 해낸 순간이에요', '둘이 함께 해냈어요']) : e.w === 0 ? ['이 순간에 이겼어요', e.foeDown ? '상대 판이 선을 넘었어요' : e.near <= 30 ? `겨우 ${e.near}점 차이였어요` : '승부가 갈린 순간이에요'] : e.w === 2 ? ['끝까지 팽팽했어요', '비긴 순간이에요'] : ['마지막 순간이에요', '끝까지 잘했어요']),
    },
    titleOf = (e) => SAY[e.k](e);

  /* ---------- 잇기: 담은 모습 사이를 번호로 이어 준다 ---------- */
  /** 한 장을 읽는다 */
  function rowAt(side, i) {
    const rows = (side.rows ||= []);
    if (!rows[i]) {
      const o = (rows[i] = []),
        c = side.cell;
      for (let p = side.at[i]; p < side.at[i + 1]; p += CELL) o.push({ l: c[p], id: c[p + 1], x: c[p + 2] / 32, y: c[p + 3] / 32, a: c[p + 4] / 1e4, r: c[p + 5] / 64 });
    }
    return rows[i];
  }
  /** i장과 i+1장 사이에 있었던 일: 합쳐짐, 새로 떨어짐, 사라짐 */
  function stepAt(side, i) {
    const list = (side.steps ||= []);
    if (list[i]) return list[i];
    const a = rowAt(side, i),
      b = rowAt(side, i + 1),
      A = new Map(a.map((f) => [f.id, f])),
      B = new Map(b.map((f) => [f.id, f])),
      gone = a.filter((f) => B.get(f.id)?.l !== f.l),
      out = { A, B, gone: new Map(), born: new Map(), joins: [] };
    for (const f of b) {
      if (A.get(f.id)?.l === f.l) continue;
      const two = gone
        .filter((g) => !out.gone.has(g.id) && g.l === f.l - 1)
        .map((g) => [hypot(g.x - f.x, g.y - f.y), g])
        .filter(([d, g]) => d < (g.r + f.r) * 1.5 + 30)
        .sort((p, q) => p[0] - q[0])
        .slice(0, 2);
      if (two.length === 2) {
        for (const [, g] of two) out.gone.set(g.id, f);
        out.born.set(f.id, 'join');
        out.joins.push({ x: f.x, y: f.y, l: f.l, r: f.r });
      } else if (f.l < 6 && f.y - f.r < side.line + 60) out.born.set(f.id, 'drop');
      else {
        out.born.set(f.id, 'pop');
        if (f.l > 3 && f.l < SEED) out.joins.push({ x: f.x, y: f.y, l: f.l, r: f.r }); // 담는 사이에 생겨 바로 합쳐졌거나 상대 판을 드문드문 받은 것
      }
    }
    // 대전에서 만든 수박은 그 자리에서 터져 과일로 남지 않는다
    const big = gone.filter((g) => !out.gone.has(g.id) && g.l >= 9);
    if (big.length > 1 && big[0].l === big[1].l) {
      const [p, q] = big,
        m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      out.gone.set(p.id, m).set(q.id, m);
      out.joins.push({ ...m, l: p.l + 1, r: 105 });
    }
    return (list[i] = out);
  }
  /** 네 점을 지나는 매끄러운 선. 넘치거나 되돌아가지 않게 기울기를 누른다(부딪힌 과일이 벽을 뚫고 나가 보이지 않는다) */
  const slope = (d, e) => (d * e > 0 ? (2 * d * e) / (d + e) : 0),
    glide = (p, a, b, n, q) => {
      const m = slope(a - p, b - a),
        k = slope(b - a, n - b),
        u = q * q,
        v = u * q;
      return (2 * v - 3 * u + 1) * a + (v - 2 * u + q) * m + (3 * u - 2 * v) * b + (v - u) * k;
    },
    turnBy = (d) => Math.atan2(Math.sin(d), Math.cos(d));
  /** i장과 i+1장 사이 q(0~1)의 과일들. z는 크기 배율 */
  function poseAt(side, i, q, gap = 1 / HZ) {
    const n = side.at.length - 1,
      a = rowAt(side, i);
    if (i >= n - 1) return a.map((f) => ({ ...f, z: 1, vx: 0, vy: 0 }));
    const s = stepAt(side, i),
      P = i ? stepAt(side, i - 1).A : s.A,
      N = i + 2 < n ? stepAt(side, i + 1).B : s.B,
      out = [];
    for (const f of a) {
      const b = s.B.get(f.id);
      if (b?.l === f.l) {
        const p = P.get(f.id) || f,
          m = N.get(f.id) || b;
        out.push({ id: f.id, l: f.l, r: f.r + (b.r - f.r) * q, x: glide(p.x, f.x, b.x, m.x, q), y: glide(p.y, f.y, b.y, m.y, q), a: f.a + turnBy(b.a - f.a) * q, z: 1, vx: (b.x - f.x) / gap, vy: (b.y - f.y) / gap });
      } else {
        const to = s.gone.get(f.id),
          k = q / 0.55;
        if (k < 1) out.push({ ...f, x: to ? f.x + (to.x - f.x) * k * k : f.x, y: to ? f.y + (to.y - f.y) * k * k : f.y, z: to ? 1 - 0.2 * k : 1 - k, vx: 0, vy: 0 });
      }
    }
    for (const [id, how] of s.born) {
      const b = s.B.get(id);
      if (how === 'drop') {
        const y = Math.min(b.y, side.line - b.r - 8);
        out.push({ ...b, y: y + (b.y - y) * q * q, z: 1, vx: 0, vy: (b.y - y) / gap });
      } else if (q > 0.5) {
        const k = (q - 0.5) * 2;
        out.push({ ...b, z: 0.66 + 0.34 * k * (2 - k), vx: 0, vy: 0, fresh: 1 });
      }
    }
    return out;
  }
  /** 결정적 순간 앞뒤로 느려지는 빠르기. slow면 처음부터 끝까지 느리다 */
  const paceAt = (t, hit, slow = false) => {
    const d = t < hit ? hit - 0.4 - t : t - hit - 0.55;
    return slow ? 0.25 + 0.15 * clamp(d / 0.3) : 0.3 + 0.7 * clamp(d / 0.3);
  };

  /* ---------- 경기 중에 담기 ---------- */
  const R = { g: null, key: null, on: false, tape: null, clock: 0, bt: 0, at: 0, eyes: [], hits: [], best: null, wait: null, fin: null, shown: false, puts: 0 };
  const foeScore = (g, i) => (g.co || (g.mode === 'solo' && !g.dare) ? null : i ? g.me.score : g.op ? g.op.score : g.rs || 0),
    both = (g) => g.mode === 'local' || !!g.two; // 한 폰으로 둘이: 두 판 모두 내 편이다
  function begin(g) {
    closeView();
    if (R.wait) keep(); // 라운드가 끝나기 직전의 장면
    const key = g.mode === 'solo' || g.co ? g : series; // 3판 2선승은 경기 전체에서 하나만 고른다
    if (key !== R.key || R.shown) Object.assign(R, { key, best: null, shown: false });
    const sides = g.op || (g.mode === 'online' && !g.party) || (g.net === 'online' && !g.co?.turn) ? 2 : 1;
    Object.assign(R, { g, on: !g.party, clock: 0, bt: g.me.t, at: 0, wait: null, fin: null, eyes: [newSpotter(), newSpotter()], hits: [{ c: 0, s: 0 }, { c: 0, s: 0 }] });
    $('best').hidden = true;
    if (!R.on) return;
    if (R.tape?.sides !== sides) R.tape = new Tape(sides);
    R.tape.end = 0;
    // 반격과 필살기는 판이 알려 줄 때 센다. 원래 하던 일은 그대로 한다
    [g.me, g.op].forEach((b, i) => {
      if (!b) return;
      const c = b.onCounter,
        sp = b.onSpecial;
      b.onCounter = (n) => ((R.g === g ? (R.hits[i].c += n || 1) : 0), c?.(n));
      b.onSpecial = (q) => ((R.g === g ? R.hits[i].s++ : 0), sp?.(q));
    });
  }
  const rows = (g) => [{ fs: g.me.fs, b: g.me }, g.op ? { fs: g.op.fs, b: g.op } : { fs: g.remote, b: { score: g.rs, frozen: 1 } }];
  /** 매 프레임 한 번. 담을 때가 아니면 바로 돌아간다 */
  function see(g, dt) {
    if (R.g !== g) {
      if (!g.live && !g.done) return; // 셋을 세는 동안은 담을 것이 없다
      begin(g);
    }
    if (!R.on) return;
    // 멈춰 둔 판은 판의 시계도 멈춰 있어서 담기지 않는다. 끝난 판은 물리가 멈추므로 화면 시계를 쓴다
    R.clock += g.done ? dt : clamp(g.me.t - R.bt, 0, 0.25);
    R.bt = g.me.t;
    if (R.clock < R.at) return;
    R.at = Math.max(R.at + 1 / HZ, R.clock + 0.04);
    R.puts++;
    R.tape.put(R.clock, rows(g));
    if (!g.done)
      for (let i = 0; i < (both(g) && g.op ? 2 : 1); i++) {
        const b = i ? g.op : g.me,
          s = { t: R.clock, pts: b.score, foe: foeScore(g, i), combo: b.combo, over: b.over, dead: b.dead, top: b.topL, melon: b.made[9], big: b.melons, counter: R.hits[i].c, sp: R.hits[i].s, five: i ? 0 : g.co?.fives || 0, saves: i ? 0 : g.co?.saves || 0, saved: i ? 0 : g.co?.saved || 0, fused: i ? 0 : g.co?.fused?.length || 0, fuse: FUSIONS.findIndex((f) => f.id === g.co?.fused?.at(-1)), left: g.co ? g.co.time : g.limit - g.t };
        for (const e of spot(R.eyes[i], s)) if (better(R.wait || R.best?.e, e)) R.wait = Object.assign(e, { side: i, sec: g.t, n_: series.n });
      }
    else if (!R.fin) R.fin = { t: R.clock, from: R.clock, sec: g.t };
    if (R.wait && R.clock >= R.wait.t + POST) keep();
    if (R.fin && R.clock > R.fin.t + POST + 0.3) R.on = false; // 마지막 순간까지 다 담았다
  }
  /** 장면을 떼어 내며 판의 크기와 그때의 모습을 적어 둔다 */
  function cut(e) {
    const g = R.g,
      c = R.tape?.take(...spanOf(e));
    if (!c) return null;
    const two = g.op ? [g.me, g.op] : [g.me, { W: 360, H: 520, line: 86 }];
    c.sides.forEach((q, i) => Object.assign(q, { W: two[i].W, H: two[i].H, line: two[i].line, lab: !!two[i].isLab, env: two[i].env?.on ? { ...two[i].env } : null }));
    c.hit = clamp(e.t - c.t0, 0, c.t.at(-1));
    return Object.assign(c, { e });
  }
  function keep() {
    const c = cut(R.wait);
    if (c) R.best = c;
    R.wait = null;
  }
  /** 경기가 끝나 결과 화면이 떴다. w: 0 이김, 1 짐, 2 비김, 3 승부를 못 냄, 없으면 혼자 하기 */
  function show(w = null) {
    const g = R.g;
    if (!g || g !== game || R.shown || !R.tape) return;
    if (R.wait) keep();
    R.shown = true;
    R.on = false;
    const foe = foeScore(g, 0),
      near = foe == null ? 999 : Math.abs(g.me.score - foe),
      foeDown = !!g.op?.dead && w === 0,
      e = R.fin?.sec > 8 && { k: 'final', w, near, coop: !!g.co, foeDown, side: g.mode === 'local' && w === 1 ? 1 : foeDown ? 1 : 0, last: !g.co && series.n > 2, ...R.fin };
    if (e && g.mode === 'local' && w < 2) (e.w = 0), (e.foeDown = (w ? g.me : g.op).dead), (e.side = e.foeDown ? 1 - w : w);
    if (e) (e.v = finalWorth(e)), better(R.best?.e, e) && (R.best = cut(e) || R.best);
    R.fin = null;
    if (R.best) card(R.best, g);
  }

  /* ---------- 다시 그리기 ---------- */
  const calm = () => reducedMotion.matches || OPT.eco || perf.low;
  /** 담은 모습으로 움직이는 판 하나. 게임판과 같은 그리기(js/render.js)를 그대로 쓴다 */
  class Stage {
    constructor(scene, i) {
      const s = (this.s = scene.sides[i]);
      this.t = scene.t;
      this.b = Object.assign(new Board(s.W, s.H, 1), { line: s.line, isLab: s.lab, env: s.env && { ...s.env, at: 9, left: 9 }, alpha: 1, snd: false, keepMelon: true });
      this.pool = new Map();
      this.seek(0);
    }
    seek(i) {
      this.i = i;
      this.met = i - 1;
      this.b.fx = [];
    }
    /** 장면의 시각 t로 옮긴다. dt는 파편이 흐를 시간 */
    to(t, dt, loud) {
      const { s, b, pool, t: T } = this,
        last = T.length - 1;
      if (t < T[this.i]) this.seek(0);
      while (this.i < last && T[this.i + 1] <= t) this.i++;
      const i = this.i,
        gap = i < last ? T[i + 1] - T[i] : 1 / HZ,
        q = i < last ? clamp((t - T[i]) / gap) : 0,
        h = i * HEAD + 1,
        m = Math.min(last, i + 1) * HEAD + 1;
      KEYS.forEach((k, j) => (b[k] = s.head[h + j]));
      for (const k of FLAG) b[k] = !!b[k];
      for (const k of ['x', 'dx']) b[k] += (s.head[m + KEYS.indexOf(k)] - b[k]) * q;
      b.cool = Math.max(0, b.cool - q * gap);
      b.ct = Math.max(0, b.ct - q * gap);
      if (i < last && [...stepAt(s, i).born.values()].includes('drop')) b.cool = b.cd || 0.5; // 막 놓은 과일이 손에도 남아 보이지 않게
      b.t += dt;
      b.fs.length = 0;
      const now = new Set();
      for (const p of poseAt(s, i, q, gap)) {
        const k = p.id * 16 + p.l;
        let f = pool.get(k);
        if (!f) pool.set(k, (f = { id: p.id, l: p.l, sq: 0, sn: 0, joy: p.fresh ? 1 : 0, still: 0, age: p.fresh ? 0.5 : 2, ox: 0, oy: 0, vx: 0, vy: 0 }));
        const v = hypot(p.vx, p.vy);
        Object.assign(f, { gone: false, x: p.x, y: p.y, a: p.a, px: p.x, py: p.y, pa: p.a, r: p.r, z: p.z, vx: p.vx, vy: p.vy, hit: p.vy < 260, still: v < 8 ? f.still + dt : 0, age: f.age + dt, joy: f.joy - dt });
        now.add(k);
        b.fs.push(f);
      }
      for (const [k, f] of pool) if (!now.has(k)) (f.gone = true), pool.delete(k);
      for (const e of b.fx) {
        e.t += dt;
        if (e.p) (e.vy += 900 * dt), (e.x += e.vx * dt), (e.y += e.vy * dt);
      }
      b.fx = b.fx.filter((e) => e.t < (e.life || 1.1));
      for (const to = q >= 0.5 ? i : i - 1; this.met < to; ) for (const j of stepAt(s, ++this.met).joins) this.join(j, loud);
    }
    /** 합쳐진 자리의 과즙과 고리, 얻은 점수 */
    join({ x, y, l, r }, loud) {
      const b = this.b,
        was = FRUITS[l - 1],
        L = Math.min(l, 10);
      b.burst(x, y, r * 0.8, was[3], 7 + L, was[2], true);
      b.fx.push({ ring: 1, x, y, r, t: 0, life: 0.45, c: FRUITS[L][2] });
      if (l > 9) for (const [k, life] of [[0.45, 0.6], [0.75, 0.9]]) b.fx.push({ ring: 1, x, y, r: b.W * k, t: 0, life });
      if (l > 2) b.fx.push({ pt: 1, n: (l < 11 ? (l * (l + 1)) / 2 : 100) * (b.fever > 0 ? 2 : 1), L, x, y: y - r * 0.7, t: 0, life: 0.8 });
      if (loud) mergeSound(L, b.combo);
    }
  }
  /** 결정적 순간에 판 위로 뜨는 말 */
  const cheer = (e) => ({ save: '살았다!', spsave: '살았다!', counter: '반격!', turn: '역전!', sp: '역전!', five: '하이파이브!', final: e.w === 0 ? (e.coop ? '성공!' : '승리!') : '' })[e.k] || (e.k === 'melon' && e.n > 9 ? '수박 완성!' : '');
  /** 장면 하나를 캔버스에 흘려 보낸다 */
  class Reel {
    constructor(scene, cv, mini) {
      const k = scene.e.side;
      Object.assign(this, { scene, cv, mini, slow: false, loud: false, loops: 0, rest: 0, t: 0, main: new Stage(scene, k), sub: mini && scene.sides[1 - k] ? new Stage(scene, 1 - k) : null });
    }
    /** 처음부터 */
    again() {
      this.t = this.rest = 0;
      this.said = false;
      this.main.seek(0);
      this.sub?.seek(0);
    }
    step(dt) {
      const { scene } = this,
        end = scene.t.at(-1);
      let d = dt * paceAt(this.t, scene.hit, this.slow);
      if (this.t >= end) {
        d = dt * 0.5;
        if ((this.rest += dt) > 0.9) {
          this.loops++;
          this.loud = false; // 되풀이할 때는 소리를 내지 않는다
          this.again();
        }
      }
      this.move(Math.min(end, this.t + d), d);
      this.draw();
    }
    move(t, d) {
      this.t = t;
      this.main.to(t, d, this.loud);
      this.sub?.to(t, d);
      if (!this.said && t >= this.scene.hit) {
        this.said = true;
        const w = cheer(this.scene.e);
        if (w && !calm()) this.main.b.say(w);
      }
    }
    /** 결정적 순간에서 멈춘 그림. 그 앞을 짧게 흘려 파편과 표정까지 그때의 모습으로 만든다 */
    still() {
      const { hit } = this.scene,
        to = this.scene.e.k === 'final' ? Math.max(0, hit - 0.1) : Math.min(this.scene.t.at(-1), hit + 0.1),
        T = this.scene.t;
      this.again();
      const t = Math.max(0, to - 0.7);
      for (const s of [this.main, this.sub]) s?.seek(Math.max(0, T.findLastIndex((v) => v <= t)));
      this.said = true;
      for (let q = t; q < to; q += 1 / 30) this.move(q, 1 / 30);
      this.move(to, 1 / 60);
      this.main.b.frozen = true; // 조준선과 손에 든 과일은 뺀다
      this.draw();
    }
    draw() {
      drawBoard(this.cv, this.main.b);
      if (this.sub) drawMiniBoard(this.sub.b.fs, this.sub.b.W, this.sub.b.H, this.sub.b.line, this.mini);
    }
  }

  /* ---------- 결과 화면의 칸과 크게 보기 ---------- */
  let small = null, // 작은 칸
    big = null, // 크게 보기
    ticking = 0,
    last = 0,
    seen = true; // 작은 칸이 화면에 들어와 있는지
  const watch = typeof IntersectionObserver === 'function' ? new IntersectionObserver((l) => (seen = l.at(-1).isIntersecting)) : null;
  function turn(now) {
    ticking = 0;
    const dt = Math.min(0.07, Math.max(0, (now - last) / 1000));
    if (big && (!big.el.isConnected || $('end').hidden)) closeView();
    if ($('end').hidden) {
      $('best').hidden = true;
      small = null;
      return;
    }
    const q = big || small;
    // 작은 칸은 1초에 서른 번이면 넉넉하다
    if (q && (big || (seen && dt > 0.028))) {
      last = now;
      if (q.play) q.reel.step(dt);
      if (big) drawBar();
      if (big?.once && big.reel.loops) (big.play = false), big.reel.still(), drawView();
    }
    if (!big && !seen) last = now;
    ticking = requestAnimationFrame(turn);
  }
  const wake = () => {
    last = performance.now();
    ticking ||= requestAnimationFrame(turn);
  };
  /** 누구의 장면인지. 모르는 사람과 한 경기에는 상대의 이름을 넣지 않는다 */
  function whose(scene, g) {
    const hide = g.mode === 'online' && match.quick,
      n = [g.names[0], hide ? '상대' : g.names[1]],
      h = Math.max(0, scene.t.findLastIndex((t) => t <= scene.hit + 0.09)) * HEAD + 1,
      pts = scene.sides.map((q) => Math.round(q.head[h]));
    if (g.co?.turn || g.mode === 'solo') return { n: null, pts: pts.slice(0, 1) };
    return { n, pts: g.mode === 'solo' ? pts.slice(0, 1) : pts };
  }
  const clock = (e) => (series.n > 1 && e.n_ ? e.n_ + '라운드 ' : '') + formatTime(Math.max(0, Math.floor(e.sec)));
  /** 작은 칸을 채운다 */
  function card(scene, g) {
    const el = $('best'),
      cv = el.querySelector('canvas'),
      [a, b] = titleOf(scene.e),
      s = scene.sides[scene.e.side],
      d = Math.min(2, devicePixelRatio || 1);
    scene.who = whose(scene, g);
    scene.kick = '오늘의 명장면' + (both(g) && scene.who.n ? ' · ' + scene.who.n[scene.e.side] : '');
    scene.chs = g.mode === 'solo' ? [myChar] : series.chars.slice(0, 2);
    el.querySelector('small').textContent = scene.kick;
    el.querySelector('b').textContent = a;
    el.querySelector('em').textContent = b;
    el.setAttribute('aria-label', `${scene.kick}: ${a}. ${b}. 누르면 크게 봐요`);
    cv.style.aspectRatio = s.W + '/' + s.H;
    cv.width = Math.round(96 * d);
    cv.height = Math.round((96 * d * s.H) / s.W);
    el.hidden = false;
    small = { reel: new Reel(scene, cv), play: !calm(), scene };
    el.classList.toggle('still', !small.play);
    if (!small.play) small.reel.still();
    letters(scene);
    watch?.disconnect();
    watch?.observe(el);
    seen = true;
    el.onclick = openView;
    wake();
  }
  function openView() {
    if (big || !small) return;
    const { scene } = small,
      [a, b] = titleOf(scene.e),
      s = scene.sides[scene.e.side],
      el = document.createElement('div'),
      two = scene.sides[1] && scene.who.n,
      p = scene.who.pts;
    // notice: 뒤로 가기와 Escape가 첫 단추(닫기)를 누르게 한다(settings.js의 closeTop)
    el.className = 'notice rpv';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'rpT');
    el.innerHTML =
      '<div class="rph"><canvas hidden></canvas><div><small></small><b id="rpT"></b><em></em></div><button data-a="close" aria-label="닫기"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
      '<div class="rps"><canvas></canvas><button data-a="play" aria-label="재생" hidden><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></button></div>' +
      '<u aria-hidden="true"><s></s><i></i></u><p role="status"></p>' +
      '<div class="rpb"><button data-a="again">다시</button><button data-a="slow" aria-pressed="false">느리게</button></div>' +
      '<div class="rpb"><button data-a="save">이미지로 저장</button><button data-a="send">보내기</button></div>';
    el.querySelector('small').textContent = scene.kick;
    el.querySelector('b').textContent = a;
    el.querySelector('em').textContent = two ? `${scene.who.n[0]} ${p[0].toLocaleString()} : ${p[1].toLocaleString()} ${scene.who.n[1]}` : `${b} · ${p[0].toLocaleString()}점`;
    document.body.append(el);
    const [mini, cv] = el.querySelectorAll('canvas'),
      r = cv.parentNode.getBoundingClientRect(),
      k = Math.min(r.width / s.W, r.height / s.H);
    fitCanvas(cv, Math.floor(s.W * k), Math.floor(s.H * k));
    mini.hidden = !scene.sides[1];
    const quiet = calm();
    big = { el, reel: new Reel(scene, cv, mini.hidden ? null : mini), play: !quiet, once: quiet, scene };
    big.reel.loud = !quiet;
    el.querySelector('i').style.left = (scene.hit / scene.t.at(-1)) * 100 + '%';
    if (quiet) big.reel.still();
    el.onclick = (e) => DO[e.target.closest('[data-a]')?.dataset.a]?.();
    // 창 안에서만 단추를 옮겨 다닌다
    el.onkeydown = (e) => {
      if (e.key !== 'Tab') return;
      const bs = [...el.querySelectorAll('button:not([hidden])')],
        i = bs.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
      e.preventDefault();
      bs[(i + bs.length) % bs.length].focus();
    };
    drawView();
    el.querySelector('[data-a="again"]').focus({ preventScroll: true });
    wake();
  }
  function closeView() {
    if (!big) return;
    big.el.remove();
    big = null;
    if (!$('end').hidden && !$('best').hidden) $('best').focus({ preventScroll: true });
  }
  function drawView() {
    if (!big) return;
    big.el.querySelector('[data-a="play"]').hidden = big.play;
    big.el.querySelector('[data-a="slow"]').setAttribute('aria-pressed', big.reel.slow);
  }
  function drawBar() {
    big.el.querySelector('s').style.width = (big.reel.t / big.scene.t.at(-1)) * 100 + '%';
  }
  const tell = (t) => big && (big.el.querySelector('p').textContent = t);
  const replay = () => {
    big.reel.loops = 0;
    big.reel.loud = true;
    big.reel.again();
    big.play = true;
    drawView();
  };
  const DO = {
    close: () => closeView(),
    play: replay,
    again: replay,
    slow() {
      big.reel.slow = !big.reel.slow;
      if (!big.play) replay();
      drawView();
    },
    save: () => send(false),
    send: () => send(true),
  };

  /* ---------- 카드: 누를 때만 만든다 ---------- */
  const TONE = { save: ['#ff8f66', '#c9265a'], spsave: ['#ff8f66', '#a02f9a'], chain: ['#ffa62e', '#d9431e'], burst: ['#ffa62e', '#d9431e'], counter: ['#8f74f2', '#3f55d8'], turn: ['#37aee0', '#2b55cc'], sp: ['#b877ea', '#5a3fce'], melon: ['#5fc15a', '#137a4c'], five: ['#ff86a4', '#c43274'], top: ['#f7ab35', '#d2601c'], rescue: ['#ff8f66', '#d6453a'], fuse: ['#ff86a4', '#7a5cd6'], final: ['#f5a623', '#cf4a1d'] };
  /** 글을 칸에 맞춰 한 줄로 쓴다. 쓴 글자 크기를 돌려준다 */
  const line = (g, text, x, y, size, wide) => {
    g.font = gameFont(size);
    const k = Math.min(1, wide / g.measureText(text).width);
    if (k < 1) g.font = gameFont(Math.floor(size * k));
    g.fillText(text, x, y);
    return size * k;
  };
  /** 세로 카드(1080×1620): 제목, 그 순간의 판, 점수, 게임 이름 */
  function drawCard(scene) {
    const W = 1080,
      H = 1620,
      { e, who } = scene,
      s = scene.sides[e.side],
      [a, b] = titleOf(e),
      [c1, c2] = TONE[e.k] || TONE.final,
      c = document.createElement('canvas'),
      g = (Object.assign(c, { width: W, height: H }), c.getContext('2d')),
      k = Math.min(736 / s.W, 1064 / s.H),
      w = Math.round(s.W * k),
      h = Math.round(s.H * k),
      x = (W - w) / 2,
      y = 300 + (1064 - h) / 2,
      bg = g.createLinearGradient(0, 0, W * 0.4, H);
    bg.addColorStop(0, c1);
    bg.addColorStop(1, c2);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    // 판 뒤에서 퍼지는 옅은 햇살
    g.fillStyle = '#ffffff14';
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(W / 2, y + h * 0.42);
      g.arc(W / 2, y + h * 0.42, 1500, (i * TAU) / 14 - 0.11, (i * TAU) / 14 + 0.11);
      g.fill();
    }
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#ffffff30';
    g.beginPath();
    g.roundRect(W / 2 - 176, 40, 352, 66, 33);
    g.fill();
    g.fillStyle = '#fff';
    line(g, '오늘의 명장면', W / 2, 87, 40, 320);
    line(g, a, W / 2, 200, 84, 980);
    line(g, b, W / 2, 262, 40, 960);
    // 판
    const shot = document.createElement('canvas');
    Object.assign(shot, { width: w, height: h });
    const reel = new Reel(scene, shot);
    reel.still();
    g.save();
    g.shadowColor = '#00000050';
    g.shadowBlur = 44;
    g.shadowOffsetY = 18;
    g.fillStyle = '#fff';
    g.beginPath();
    g.roundRect(x - 14, y - 14, w + 28, h + 28, 58);
    g.fill();
    g.restore();
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, 46);
    g.clip();
    g.drawImage(shot, x, y);
    g.restore();
    // 점수와 과일 친구. 판을 가리지 않게 아래에 둔다
    const pal = (ch, m, X) => {
      const q = document.createElement('canvas');
      Object.defineProperty(q, 'clientWidth', { value: 90 });
      drawChar(q, ch, m);
      g.drawImage(q, X - 84, 1386, 168, 168);
    };
    g.fillStyle = '#fff';
    if (who.n && who.pts.length > 1) {
      [0, 1].forEach((i) => {
        pal(scene.chs[i], i === e.side ? (e.w === 1 ? 3 : 7) : 0, i ? 950 : 130);
        line(g, who.n[i], i ? 728 : 352, 1434, 38, 250);
        line(g, who.pts[i].toLocaleString(), i ? 728 : 352, 1516, 80, 250);
      });
      line(g, ':', W / 2, 1506, 66, 80);
    } else {
      const t = who.pts[0].toLocaleString() + '점';
      g.font = gameFont(100);
      const q = Math.min(700, g.measureText(t).width);
      if (scene.chs.length > 1) pal(scene.chs[0], e.w === 1 ? 3 : 7, W / 2 - q / 2 - 110), pal(scene.chs[1], e.w === 1 ? 3 : 7, W / 2 + q / 2 + 110), line(g, t, W / 2, 1508, 100, 700);
      else pal(scene.chs[0], 7, W / 2 - q / 2 - 20), line(g, t, W / 2 + 84, 1508, 100, 700);
    }
    line(g, '후르츠팡팡', W / 2, 1592, 52, 500);
    return c;
  }
  /** 그림에 쓸 글자를 미리 부른다. 글꼴이 글자 묶음마다 나뉘어 있어, 화면에서 처음 쓰는 글자는 캔버스에 다른 글꼴로 찍힌다 */
  const letters = ({ e, who }) => Promise.resolve(document.fonts?.load?.(gameFont(40), ['오늘의 명장면 후르츠팡팡 0123456789,.:점', ...titleOf(e), cheer(e), ...(who.n || [])].join(' '))).catch(() => {});
  /** 카드를 파일로. 한 번 만든 것은 다시 쓴다(보내기를 다시 눌렀을 때 바로 열리게) */
  const cardFile = (scene) =>
    (scene.file ||= Promise.race([letters(scene), new Promise((ok) => setTimeout(ok, 1200))])
      .then(() => new Promise((ok) => drawCard(scene).toBlob(ok, 'image/png')))
      .then((b) => (scene.made = new File([b], '후르츠팡팡 명장면.png', { type: 'image/png' })))
      .catch((e) => {
        scene.file = null;
        throw e;
      }));
  function down(f) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    tell('이미지로 저장했어요');
  }
  async function send(share) {
    const { scene } = big;
    try {
      if (!scene.made) tell('이미지를 만들고 있어요');
      const f = scene.made || (await cardFile(scene));
      if (!share || !navigator.canShare?.({ files: [f] })) return down(f);
      tell('');
      await navigator.share({ files: [f] });
    } catch (e) {
      if (e?.name === 'AbortError') return; // 보내려다 그만뒀다
      if (e?.name === 'NotAllowedError') return tell('한 번 더 눌러 주세요'); // 만드는 사이에 누른 표시가 지났다. 이제는 만들어 둔 것이 있어 바로 열린다
      if (scene.made) return down(scene.made);
      tell('이미지를 만들지 못했어요');
    }
  }

  return Object.freeze({
    see, show, Tape, newSpotter, spot, better, finalWorth, spanOf, titleOf, stepAt, poseAt, paceAt, drawCard, HZ, SEC, MAX, KEYS, TONE,
    /** 시험과 재기: 지금 쓰는 메모리와 고른 장면 */
    state: () => ({ ring: R.tape?.bytes || 0, scene: R.best?.bytes || 0, puts: R.puts, clock: R.clock, best: R.best, wait: R.wait, small, big }),
  });
})();
