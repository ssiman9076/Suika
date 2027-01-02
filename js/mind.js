/* ---------- 과일의 마음: 성격, 감정, 눈길, 손짓, 말랑한 흔들림 ---------- */
/*
 * 여기 있는 값은 그림에만 쓴다. 물리(f.x, f.vx, f.sq …)는 읽기만 하고 절대 고치지 않는다.
 * 그래서 과일이 아무리 살아 움직여도 경기 결과는 한 점도 달라지지 않는다(tests/mind.test.mjs가 확인한다).
 * 판마다 하나(BOARD_ART), 과일마다 하나(FRUIT_ART)씩 WeakMap에 두므로 과일이 사라지면 함께 사라진다.
 *
 * 흐름: 둘레를 살핀다(sense, greet) → 가장 급한 감정을 고른다(feel) → 눈길과 몸짓을 부드럽게 옮긴다(liveFruits) → js/render.js가 그린다
 */
const BOARD_ART = new WeakMap(),
  FRUIT_ART = new WeakMap();
/** 표정 번호. js/fruits.js의 drawFace가 이 번호대로 그린다 */
const MOOD = {
  CALM: 0, JOY: 1, SURPRISE: 2, WORRY: 3, SLEEP: 4, OUCH: 5, HOPE: 6, STAR: 7, SWEAT: 8, WINCE: 9, PRESSED: 10, TEARS: 11,
  SHOCK: 12, FLUSTER: 13, WIN: 14, BLUSH: 15, COOL: 16, STURDY: 17, SMILE: 18, FOCUS: 19, NERVOUS: 20, TIRED: 21, SPARKLE: 22, STUFFY: 23,
};
/**
 * 과일마다의 성격. soft 찌그러지는 정도, blink 깜박이는 간격(초), breath 숨 빠르기, hop 기뻐할 때 뛰는 높이, nap 졸기까지 걸리는 초(0이면 안 존다)
 * 나머지는 그 과일만의 버릇이다
 */
const NATURE = [
  { who: '겁쟁이', soft: 1.15, blink: 2.6, breath: 3, hop: 0.34, nap: 0, timid: 1 }, // 블루베리: 큰 과일이 다가오면 움츠러든다
  { who: '장난꾸러기', soft: 0.95, blink: 2.4, breath: 2.7, hop: 0.38, nap: 0, wink: 1, tease: 1 }, // 체리: 옆 친구에게 윙크한다
  { who: '부끄럼쟁이', soft: 1.1, blink: 3, breath: 2.3, hop: 0.24, nap: 14, shy: 1 }, // 딸기: 같은 딸기가 가까우면 볼이 빨개지고 눈을 피한다
  { who: '시크함', soft: 1, blink: 5.6, breath: 1.5, hop: 0.16, nap: 13, cool: 1 }, // 자두: 부딪혀도 아무렇지 않은 척한다
  { who: '활발함', soft: 1, blink: 2.2, breath: 3, hop: 0.4, nap: 0, lively: 1 }, // 귤: 합쳐질 것 같으면 신이 나서 들썩인다
  { who: '느긋함', soft: 0.7, blink: 4.8, breath: 1.4, hop: 0.1, nap: 4.5, sleepy: 1 }, // 감: 금세 졸고, 부딪히면 화들짝 깬다
  { who: '자신감', soft: 0.65, blink: 3.6, breath: 1.9, hop: 0.22, nap: 17, wink: 1, tough: 1 }, // 사과: 눌려도 씩 웃으며 버틴다
  { who: '다정함', soft: 1.5, blink: 3.4, breath: 1.8, hop: 0.2, nap: 15, kind: 1 }, // 복숭아: 옆에 있는 과일을 보며 웃는다
  { who: '똑똑이', soft: 0.85, blink: 3.8, breath: 1.7, hop: 0.14, nap: 16, glasses: 1 }, // 배: 부딪히면 안경이 삐뚤어졌다가 고쳐 쓴다
  { who: '온순함', soft: 1, blink: 4.4, breath: 1.3, hop: 0.12, nap: 10, gentle: 1 }, // 멜론: 작은 과일을 보며 미소 짓는다
  { who: '대장', soft: 0.9, blink: 3.2, breath: 1.5, hop: 0.2, nap: 0, boss: 1 }, // 수박: 태어나면 모두가 환호한다
];
const TOUGH = { soft: 0.4, blink: 9, breath: 0, hop: 0.1, nap: 0 }; // 씨앗, 폭탄, 무지개
const artOfBoard = (b) => {
  let S = BOARD_ART.get(b);
  if (!S) BOARD_ART.set(b, (S = { n: 0, at: performance.now() / 1000, dt: 0, pairs: [], bits: [], heavyAt: 0, pend: 0, fever: 0, feverAt: -9, comboAt: -9, combo: 0, chain: 0, counterAt: -9, melonAt: -9, deadAt: 0, born: null }));
  return S;
};
const artOfFruit = (f, now) => {
  let S = FRUIT_ART.get(f);
  if (!S) {
    // 번호에서 뽑은 값으로 과일마다 박자를 어긋나게 한다(난수를 쓰지 않아 게임 진행에 영향이 없다)
    const k = (f.id * 0.618034 + f.l * 0.37) % 1,
      born = f.joy > 0.5 && f.z < 0.9;
    FRUIT_ART.set(
      f,
      (S = {
        k, m: 0, rank: 0, until: 0, blinkAt: now + 0.6 + k * 3, blink: 0, sq: 0, sv: 0, n: -TAU / 4, w: 0, wv: 0, vx: f.vx, vy: f.vy, a: f.a, x: f.x, y: f.y, ang: f.a,
        load: 0, press: 0, mate: null, gap: 99, near: null, pal: null, ex: 0, ey: 0, lx: 0, ly: 0, shock: 0, surprise: 0, air: 0, hopAt: born ? now : -9, hopK: 1, pic: null,
        // 감정과 몸짓: 언제까지 이어지는지(초)나 세기(0~1)
        fresh: born, brace: 0, cower: 0, fear: 0, tense: 0, tenseTo: 0, pinch: null, pinchAt: -9, blush: 0, smile: 0, aimed: 0, look: 0, wake: 0, cheer: 0, cheerAt: 0, glance: null, glanceTo: 0, tilt: 0, tiltTo: 0, lean: 0, hand: 0, wave: 0, knock: 0,
      }),
    );
  }
  return S;
};

/* ---------- 둘레를 살피기 ---------- */
/** 위에서 누르는 무게를 위쪽 과일부터 아래로 넘겨 가며 어림한다. 1초에 서너 번만 부른다 */
function weighFruits(b, A) {
  const mass = (f) => (f.l === 6 ? 1.4 : 1) * f.r * f.r,
    under = new Map();
  for (const p of A.pairs) {
    if (p.gap > 3) continue;
    const [hi, lo] = p.p.y < p.q.y ? [p.p, p.q] : [p.q, p.p],
      ny = (lo.y - hi.y) / (hi.r + lo.r);
    if (ny > 0.25) {
      if (!under.has(hi)) under.set(hi, []);
      under.get(hi).push(lo, ny);
    }
  }
  const load = new Map();
  for (const f of [...b.fs].sort((p, q) => p.y - q.y)) {
    const own = load.get(f) || 0,
      U = under.get(f),
      S = FRUIT_ART.get(f);
    if (S) {
      S.load = own / mass(f);
      S.press = S.load > (S.press ? 2.4 : 3.2) && f.still > 0.3 ? 1 : 0; // 경계에서 표정이 깜박이지 않게 여유를 둔다
    }
    if (!U) continue;
    const onFloor = b.H - f.y - f.r < 3 ? 0.25 : 1; // 바닥에 닿은 과일은 대부분을 바닥이 받친다
    let sum = 0;
    for (let i = 1; i < U.length; i += 2) sum += U[i];
    for (let i = 0; i < U.length; i += 2) load.set(U[i], (load.get(U[i]) || 0) + ((own + mass(f)) * onFloor * U[i + 1]) / sum);
  }
}
/** 가까이 있는 과일 쌍을 모은다. 거리는 매번 새로 재고, 짝 목록만 세 번에 한 번 다시 만든다 */
function nearPairs(b, A) {
  const L = A.pairs,
    fs = b.fs;
  L.length = 0;
  for (let i = 0; i < fs.length; i++)
    for (let j = i + 1; j < fs.length; j++) {
      const p = fs[i],
        q = fs[j],
        same = p.l === q.l && p.l < SEED,
        // 목록은 세 번에 한 번만 새로 만드니, 빠르게 다가오는 짝은 닿기 전에 미리 넣어 둔다. 늦게 넣으면 부딪힌 세기를 놓친다
        rush = (Math.abs(p.vx - q.vx) + Math.abs(p.vy - q.vy)) * 0.07,
        R = p.r + q.r + (same ? 90 : 14) + Math.min(120, rush);
      if (Math.abs(p.x - q.x) < R && Math.abs(p.y - q.y) < R) L.push({ p, q, same, gap: 0 });
    }
}
/** 떨어지는 큰 과일, 낀 자리, 번지는 긴장, 다가오는 큰 과일. 세 번에 한 번만 살핀다 */
function sense(b, A, now) {
  const fs = b.fs;
  let hi = null;
  for (const f of fs) {
    const S = FRUIT_ART.get(f);
    S.fear = 0;
    S.pal = null;
    S.side = null;
    if (f.hit && f.age > 0.8 && f.l < SEED && f.vx * f.vx + f.vy * f.vy < 40000 && (!hi || f.y - f.r < hi.y - hi.r)) hi = f;
  }
  // 위에서 나만 한 과일이 떨어지면 닿기 직전에 눈을 질끈 감는다
  for (const d of fs) {
    if (d.hit || d.vy < 140 || d.r < 28) continue;
    for (const f of fs) {
      const gap = f.y - f.r - (d.y + d.r);
      if (f === d || f.r > d.r * 1.15 || gap < -8 || Math.abs(f.x - d.x) > d.r + f.r * 0.7) continue;
      const S = FRUIT_ART.get(f);
      if (gap < 24 + d.vy * 0.24) S.brace = now + 0.2;
      if (gap < 260 && d.r > f.r * 1.6) S.fear = 1;
    }
  }
  // 옆에 붙은 과일: 짝꿍을 기억하고, 큰 과일 둘 사이에 끼었는지 본다
  for (const o of A.pairs) {
    if (o.gap > 14) continue;
    const P = FRUIT_ART.get(o.p),
      Q = FRUIT_ART.get(o.q);
    if (!P || !Q) continue;
    for (const [s, S, t, T] of [[o.p, P, o.q, Q], [o.q, Q, o.p, P]]) {
      if (t.l < SEED && (!S.pal || o.gap < S.palGap)) (S.pal = t), (S.palGap = o.gap);
      if (t.r < s.r * 1.3) continue;
      if (t.r > s.r * 1.9 && Math.hypot(t.vx - s.vx, t.vy - s.vy) > 45) S.fear = 1;
      if (o.gap > 2.5) continue;
      const d = Math.hypot(T.x - S.x, T.y - S.y) || 1,
        nx = (T.x - S.x) / d,
        ny = (T.y - S.y) / d;
      if (!S.side) S.side = [nx, ny];
      else if (S.side[0] * nx + S.side[1] * ny < -0.35) (S.pinch = Math.atan2(ny, nx)), (S.pinchAt = now);
    }
  }
  // 긴장: 선에 가장 가까운 과일에서 둘레로 번지고, 선을 넘으면 판 전체로 퍼진다
  const danger = hi && !b.demo && !b.dead ? Math.max(0, Math.min(1, (b.line + 84 - (hi.y - hi.r)) / 84)) : 0,
    reach = 150 + 260 * Math.min(1, b.over / 1.2);
  for (const f of fs) FRUIT_ART.get(f).tenseTo = danger ? danger * Math.max(0, 1 - Math.hypot(f.x - hi.x, f.y - hi.y) / reach) : 0;
}
/** 합쳐져 태어난 과일을 이웃이 반긴다. 큰 과일일수록 멀리까지, 멜론이면 둘레가, 수박이면 판 전체가 환호한다 */
function greet(b, A, f, now) {
  const L = f.l,
    R = L === 10 ? 1e9 : L === 9 ? 240 : f.r + (L > 4 ? 90 : 40);
  A.born = f;
  for (const q of b.fs) {
    if (q === f || q.l >= SEED) continue;
    const d = Math.hypot(q.x - f.x, q.y - f.y);
    if (d > R + q.r) continue;
    const S = artOfFruit(q, now);
    S.glance = f;
    S.glanceTo = now + 0.8 + S.k * 0.4;
    if (L >= 9) (S.cheerAt = now + 0.1 + d / 800), (S.cheer = S.cheerAt + (L === 10 ? 1.6 : 0.8) + S.k * 0.3);
    else if (L > 4 || NATURE[q.l].kind) S.smile = now + 0.9;
  }
}
/** 연쇄가 이어지면 판의 과일들이 함께 들뜬다. 5연쇄부터 폴짝, 7연쇄부터 만세 */
function thrill(b, n, now) {
  for (const f of b.fs) {
    if (f.l >= SEED) continue;
    const S = artOfFruit(f, now);
    S.smile = now + 0.9;
    if (n >= 5 && now - S.hopAt > 0.5) (S.hopAt = now + S.k * 0.2), (S.hopK = 0.45);
    if (n >= 7) (S.cheerAt = now + S.k * 0.25), (S.cheer = S.cheerAt + 0.8);
  }
}

/* ---------- 감정 고르기 ---------- */
/** 표정 하나를 고른다: 위에 있을수록 급한 상태. [순위, 표정, 최소로 이어지는 시간] */
function feel(b, f, S, A, v, now) {
  const top = f.y - f.r,
    N = NATURE[f.l] || TOUGH;
  if (b.won) return [20, now - A.deadAt > S.k * 0.5 ? MOOD.WIN : MOOD.JOY, 9];
  if (b.dead || b.lost) {
    // 한꺼번에 울지 않고 하나씩 시무룩해지다가, 절반쯤은 눈물을 보인다
    const q = now - A.deadAt - S.k * 0.7;
    return q < 0 ? [20, MOOD.SHOCK, 0] : [20, q > 0.7 && S.k < 0.6 ? MOOD.TEARS : MOOD.WORRY, 0];
  }
  if (b.iced && f.l < SEED) return [19, S.k < 0.5 ? MOOD.WORRY : MOOD.WINCE, 0.4];
  if (S.cheer > now && now > S.cheerAt) return [18.5, MOOD.WIN, 0.4];
  if (f.joy > 0) return [18, f.l === 10 && f.joy > 0.6 ? MOOD.STAR : MOOD.JOY, 0.2];
  if (S.shock > now) return [17, N.cool ? MOOD.COOL : MOOD.SHOCK, N.cool ? 1 : 0.2];
  if (f.ouch > 0) return [16, N.cool ? MOOD.COOL : MOOD.OUCH, N.cool ? 0.8 : 0.25];
  if (!f.hit && f.age < 0) return [15, MOOD.FLUSTER, 0.1]; // 배달되어 날아드는 중
  if (S.brace > now) return [14.5, MOOD.WINCE, 0.2]; // 위에서 큰 과일이 떨어진다
  if (S.surprise > now) return [14, MOOD.SURPRISE, 0.3];
  if (b.over > 0.3 && top < b.line + 70) return [13, S.k < 0.5 ? MOOD.SWEAT : MOOD.WORRY, 0.4];
  if (!f.hit && f.vy > 150) return [12, S.air < 0.12 ? MOOD.SURPRISE : MOOD.WINCE, 0];
  if (v > 300) return [11, MOOD.SURPRISE, 0.2];
  if (S.look > now) return [10.5, MOOD.FOCUS, 0.3]; // 남의 판에 막 도착해 두리번거린다
  if (f.age > 1.2 && !b.demo && v < 200 && top < b.line + 34) return [10, MOOD.SWEAT, 0.5]; // 선에 가까운 과일은 땀을 흘린다
  if (S.cower > 0.35) return [9.5, MOOD.NERVOUS, 0.4];
  if (S.mate) return [8, S.mate.aim ? MOOD.HOPE : N.shy ? MOOD.BLUSH : S.gap < 12 ? MOOD.SPARKLE : MOOD.HOPE, 0.35];
  if (S.tense > 0.4) return [7.8, MOOD.NERVOUS, 0.5];
  if (S.blush > now) return [7.5, MOOD.BLUSH, 0.5];
  if (S.pinch !== null) return [7, MOOD.STUFFY, 0.6];
  if (S.press) return [6, N.tough ? MOOD.STURDY : MOOD.PRESSED, 0.8];
  if (S.smile > now) return [5, MOOD.SMILE, 0.5];
  if (S.aimed > now) return [4, MOOD.FOCUS, 0.25];
  if (S.wake > now) return [3, MOOD.TIRED, 0.5];
  if (N.nap && f.l < SEED && !b.demo && (N.sleepy || S.k < 0.45)) {
    const t = f.still - N.nap * (0.8 + S.k * 0.6);
    if (t > 0) return [2, t > 1.6 ? MOOD.SLEEP : MOOD.TIRED, t > 1.6 ? 1 : 0.4];
  }
  return [0, MOOD.CALM, 0];
}

/* ---------- 한 프레임 ---------- */
/** 한 프레임만큼 모든 과일의 그림 상태를 움직인다 */
function liveFruits(b, A) {
  const now = performance.now() / 1000,
    dt = Math.max(0.001, Math.min(0.05, now - A.at)),
    calm = reducedMotion.matches;
  A.at = now;
  A.dt = dt;
  A.n++;
  if ((b.dead || b.won || b.lost) && !A.deadAt) A.deadAt = now;
  if (!b.dead && !b.won && !b.lost) A.deadAt = 0;
  if (A.fs !== b.fs && b.frozen) {
    // 구경하는 판은 과일 객체가 매번 새로 온다. 번호로 이어 줘야 표정과 눈 깜박임이 끊기지 않는다
    const old = new Map(A.fs?.map((f) => [f.id, f]));
    for (const f of b.fs) {
      const p = old.get(f.id);
      if (p && p.l === f.l && !FRUIT_ART.has(f) && FRUIT_ART.has(p)) FRUIT_ART.set(f, FRUIT_ART.get(p));
    }
  }
  const look = A.n % 3 === 1 || A.fs !== b.fs || A.count !== b.fs.length;
  if (look) nearPairs(b, A);
  A.fs = b.fs;
  A.count = b.fs.length;
  for (const f of b.fs) {
    const S = artOfFruit(f, now),
      k = b.alpha ?? 1;
    S.mate = null;
    S.gap = 99;
    // 물리는 60분의 1초 단위로 움직이지만 화면은 더 자주 그릴 수 있어서, 두 단계 사이를 이어 그린다
    S.x = f.px + (f.x - f.px) * k;
    S.y = f.py + (f.y - f.py) * k;
    S.ang = f.pa + (f.a - f.pa) * k;
  }
  for (const f of b.fs) {
    const S = FRUIT_ART.get(f);
    if (S.fresh) (S.fresh = false), greet(b, A, f, now);
  }
  if (b.combo !== A.chain) {
    if (b.combo > A.chain && b.combo >= 3) thrill(b, b.combo, now);
    A.chain = b.combo;
  }
  const aiming = !b.demo && !b.dead && !b.frozen && b.cool <= 0,
    // 조준한 자리에 떨어지면 닿을 곳. 과일들이 바라보고, 같은 과일이 있으면 기대한다
    ly = aiming ? landingY(b, b.dx, RADIUS[b.cur]) : b.line - 30;
  b.match = false;
  const touch = new Set(),
    was = A.touch;
  A.touch = touch;
  for (const o of A.pairs) {
    const { p, q } = o,
      P = FRUIT_ART.get(p),
      Q = FRUIT_ART.get(q);
    if (!P || !Q || p.gone || q.gone) {
      o.gap = 1e9;
      continue;
    }
    o.gap = Math.hypot(Q.x - P.x, Q.y - P.y) - p.r - q.r;
    if (Math.hypot(q.x - p.x, q.y - p.y) - p.r - q.r < 3) {
      // 막 닿았으면 부딪힌 세기를 둘 다 느낀다. 바닥에 앉은 과일은 속도가 안 바뀌어서 제 속도만 봐서는 모른다.
      // 그림 자리(두 단계 사이를 이은 것)는 물리보다 조금 늦어서, 물리 자리로 재야 부딪히기 직전 속도를 잡는다
      const key = p.id * 1296 + q.id;
      touch.add(key);
      if (was && !was.has(key)) {
        const k = Math.hypot(P.vx - Q.vx, P.vy - Q.vy);
        P.knock = Math.max(P.knock, k * Math.min(1, q.r / p.r));
        Q.knock = Math.max(Q.knock, k * Math.min(1, p.r / q.r));
      }
    }
    if (!o.same) continue;
    if (o.gap < 26) (P.mate = Q), (Q.mate = P), (P.gap = Q.gap = o.gap);
    else if (o.gap < 90) (P.near = Q), (Q.near = P);
  }
  if (aiming && b.cur < SEED)
    for (const f of b.fs) {
      const d = Math.hypot(f.x - b.dx, f.y - ly) - f.r - RADIUS[b.cur];
      if (d >= 6) continue;
      const S = FRUIT_ART.get(f);
      if (f.l === b.cur) {
        S.mate ||= { x: b.dx, y: b.line - 30, aim: 1 };
        b.match = true;
      } else {
        if (RADIUS[b.cur] > f.r * 0.5) S.aimed = now + 0.3; // 내 위에 떨어질 것 같으면 올려다본다. 한참 작은 과일은 신경 쓰지 않는다
        if (RADIUS[b.cur] > f.r * 1.9) S.scare = now + 0.3;
      }
    }
  if (now - A.heavyAt > 0.3) (A.heavyAt = now), weighFruits(b, A);
  if (look) sense(b, A, now);
  for (const f of b.fs) {
    const S = FRUIT_ART.get(f),
      N = NATURE[f.l] || TOUGH,
      v = Math.hypot(f.vx, f.vy);
    // 속도가 확 바뀌었으면 부딪힌 것: 세기에 따라 다르게 반응한다. 무거울수록 천천히, 깊게 눌렸다 돌아온다
    const jx = f.vx - S.vx,
      jy = f.vy - S.vy - GRAVITY * dt * (f.hit ? 0 : 1),
      hit = Math.hypot(jx, jy),
      knock = S.knock;
    S.knock = 0;
    if (knock > 120 && hit <= 120 && !b.iced && f.age > 0.3) {
      // 가만히 있다가 얻어맞았다: 졸던 과일은 깨고, 안경은 삐뚤어지고, 세면 놀란다
      if (S.m === MOOD.SLEEP || S.m === MOOD.TIRED) (S.shock = now + 0.45), (S.wake = now + 2.4);
      else if (knock > 480 && !b.demo) S.shock = now + 0.25 + S.k * 0.2;
      if (N.glasses && knock > 170) (S.tiltTo = (S.k > 0.5 ? 1 : -1) * Math.min(1, knock / 480)), (S.fixAt = now + 0.7 + S.k * 0.5);
      S.sv += Math.min(1, knock / 850) * 3.2 * N.soft;
      S.n = -TAU / 4;
    }
    if (hit > 120 && f.hit && !b.iced) {
      const q = Math.min(1, hit / 850);
      S.n = Math.atan2(jy, jx);
      S.sv += q * 5.4 * N.soft * (0.85 + Math.min(0.5, f.r / 240));
      if (S.m === MOOD.SLEEP || S.m === MOOD.TIRED) (S.shock = now + 0.45), (S.wake = now + 2.4); // 졸다가 화들짝 깬다
      else if (hit > 520 && f.age > 0 && !b.demo) S.shock = now + 0.3 + S.k * 0.2;
      else if (hit < 260 && !S.blink) (S.blink = 1), (S.blinkEnd = now + 0.13); // 살짝 닿으면 눈만 깜박
      if (N.glasses && hit > 170) (S.tiltTo = (jx >= 0 ? 1 : -1) * Math.min(1, hit / 480)), (S.fixAt = now + 0.7 + S.k * 0.5); // 안경이 삐뚤어진다
      if (hit > 340 && !calm && OPT.fx && !perf.low) puffDust(b, A, f, S, q);
    }
    S.air = f.hit ? 0 : S.air + dt;
    if (!f.hit && f.age < 0) S.sent = 1;
    else if (S.sent && f.hit) (S.sent = 0), (S.surprise = now + 0.5), (S.look = now + 2.6); // 남의 판에 막 도착했다
    const om = 24 / Math.sqrt(0.55 + f.r / 90);
    S.sv += (-S.sq * om * om - S.sv * om * 0.52) * dt;
    S.sq = Math.max(-0.14, Math.min(0.24, S.sq + S.sv * dt));
    // 잎은 과일이 도는 것과 가속보다 늦게 따라온다
    if (f.l < SEED) {
      S.wv += (-S.w * 210 - S.wv * 9) * dt - (f.a - S.a) * 5.5 - (jx * Math.cos(f.a) + jy * Math.sin(f.a)) * 0.004;
      S.w = Math.max(-0.55, Math.min(0.55, S.w + S.wv * dt));
      if (Math.abs(S.w) < 0.012 && Math.abs(S.wv) < 0.12) S.w = S.wv = 0;
    }
    S.vx = f.vx;
    S.vy = f.vy;
    S.a = f.a;
    // 몸짓: 움츠림, 긴장, 기울임, 안경, 손
    const to = (k, goal, speed) => {
      S[k] += (goal - S[k]) * Math.min(1, dt * speed);
      if (Math.abs(S[k]) < 0.01 && !goal) S[k] = 0;
    };
    to('cower', N.timid && (S.fear || S.scare > now) && !b.dead && !b.won ? 1 : 0, 9);
    to('tense', S.tenseTo, 6);
    to('lean', S.blink === 2 && N.tease ? (S.ex < S.x ? -0.16 : 0.16) : 0, 14);
    if (N.glasses) {
      if (S.fixAt && now > S.fixAt) S.tiltTo = S.fixAt = 0;
      to('tilt', S.tiltTo, S.tiltTo ? 30 : 7);
    }
    if (now - S.pinchAt > 0.4) S.pinch = null;
    const fly = S.sent && !f.hit,
      up = f.l < SEED && (b.won || fly || (S.cheer > now && now > S.cheerAt) || (S.look > now && S.surprise < now));
    if (up) S.wave = fly ? 2 : S.look > now ? 1 : 0;
    to('hand', up ? 1 : 0, up ? 16 : 9);
    // 여기부터는 가만히 있는 과일이면 세 번에 한 번만, 과일마다 다른 순간에 계산한다
    const idle = f.still > 0.3 && f.joy <= 0;
    if (idle && (A.n + f.id) % 3) continue;
    // 표정: 더 급한 상태는 바로, 덜 급한 상태는 지금 표정이 끝난 뒤에 과일마다 조금씩 어긋나게 바뀐다
    const [rank, m, hold] = feel(b, f, S, A, v, now);
    if (m === S.m) S.rank = rank;
    else if (rank >= S.rank || now > S.until + S.k * 0.25) (S.m = m), (S.rank = rank), (S.until = now + hold);
    // 눈 깜박임: 과일마다 다른 간격, 가끔 두 번 연달아
    if (S.blink && now > S.blinkEnd) S.blink = 0;
    if (now > S.blinkAt) {
      const r = (S.k * 7.31 + A.n * 0.618) % 1,
        wink = N.wink && r > (N.tease && S.pal ? 0.35 : 0.6);
      S.blink = wink ? 2 : 1;
      S.blinkEnd = now + (wink ? 0.55 : 0.13);
      S.blinkAt = now + (r < 0.18 ? 0.3 : N.blink * (0.6 + r * 0.9));
      if (wink && N.tease && S.pal && S.m === MOOD.CALM) {
        // 체리가 옆 친구에게 윙크하면 그 친구가 쳐다본다. 딸기는 얼굴이 빨개진다
        const T = FRUIT_ART.get(S.pal);
        S.glance = S.pal;
        S.glanceTo = now + 0.6;
        if (T) (T.glance = f), (T.glanceTo = now + 1), (T[NATURE[S.pal.l]?.shy ? 'blush' : 'smile'] = now + 1.1);
      }
    }
    // 눈길: 급한 것부터. 정해 둔 것이 없으면 1초에 네 번쯤, 과일마다 다른 순간에 볼 곳을 정한다
    if (S.look > now) (S.ex = S.x + Math.sin((S.look - now) * 4.6) * 160), (S.ey = S.y - 10); // 두리번두리번
    else if (S.mate) (S.ex = S.mate.x), (S.ey = S.mate.y);
    else if (S.glanceTo > now && S.glance && !S.glance.gone) (S.ex = S.glance.x), (S.ey = S.glance.y);
    else if (now > (S.lookAt || 0)) {
      S.lookAt = now + 0.2 + S.k * 0.12;
      const q = (now * 0.11 + S.k * 3) % 1,
        // 복숭아는 옆 과일을, 멜론은 작은 과일을 바라보며 웃는다
        fond = S.pal && (N.kind || (N.gentle && S.pal.r < f.r * 0.62)) && q < 0.55;
      if (fond) (S.ex = S.pal.x), (S.ey = S.pal.y), (S.smile = now + 0.5);
      else if (S.near && q < 0.6) (S.ex = S.near.x), (S.ey = S.near.y);
      else if (q < 0.22) (S.ex = f.x + (S.k - 0.5) * 300), (S.ey = f.y - 60); // 딴청
      else (S.ex = b.dx), (S.ey = S.k < 0.7 ? ly : b.line - 30);
      S.near = null;
    }
    const d = Math.hypot(S.ex - S.x, S.ey - S.y) || 1,
      ca = Math.cos(f.a),
      sa = Math.sin(f.a),
      gx = ((S.ex - S.x) / d) * 5 * (N.shy && !S.mate && Math.abs(S.ex - S.x) < 40 ? -1 : 1),
      gy = ((S.ey - S.y) / d) * 5,
      e = Math.min(1, dt * (idle ? 33 : 11));
    S.lx += (gx * ca + gy * sa - S.lx) * e;
    S.ly += (gy * ca - gx * sa - S.ly) * e;
  }
}
/** 세게 떨어진 자리에서 퍼지는 먼지. 판의 fx가 아니라 그림 상태에 담는다 */
function puffDust(b, A, f, S, q) {
  if (A.bits.length > 40) return;
  const floor = b.H - f.y - f.r < 4,
    y = floor ? b.H - 3 : f.y - Math.sin(S.n) * f.r,
    x = floor ? f.x : f.x - Math.cos(S.n) * f.r;
  for (let i = 0; i < (f.r > 40 ? 5 : 3); i++) {
    const s = i % 2 ? 1 : -1;
    A.bits.push({ x: x + s * f.r * 0.35, y, vx: s * (30 + i * 16) * (0.6 + q), vy: -12 - i * 6, r: (2.5 + f.r * 0.07) * (0.7 + q * 0.5), t: 0, life: 0.4 + i * 0.03, c: f.l === SEED ? '#cbb49c' : '#fffaf0' });
  }
}

/* ---------- 손 ---------- */
/** 작은 손 두 개. wave 0 만세, 1 한 손 흔들기(남의 판에 막 도착), 2 버둥버둥(날아가는 중) */
function drawHands(g, l, x, y, r, a, up, wave, t, k) {
  const c = ART[l].c,
    w = Math.max(2.6, r * 0.2),
    beat = Math.sin(t * 11 + k * 9),
    z = easeBack(Math.min(1, up));
  for (const s of [-1, 1]) {
    // 어깨에서 손까지의 각도(위가 -90°)
    const lift = wave === 2 ? -0.35 - 0.75 * Math.sin(t * 17 + s + k * 9) : wave === 1 ? (s > 0 ? -1 + 0.32 * beat : 0.15) : -0.78 - 0.14 * beat * s,
      px = Math.cos(lift) * r * 1.04 * s,
      py = Math.sin(lift) * r * 1.04;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.translate(px, py);
    g.rotate(s * (lift + TAU / 4) * 0.8);
    g.scale(z, z);
    g.beginPath();
    g.ellipse(0, -w * 0.25, w, w * 1.12, 0, 0, TAU);
    g.lineWidth = Math.max(1.6, r * 0.05);
    g.strokeStyle = c[3];
    g.stroke();
    g.fillStyle = c[1];
    g.fill();
    g.beginPath();
    g.ellipse(-w * 0.3, -w * 0.6, w * 0.34, w * 0.26, -0.5, 0, TAU);
    g.fillStyle = '#ffffffb0';
    g.fill();
    g.restore();
  }
}
