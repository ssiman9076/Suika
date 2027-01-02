/**
 * 그리기: 배경, 과일, 효과, 안개와 얼음, 미니 판
 */
/* ---------- 그리기 ---------- */
let COLORS = {};
const readColors = () => {
  const s = getComputedStyle(document.documentElement);
  for (const k of ['bg', 'ink', 'sub', 'line', 'blue', 'red', 'box', 'floor', 'soft'])
    COLORS[k] = s.getPropertyValue('--' + k).trim();
};
readColors();
new MutationObserver(readColors).observe(document.documentElement, {
  attributes: true,
});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => (readColors(), backdropCache.clear(), drawScene()));
const gameFont = (n) => `400 ${n}px Jua,Pretendard,"Apple SD Gothic Neo",sans-serif`;
const backdropCache = new Map();
/** 계절에 맞춰 눈, 꽃잎, 낙엽, 하트, 반딧불이 과일 뒤에서 천천히 움직인다. 미리 그린 작은 조각만 찍는다 */
const fallPics = new Map();
function drawWeather(g, b) {
  if (!OPT.fx || perf.low || reducedMotion.matches) return;
  const P = sceneOf(themeNow()),
    kind = isDark() || P.night ? DARK_FALL[P.fall] || P.fall : P.fall,
    glow = kind === 'firefly' || kind === 'pollen',
    n = glow ? 9 : 12;
  if (!fallPics.has(kind)) fallPics.set(kind, [0, 1, 2].map((i) => fallPiece(kind, 1.5, i)));
  const pics = fallPics.get(kind);
  for (let i = 0; i < n; i++) {
    const d = (i * 0.618) % 1,
      s = glow ? (kind === 'firefly' ? 20 : 11) * (0.7 + d * 0.5) : 8 + d * 8;
    let x = ((i * 97) % b.W) + Math.sin(b.t * (0.3 + d * 0.4) + i) * 18,
      y;
    if (glow) {
      y = b.line + 20 + ((i * 131) % (b.H * 0.6)) + Math.cos(b.t * 0.4 + i * 2) * 16;
      g.globalAlpha = 0.8 * Math.max(0, Math.sin(b.t * (0.8 + d) + i * 1.9));
      if (g.globalAlpha < 0.02) continue;
      g.drawImage(pics[0].c, x - s / 2, y - s / 2, s, s);
      continue;
    }
    y = ((i * 61 + b.t * (14 + d * 22)) % (b.H + 24)) - 12;
    const a = kind === 'heart' ? Math.sin(b.t + i) * 0.3 : b.t * (0.4 + d) + i;
    g.globalAlpha = 0.55 + d * 0.3;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.drawImage(pics[i % 3].c, -s / 2, -s / 2, s, s);
    g.restore();
  }
  g.globalAlpha = 1;
}
/**
 * 판 안 배경 한 장(저장해 두고 쓴다). sun: 첫 화면처럼 바깥 풍경이 없을 때만 해와 달을 그린다
 * kind: 'lab'이면 과일 연구소, 없으면 고른 계절
 */
function backdrop(W, H, sun, kind) {
  const dark = isDark(),
    th = kind === 'lab' ? 'lab' : themeNow(),
    k = W + 'x' + H + dark + th + !!sun + (sun ? '' : dayPart());
  if (backdropCache.has(k)) return backdropCache.get(k);
  if (backdropCache.size > 5) backdropCache.clear();
  const c = document.createElement('canvas'),
    d = Math.min(2, Math.max(1, devicePixelRatio || 1));
  c.width = W * d;
  c.height = H * d;
  const g = c.getContext('2d');
  g.scale(d, d);
  g.lineCap = g.lineJoin = 'round';
  g.imageSmoothingQuality = 'high';
  if (th === 'lab') paintLab(g, W, H, dark);
  else paintBoardLand(g, W, H, th, dark, sun);
  backdropCache.set(k, c);
  return c;
}
/** 판 안에서 흘러가는 구름 두 점 */
let cloudPic = null;
function drawClouds(g, b) {
  cloudPic ||= piece(150, 78, 1.5, (g) => landKit(g, 150, 78, SCENE.orchard).cloud(-4, 12, 1));
  const still = perf.low || reducedMotion.matches || !OPT.fx,
    t = still ? 0 : b.t;
  g.globalAlpha = isDark() || sceneOf(themeNow()).night ? 0.1 : 0.72;
  for (const [x, y, z, v] of [[0.2, 0.33, 0.62, 3], [0.75, 0.46, 0.46, 1.8]]) {
    const w = 150 * z;
    g.drawImage(cloudPic.c, ((x * b.W + t * v) % (b.W + w * 2)) - w, y * b.H - 39 * z, w, 78 * z);
  }
  g.globalAlpha = 1;
}
/* ---------- 과일의 생명: 표정, 눈길, 말랑한 흔들림 ---------- */
/*
 * 여기 있는 값은 그림에만 쓴다. 물리(f.x, f.vx, f.sq …)는 읽기만 하고 절대 고치지 않는다.
 * 판마다 하나(BOARD_ART), 과일마다 하나(FRUIT_ART)씩 WeakMap에 두므로 과일이 사라지면 함께 사라진다.
 */
const BOARD_ART = new WeakMap(),
  FRUIT_ART = new WeakMap();
/** 과일마다의 몸짓. soft 찌그러지는 정도, blink 깜박이는 간격(초), breath 숨 빠르기, hop 기뻐할 때 뛰는 높이, wink 윙크 */
const NATURE = [
  { soft: 1.15, blink: 2.6, breath: 3, hop: 0.34 }, // 블루베리: 작고 빠르다
  { soft: 0.95, blink: 2.4, breath: 2.7, hop: 0.38, wink: 1 }, // 체리: 장난스레 윙크
  { soft: 1.1, blink: 3, breath: 2.3, hop: 0.24, shy: 1 }, // 딸기: 눈이 마주치면 피한다
  { soft: 1, blink: 5.6, breath: 1.5, hop: 0.16 }, // 자두: 느긋하고 차분
  { soft: 1, blink: 2.2, breath: 3, hop: 0.4 }, // 귤: 기운이 넘친다
  { soft: 0.7, blink: 4.8, breath: 1.4, hop: 0.1 }, // 감: 묵직하다
  { soft: 0.65, blink: 3.6, breath: 1.9, hop: 0.22, wink: 1 }, // 사과: 자신 있게 윙크
  { soft: 1.5, blink: 3.4, breath: 1.8, hop: 0.2 }, // 복숭아: 아주 말랑
  { soft: 0.85, blink: 3.8, breath: 1.7, hop: 0.14 }, // 배
  { soft: 1, blink: 4.4, breath: 1.3, hop: 0.12 }, // 멜론: 느리고 포근
  { soft: 0.9, blink: 3.2, breath: 1.5, hop: 0.2 }, // 수박
];
const TOUGH = { soft: 0.4, blink: 9, breath: 0, hop: 0.1 }; // 씨앗, 폭탄, 무지개
const artOfBoard = (b) => {
  let S = BOARD_ART.get(b);
  if (!S) BOARD_ART.set(b, (S = { n: 0, at: performance.now() / 1000, dt: 0, pairs: [], bits: [], heavyAt: 0, pend: 0, fever: 0, feverAt: -9, comboAt: -9, combo: 0, counterAt: -9, melonAt: -9, deadAt: 0 }));
  return S;
};
const artOfFruit = (f, now) => {
  let S = FRUIT_ART.get(f);
  if (!S) {
    // 번호에서 뽑은 값으로 과일마다 박자를 어긋나게 한다(난수를 쓰지 않아 게임 진행에 영향이 없다)
    const k = (f.id * 0.618034 + f.l * 0.37) % 1;
    FRUIT_ART.set(
      f,
      (S = { k, m: 0, rank: 0, until: 0, blinkAt: now + 0.6 + k * 3, blink: 0, sq: 0, sv: 0, n: -TAU / 4, w: 0, wv: 0, vx: f.vx, vy: f.vy, a: f.a, x: f.x, y: f.y, ang: f.a, load: 0, press: 0, mate: null, near: null, ex: 0, ey: 0, lx: 0, ly: 0, shock: 0, surprise: 0, air: 0, hopAt: f.joy > 0.5 && f.z < 0.9 ? now : -9, pic: null }),
    );
  }
  return S;
};
/** 표정 하나를 고른다: 위에 있을수록 급한 상태. [순위, 표정, 최소로 이어지는 시간] */
function feel(b, f, S, A, v, now) {
  const top = f.y - f.r;
  if (b.won) return [20, now - A.deadAt > S.k * 0.5 ? 14 : 1, 9];
  if (b.dead || b.lost) {
    // 한꺼번에 울지 않고 하나씩 시무룩해지다가, 절반쯤은 눈물을 보인다
    const q = now - A.deadAt - S.k * 0.7;
    return q < 0 ? [20, 12, 0] : [20, q > 0.7 && S.k < 0.6 ? 11 : 3, 0];
  }
  if (b.iced && f.l < SEED) return [19, S.k < 0.5 ? 3 : 9, 0.4];
  if (f.joy > 0) return [18, f.l === 10 && f.joy > 0.6 ? 7 : 1, 0.2];
  if (S.shock > now) return [17, 12, 0.2];
  if (f.ouch > 0) return [16, 5, 0.25];
  if (!f.hit && f.age < 0) return [15, 13, 0.1]; // 배달되어 날아드는 중
  if (S.surprise > now) return [14, 2, 0.3];
  if (b.over > 0.3 && top < b.line + 70) return [13, S.k < 0.5 ? 8 : 3, 0.4];
  if (!f.hit && f.vy > 150) return [12, S.air < 0.12 ? 2 : 9, 0];
  if (v > 300) return [11, 2, 0.2];
  if (f.age > 1.2 && !b.demo && v < 200 && top < b.line + 34) return [10, 8, 0.5]; // 선에 가까운 과일은 땀을 흘린다
  if (S.mate) return [8, 6, 0.35];
  if (S.press) return [6, 10, 0.8];
  if (f.still > 9 && f.id % 4 === 0 && f.l < SEED) return [2, 4, 1];
  return [0, 0, 0];
}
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
        R = p.r + q.r + (same ? 90 : 14);
      if (Math.abs(p.x - q.x) < R && Math.abs(p.y - q.y) < R) L.push({ p, q, same, gap: 0 });
    }
}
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
  if (A.n % 3 === 1 || A.fs !== b.fs || A.count !== b.fs.length) nearPairs(b, A);
  A.fs = b.fs;
  A.count = b.fs.length;
  for (const f of b.fs) {
    const S = artOfFruit(f, now),
      k = b.alpha ?? 1;
    S.mate = null;
    // 물리는 60분의 1초 단위로 움직이지만 화면은 더 자주 그릴 수 있어서, 두 단계 사이를 이어 그린다
    S.x = f.px + (f.x - f.px) * k;
    S.y = f.py + (f.y - f.py) * k;
    S.ang = f.pa + (f.a - f.pa) * k;
  }
  const aiming = !b.demo && !b.dead && !b.frozen && b.cool <= 0,
    // 조준한 자리에 떨어지면 닿을 곳. 과일들이 바라보고, 같은 과일이 있으면 기대한다
    ly = aiming ? landingY(b, b.dx, RADIUS[b.cur]) : b.line - 30;
  b.match = false;
  for (const o of A.pairs) {
    const { p, q } = o,
      P = FRUIT_ART.get(p),
      Q = FRUIT_ART.get(q);
    if (!P || !Q || p.gone || q.gone) {
      o.gap = 1e9;
      continue;
    }
    o.gap = Math.hypot(Q.x - P.x, Q.y - P.y) - p.r - q.r;
    if (!o.same) continue;
    if (o.gap < 26) (P.mate = Q), (Q.mate = P);
    else if (o.gap < 90) (P.near = Q), (Q.near = P);
  }
  if (aiming && b.cur < SEED)
    for (const f of b.fs)
      if (f.l === b.cur && Math.hypot(f.x - b.dx, f.y - ly) < f.r + RADIUS[b.cur] + 6) {
        FRUIT_ART.get(f).mate ||= { x: b.dx, y: b.line - 30, aim: 1 };
        b.match = true;
      }
  if (now - A.heavyAt > 0.3) (A.heavyAt = now), weighFruits(b, A);
  for (const f of b.fs) {
    const S = FRUIT_ART.get(f),
      N = NATURE[f.l] || TOUGH,
      v = Math.hypot(f.vx, f.vy);
    // 속도가 확 바뀌었으면 부딪힌 것: 세기에 따라 다르게 반응한다. 무거울수록 천천히, 깊게 눌렸다 돌아온다
    const jx = f.vx - S.vx,
      jy = f.vy - S.vy - GRAVITY * dt * (f.hit ? 0 : 1),
      hit = Math.hypot(jx, jy);
    if (hit > 120 && f.hit && !b.iced) {
      const q = Math.min(1, hit / 850);
      S.n = Math.atan2(jy, jx);
      S.sv += q * 5.4 * N.soft * (0.85 + Math.min(0.5, f.r / 240));
      if (hit > 520 && f.age > 0 && !b.demo) S.shock = now + 0.3 + S.k * 0.2;
      else if (hit < 260 && !S.blink) (S.blink = 1), (S.blinkEnd = now + 0.13); // 살짝 닿으면 눈만 깜박
      if (hit > 340 && !calm && OPT.fx && !perf.low) puffDust(b, A, f, S, q);
    }
    S.air = f.hit ? 0 : S.air + dt;
    if (!f.hit && f.age < 0) S.sent = 1;
    else if (S.sent && f.hit) (S.sent = 0), (S.surprise = now + 0.9); // 남의 판에 막 도착했다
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
        wink = N.wink && r > 0.6;
      S.blink = wink ? 2 : 1;
      S.blinkEnd = now + (wink ? 0.5 : 0.13);
      S.blinkAt = now + (r < 0.18 ? 0.3 : N.blink * (0.6 + r * 0.9));
    }
    // 눈길: 1초에 네 번쯤, 과일마다 다른 순간에 볼 곳을 정한다
    if (S.mate) (S.ex = S.mate.x), (S.ey = S.mate.y);
    else if (now > (S.lookAt || 0)) {
      S.lookAt = now + 0.2 + S.k * 0.12;
      const q = (now * 0.11 + S.k * 3) % 1;
      if (S.near && q < 0.6) (S.ex = S.near.x), (S.ey = S.near.y);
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
/** 가만히 있는 과일은 몸·빛·잎을 한 장으로 합쳐 둔다: 매 프레임 한 장만 찍으면 되고, 화면 픽셀에 딱 맞아 또렷하다 */
let picBudget = 0;
function restPic(f, S, k) {
  const p = S.pic,
    a = S.ang;
  if (p && p.l === f.l && p.r === f.r && p.k === k && p.v === spriteVer && Math.abs(p.a - a) < 0.02) return p;
  if (picBudget <= 0 || f.still < 0.15) return null; // 돌지 않고 미끄러지기만 할 때도 만들어 둔 그림은 그대로 쓴다
  picBudget--;
  const n = Math.ceil(f.r * 2.66 * k),
    c = p?.c || document.createElement('canvas'),
    g = c.getContext('2d');
  if (c.width !== n) c.width = c.height = n;
  else g.setTransform(1, 0, 0, 1, 0, 0), g.clearRect(0, 0, n, n);
  g.setTransform(k, 0, 0, k, n / 2, n / 2);
  g.imageSmoothingQuality = 'high';
  drawLayers(g, f.l, f.r, a, 0, f.r * 2.6 * k);
  return (S.pic = { c, l: f.l, r: f.r, k, a, v: spriteVer, half: n / 2 / k });
}
/** 부드러운 점: 그림자와 빛 번짐을 한 장으로 늘려 쓴다 */
const softDots = new Map();
function softDot(col) {
  if (softDots.has(col)) return softDots.get(col);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [t, a] of [[0, 1], [0.35, 0.72], [0.7, 0.22], [1, 0]]) q.addColorStop(t, `rgba(${col},${a})`);
  g.fillStyle = q;
  g.fillRect(0, 0, 64, 64);
  softDots.set(col, c);
  return c;
}
const SHADOW = '58,28,52',
  easeBack = (o) => {
    o = Math.max(0, Math.min(1, o));
    const q = o - 1;
    return Math.max(0, 1 + 2.7 * q * q * q + 1.7 * q * q); // 0에서 아주 작은 음수가 나오면 원을 그리다 멈춘다
  };
/** 한 폰으로 둘이 할 때의 줄다리기: 왼쪽이 이 판의 친구, 오른쪽이 상대 친구. 밧줄 가운데가 왼쪽 선에 닿으면 이 판이 이긴다 */
function drawBoardRope(g, b) {
  const i = b === game.me ? 0 : 1,
    m = b.W / 2,
    y = 16,
    goal = b.W * 0.17,
    half = b.W * 0.3,
    x = m - b.tugBar * goal,
    gap = Math.round(tugNow() * BALANCE.tug) * (i ? -1 : 1),
    mood = (d) => (d >= 10 ? 1 : d <= -10 ? 3 : 0);
  g.fillStyle = '#ffffff8c';
  g.beginPath();
  g.roundRect(m - goal - half - 18, 4, (goal + half + 18) * 2, 24, 12);
  g.fill();
  for (const s of [-1, 1]) {
    g.fillStyle = s < 0 ? '#1f6be6' : '#d3264a';
    g.fillRect(m + s * goal - 1.5, 6, 3, 20);
  }
  g.lineCap = 'butt';
  for (const [col, w, dash] of [['#a96d33', 7, []], ['#d9a05f', 5, [8, 4]]]) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.setLineDash(dash);
    g.beginPath();
    g.moveTo(x - half, y);
    g.lineTo(x + half, y);
    g.stroke();
  }
  g.setLineDash([]);
  g.drawImage(headPic(series.chars[i], mood(gap)), x - half - 16, y - 17, 32, 32);
  g.drawImage(headPic(series.chars[1 - i], mood(-gap)), x + half - 16, y - 17, 32, 32);
  const txt = Math.abs(gap) < 10 ? '줄다리기' : `${gap > 0 ? '+' : ''}${gap}점`;
  g.font = gameFont(14);
  g.textAlign = 'center';
  const w = g.measureText(txt).width + 16;
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(x - w / 2, y - 11, w, 21, 10.5);
  g.fill();
  g.fillStyle = gap >= 10 ? '#1f6be6' : gap <= -10 ? '#d3264a' : '#4d4038';
  g.fillText(txt, x, y + 4.5);
}
function drawFruits(g, b) {
  const A = artOfBoard(b),
    calm = reducedMotion.matches,
    rich = OPT.fx && !perf.low && !calm;
  liveFruits(b, A);
  const now = A.at,
    m0 = g.getTransform(),
    K = Math.round(Math.hypot(m0.a, m0.b) * 1000) / 1000,
    dark = softDot(SHADOW);
  picBudget = 2;
  // 합쳐지는 순간: 두 과일이 가운데로 빨려 들며 납작해진다
  for (const e of b.fx)
    if (e.ghost) {
      const q = Math.min(1, e.t / e.life),
        s = 1 - q * 0.2;
      g.globalAlpha = 1 - q * 0.5;
      for (const [x, y, a] of [e.a, e.b])
        drawFruit(g, e.l, x + (e.x - x) * q * q, y + (e.y - y) * q * q, e.r * s, a, { m: 1, k: K, s: calm ? 0 : 0.2 * q, n: Math.atan2(y - e.y, x - e.x) });
      g.globalAlpha = 1;
    }
  // 바닥 그림자: 가까울수록 좁고 진하다. 빛이 왼쪽 위에서 오므로 오른쪽으로 조금 밀린다
  for (const f of b.fs) {
    const S = FRUIT_ART.get(f),
      h = b.H - S.y - f.r;
    if (h > 70) continue;
    const q = Math.max(0, h) / 70,
      w = f.r * (1.02 + q * 0.35),
      t = Math.min(12, 5 + f.r * 0.07);
    g.globalAlpha = 0.5 * (1 - q) ** 2;
    g.drawImage(dark, S.x - w + f.r * 0.1, b.H - 3 - t, w * 2, t * 2);
    if (h < 5) (g.globalAlpha = 0.5), g.drawImage(dark, S.x - f.r * 0.52, b.H - 5, f.r * 1.08, 8);
  }
  g.globalAlpha = 1;
  // 곧 합쳐질 두 과일 사이가 따뜻하게 빛난다
  if (rich)
    for (const o of A.pairs)
      if (o.same && o.gap < 26 && o.gap > -4) {
        const P = FRUIT_ART.get(o.p),
          Q = FRUIT_ART.get(o.q);
        if (!P || !Q) continue;
        const r = o.p.r * (0.9 + 0.12 * Math.sin(now * 11));
        g.globalAlpha = 0.85 * (1 - Math.max(0, o.gap) / 26);
        g.drawImage(softDot('255,236,150'), (P.x + Q.x) / 2 - r, (P.y + Q.y) / 2 - r, r * 2, r * 2);
      }
  g.globalAlpha = 1;
  for (const f of b.fs) {
    const S = FRUIT_ART.get(f),
      N = NATURE[f.l] || TOUGH,
      v = Math.hypot(f.vx, f.vy);
    let sq = S.sq + f.sq * 0.35 * N.soft,
      n = S.n,
      y = S.y,
      a = S.ang;
    const x = S.x;
    if (Math.abs(f.sq) > Math.abs(S.sq) * 2) n = f.sn;
    if (!f.hit && v > 260 && Math.abs(sq) < 0.05) (sq = -Math.min(0.1, (v - 260) / 5000)), (n = Math.atan2(f.vy, f.vx)); // 떨어지며 길쭉해진다
    else if (Math.abs(sq) < 0.018) {
      n = -TAU / 4;
      if (S.mate && !S.mate.aim) (sq = -0.03 - 0.02 * Math.sin(now * 11 + S.k)), (n = Math.atan2(S.mate.y - y, S.mate.x - x)); // 짝을 향해 몸을 기울인다
      else if (S.press) sq = Math.min(0.06, 0.014 * S.load) + Math.sin(now * 19 + S.k * 9) * 0.004; // 눌려서 납작해지고 부들부들
      else if (f.still > 0.6 && !b.iced && !b.dead) sq = Math.sin(now * N.breath + S.k * TAU) * 0.017 + Math.min(0.03, 0.008 * S.load); // 숨쉬기
    }
    if (calm) sq = 0;
    else {
      // 합쳐져 태어난 과일은 기뻐서 폴짝, 이긴 판의 과일은 저마다의 높이와 박자로 뛴다
      const q = (now - S.hopAt) / 0.62,
        h = q < 1 ? Math.abs(Math.sin(q * TAU)) * (1 - q) : b.won ? Math.max(0, Math.sin(now * (5 + S.k * 2) + S.k * 9)) * 0.7 : 0;
      y -= h * f.r * N.hop;
      if (b.won) a += Math.sin(now * (5 + S.k * 2)) * 0.08;
    }
    const pic = !S.w && a === S.ang && f.z > 0.97 && f.z < 1.03 ? restPic(f, S, K) : null;
    drawFruit(g, f.l, x, y, f.r * Math.min(1.06, f.z), a, { m: S.m, k: K, s: sq, n, w: S.w, b: S.blink, lx: S.lx, ly: S.ly, pic });
    // 막 태어난 과일 위로 빛이 한 번 번쩍인다
    const fresh = (now - S.hopAt) / 0.28;
    if (fresh < 1 && !calm) {
      g.globalAlpha = 0.75 * (1 - fresh);
      g.drawImage(softDot('255,255,255'), x - f.r * 1.1, y - f.r * 1.1, f.r * 2.2, f.r * 2.2);
      g.globalAlpha = 1;
    }
    if (S.m === 4) {
      g.fillStyle = COLORS.ink;
      g.font = gameFont(13);
      g.textAlign = 'left';
      const q = (now * 0.5 + S.k) % 1;
      g.globalAlpha = 0.7 * (1 - q);
      g.fillText('z', x + f.r * 0.5 + q * 6, y - f.r * 0.7 - q * 16);
      g.globalAlpha = 1;
    }
  }
  // 맞닿은 자리의 그늘: 위쪽 과일이 아래쪽 과일에 드리운다
  if (!perf.low) {
    for (const o of A.pairs) {
      if (o.gap > 4) continue;
      let { p, q } = o,
        P = FRUIT_ART.get(p),
        Q = FRUIT_ART.get(q);
      if (P.y + P.x * 0.4 > Q.y + Q.x * 0.4) [p, q, P, Q] = [q, p, Q, P]; // P가 빛에 더 가깝다
      const an = Math.atan2(Q.y - P.y, Q.x - P.x),
        r = Math.min(p.r, q.r);
      g.save();
      g.globalAlpha = 0.5 * (1 - Math.max(0, o.gap) / 4);
      g.translate(P.x + Math.cos(an) * (p.r + r * 0.05), P.y + Math.sin(an) * (p.r + r * 0.05));
      g.rotate(an);
      g.drawImage(dark, -r * 0.16 - 1.5, -r * 0.56, r * 0.32 + 3, r * 1.12);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  if (A.bits.length) {
    A.bits = A.bits.filter((e) => (e.t += A.dt) < e.life);
    for (const e of A.bits) {
      const q = e.t / e.life;
      g.globalAlpha = 0.7 * (1 - q);
      g.fillStyle = e.c;
      g.beginPath();
      g.arc(e.x + e.vx * e.t * (1 - q * 0.4), e.y + e.vy * e.t, e.r * (0.7 + q * 0.7), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  drawFx(g, b, K);
}
/** 파편, 고리, 떠오르는 글자 */
function drawFx(g, b, K) {
  for (const e of b.fx) {
    if (e.ghost) continue;
    if (e.made) {
      drawMade(g, e);
      continue;
    }
    if (e.pt) {
      const q = e.t / e.life,
        z = reducedMotion.matches ? 1 : Math.min(1, easeBack(Math.min(1, q * 3.4)));
      g.globalAlpha = q < 0.6 ? 1 : (1 - q) / 0.4;
      g.save();
      g.translate(e.x, e.y - 26 * (1 - (1 - q) ** 2));
      g.scale(z, z);
      g.font = gameFont(15 + e.L * 1.3);
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.lineWidth = 6;
      g.strokeStyle = '#ffffff';
      g.strokeText('+' + e.n, 0, 0);
      g.fillStyle = FRUITS[e.L][3];
      g.fillText('+' + e.n, 0, 0);
      g.restore();
      g.globalAlpha = 1;
      continue;
    }
    if (e.star) {
      if (e.t < 0) continue;
      const q = e.t / e.life,
        r = e.r * Math.sin(q * Math.PI);
      g.fillStyle = '#fff';
      g.strokeStyle = e.c;
      g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + q,
          k = i % 2 ? r * 0.3 : r;
        g.lineTo(e.x + Math.cos(a) * k, e.y + Math.sin(a) * k);
      }
      g.closePath();
      g.stroke();
      g.fill();
    } else if (e.p && e.j) {
      const q = e.t / e.life,
        v = Math.hypot(e.vx, e.vy);
      g.globalAlpha = 1 - q * q;
      g.fillStyle = e.c;
      g.beginPath();
      g.ellipse(e.x, e.y, e.r * (1 - q * 0.4) * Math.min(2.2, 1 + v / 420), e.r * (1 - q * 0.4), Math.atan2(e.vy, e.vx), 0, TAU);
      g.fill();
    } else if (e.p) {
      const q = e.t / e.life;
      g.globalAlpha = 1 - q * q;
      g.fillStyle = e.c;
      g.beginPath();
      g.arc(e.x, e.y, e.r * (1 - q * 0.5), 0, TAU);
      g.fill();
    } else if (e.fly) {
      const q = e.t / e.life;
      g.globalAlpha = 1 - q;
      drawFruit(g, e.l, e.x, e.y - q * q * 260, e.r * (1 - q * 0.4), q * 5, { m: 13, k: K, w: 0.4, s: reducedMotion.matches ? 0 : -0.1, n: TAU / 4 }); // 날아가며 당황한다
    } else if (e.spx != null) {
      drawSpx(g, b, e);
    } else if (e.ring) {
      if (reducedMotion.matches) continue;
      const q = e.t / e.life,
        r = e.r * (1 + easeBack(q) * 0.35);
      g.globalAlpha = (1 - q) * 0.8;
      g.strokeStyle = '#fff';
      g.lineWidth = 9 * (1 - q) + 1;
      g.beginPath();
      g.arc(e.x, e.y, r, 0, TAU);
      g.stroke();
      if (e.c && OPT.fx && !perf.low) {
        // 과즙 왕관: 과일 색 방울이 바깥으로 길게 튄다
        g.globalAlpha = 1 - q * q;
        g.fillStyle = e.c;
        const n = e.r > 60 ? 12 : 9;
        g.beginPath();
        for (let i = 0; i < n; i++) {
          const a = (i * TAU) / n + e.r,
            d = r * (0.86 + 0.42 * easeBack(q) + (i % 3) * 0.05),
            w = Math.max(0.5, e.r * 0.085 * (1 - q) * (i % 2 ? 0.7 : 1)),
            c = Math.cos(a),
            u = Math.sin(a);
          g.moveTo(e.x + c * (d - w * 3), e.y + u * (d - w * 3));
          g.lineTo(e.x + c * d - u * w, e.y + u * d + c * w);
          g.arc(e.x + c * d, e.y + u * d, w, a + TAU / 4, a - TAU / 4, true);
          g.closePath();
        }
        g.fill();
      }
    } else {
      g.globalAlpha = Math.min(1, (1.1 - e.t) * 3);
      g.textAlign = 'center';
      g.font = gameFont(e.big ? 30 : 21);
      const [x, fit] = clearOfAim(b, e, (e.w ||= g.measureText(e.txt).width)),
        z = (reducedMotion.matches ? 1 : easeBack(e.t * 5)) * fit;
      g.save();
      g.translate(x, Math.max(120, e.y - e.t * 36));
      g.scale(z, z);
      g.lineWidth = 8;
      g.lineJoin = 'round';
      g.strokeStyle = '#fff';
      g.strokeText(e.txt, 0, 0);
      g.fillStyle = e.big ? '#d92f55' : '#2272eb';
      g.fillText(e.txt, 0, 0);
      g.restore();
    }
    g.globalAlpha = 1;
  }
}
/* 느린 폰 자동 절전: 화면이 2초 넘게 느리게 그려지면 해상도와 파편 수를 줄인다 */
const fitCanvas = (c, w, h) => {
  // 3배 화면에서는 2.4배까지. 그 위로는 눈에 띄지 않는데 칠할 넓이만 늘어난다. 큰 화면은 넓이로 한 번 더 제한한다
  const d = perf.low ? 1 : Math.min(devicePixelRatio || 1, Math.max(Math.min(2, devicePixelRatio || 1), Math.min(2.4, Math.sqrt(1.3e6 / (w * h)))));
  c.style.width = w + 'px';
  c.style.height = h + 'px';
  c.width = Math.round(w * d);
  c.height = Math.round(h * d);
};
function drawBoard(c, b, name) {
  const g = c.getContext('2d'),
    k = c.width / b.W;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.imageSmoothingQuality = 'low'; // 그림을 모두 화면 크기에 맞춰 두었으므로 비싼 보간이 필요 없다
  g.clearRect(0, b.H - 2, b.W, 4); // 크기에 따라 맨 아랫줄은 배경이 다 덮지 못한다. 지우지 않으면 그림자가 쌓여 검은 줄이 된다
  g.drawImage(backdrop(b.W, b.H, b.demo, b.isLab ? 'lab' : ''), 0, 0, b.W, b.H);
  if (b.env?.on) drawEnvBack(g, b);
  else if (!b.isLab) drawClouds(g, b), drawWeather(g, b);
  if (c.id === 'c1') setSceneMood(b.dead ? 'calm' : b.over > 0.3 ? 'danger' : b.fever > 0 ? 'fever' : 'calm');
  if (b.shake > 0 && OPT.shake && !reducedMotion.matches)
    g.translate((Math.sin(b.t * 70) * 4 * b.shake) / 0.3, 0);
  const A = artOfBoard(b),
    now = performance.now() / 1000,
    K = Math.round(k * 1000) / 1000,
    warn = b.over > 0.3;
  noticeFx(b, A, now);
  drawBackFx(g, b, A, now);
  if (warn && !b.dead) drawDanger(g, b, now);
  // 위험선: 밝은 하늘에서도 보이게 옅은 남색 점을 밑에 깐다
  g.lineCap = 'round';
  g.setLineDash([2, 11]);
  g.beginPath();
  g.moveTo(0, b.line);
  g.lineTo(b.W, b.line);
  if (!warn) (g.strokeStyle = '#3b5a9a80'), (g.lineWidth = 6.5), g.stroke();
  g.strokeStyle = warn ? COLORS.red : '#ffffff';
  g.lineWidth = warn ? 5 : 4;
  g.stroke();
  g.setLineDash([]);
  if (warn && !b.dead) {
    g.fillStyle = COLORS.red;
    g.font = gameFont(18);
    g.textAlign = 'center';
    g.fillText('위험해요!', b.W / 2, b.line + 20);
  }
  if (name) {
    const low = b.tugBar == null ? 0 : 17; // 위쪽 밧줄만큼 내려 쓴다
    g.fillStyle = COLORS.sub;
    g.textAlign = 'left';
    g.font = gameFont(14);
    g.fillText(name, 14, 24 + low);
    g.fillStyle = COLORS.ink;
    g.font = gameFont(28);
    g.fillText(b.score, 14, 50 + low);
    g.textAlign = 'right';
    g.fillStyle = COLORS.sub;
    g.font = gameFont(14);
    g.fillText('다음', b.W - 46, 28 + low);
    if (b.blind > 0) {
      g.fillStyle = '#4d5bd6';
      g.font = gameFont(22);
      g.textAlign = 'center';
      g.fillText('?', b.W - 26, 32 + low);
    } else drawFruit(g, b.next, b.W - 26, 24 + low, 14);
  }
  if (!b.dead && !b.frozen) {
    g.globalAlpha = b.dim ? 0.55 : 1; // 협동: 상대 차례에는 옅게
    const r = RADIUS[b.cur],
      y = b.line - r - 8,
      x = b.dx + (b.wobbleX?.() || 0),
      q = b.cool > 0 ? easeBack(1 - b.cool / (b.cd || 0.5)) : 1;
    if (b.cool <= 0) {
      const land = landingY(b, x, r);
      for (const [w, col] of [[3.9, '#3b5a9a70'], [2.6, '#ffffff']]) {
        g.fillStyle = col;
        g.beginPath();
        for (let yy = b.line + 8 + ((b.t * 26) % 16); yy < land - r; yy += 16) g.moveTo(x + w, yy), g.arc(x, yy, w, 0, TAU);
        g.fill();
      }
      // 떨어질 자리에 옅은 테두리를 그린다
      g.setLineDash([6, 7]);
      g.beginPath();
      g.arc(x, land, r, 0, TAU);
      g.strokeStyle = '#3b5a9a66';
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      g.stroke();
      g.setLineDash([]);
    }
    if (q > 0) {
      // 들고 있는 과일: 움직이는 쪽으로 기울고, 잎은 조금 늦게 따라온다. 떨어질 곳을 내려다본다
      const calm = reducedMotion.matches,
        lean = calm ? 0 : Math.max(-0.4, Math.min(0.4, (b.x - x) * 0.012)),
        a = calm ? 0 : lean + Math.sin(b.t * 2.6) * 0.06;
      A.holdW = calm ? 0 : (A.holdW || 0) * 0.86 - lean * 0.28;
      drawFruit(g, b.cur, x, y + (calm ? 0 : Math.sin(b.t * 4) * 2), r * Math.max(0.01, q), a, {
        m: warn ? 8 : b.match ? 6 : 0,
        b: b.t % 3.1 < 0.13 ? 1 : 0,
        ly: 3,
        k: K,
        w: A.holdW + (calm ? 0 : Math.cos(b.t * 2.6) * -0.07),
      });
    }
    if (b.ice > 0) {
      g.fillStyle = '#a8e4ff99';
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      g.rect(x - r - 5, y - r - 5, r * 2 + 10, r * 2 + 10);
      g.fill();
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  if (b.tip) drawTip(g, b);
  if (b.pend) {
    const n = Math.min(8, b.pend),
      pop = reducedMotion.matches ? 1 : Math.min(1, (now - (A.pendAt ?? -9)) / 0.35); // 씨앗이 막 날아왔다
    for (let i = 0; i < n; i++)
      drawFruit(g, SEED, 16 + i * 20, b.line + 16 + Math.abs(Math.sin(b.t * 7 + i * 0.6)) * -4, 8.5 * (1 + 0.5 * (1 - pop)), 0, { k: K });
    if (pop < 1) {
      g.globalAlpha = 1 - pop;
      g.strokeStyle = COLORS.red;
      g.lineWidth = 5 * (1 - pop) + 1;
      g.beginPath();
      g.arc(16 + (n - 1) * 20, b.line + 14, 10 + pop * 24, 0, TAU);
      g.stroke();
      g.globalAlpha = 1;
    }
    // 떨어지기 직전(반격 구간)에는 금색으로 빛나며 "지금 막으면 반격!"을 알려 준다
    const hot = b.pt >= BALANCE.counterFrom;
    g.fillStyle = hot ? '#e8a400' : COLORS.red;
    g.font = gameFont(16);
    g.textAlign = 'left';
    g.fillText(hot ? '지금 막으면 반격!' : b.pend + '개 와요', 14 + n * 20, b.line + 21);
    const k = Math.min(1, b.pt / 4);
    g.fillStyle = '#ffffff99';
    g.fillRect(14, b.line + 28, n * 20, 4);
    g.fillStyle = hot ? '#ffc400' : COLORS.red;
    g.fillRect(14, b.line + 28, n * 20 * k, 4);
  }
  // 판 이벤트 표시: 기울어진 판은 화살표, 다른 이벤트는 작은 이름표
  if (b.event && !b.frozen) {
    g.font = gameFont(14);
    g.textAlign = 'right';
    g.fillStyle = '#ffffffcc';
    const label = { rain: '과일비', tilt: '기울어진 판', small: '꼬마 과일', slip: '미끌미끌' }[b.event];
    g.fillText(label + (b.event === 'tilt' && b.tilt ? (b.tilt > 0 ? ' →' : ' ←') : ''), b.W - 12, b.H - 12);
  }
  // 곧 저절로 떨어진다: 들고 있는 과일 둘레의 고리가 줄어든다
  const hold = b.holdLimit && b.held > b.holdLimit - 2 && b.cool <= 0 && !b.frozen && !b.dead ? (b.holdLimit - b.held) / 2 : 0;
  if (hold > 0) {
    const r = RADIUS[b.cur] + 7;
    g.lineWidth = 5;
    g.strokeStyle = hold < 0.5 ? '#e42950' : '#ff9d2e';
    g.beginPath();
    g.arc(b.dx + (b.wobbleX?.() || 0), b.line - RADIUS[b.cur] - 8, r, -TAU / 4, -TAU / 4 + TAU * hold);
    g.stroke();
  }
  if (b.tugBar != null) {
    drawBoardRope(g, b);
  }
  if (b.incoming.length) drawIncoming(g, b);
  drawFruits(g, b);
  drawFrontFx(g, b, A, now);
  if (b.env) drawEnvFront(g, b);
  // 자두 방패: 판 위쪽을 덮는 반짝이는 보라색 막
  if (b.shield > 0) {
    const q = Math.min(1, b.shield, 6.3 - b.shield),
      p = 0.5 + 0.5 * Math.sin(b.t * 6);
    g.globalAlpha = 0.22 * q;
    g.fillStyle = '#b27bff';
    g.beginPath();
    g.ellipse(b.W / 2, b.line + 10, b.W * 0.62, 70, 0, 0, Math.PI);
    g.fill();
    g.globalAlpha = (0.6 + 0.4 * p) * q;
    g.strokeStyle = '#e3ccff';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(b.W / 2, b.line + 10, b.W * 0.62, 70, 0, 0, Math.PI);
    g.stroke();
    g.globalAlpha = 1;
  }
  // 거꾸로: 위쪽에 주황 화살표 띠
  if (b.flip > 0) {
    const q = Math.min(1, b.flip, 6.3 - b.flip);
    g.globalAlpha = 0.85 * q;
    g.fillStyle = '#ff8f12';
    g.font = gameFont(16);
    g.textAlign = 'center';
    g.fillText('⇄ 조준 거꾸로 ' + Math.ceil(b.flip) + '초', b.W / 2, b.line + 26);
    g.globalAlpha = 1;
  }
  // 멜론 철벽: 선 위에 초록 철벽
  if (b.guard > 0) {
    const q = Math.min(1, b.guard, 8.3 - b.guard);
    g.globalAlpha = (0.55 + 0.25 * Math.sin(b.t * 8)) * q;
    g.fillStyle = '#3fae6a';
    for (let x = 0; x < b.W; x += 26) {
      g.beginPath();
      g.roundRect(x + 2, b.line - 6, 22, 12, 4);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  // 블루베리 연막: 위쪽에 남색 연기
  if (b.wobble > 0 && !reducedMotion.matches) {
    const q = Math.min(1, b.wobble, 6.3 - b.wobble);
    for (let i = 0; i < 9; i++) {
      g.globalAlpha = 0.35 * q;
      g.fillStyle = i % 2 ? '#5b67d8' : '#8a93ea';
      g.beginPath();
      g.arc(((i * 61 + b.t * (i % 2 ? 30 : -26) + 9999) % (b.W + 80)) - 40, b.line - 40 + Math.sin(b.t * 2 + i) * 10, 26 + (i % 3) * 8, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  // 얼음: 판 위 과일이 모두 얼음 조각 속에 갇힌다
  if (b.ice > 0) {
    const q = Math.min(1, b.ice, 6.3 - b.ice);
    g.lineWidth = 2;
    for (const f of b.fs) {
      if (f.l >= SEED) continue;
      const r = f.r + 3;
      g.globalAlpha = 0.5 * q;
      g.fillStyle = '#bfeaff';
      g.beginPath();
      for (let i = 0; i < 6; i++) g.lineTo(f.x + Math.cos(i * 1.047 + 0.5) * r, f.y + Math.sin(i * 1.047 + 0.5) * r);
      g.closePath();
      g.fill();
      g.globalAlpha = 0.9 * q;
      g.strokeStyle = '#ffffff';
      g.stroke();
      g.beginPath();
      g.moveTo(f.x - r * 0.45, f.y - r * 0.2);
      g.lineTo(f.x - r * 0.15, f.y - r * 0.5);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // 수박 쿵: 끌어당기는 동안 과일 둘레가 초록으로 반짝인다
  if (b.magnet > 0 && !reducedMotion.matches) {
    g.strokeStyle = '#7dffa0';
    g.globalAlpha = 0.35 + 0.25 * Math.sin(b.t * 12);
    g.lineWidth = 3;
    for (const f of b.fs) {
      if (f.l >= SEED) continue;
      g.beginPath();
      g.arc(f.x, f.y, f.r + 4, 0, TAU);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  if (b.fog > 0) {
    const q = Math.min(1, b.fog, 6.3 - b.fog);
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = q * 0.9;
      g.fillStyle = i % 2 ? '#e8ebf7' : '#d5daee';
      g.beginPath();
      g.arc(
        ((i * 83 + b.t * (i % 2 ? 24 : -20) + 9999) % (b.W + 120)) - 60,
        b.line + 60 + ((i * 47) % (b.H - b.line - 60)) + Math.sin(b.t + i) * 8,
        50 + (i % 4) * 9,
        0,
        TAU,
      );
      g.fill();
    }
    g.globalAlpha = 1;
  }
  // 콤보 숫자: 조준하는 과일의 반대쪽 위 구석에 커지며 뜬다
  if (b.combo >= 2 && b.ct > 0 && !b.demo) {
    const left = b.dx > b.W / 2,
      z = reducedMotion.matches ? 1 : easeBack((now - A.comboAt) * 6) * (1 + Math.min(0.5, b.combo * 0.05)),
      col = comboColor(b.combo);
    g.save();
    g.globalAlpha = Math.min(1, b.ct * 4);
    g.translate(left ? 46 : b.W - 46, 40);
    g.rotate(left ? -0.12 : 0.12);
    g.scale(z, z);
    // 콤보가 오를 때마다 색이 바뀌는 고리: 남은 시간만큼 줄어들고, 새 콤보마다 한 번 퍼진다
    if (b.combo >= 3 && !perf.low) {
      g.fillStyle = '#ffffffa8';
      g.beginPath();
      g.arc(0, 3, 32, 0, TAU);
      g.fill();
      g.strokeStyle = col;
      g.lineWidth = 3.5;
      g.beginPath();
      g.arc(0, 3, 32, -TAU / 4, -TAU / 4 + TAU * Math.max(0, Math.min(1, b.ct / BALANCE.comboWindow))); // 콤보가 이어지는 남은 시간
      g.stroke();
      const u = (now - A.comboAt) / 0.4;
      if (u < 1 && !reducedMotion.matches) {
        g.strokeStyle = col;
        g.lineWidth = 4 * (1 - u);
        g.beginPath();
        g.arc(0, 2, 30 + u * 22, 0, TAU);
        g.stroke();
      }
    }
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.font = gameFont(34);
    g.lineWidth = 8;
    g.strokeStyle = '#fff';
    g.strokeText(b.combo, 0, 6);
    g.fillStyle = col;
    g.fillText(b.combo, 0, 6);
    g.font = gameFont(13);
    g.lineWidth = 5;
    g.strokeText('콤보', 0, 23);
    g.fillText('콤보', 0, 23);
    g.restore();
  }
  if (b.combo >= 3 && b.ct > 0 && OPT.fx && !reducedMotion.matches) {
    const k = Math.min(1, b.ct / 0.5),
      w = Math.min(14, 4 + b.combo * 1.5); // 과일을 가리지 않게 얇게
    g.globalAlpha = 0.55 * k;
    g.strokeStyle = comboColor(b.combo);
    g.lineWidth = w;
    g.strokeRect(0, 0, b.W, b.H);
    g.globalAlpha = 1;
  }
  if (b.ice > 0) {
    g.strokeStyle = '#8fdcff';
    g.globalAlpha = 0.8;
    g.lineWidth = 12;
    g.strokeRect(0, 0, b.W, b.H);
    g.globalAlpha = 1;
  }
  if (b.fever > 0) {
    // 피버: 아래에서 별이 솟아오른다
    if (OPT.fx && !perf.low && !reducedMotion.matches)
      for (let i = 0; i < 12; i++) {
        const q = (b.t * (0.35 + (i % 4) * 0.08) + i * 0.37) % 1,
          x = ((i * 83) % b.W) + Math.sin(b.t * 3 + i) * 8,
          r = 5 + (i % 3) * 2;
        g.globalAlpha = 0.7 * (1 - q);
        g.fillStyle = ['#ffd84a', '#ff8fa3', '#fff'][i % 3];
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k * TAU) / 10 + b.t * 2,
            w = k % 2 ? r * 0.45 : r;
          g.lineTo(x + Math.cos(a) * w, b.H - q * b.H * 0.7 + Math.sin(a) * w);
        }
        g.fill();
      }
    g.globalAlpha = 1;
    // 들어서는 순간 굵은 테두리가 안쪽에서 바깥으로 조여든다
    g.lineWidth = 9 + (reducedMotion.matches || !OPT.fx ? 0 : 34 * Math.max(0, 1 - (now - A.feverAt) / 0.45));
    g.strokeStyle = `hsl(${(b.t * 240) % 360} 95% 65%)`;
    g.strokeRect(0, 0, b.W, b.H);
    g.textAlign = 'center';
    g.font = gameFont(18);
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = '#fff';
    const tx = '피버 타임 ' + Math.ceil(b.fever);
    g.strokeText(tx, b.W / 2, b.line + (b.pend ? 50 : 24));
    g.fillStyle = '#d92f55';
    g.fillText(tx, b.W / 2, b.line + (b.pend ? 50 : 24));
  }
  if (b.flash > 0 && OPT.fx && !reducedMotion.matches) {
    g.fillStyle = `rgba(255,255,255,${b.flash})`;
    g.fillRect(0, 0, b.W, b.H);
  }
  drawPicks(g, b);
  if (b.dead) {
    g.globalAlpha = 0.45;
    g.fillStyle = COLORS.box;
    g.fillRect(0, 0, b.W, b.H);
    g.globalAlpha = 1;
  }
}
const miniArt = new WeakMap();
/** 상대의 작은 판. 화면에 보이는 크기에 맞춰 또렷하게 그리고, 1초에 30번까지만 다시 그린다 */
const drawMiniBoard = (fs, W, H, line, c = $('mini')) => {
  const now = performance.now();
  let S = miniArt.get(c);
  if (!S) miniArt.set(c, (S = { at: -1e9, n: 0, w: 69, h: 100 }));
  if (now - S.at < 28) return;
  S.at = now;
  // 크기를 읽는 일은 화면 배치를 다시 계산하게 할 수 있어서 가끔만 한다
  if (S.n++ % 40 === 0 && c.clientWidth) (S.w = c.clientWidth), (S.h = c.clientHeight);
  const d = perf.low ? 1.5 : Math.max(2, Math.min(3, devicePixelRatio || 1)),
    w = Math.round(S.w * d),
    h = Math.round(S.h * d);
  if (c.width !== w || c.height !== h) (c.width = w), (c.height = h);
  const g = c.getContext('2d'),
    k = Math.min(w / W, h / H);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.setTransform(k, 0, 0, k, (w - W * k) / 2, h - H * k);
  g.imageSmoothingQuality = 'high';
  g.strokeStyle = COLORS.line;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, line);
  g.lineTo(W, line);
  g.stroke();
  const kk = Math.round(k * 1000) / 1000;
  for (const f of fs) drawFruit(g, f.l, f.x, f.y, f.r, f.a, { k: kk, m: f.y - f.r < line + 30 ? 8 : 0 });
};
