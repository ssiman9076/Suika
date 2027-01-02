/**
 * 배경: 과일 농장 풍경. 하늘 → 먼 산 → 언덕 과수원 → 나무 → 앞 풀밭을 겹쳐 깊이를 만든다
 * 화면 전체 배경(#scene)과 게임판 안 배경(render.js의 backdrop)이 같은 붓과 색을 쓴다.
 * 한 번 그려 둔 그림 위에 구름·꽃잎 같은 작은 조각만 1초에 8번쯤 움직이므로 게임 속도에 거의 영향이 없다.
 * 과일이 잘 보이도록 크림빛이 섞인 옅은 색만 쓰고, 빛은 과일과 똑같이 왼쪽 위에서 온다
 */
/**
 * 테마. sky 하늘 위·가운데·아래, far 먼 산, hill 언덕 셋(먼 것부터), grass 앞 풀밭과 그늘, tree 나무 [밝은 쪽, 어두운 쪽, 가장 어두운 쪽],
 * fruit 나무에 달린 열매, fall 흩날리는 것, dots 풀밭의 꽃
 */
const SCENE = {
  orchard: { sky: ['#8fd2f7', '#cdeefb', '#fff3d8'], far: ['#b9dbe6', '#cfe8d8'], hill: ['#d3ecb4', '#bbe29b', '#9bd485'], grass: ['#a3da82', '#6fbb6c'], tree: ['#c3ea96', '#79c274', '#4c9c62'], fruit: ['#ff9d86', '#f2545b'], fall: 'pollen', dots: ['#ffffff', '#ffd1da', '#ffe98f'] },
  spring: { sky: ['#a9d9f8', '#e2effb', '#fff0ee'], far: ['#cfd9ee', '#e9e2ee'], hill: ['#e2f0c4', '#cbe9ab', '#aedd92'], grass: ['#b7e29a', '#84c67e'], tree: ['#fff0f3', '#ffbfd2', '#f191b2'], fall: 'petal', dots: ['#ffd3df', '#ffffff', '#ffe98f'] },
  summer: { sky: ['#6fc6f5', '#bfeafb', '#fff6dc'], far: ['#a8d5e6', '#bfe3df'], hill: ['#cdeaa6', '#aee08e', '#86cd78'], grass: ['#94d576', '#57ad62'], tree: ['#b4e886', '#62bb6a', '#38905a'], fruit: ['#ffd27a', '#ff9a2e'], fall: 'pollen', dots: ['#ffe26a', '#ffffff', '#ffb8a0'], sea: ['#7fd6ee', '#3fb4dc'] },
  autumn: { sky: ['#a5d3ea', '#e4eee6', '#ffeccb'], far: ['#cbcfd6', '#e6d9c8'], hill: ['#f3e0a6', '#efca86', '#dfae6c'], grass: ['#ecc583', '#c99657'], tree: ['#ffd48c', '#f2955a', '#cf6240'], fruit: ['#ff9d86', '#d83a3a'], fall: 'leaf', dots: ['#fff3d2', '#ffb27a', '#e88a5a'] },
  winter: { sky: ['#9cc8f0', '#dbe9f8', '#fdf4ee'], far: ['#c3d5ea', '#dfe8f5'], hill: ['#eaf1fb', '#f3f7fd', '#fbfdff'], grass: ['#fafcff', '#cfdef0'], tree: ['#a9d8c4', '#66a897', '#3f8078'], fall: 'snow', snow: 1, dots: [] },
  sunset: { sky: ['#6f7fd0', '#ff9f8c', '#ffe0a0'], far: ['#a58fc4', '#d79aa8'], hill: ['#e8a878', '#d08a68', '#a86a62'], grass: ['#c79a62', '#8a6450'], tree: ['#e8a860', '#b06a4c', '#6e4448'], fruit: ['#ffd27a', '#ff8a4c'], fall: 'pollen', dots: ['#ffe0a0', '#ffb0a0'] },
  candy: { sky: ['#b8e4ff', '#ffe0f2', '#fff6dc'], far: ['#f4c8e6', '#d8d4f8'], hill: ['#ffe2ef', '#d6f4e4', '#fff0c0'], grass: ['#ffd9ea', '#f2a8cc'], tree: ['#c8f4e4', '#8adcc4', '#ff9cc4'], fruit: ['#ff8fb8', '#ffd24c'], fall: 'heart', dots: ['#ffffff', '#ff9cc4', '#8ad8ff'] },
  love: { sky: ['#ffb9cf', '#ffdbe2', '#fff3e4'], far: ['#f6cbd9', '#fbdde0'], hill: ['#ffdfe2', '#ffcbd4', '#ffb6c6'], grass: ['#ffc2cf', '#ee8fa8'], tree: ['#ffd5df', '#ff9ab3', '#e86a8e'], fruit: ['#ffffff', '#ffd6de'], fall: 'heart', dots: ['#ffffff', '#ff8fae', '#fff0b8'] },
};
// 구름 정원: 언덕이 모두 뭉게구름이고 하늘에 무지개와 떠 있는 섬이 있다
SCENE.cloud = { sky: ['#7fb9ff', '#cfe6ff', '#fff0f6'], far: ['#dbe4ff', '#eee6fb'], hill: ['#ffffff', '#f2f6ff', '#e6eeff'], grass: ['#ffffff', '#d3e0fb'], tree: ['#ffe9f2', '#ffb9d2', '#e58fb4'], fruit: ['#ffe59a', '#ffb43f'], fall: 'petal', dots: ['#ffc3d9', '#ffe08a', '#b9d4ff'], puffy: 1 };
SCENE.night = { ...SCENE.orchard, night: 1, fall: 'firefly' };
// 우주 과일 정거장과 과일 연구소: 들판이 아니라 저마다의 그림을 그린다(paintStation, paintLab)
SCENE.space = { ...SCENE.orchard, night: 1, fall: 'firefly', room: 'space' };
SCENE.labo = { ...SCENE.orchard, fall: 'pollen', room: 'lab' };
SCENE.festa = { ...SCENE.orchard, night: 1, fall: 'firefly', festa: 1 }; // 이번 주 축제의 별로 열리는 밤 축제: 등불과 불꽃놀이
const DARK_FALL = { pollen: 'firefly' },
  sceneOf = (th) => SCENE[th] || SCENE.orchard,
  /** 어두운 화면인지: 바탕색의 밝기로 안다 */
  isDark = () => {
    const n = parseInt((COLORS.bg || '#ffffff').slice(1), 16);
    return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255) < 300;
  };
/** 시간대: 아침 0, 낮 1, 해 질 녘 2, 밤 3 */
const dayPart = (h = new Date().getHours()) => (h >= 5 && h < 9 ? 0 : h >= 9 && h < 17 ? 1 : h >= 17 && h < 20 ? 2 : 3);

/** 풍경 붓: 캔버스 하나에 쓸 도구. 같은 씨앗이면 늘 같은 그림이 나온다 */
function landKit(g, W, H, P, seed = 11) {
  let s = seed;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
    disc = (x, y, r, f, ry = r, a = 0) => {
      g.fillStyle = f;
      g.beginPath();
      g.ellipse(x, y, r, ry, a, 0, TAU);
      g.fill();
    },
    grad = (y0, y1, ...cs) => {
      const k = g.createLinearGradient(0, y0, 0, y1);
      cs.forEach((v, i) => k.addColorStop(i / (cs.length - 1), v));
      return k;
    },
    /** 가운데가 밝고 가장자리로 사라지는 빛 */
    halo = (x, y, r, col, a) => {
      const k = g.createRadialGradient(x, y, 0, x, y, r);
      k.addColorStop(0, col + a);
      k.addColorStop(1, col + '00');
      g.fillStyle = k;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    },
    /** 왼쪽 위가 밝은 둥근 덩어리 */
    ball = (x, y, r, hi, lo, ry = r) => {
      const k = g.createRadialGradient(x - r * 0.4, y - ry * 0.5, r * 0.05, x, y, r * 1.15);
      k.addColorStop(0, hi);
      k.addColorStop(1, lo);
      disc(x, y, r, k, ry);
    },
    /** 부드럽게 굽이치는 능선 */
    wave = (base, a, f, p) => (x) => base + (Math.sin((x / W) * f + p) * 0.62 + Math.sin((x / W) * f * 2.3 + p * 1.7) * 0.38) * a,
    land = (fn, fill, rim, w = 4) => {
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, fn(x));
      g.lineTo(W, H);
      g.fillStyle = fill;
      g.fill();
      if (!rim) return;
      g.strokeStyle = rim; // 능선에 닿은 빛
      g.lineWidth = w;
      g.beginPath();
      for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, fn(x) + w / 2);
      g.stroke();
    },
    /** 뾰족한 먼 산: 왼쪽 면은 밝고 오른쪽 면은 그늘 */
    peaks = (y, n, h, hi, lo, snow) => {
      for (let i = 0; i < n; i++) {
        const w = (W / n) * (0.8 + R() * 0.75),
          x = ((i + 0.5) * W) / n + (R() - 0.5) * w * 0.8,
          t = h * (0.45 + R() * 0.55);
        g.fillStyle = hi;
        g.beginPath();
        g.moveTo(x - w, y + 4);
        g.quadraticCurveTo(x - w * 0.3, y - t * 0.5, x, y - t);
        g.quadraticCurveTo(x + w * 0.3, y - t * 0.5, x + w, y + 4);
        g.fill();
        g.fillStyle = lo;
        g.beginPath();
        g.moveTo(x, y - t);
        g.quadraticCurveTo(x + w * 0.3, y - t * 0.5, x + w, y + 4);
        g.lineTo(x + w * 0.1, y + 4);
        g.quadraticCurveTo(x + w * 0.16, y - t * 0.45, x, y - t);
        g.fill();
        if (!snow) continue;
        g.fillStyle = '#ffffffd0';
        g.beginPath();
        g.moveTo(x, y - t);
        g.quadraticCurveTo(x - w * 0.1, y - t * 0.8, x - w * 0.2, y - t * 0.62);
        g.lineTo(x - w * 0.07, y - t * 0.7);
        g.lineTo(x, y - t * 0.6);
        g.lineTo(x + w * 0.08, y - t * 0.72);
        g.lineTo(x + w * 0.18, y - t * 0.64);
        g.quadraticCurveTo(x + w * 0.1, y - t * 0.8, x, y - t);
        g.fill();
      }
    },
    /** 뭉게구름: 아래는 납작하고 옅게 그늘지며, 왼쪽 위가 하얗다 */
    cloud = (x, y, z, shade = '#c9cfe6') => {
      const parts = [[-40, 5, 15], [-20, -6, 21], [6, -14, 25], [30, -3, 19], [48, 7, 12], [0, 6, 20], [-14, 8, 16], [24, 8, 16]];
      g.save();
      g.beginPath();
      g.rect(x - 80 * z, y - 60 * z, 160 * z, 74 * z);
      g.clip();
      for (const [a, b, r] of parts) disc(x + a * z, y + (b + 3) * z, r * z, shade + '90');
      for (const [a, b, r] of parts) disc(x + (a - 1.5) * z, y + (b - 1) * z, r * z * 0.97, '#fbfcff');
      for (const [a, b, r] of parts.slice(1, 5)) disc(x + (a - r * 0.2) * z, y + (b - r * 0.22) * z, r * z * 0.68, '#ffffff');
      g.restore();
      halo(x + 14 * z, y + 14 * z, 34 * z, shade, '38');
    },
    /** 열매가 달린 과수원 나무. 뒤쪽 덩어리는 어둡고 앞·왼쪽 위는 밝다 */
    tree = (x, y, z, plain) => {
      const [hi, lo, dk] = P.tree;
      disc(x + 7 * z, y + 1 * z, 24 * z, '#2f5a4030', 5.5 * z);
      const bark = g.createLinearGradient(x - 5 * z, 0, x + 6 * z, 0);
      bark.addColorStop(0, '#c99a74');
      bark.addColorStop(1, '#8f6248');
      g.fillStyle = bark;
      g.beginPath();
      g.moveTo(x - 6 * z, y + 2 * z);
      g.quadraticCurveTo(x - 3 * z, y - 8 * z, x - 4 * z, y - 22 * z);
      g.lineTo(x + 4 * z, y - 22 * z);
      g.quadraticCurveTo(x + 3 * z, y - 8 * z, x + 7 * z, y + 2 * z);
      g.fill();
      if (P.snow) {
        for (let i = 0; i < 4; i++) {
          const w = (27 - i * 5.5) * z,
            t = y - (9 + i * 13) * z;
          const f = g.createLinearGradient(x - w, 0, x + w, 0);
          f.addColorStop(0, hi);
          f.addColorStop(1, lo);
          g.fillStyle = f;
          g.beginPath();
          g.moveTo(x - w, t);
          g.quadraticCurveTo(x, t + 6 * z, x + w, t);
          g.quadraticCurveTo(x + w * 0.3, t - 11 * z, x, t - 24 * z);
          g.quadraticCurveTo(x - w * 0.3, t - 11 * z, x - w, t);
          g.fill();
          // 가지에 얹힌 눈: 아래가 울퉁불퉁하다
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.moveTo(x - w * 0.86, t - 2 * z);
          for (let q = 0; q < 4; q++) g.quadraticCurveTo(x + w * (-0.65 + q * 0.43), t + (q % 2 ? -3 : 2) * z, x + w * (-0.43 + q * 0.43), t - (q === 3 ? 2 : 5) * z);
          g.quadraticCurveTo(x + w * 0.25, t - 11 * z, x, t - 24 * z);
          g.quadraticCurveTo(x - w * 0.3, t - 12 * z, x - w * 0.86, t - 2 * z);
          g.fill();
        }
        return;
      }
      for (const [a, b, r] of [[18, -27, 14], [-17, -27, 14], [2, -24, 16], [12, -42, 15]]) disc(x + (a + 1.5) * z, y + (b + 2) * z, r * z, dk);
      for (const [a, b, r] of [[16, -30, 14], [-17, -30, 15], [0, -28, 16], [11, -44, 15], [-9, -45, 16], [1, -54, 12]]) ball(x + a * z, y + b * z, r * z, hi, lo);
      if (plain) return;
      for (const [a, b, r] of [[-15, -50, 6], [-22, -34, 5], [2, -58, 5], [-3, -36, 6]]) disc(x + a * z, y + b * z, r * z, '#ffffff38', r * z * 0.7, -0.5);
      if (P.fruit) for (const [a, b] of [[-14, -24], [8, -36], [20, -27], [-6, -48], [14, -50], [1, -22]]) ball(x + a * z, y + b * z, 3.7 * z, P.fruit[0], P.fruit[1]);
      else for (const [a, b] of [[-14, -24], [8, -36], [20, -27], [-6, -48], [14, -50]]) for (let i = 0; i < 5; i++) disc(x + (a + Math.cos(i * 1.257) * 2.4) * z, y + (b + Math.sin(i * 1.257) * 2.4) * z, 1.9 * z, '#ffffffd8');
    },
    /** 언덕을 따라 멀어지는 과수원 줄: 뒤로 갈수록 작고 옅다 */
    orchard = (fn, y1, z0, z1, rows) => {
      for (let r = 0; r < rows; r++) {
        const q = r / Math.max(1, rows - 1),
          z = z0 + (z1 - z0) * q,
          gap = 58 * z,
          off = (r % 2) * gap * 0.5;
        for (let u = off - gap * 0.3; u < W + gap; u += gap) {
          // 자로 잰 듯하지 않게 자리와 크기를 조금씩 흩뜨리고 군데군데 비운다
          const x = u + (R() - 0.5) * gap * 0.4,
            zz = z * (0.82 + R() * 0.32),
            y = fn(x) + 8 * z + (y1 - fn(x)) * q * 0.9 + (R() - 0.5) * 5 * z;
          if (R() < 0.16) continue;
          // 가운데로 난 길은 비운다
          if (Math.abs(x - pathX(y)) < (10 + 26 * q) * (W / 390) + 14 * z) continue;
          tree(x, y, zz, zz < 0.36);
        }
      }
    },
    /** 길의 가운데 x: 멀어질수록 굽는다 */
    pathX = (y) => W * (0.52 + 0.13 * Math.sin((y / H) * 15)),
    path = (y0, y1, w0, w1, col, edge) => {
      for (const [c, m] of [[edge, 3], [col, 0]]) {
        g.fillStyle = c;
        g.beginPath();
        const L = [];
        for (let i = 0; i <= 20; i++) {
          const y = y0 + ((y1 - y0) * i) / 20,
            w = w0 + (w1 - w0) * (i / 20) ** 1.7 + m * (i / 20);
          g.lineTo(pathX(y) - w, y);
          L.push([pathX(y) + w, y]);
        }
        for (const [x, y] of L.reverse()) g.lineTo(x, y);
        g.fill();
      }
    },
    /** 해와 부챗살 햇살. 빛줄기는 멀어질수록 사라진다 */
    sun = (x, y, r, len, dark) => {
      if (dark) {
        halo(x, y, r * 4, '#ffeec2', '55');
        g.fillStyle = '#fff1cc';
        g.beginPath();
        g.arc(x, y, r, -1.9, 2.6);
        g.arc(x - r * 0.4, y - r * 0.26, r * 0.85, 2.05, -1.32, true);
        g.fill();
        return;
      }
      halo(x, y, len, '#fff6dc', '8c');
      const f = g.createRadialGradient(x, y, r, x, y, len * 1.25);
      f.addColorStop(0, '#ffffff66');
      f.addColorStop(0.5, '#ffffff26');
      f.addColorStop(1, '#ffffff00');
      g.fillStyle = f;
      for (let i = 0; i < 7; i++) {
        const a = -0.12 + i * 0.27 + (i % 2) * 0.05,
          w = i % 2 ? 0.035 : 0.075;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a - w) * len * 1.25, y + Math.sin(a - w) * len * 1.25);
        g.lineTo(x + Math.cos(a + w) * len * 1.25, y + Math.sin(a + w) * len * 1.25);
        g.fill();
      }
      halo(x, y, r * 2.6, '#ffe28a', 'c0');
      ball(x, y, r, '#fffdee', '#ffdb7a');
    },
    stars = (n, y1) => {
      for (let i = 0; i < n; i++) {
        const x = R() * W,
          y = R() * y1;
        disc(x, y, i % 7 ? 0.8 : 1.6, i % 5 ? '#ffffffa8' : '#ffe9b0d0');
        if (i % 11 === 0) halo(x, y, 6, '#ffffff', '60');
      }
    },
    /** 바다: 수평선, 섬, 돛단배, 햇빛에 반짝이는 물결 */
    sea = (y, y1) => {
      disc(W * 0.86, y + 1, W * 0.11, '#8fc9b0', 11);
      g.fillStyle = grad(y, y1, P.sea[1], P.sea[0]);
      g.fillRect(0, y, W, y1 - y + 30);
      g.fillStyle = '#ffffff66';
      g.fillRect(0, y, W, 1.5);
      disc(W * 0.86, y + 3, W * 0.11, '#2f8f9c30', 2.5);
      for (let i = 0; i < 46; i++) {
        const q = R(),
          yy = y + 4 + q * (y1 - y + 12);
        disc(R() * W, yy, 3 + q * 10, i % 3 ? '#ffffff55' : '#fff6c8a0', 0.7 + q * 0.8);
      }
      const x = W * 0.3,
        b = y + (y1 - y) * 0.3;
      g.fillStyle = '#fffdf6';
      g.beginPath();
      g.moveTo(x, b - 24);
      g.quadraticCurveTo(x + 15, b - 10, x + 13, b - 3);
      g.lineTo(x, b - 3);
      g.fill();
      g.fillStyle = '#ff9d86';
      g.beginPath();
      g.moveTo(x - 2, b - 20);
      g.quadraticCurveTo(x - 10, b - 10, x - 10, b - 3);
      g.lineTo(x - 2, b - 3);
      g.fill();
      g.fillStyle = '#c98d5a';
      g.beginPath();
      g.moveTo(x - 12, b - 1);
      g.lineTo(x + 15, b - 1);
      g.quadraticCurveTo(x + 10, b + 5, x, b + 5);
      g.quadraticCurveTo(x - 9, b + 5, x - 12, b - 1);
      g.fill();
    };
  return { g, R, disc, grad, halo, ball, wave, land, peaks, cloud, tree, orchard, path, pathX, sun, stars, sea };
}
/** 하늘과 먼 풍경: 화면 배경과 판 배경이 함께 쓴다. hz 지평선 높이 */
function paintFar(K, W, H, P, hz, dark, sunAt) {
  const { g, grad, land, wave, peaks } = K;
  g.fillStyle = grad(0, hz * 1.12, ...P.sky);
  g.fillRect(0, 0, W, H);
  if (sunAt) K.sun(...sunAt, false);
  peaks(hz + 4, Math.max(3, Math.round(W / 130)), H * 0.12, P.far[0], P.far[0] + 'c0', P.snow);
  g.fillStyle = grad(hz - H * 0.09, hz + 6, P.sky[2] + '00', P.sky[2] + 'd0'); // 산자락 안개
  g.fillRect(0, hz - H * 0.09, W, H * 0.09 + 10);
  if (P.sea) K.sea(hz, hz + H * 0.07);
  else land(wave(hz + 2, H * 0.016, 7, 0.8), grad(hz - 12, hz + H * 0.09, P.far[1], P.hill[0]), '#ffffff40', 3);
}
/** 밤빛을 씌운다: 푸른 어둠, 별, 초승달, 창문의 불빛 */
function paintNight(K, W, H, moon, tints = ['#25285c', '#454081', '#5a5695']) {
  const { g } = K;
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = K.grad(0, H, ...tints);
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  K.stars(Math.round(W / 7), H * 0.46);
  if (moon) K.sun(...moon, true);
}
/** 줄에 매단 등불. y는 줄이 걸린 높이, z는 크기 */
function paintLanterns(K, W, y, z) {
  const { g, halo, disc } = K,
    n = Math.max(5, Math.round(W / (62 * z))),
    at = (t) => [W * t, y + Math.sin(t * Math.PI) * 34 * z];
  g.strokeStyle = '#1b1c46';
  g.lineWidth = 2 * z;
  g.beginPath();
  for (let i = 0; i <= 24; i++) g.lineTo(...at(i / 24));
  g.stroke();
  for (let i = 0; i < n; i++) {
    const [x, t] = at((i + 0.5) / n),
      c = [['#ff7a6b', '#ffd9a0'], ['#ffc247', '#fff2b8'], ['#6fd39a', '#dcffe0'], ['#ff8fc0', '#ffe3ef']][i % 4],
      v = t + 17 * z;
    halo(x, v, 34 * z, c[0], '66');
    g.fillStyle = '#3a2a4a';
    g.fillRect(x - 5 * z, v - 14 * z, 10 * z, 4 * z);
    g.fillRect(x - 5 * z, v + 10 * z, 10 * z, 4 * z);
    const f = g.createRadialGradient(x, v, 1, x, v, 15 * z);
    f.addColorStop(0, c[1]);
    f.addColorStop(1, c[0]);
    disc(x, v, 13 * z, f, 11.5 * z);
    g.strokeStyle = '#ffffff50';
    g.lineWidth = 1.2 * z;
    for (const k of [4.5, 9]) g.beginPath(), g.ellipse(x, v, k * z, 11 * z, 0, 0, TAU), g.stroke();
  }
}
/** 시간대의 빛: 아침은 복숭아빛, 해 질 녘은 주황빛, 밤은 라벤더빛이 아주 옅게 */
function paintHour(K, W, H, part) {
  const t = [['#ffd0a8', '#ffe9b0', 0.4], null, ['#ff8f5a', '#ffc27a', 0.55], ['#8f8fe0', '#c9b8f0', 0.24]][part];
  if (!t) return;
  const { g } = K;
  // 그냥 덮으면 푸른 하늘과 섞여 회색이 되므로, 아침과 저녁은 원래 색을 살리는 섞기를 쓴다
  if (part !== 3) g.globalCompositeOperation = 'soft-light';
  g.globalAlpha = t[2];
  g.fillStyle = K.grad(0, H, t[0], t[1]);
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

/** 능선을 따라 뭉게구름을 올린다. 뒤로 갈수록 작고 옅다 */
function puffRow(K, fn, W, r, top = '#ffffff', shade = '#c6d6f6') {
  const { g, disc, R } = K,
    list = [];
  for (let x = -r; x < W + r; x += r * (0.95 + R() * 0.35)) list.push([x, fn(x) + r * 0.25, r * (0.75 + R() * 0.5)]);
  for (const [x, y, q] of list) disc(x + q * 0.1, y + q * 0.16, q, shade);
  for (const [x, y, q] of list) disc(x, y, q * 0.97, top);
  g.globalAlpha = 0.7;
  for (const [x, y, q] of list) disc(x - q * 0.28, y - q * 0.3, q * 0.5, '#ffffff');
  g.globalAlpha = 1;
}
/** 구름 정원의 하늘: 큰 무지개와 떠 있는 과일 섬 */
function paintSkyGarden(K, W, H, hz, z) {
  const { g, ball, disc, tree } = K;
  ['#ff9aa8', '#ffc38a', '#ffeb9a', '#a9e6b4', '#a5cdff', '#cdb4ff'].forEach((c, i) => {
    g.strokeStyle = c + '78';
    g.lineWidth = W * 0.022;
    g.beginPath();
    g.arc(W * 0.56, hz + H * 0.1, W * (0.52 - i * 0.021), Math.PI, TAU);
    g.stroke();
  });
  for (const [x, y, q] of [[0.14, 0.44, 0.9], [0.84, 0.36, 1.15]]) {
    const X = W * x,
      Y = H * y,
      s = q * z;
    g.fillStyle = K.grad(Y, Y + 44 * s, '#d9a273', '#8f6250');
    g.beginPath();
    g.moveTo(X - 42 * s, Y);
    g.quadraticCurveTo(X - 26 * s, Y + 30 * s, X - 4 * s, Y + 46 * s);
    g.quadraticCurveTo(X + 24 * s, Y + 28 * s, X + 42 * s, Y);
    g.fill();
    disc(X, Y, 44 * s, '#8fce7c', 10 * s);
    disc(X - 5 * s, Y - 2 * s, 36 * s, '#b4e59a', 6.5 * s);
    tree(X + 10 * s, Y - 2 * s, 0.62 * s);
    ball(X - 20 * s, Y - 8 * s, 7 * s, '#ff9db4', '#e5486a');
  }
}
/** 우주 과일 정거장. 멀리 성운과 과일 행성, 가운데 온실 돔, 앞에는 불이 켜진 바닥 */
function paintStation(K, W, H) {
  const { g, disc, halo, ball, grad, tree } = K,
    u = Math.min(1.4, W / 390),
    fy = H * 0.84;
  g.fillStyle = grad(0, H, '#16123f', '#33297a', '#7a55b8');
  g.fillRect(0, 0, W, H);
  for (const [x, y, r, c] of [[0.16, 0.34, 0.5, '#8f5fd8'], [0.6, 0.2, 0.46, '#3f6fe0'], [0.92, 0.5, 0.5, '#e070b4'], [0.34, 0.62, 0.42, '#3fb0c8']]) halo(W * x, H * y, W * r, c, '5a');
  K.stars(Math.round(W / 3.4), H * 0.8);
  // 고리 행성과 과일을 닮은 별들
  const ring = (x, y, r, a0, a1) => {
    for (const [w, c] of [[0.3, '#b9845a'], [0.18, '#ffe0a8']]) {
      g.strokeStyle = c;
      g.lineWidth = r * w;
      g.beginPath();
      g.ellipse(x, y, r * 1.75, r * 0.42, -0.34, a0, a1);
      g.stroke();
    }
  };
  ring(W * 0.8, H * 0.24, 27 * u, Math.PI, TAU);
  ball(W * 0.8, H * 0.24, 27 * u, '#ffe0c4', '#d9684f');
  ring(W * 0.8, H * 0.24, 27 * u, 0, Math.PI);
  for (const [l, x, y, r, a] of [[4, 0.15, 0.2, 17, 0.3], [3, 0.38, 0.33, 9, -0.4], [9, 0.1, 0.5, 11, 0.2], [2, 0.93, 0.46, 9, 0.5]]) drawFruit(g, l, W * x, H * y, r * u, a, { bare: 1 });
  // 먼 정거장: 회전하는 고리와 기둥
  g.globalAlpha = 0.85;
  for (const [w, c] of [[9, '#6f7bc4'], [4, '#c3ccf6']]) {
    g.strokeStyle = c;
    g.lineWidth = w * u;
    g.beginPath();
    g.ellipse(W * 0.46, H * 0.56, 74 * u, 20 * u, 0.12, 0, TAU);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = grad(H * 0.48, H * 0.66, '#e9edff', '#7f8cd0');
  g.beginPath();
  g.roundRect(W * 0.46 - 11 * u, H * 0.49, 22 * u, H * 0.14, 11 * u);
  g.fill();
  disc(W * 0.46, H * 0.535, 4.5 * u, '#ffe08a');
  // 온실 돔: 안에서 과일나무가 자란다
  for (const [x, r] of [[0.19, 62], [0.85, 74]]) {
    const X = W * x,
      q = r * u;
    halo(X, fy - q * 0.4, q * 1.5, '#9fe8ff', '40');
    g.save();
    g.beginPath();
    g.arc(X, fy, q, Math.PI, TAU);
    g.closePath();
    g.fillStyle = grad(fy - q, fy, '#bff0ff55', '#dff8c866');
    g.fill();
    g.clip();
    disc(X, fy + q * 0.1, q, '#7fc98a', q * 0.24);
    tree(X - q * 0.34, fy, 0.72 * u);
    tree(X + q * 0.36, fy + 2, 0.86 * u);
    g.restore();
    g.strokeStyle = '#e8fbff';
    g.lineWidth = 3.5 * u;
    g.beginPath();
    g.arc(X, fy, q, Math.PI, TAU);
    g.stroke();
    g.lineWidth = 1.6 * u;
    g.strokeStyle = '#e8fbff90';
    for (const k of [0.42, 0.8]) g.beginPath(), g.ellipse(X, fy, q * k, q, 0, Math.PI, TAU), g.stroke();
    g.fillStyle = '#ffffff70';
    g.beginPath();
    g.ellipse(X - q * 0.5, fy - q * 0.58, q * 0.2, q * 0.08, -0.8, 0, TAU);
    g.fill();
  }
  // 바닥: 둥근 지평선과 불빛
  disc(W * 0.5, fy + H * 0.52, W * 1.05, '#8d98d8', H * 0.53);
  disc(W * 0.5, fy + H * 0.53, W * 1.05, '#5a63ac', H * 0.53);
  g.strokeStyle = '#ffffff2c';
  g.lineWidth = 2;
  for (const k of [0.06, 0.12]) g.beginPath(), g.ellipse(W * 0.5, fy + H * (0.53 + k), W * 1.05, H * 0.53, 0, Math.PI, TAU), g.stroke();
  for (let i = 0; i < 9; i++) {
    const x = W * ((i + 0.5) / 9),
      y = fy + H * 0.035 + Math.abs(i - 4) * 2.4;
    halo(x, y, 15 * u, i % 2 ? '#ffd86a' : '#7fe6ff', '90');
    disc(x, y, 3.6 * u, '#ffffff');
  }
}

/* ---------- 화면 전체 배경 ---------- */
let sceneKey = '',
  sceneBase = null, // 움직이는 것을 뺀 풍경
  scenery = null; // 움직이는 조각들
function drawScene() {
  const c = $('scene'),
    W = innerWidth,
    H = Math.max(innerHeight, 480),
    th = themeNow(),
    P = sceneOf(th),
    dark = isDark() || !!P.night,
    part = dark ? 1 : dayPart(),
    key = [W, H, dark, th, part].join();
  if (key === sceneKey) return;
  sceneKey = key;
  const q = Math.min(2, devicePixelRatio || 1),
    B = (sceneBase ||= document.createElement('canvas'));
  c.width = B.width = Math.round(W * q);
  c.height = B.height = Math.round(H * q);
  const g = B.getContext('2d');
  g.scale(q, q);
  g.lineCap = g.lineJoin = 'round';
  const K = landKit(g, W, H, P),
    { R, disc, grad, halo, ball, wave, land, tree } = K,
    hz = H * 0.54,
    sun = [W * 0.17, H * 0.1, 24, H * 0.6],
    finish = () => {
      buildAmbient(W, H, q, th, P, dark);
      skyDot ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      skyDot.drawImage(B, B.width >> 1, 0, 1, 1, 0, 0, 1, 1);
      tintEdge();
    };
  if (P.room) {
    P.room === 'space' ? paintStation(K, W, H) : paintLab(g, W, H, dark);
    return finish();
  }
  paintFar(K, W, H, P, hz, dark, dark ? null : sun);
  if (P.puffy) paintSkyGarden(K, W, H, hz, Math.min(1.5, W / 390));
  // 언덕 셋과 그 사이의 과수원
  const h1 = wave(H * (P.sea ? 0.635 : 0.6), H * 0.014, 5, 0.4),
    h2 = wave(H * 0.685, H * 0.018, 4.2, 2.4),
    h3 = wave(H * 0.79, H * 0.012, 3.4, 5);
  land(h1, grad(H * 0.58, H * 0.72, P.hill[0], P.hill[1]), '#ffffff70', 3);
  if (P.puffy) puffRow(K, h1, W, W * 0.055);
  else K.orchard(h1, H * 0.675, 0.24, 0.4, 3);
  land(h2, grad(H * 0.66, H * 0.84, P.hill[1], P.hill[2]), '#ffffff70', 4);
  if (P.puffy) puffRow(K, h2, W, W * 0.085);
  K.path(h2(W * 0.5) + 2, H * 0.9, 2, W * 0.075, P.snow ? '#e6edf8' : '#fdeccb', P.snow ? '#c6d5ea' : '#e2c795');
  // 농장 집
  const bx = Math.min(W * 0.8, W * 0.5 + 210),
    by = h2(bx) + 22,
    roof = P.snow ? ['#ffffff', '#ffd9d0'] : th === 'love' ? ['#ffa3b8', '#f27a98'] : ['#ff9d86', '#e8675f'];
  disc(bx + 10, by + 2, 38, '#2f5a4030', 6);
  g.fillStyle = grad(by - 34, by, '#fffaf0', '#f3e2cb');
  g.beginPath();
  g.roundRect(bx - 25, by - 34, 50, 36, 3);
  g.fill();
  g.fillStyle = '#a8705030';
  g.fillRect(bx + 8, by - 34, 17, 36);
  g.fillStyle = g.strokeStyle = grad(by - 60, by - 30, ...roof);
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(bx - 31, by - 32);
  g.lineTo(bx, by - 57);
  g.lineTo(bx + 31, by - 32);
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = '#ffffff70';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(bx - 29, by - 35);
  g.lineTo(bx - 1, by - 57);
  g.stroke();
  g.fillStyle = dark ? '#ffdc7a' : '#9fd6ef';
  for (const [x, y, w, h] of [[-18, -26, 11, 11], [-4, -47, 8, 8]]) g.beginPath(), g.roundRect(bx + x, by + y, w, h, 3), g.fill();
  g.fillStyle = '#b9805a';
  g.beginPath();
  g.roundRect(bx + 1, by - 23, 14, 25, [7, 7, 0, 0]);
  g.fill();
  // 가운데 거리의 나무: 양옆으로 갈수록 크다
  for (const [x, z] of [[0.24, 0.62], [0.37, 0.5], [0.66, 0.52]]) tree(W * x, h2(W * x) + 12, z);
  tree(W * 0.95, h2(W * 0.95) + 30, 0.95);
  land(h3, grad(H * 0.77, H * 0.9, P.hill[2], P.grass[0]), '#ffffff60', 4);
  if (P.puffy) puffRow(K, h3, W, W * 0.11);
  tree(W * 0.05, h3(W * 0.05) + 16, 1.25);
  tree(W * 0.17, h3(W * 0.17) + 6, 0.85);
  // 울타리: 끝이 둥근 흰 나무
  const fy = wave(H * 0.862, 5, 3, 1);
  if (!P.puffy) for (const [col, o] of [['#5f7f5a40', 2.5], ['#fffaf0', 0]]) {
    g.strokeStyle = g.fillStyle = col;
    g.lineWidth = 4.5;
    for (const d of [-16, -6]) {
      g.beginPath();
      for (let x = -8; x < W + 10; x += 8) g.lineTo(x + o, fy(x) + d + o);
      g.stroke();
    }
    for (let x = -4; x < W + 10; x += 28) {
      g.beginPath();
      g.moveTo(x + o, fy(x) + 5 + o);
      g.lineTo(x + o, fy(x) - 21 + o);
      g.quadraticCurveTo(x + 5 + o, fy(x) - 31 + o, x + 10 + o, fy(x) - 21 + o);
      g.lineTo(x + 10 + o, fy(x) + 5 + o);
      g.fill();
      if (P.snow && !o) disc(x + 5, fy(x) - 25, 6.5, '#fff', 3.6);
    }
  }
  // 앞 풀밭: 앞으로 올수록 진해지고, 풀과 꽃이 커진다
  land(fy, grad(H * 0.855, H, P.grass[0], P.grass[1]), '#ffffff80', 4);
  if (P.puffy) puffRow(K, fy, W, W * 0.13);
  const front = [];
  for (let i = 0; i < Math.round(W / 6); i++) front.push([R() * W, R() ** 0.8]);
  front.sort((a, b) => a[1] - b[1]);
  front.forEach(([x, d], i) => {
    const y = fy(x) + 8 + d * (H - fy(x)),
      z = 0.7 + d * 0.9;
    if (P.snow) return disc(x, y, (4 + (i % 4) * 3) * z, i % 3 ? '#dbe7f6' : '#ffffff', 2 * z);
    if (P.dots.length && i % 3 === 0) {
      const f = P.dots[(i / 3) % P.dots.length | 0];
      g.strokeStyle = P.tree[2] + (th === 'love' ? '' : 'c0');
      g.lineWidth = 1.6 * z;
      g.beginPath();
      g.moveTo(x, y + 8 * z);
      g.lineTo(x, y);
      g.stroke();
      for (let k = 0; k < 5; k++) disc(x + Math.cos(k * 1.257 - 1.57) * 3.4 * z, y + Math.sin(k * 1.257 - 1.57) * 3.2 * z, 2.7 * z, f);
      return ball(x, y, 2.1 * z, '#fff0a0', '#f5b93a');
    }
    g.fillStyle = i % 2 ? P.hill[1] + 'd0' : P.grass[1];
    g.beginPath();
    for (const a of [-5, 0, 5]) g.moveTo(x - 1.6 * z + a * 0.3, y), g.quadraticCurveTo(x + a * 0.5 * z, y - 6 * z, x + a * z, y - (a ? 9 : 12) * z), g.quadraticCurveTo(x + a * 0.6 * z + 2, y - 5 * z, x + 1.6 * z + a * 0.3, y);
    g.fill();
  });
  // 앞쪽 수박밭: 게임 속 수박 그림에서 얼굴만 뺀 것
  const melon = (x, y, r, a) => {
    disc(x + r * 0.2, y + r * 0.86, r * 1.15, '#1f463030', r * 0.26);
    drawFruit(g, 10, x, y, r, a, { bare: 1 });
    if (P.snow) disc(x - r * 0.1, y - r * 0.78, r * 0.62, '#fff', r * 0.26, -0.1);
  };
  g.imageSmoothingQuality = 'high';
  melon(W * 0.2, H * 0.92, 14, 0.3);
  melon(W * 0.085, H * 0.915, 22, -0.15);
  melon(W * 0.9, H * 0.912, 19, 0.2);
  if (P.snow) {
    const x = W * 0.72,
      y = H * 0.9;
    disc(x + 6, y + 14, 20, '#9fb6d650', 4);
    ball(x, y, 16, '#ffffff', '#cfdef0');
    ball(x, y - 21, 11.5, '#ffffff', '#d6e3f2');
    disc(x - 4, y - 23, 1.7, '#4a3a36');
    disc(x + 4, y - 23, 1.7, '#4a3a36');
    disc(x + 2, y - 19, 4.4, '#ff9a4c', 1.7, 0.15);
    g.fillStyle = '#f25a62';
    g.beginPath();
    g.roundRect(x - 11, y - 13.5, 22, 5.5, 2.7);
    g.roundRect(x + 4, y - 11, 5.5, 13, 2.5);
    g.fill();
  }
  // 왼쪽 위에서 비스듬히 드는 빛, 아래쪽의 옅은 그늘
  const wash = g.createLinearGradient(0, 0, W * 0.9, H * 0.7);
  wash.addColorStop(0, '#fff7dd30');
  wash.addColorStop(1, '#fff7dd00');
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);
  if (dark) {
    paintNight(K, W, H, [sun[0], sun[1], 23, 0]);
    halo(bx - 13, by - 20, 40, '#ffd76a', '70');
    halo(bx, by - 43, 20, '#ffd76a', '60');
    if (P.festa) paintLanterns(K, W, H * 0.2, 1), paintLanterns(K, W, H * 0.66, 0.62);
  } else paintHour(K, W, H, part);
  finish();
}
/**
 * 화면 맨 위의 색. 아이폰은 홈 화면 앱 맨 위에 색이 있는 띠가 없으면 위쪽 글자를 뿌옇게 흐린다.
 * 보이지 않는 띠(#topEdge)에 하늘색을 주면 흐림이 사라지고 상태 표시줄이 하늘과 이어진다. 안드로이드는 theme-color를 쓴다
 */
let skyDot = null;
const lumOf = (c) => c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
/** 하늘색과 바탕색을 화면에 보이는 만큼 섞고, 시계 글자가 읽힐 만큼 밝게(어두운 화면에서는 어둡게) 맞춘다 */
function edgeColor(sky, bg, full, darkText) {
  let c = sky.map((v, i) => (full ? v : v * 0.32 + bg[i] * 0.68));
  const end = darkText ? 255 : 0,
    ok = () => (darkText ? (lumOf(c) + 0.05) / 0.05 : 1.05 / (lumOf(c) + 0.05)) >= 5;
  for (let i = 0; i < 20 && !ok(); i++) c = c.map((v) => v + (end - v) * 0.1);
  return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}
function tintEdge() {
  if (!skyDot) return;
  const cl = document.body.classList,
    n = parseInt((COLORS.bg || '#fff8ea').slice(1), 16),
    v = edgeColor([...skyDot.getImageData(0, 0, 1, 1).data].slice(0, 3), [n >> 16, (n >> 8) & 255, n & 255], cl.contains('at-home') || cl.contains('playing'), !matchMedia('(prefers-color-scheme:dark)').matches);
  if (tintEdge.v === v) return;
  tintEdge.v = v;
  $('topEdge').style.backgroundColor = v;
  document.querySelector('meta[name=theme-color]').content = v;
  try {
    localStorage.setItem('fp-edge', v); // 다음에 켤 때 처음부터 이 색으로
  } catch {}
}

/* ---------- 움직이는 조각: 구름, 가지, 꽃잎·낙엽·눈·반딧불 ---------- */
/** 작은 그림 한 장을 만든다 */
function piece(w, h, q, draw) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * q);
  c.height = Math.ceil(h * q);
  const g = c.getContext('2d');
  g.scale(q, q);
  g.translate(w / 2, h / 2);
  draw(g);
  return { c, w, h };
}
/** 흩날리는 것 한 조각(지름 20 안쪽) */
const fallPiece = (kind, q, i = 0) =>
  piece(24, 24, q, (g) => {
    const f = (c) => ((g.fillStyle = c), g.beginPath());
    if (kind === 'petal') {
      f(['#ffb3c9', '#ffd3df', '#ff9dbb'][i % 3]);
      g.moveTo(-8, 0);
      g.bezierCurveTo(-4, -7, 5, -6, 8, -2);
      g.lineTo(6, 0);
      g.lineTo(8, 2.5);
      g.bezierCurveTo(4, 6, -4, 6, -8, 0);
      g.fill();
    } else if (kind === 'leaf') {
      // 단풍잎
      f(['#f0803c', '#e85a3a', '#f7b23c'][i % 3]);
      for (let k = 0; k < 10; k++) {
        const a = (k * TAU) / 10 - TAU / 4,
          r = k % 2 ? 3.6 : [10, 9, 6.5, 6.5, 9][k / 2];
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.fill();
      g.strokeStyle = '#a8482a';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(0, -6);
      g.lineTo(0, 10);
      g.stroke();
    } else if (kind === 'snow') {
      f('#ffffff');
      g.arc(0, 0, 4.5, 0, TAU);
      g.fill();
    } else if (kind === 'heart') {
      f(['#ff7fa5', '#ffb0c6', '#ffffff'][i % 3]);
      g.moveTo(0, 8);
      g.bezierCurveTo(-13, -1, -7, -11, 0, -4);
      g.bezierCurveTo(7, -11, 13, -1, 0, 8);
      g.fill();
    } else {
      // 반딧불, 햇빛에 뜬 꽃가루
      const col = kind === 'firefly' ? '255,236,130' : '255,250,220',
        k = g.createRadialGradient(0, 0, 0, 0, 0, 12);
      k.addColorStop(0, `rgba(${col},1)`);
      k.addColorStop(0.22, `rgba(${col},.85)`);
      k.addColorStop(0.35, `rgba(${col},.3)`);
      k.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = k;
      g.fillRect(-12, -12, 24, 24);
    }
  });
function buildAmbient(W, H, q, th, P, dark) {
  const list = [],
    // 멀수록 작고 느리다: 구름만으로도 깊이가 보인다
    cloud = (x, y, z, v, a) => {
      const w = 150 * z,
        h = 78 * z;
      list.push({
        ...piece(w, h, q, (g) => landKit(g, w, h, P).cloud(-4 * z, 12 * z, z, P.snow ? '#b9cce4' : th === 'love' ? '#f0b8cc' : '#c3cde6')),
        x: x * W,
        y: y * H,
        v,
        a: dark ? a * 0.16 : a,
        cloud: 1,
      });
    };
  if (!P.room) cloud(0.55, 0.085, 0.62, 2.2, 0.8);
  if (!P.room) cloud(0.12, 0.3, 0.55, 1.8, 0.7), cloud(0.86, 0.16, 1, 4.4, 0.95), cloud(0.95, 0.4, 0.8, 3.2, 0.85);
  if (W > 700 && !P.room) cloud(0.36, 0.2, 1.1, 4, 0.9), cloud(0.68, 0.32, 0.7, 2.6, 0.8);
  // 오른쪽 위에서 드리운 가까운 가지: 바람에 살짝 흔들린다
  const z = Math.max(0.9, Math.min(1.6, W / 420));
  // 겨울의 마른 가지는 단추 뒤에서 지저분해 보여 뺀다
  if (!P.snow && !P.room) list.push({
    ...piece(190 * z, 150 * z, q, (g) => {
      g.scale(z, z);
      g.lineCap = 'round';
      const K = landKit(g, 190, 150, P, 5),
        [hi, lo, dk] = P.tree;
      for (const [w, col] of [[9, '#7d523c'], [4, '#b98867']]) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(98, -62);
        g.quadraticCurveTo(46, -52, -18, -20);
        g.moveTo(42, -46);
        g.quadraticCurveTo(24, -22, 26, 10);
        g.stroke();
      }
      if (P.snow) for (const [x, y, r] of [[60, -58, 16], [30, -49, 15], [4, -38, 12], [-12, -28, 8]]) K.disc(x, y, r, '#ffffff', 5, -0.35);
      else {
        for (const [x, y, r] of [[80, -52, 22], [52, -40, 18], [18, -34, 15], [-14, -20, 12], [26, 4, 13]]) K.disc(x + 2, y + 4, r, dk);
        for (const [x, y, r] of [[84, -58, 22], [60, -46, 18], [34, -46, 16], [8, -36, 14], [-18, -24, 11], [24, -14, 13], [30, 6, 11]]) K.ball(x, y, r, hi, lo);
        for (const [x, y] of [[12, -14], [-6, -10], [46, -20], [36, 22]]) if (P.fruit) K.ball(x, y, 8.5, P.fruit[0], P.fruit[1]), K.disc(x - 3, y - 3, 2.4, '#ffffffc0', 1.7, -0.6);
      }
      if (dark) {
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = '#25285cb0';
        g.fillRect(-120, -90, 240, 180);
      }
    }),
    x: W - 95 * z + 14,
    y: 75 * z - 20,
    a: 1,
    sway: 0.018,
  });
  const kind = dark ? DARK_FALL[P.fall] || P.fall : P.fall,
    glow = kind === 'firefly' || kind === 'pollen',
    n = Math.min(22, Math.round(W / (glow ? 32 : 38))),
    pics = [0, 1, 2].map((i) => fallPiece(kind, q, i));
  for (let i = 0; i < n; i++) {
    const d = (i * 0.618) % 1; // 가까울수록 크고 빠르다
    list.push({ ...pics[i % 3], x: ((i * 0.37 + 0.1) % 1) * W, y: ((i * 0.29 + 0.15) % 1) * H, z: 0.45 + d * 0.7, d, i, a: 0.55 + d * 0.4, fall: glow ? 0 : 14 + d * 26, glow, kind });
  }
  // 밤 축제: 위쪽 하늘에서 불꽃이 차례로 터진다
  if (P.festa)
    for (let i = 0; i < 4; i++) {
      const c = [['#ff8a8a', '#ffe0a0'], ['#8fd6ff', '#ffffff'], ['#ffd34d', '#fff6cf'], ['#c9a2ff', '#ffd0f0']][i],
        s = 150 + i * 18;
      list.push({
        ...piece(s, s, q, (g) => {
          for (let r = 1; r <= 3; r++)
            for (let k = 0; k < 14 + r * 2; k++) {
              const a = (k * TAU) / (14 + r * 2) + r * 0.2,
                R = (s / 2 - 6) * (r / 3);
              g.strokeStyle = (r === 3 ? c[0] : c[1]) + (r === 3 ? 'ff' : 'b0');
              g.lineWidth = r === 3 ? 2.6 : 1.8;
              g.lineCap = 'round';
              g.beginPath();
              g.moveTo(Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74);
              g.lineTo(Math.cos(a) * R, Math.sin(a) * R);
              g.stroke();
            }
        }),
        boom: 1, i, n: -1, x: 0, y: 0, a: 1, W, H,
      });
    }
  scenery = { list, W, H, q, t: 0, old: [] };
  tickScene(0);
}
/** dt초만큼 움직이고, 바뀐 자리만 다시 칠한다 */
function tickScene(dt) {
  if (!scenery) return;
  const { list, W, H, q, old } = scenery,
    g = $('scene').getContext('2d'),
    t = (scenery.t += dt);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (!dt) g.drawImage(sceneBase, 0, 0);
  else for (const [x, y, w, h] of old) g.drawImage(sceneBase, x, y, w, h, x, y, w, h);
  old.length = 0;
  for (const e of list) {
    let { x, y } = e,
      a = 0,
      al = e.a,
      z = e.z || 1;
    if (e.cloud) {
      e.x += e.v * dt;
      if (e.x - e.w / 2 > W) e.x = -e.w / 2;
      x = e.x;
    } else if (e.boom) {
      // 네 개가 1.1초 간격으로 돌아가며 터지고, 터질 때마다 자리를 옮긴다
      const T = t / 4.4 + e.i / 4,
        k = Math.floor(T),
        p = (T - k) * 4.4;
      if (p > 1.5) continue;
      if (e.n !== k) (e.n = k), (e.x = W * (0.14 + ((k * 0.377 + e.i * 0.283) % 1) * 0.72)), (e.y = H * (0.07 + ((k * 0.513 + e.i * 0.191) % 1) * 0.3));
      x = e.x;
      y = e.y + p * p * 6;
      z = 0.25 + 0.75 * (1 - (1 - Math.min(1, p / 0.7)) ** 3);
      al = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.8);
    } else if (e.sway) a = Math.sin(t * 0.9) * e.sway;
    else if (e.glow) {
      x += Math.sin(t * (0.25 + e.d * 0.2) + e.i) * 26;
      y += Math.cos(t * (0.21 + e.d * 0.15) + e.i * 2) * 20;
      al *= 0.35 + 0.65 * Math.max(0, Math.sin(t * (0.9 + e.d) + e.i * 1.9));
      if (e.kind === 'pollen') z *= 0.6;
    } else {
      e.y += e.fall * dt;
      if (e.y > H + 14) e.y = -14;
      y = e.y;
      x += Math.sin(t * (0.6 + e.d * 0.5) + e.i) * (14 + e.d * 16);
      a = e.kind === 'heart' ? Math.sin(t + e.i) * 0.3 : t * (0.5 + e.d) + e.i;
      if (e.kind === 'petal') z *= 0.75 + 0.25 * Math.sin(t * 1.7 + e.i);
    }
    const w = e.w * z,
      h = e.h * z,
      m = a ? Math.hypot(w, h) / 2 : 0,
      hw = (m || w / 2) + 1,
      hh = (m || h / 2) + 1,
      X = Math.max(0, Math.floor((x - hw) * q)),
      Y = Math.max(0, Math.floor((y - hh) * q)),
      X1 = Math.min(sceneBase.width, Math.ceil((x + hw) * q)),
      Y1 = Math.min(sceneBase.height, Math.ceil((y + hh) * q));
    if (X1 <= X || Y1 <= Y) continue;
    old.push([X, Y, X1 - X, Y1 - Y]);
    g.globalAlpha = al;
    g.setTransform(q, 0, 0, q, x * q, y * q);
    if (e.sway) g.translate(e.w / 2, -e.h / 2), g.rotate(a), g.translate(-e.w / 2, e.h / 2);
    else if (a) g.rotate(a);
    g.drawImage(e.c, -w / 2, -h / 2, w, h);
  }
  g.globalAlpha = 1;
}
let sceneTick = 0;
setInterval(() => {
  if (document.hidden) return;
  if (!(++sceneTick % 500)) drawScene(); // 1분에 한 번 시간대를 확인한다
  if (sceneMood !== 'calm' && !document.body.classList.contains('playing')) setSceneMood('calm');
  if (OPT.fx && !perf.low && !reducedMotion.matches) tickScene(0.12);
}, 120);
addEventListener('resize', () => drawScene());

/* ---------- 분위기: 위험할 때 붉게, 피버에는 금빛으로 ---------- */
let sceneMood = 'calm',
  moodEl = null;
/** 화면 전체 배경의 분위기를 바꾼다: 'calm' 평소, 'danger' 위험, 'fever' 피버. 같은 값이면 아무 일도 하지 않는다 */
function setSceneMood(m) {
  if (m === sceneMood) return;
  sceneMood = m;
  if (!moodEl) {
    // 색 막을 한 장 덮고 투명도만 바꾸므로 배경을 다시 그리지 않는다
    moodEl = document.createElement('div');
    moodEl.setAttribute('aria-hidden', 'true');
    moodEl.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;opacity:0;transition:opacity .7s';
    $('scene').after(moodEl);
    void moodEl.offsetWidth;
  }
  if (m === 'danger') moodEl.style.background = 'linear-gradient(180deg,rgba(214,40,84,.55),rgba(120,40,130,.34) 55%,rgba(80,30,90,.3))';
  if (m === 'fever') moodEl.style.background = 'linear-gradient(180deg,rgba(255,222,110,.5),rgba(255,170,150,.26) 60%,rgba(255,214,90,.3))';
  moodEl.style.opacity = m === 'calm' ? 0 : 1;
}

/* ---------- 게임판 안 배경 ---------- */
/** 판 안의 풍경. 과일과 조준선이 또렷하도록 위쪽은 비우고 전체에 옅은 막을 씌운다 */
function paintBoardLand(g, W, H, th, dark, sun) {
  const P = sceneOf(th),
    K = landKit(g, W, H, P, 23),
    { wave, land, grad } = K,
    hz = H * 0.62;
  dark = dark || !!P.night;
  if (P.room) {
    // 판 안은 과일이 또렷해야 하므로 옅은 막을 한 겹 덮는다
    P.room === 'space' ? paintStation(K, W, H) : paintLab(g, W, H, dark);
    g.fillStyle = P.room === 'space' ? '#1d1a4e6e' : dark ? '#23214a40' : '#ffffff40';
    g.fillRect(0, 0, W, H);
    return sideShade(K, W, H, dark || P.room === 'space');
  }
  paintFar(K, W, H, P, hz, dark, dark ? null : sun ? [W * 0.13, H * 0.18, 26, H * 0.95] : [-W * 0.04, -H * 0.03, 10, H * 0.95]);
  const h1 = wave(H * (P.sea ? 0.72 : 0.69), H * 0.016, 5, 0.6),
    h2 = wave(H * 0.79, H * 0.02, 4, 2.6),
    h3 = wave(H * 0.91, H * 0.012, 3, 4.4);
  if (P.puffy) paintSkyGarden(K, W, H, hz, 0.8);
  land(h1, grad(H * 0.66, H * 0.82, P.hill[0], P.hill[1]), '#ffffff80', 3);
  if (P.puffy) puffRow(K, h1, W, W * 0.06);
  else K.orchard(h1, H * 0.775, 0.26, 0.42, 3);
  land(h2, grad(H * 0.77, H * 0.94, P.hill[1], P.hill[2]), '#ffffff80', 4);
  if (P.puffy) puffRow(K, h2, W, W * 0.09);
  else K.path(h2(W * 0.5) + 2, H * 1.02, 2, W * 0.09, P.snow ? '#e6edf8' : '#fdeccb', P.snow ? '#c6d5ea' : '#e2c795');
  for (const [x, z] of [[0.1, 0.95], [0.26, 0.7], [0.73, 0.68], [0.92, 1]]) K.tree(W * x, h2(W * x) + 14 * z, z);
  land(h3, grad(H * 0.9, H, P.hill[2], P.grass[0]), '#ffffff80', 4);
  if (dark) {
    paintNight(K, W, H, sun ? [W * 0.8, H * 0.24, 24, 0] : null, ['#242750', '#3a3768', '#4b4a80']);
    g.fillStyle = '#23214a70';
    g.fillRect(0, 0, W, H);
    if (P.festa)
      for (const [x, y, r, c] of [[0.2, 0.3, 46, '#ff9a8a'], [0.76, 0.24, 60, '#9fd8ff'], [0.5, 0.46, 38, '#ffd970']]) {
        K.halo(W * x, H * y, r * 1.3, c, '30');
        g.strokeStyle = c + '78';
        g.lineCap = 'round';
        for (let ring = 1; ring <= 3; ring++)
          for (let i = 0; i < 12 + ring * 2; i++) {
            const a = (i * TAU) / (12 + ring * 2) + ring * 0.2,
              R = (r * ring) / 3;
            g.lineWidth = 1.2 + ring * 0.4;
            g.beginPath();
            g.moveTo(W * x + Math.cos(a) * R * 0.76, H * y + Math.sin(a) * R * 0.76);
            g.lineTo(W * x + Math.cos(a) * R, H * y + Math.sin(a) * R);
            g.stroke();
          }
      }
  } else {
    if (!sun && !(P.snow && dayPart() === 0)) paintHour(K, W, H, dayPart());
    // 과일이 도드라지게 풍경 전체를 옅게
    g.fillStyle = P.snow ? grad(0, H, '#eaf6ff48', '#f3f9ff66', '#ffffff80') : grad(0, H, '#f3fbff50', '#fffaf078', '#fffaf08c'); // 눈밭에 크림색을 덮으면 회색이 된다
    g.fillRect(0, 0, W, H);
  }
  sideShade(K, W, H, dark);
}
/** 안쪽 벽 그늘: 상자 속에 담긴 듯한 깊이 */
function sideShade(K, W, H, dark) {
  const { g, grad } = K;
  for (const [x0, x1] of [[0, 26], [W, W - 26]]) {
    const f = g.createLinearGradient(x0, 0, x1, 0);
    f.addColorStop(0, dark ? '#0a082a55' : '#3a4a7030');
    f.addColorStop(1, '#3a4a7000');
    g.fillStyle = f;
    g.fillRect(Math.min(x0, x1), 0, 26, H);
  }
  g.fillStyle = grad(H - 34, H, '#3a4a7000', dark ? '#0a082a66' : '#2f4a4a38');
  g.fillRect(0, H - 34, W, 34);
}
/** 과일 연구소: 유리관, 과일 DNA 나선, 플라스크 선반 */
function paintLab(g, W, H, dark) {
  const K = landKit(g, W, H, SCENE.orchard, 7),
    { disc, grad, halo, ball } = K;
  g.fillStyle = grad(0, H, '#dff4f6', '#eaf2ff', '#d9e4f6');
  g.fillRect(0, 0, W, H);
  // 타일 벽
  g.strokeStyle = '#ffffffb0';
  g.lineWidth = 2;
  g.beginPath();
  for (let y = 20; y < H * 0.86; y += 52) g.moveTo(0, y), g.lineTo(W, y);
  for (let x = W * 0.1; x < W; x += W * 0.2) g.moveTo(x, 0), g.lineTo(x, H * 0.86);
  g.stroke();
  halo(W * 0.1, 0, H * 0.7, '#ffffff', 'e0');
  // 뒤쪽 큰 창과 과수원
  const wy = H * 0.24;
  g.save();
  g.beginPath();
  g.roundRect(W * 0.28, wy, W * 0.44, H * 0.2, 14);
  g.fillStyle = '#ffffff';
  g.lineWidth = 9;
  g.strokeStyle = '#c3d3e6';
  g.stroke();
  g.clip();
  g.fillStyle = grad(wy, wy + H * 0.2, '#b5e2fa', '#fff5df');
  g.fillRect(0, wy, W, H * 0.2);
  disc(W * 0.42, wy + H * 0.21, W * 0.2, '#bfe3a4', H * 0.06);
  disc(W * 0.64, wy + H * 0.215, W * 0.18, '#a5d68e', H * 0.07);
  K.tree(W * 0.38, wy + H * 0.175, 0.55);
  K.tree(W * 0.63, wy + H * 0.168, 0.62);
  g.restore();
  // 바닥
  g.fillStyle = grad(H * 0.86, H, '#c9d6ea', '#aebfda');
  g.fillRect(0, H * 0.86, W, H * 0.14);
  g.fillStyle = '#ffffff90';
  g.fillRect(0, H * 0.86, W, 3);
  // 과일이 떠 있는 유리관
  const tube = (x, w, y0, l, liq) => {
    const y1 = H * 0.9,
      metal = (y, h, m = 7) => {
        const f = g.createLinearGradient(x - w, 0, x + w, 0);
        f.addColorStop(0, '#ffffff');
        f.addColorStop(0.5, '#c4d0e4');
        f.addColorStop(1, '#8c9cbc');
        g.fillStyle = f;
        g.beginPath();
        g.roundRect(x - w / 2 - m, y, w + m * 2, h, 6);
        g.fill();
      };
    disc(x + 6, y1 + 17, w * 0.8, '#4a5a8030', 8);
    g.fillStyle = grad(y0, y1, liq + '30', liq + '88');
    g.fillRect(x - w / 2, y0, w, y1 - y0);
    halo(x, (y0 + y1) / 2, w * 0.9, '#ffffff', '90');
    drawFruit(g, l, x, (y0 + y1) / 2 + 8, w * 0.27, 0.2, { m: 4 });
    for (let i = 0; i < 9; i++) disc(x + (K.R() - 0.5) * w * 0.7, y0 + 12 + K.R() * (y1 - y0 - 20), 1.5 + K.R() * 3, '#ffffffb0');
    // 유리의 반사
    g.fillStyle = '#ffffff85';
    g.beginPath();
    g.roundRect(x - w / 2 + 5, y0 + 8, 5, (y1 - y0) * 0.72, 3);
    g.fill();
    g.fillStyle = '#ffffff50';
    g.fillRect(x + w / 2 - 6, y0 + 4, 3, y1 - y0 - 8);
    metal(y0 - 13, 17);
    metal(y1 - 3, 20, 9);
    disc(x, y1 + 7, 3.5, '#5fe0a0');
  };
  tube(W * 0.14, W * 0.17, H * 0.5, 2, '#ff9db8');
  tube(W * 0.86, W * 0.17, H * 0.46, 4, '#ffc86a');
  // DNA 나선: 두 가닥이 앞뒤로 엇갈리고, 가로대는 과일 색
  const cols = ['#7a92ff', '#f73a55', '#ff8f12', '#9a5ae0', '#4fc26a'],
    n = 22,
    dy = (H * 0.38) / n,
    at = (i, s) => [W * 0.5 + Math.sin(i * 0.52 + s) * W * 0.09, H * 0.49 + i * dy, Math.cos(i * 0.52 + s)];
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i, 0),
      [x2] = at(i, Math.PI);
    if (Math.abs(x - x2) < 14) continue;
    g.strokeStyle = cols[i % 5] + 'b8';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x2, y);
    g.stroke();
  }
  for (const front of [0, 1])
    for (let i = 0; i <= n; i += 0.5)
      for (const s of [0, Math.PI]) {
        const [x, y, z] = at(i, s);
        if (z > 0 === !!front) ball(x, y, 4.2 + z * 1.4, '#ffffff', s ? '#7fd0d8' : '#a9a0ec');
      }
  // 장치 받침
  g.fillStyle = grad(H * 0.88, H * 0.93, '#ffffff', '#9fb0cc');
  g.beginPath();
  g.roundRect(W * 0.5 - 46, H * 0.885, 92, 20, 9);
  g.fill();
  for (let i = 0; i < 4; i++) disc(W * 0.5 - 24 + i * 16, H * 0.885 + 10, 3.4, cols[i]);
  // 위 선반의 플라스크
  const shelf = H * 0.41;
  for (const [x0, flasks] of [[W * 0.02, ['#ff9db8', '#8fd0ff']], [W * 0.78, ['#ffd36a', '#a5e6a0']]]) {
    g.fillStyle = '#d3b08c';
    g.beginPath();
    g.roundRect(x0, shelf, W * 0.2, 6, 3);
    g.fill();
    flasks.forEach((c, i) => {
      const x = x0 + W * (0.055 + i * 0.09);
      g.beginPath();
      g.moveTo(x - 4, shelf - 34);
      g.lineTo(x - 4, shelf - 22);
      g.lineTo(x - 12, shelf - 3);
      g.quadraticCurveTo(x, shelf + 1, x + 12, shelf - 3);
      g.lineTo(x + 4, shelf - 22);
      g.lineTo(x + 4, shelf - 34);
      g.closePath();
      g.fillStyle = grad(shelf - 34, shelf, '#ffffffc0', '#ffffffc0', c, c);
      g.fill();
      g.strokeStyle = '#8fa3c4';
      g.lineWidth = 2;
      g.stroke();
    });
  }
  if (dark) {
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = grad(0, H, '#2f3266', '#4b4a86');
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    for (const [x, c] of [[0.14, '#ff9db8'], [0.5, '#8fe6f0'], [0.86, '#ffc86a']]) halo(W * x, H * 0.7, 90, c, '48');
    g.fillStyle = '#23214a55';
  } else g.fillStyle = '#f7fbff64';
  g.fillRect(0, 0, W, H);
}
