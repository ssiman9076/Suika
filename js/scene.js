/**
 * 화면 전체 배경: 과일 농장 풍경. 계절과 밤낮에 따라 바뀐다. 한 번만 그려 두므로 게임 속도에 영향이 없다
 */
const SCENE = {
  // 하늘 위, 아래, 먼 산, 언덕, 앞 풀밭, 풀밭 그늘, 나무, 나무 밝은 쪽
  summer: ['#8fd0ff', '#fff0cf', '#b4e0cf', '#a5dc8f', '#7cc96a', '#5fb257', '#4fae5b', '#7fd07a'],
  spring: ['#a9dcff', '#ffeaf0', '#cfe3ea', '#bfe7a5', '#97d67f', '#79c06a', '#ff9fbe', '#ffc9da'],
  autumn: ['#a8d2ef', '#ffe5b8', '#d9cbb8', '#efc877', '#dba45a', '#c08a45', '#e9762f', '#ffad4d'],
  winter: ['#9cc4ee', '#eef4ff', '#c9d9f0', '#e6effb', '#f6faff', '#cfdef2', '#3f8f78', '#6bb39a'],
  love: ['#ffb3cd', '#fff0e6', '#f6c6da', '#ffb9cf', '#ff9fbe', '#ee83a8', '#ff6f9c', '#ffa3c2'],
};
let sceneKey = '';
function drawScene() {
  const c = $('scene'),
    W = innerWidth,
    H = Math.max(innerHeight, 480),
    dark = COLORS.bg === '#1b1a2b',
    th = themeNow(),
    key = [W, H, dark, th].join();
  if (key === sceneKey) return;
  sceneKey = key;
  const q = Math.min(2, devicePixelRatio || 1),
    P = SCENE[th] || SCENE.summer,
    snow = th === 'winter';
  c.width = W * q;
  c.height = H * q;
  const g = c.getContext('2d');
  g.scale(q, q);
  let s = 11;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
    disc = (x, y, r, f, ry = r, a = 0) => {
      g.fillStyle = f;
      g.beginPath();
      g.ellipse(x, y, r, ry, a, 0, TAU);
      g.fill();
    },
    grad = (y0, y1, a, b) => {
      const k = g.createLinearGradient(0, y0, 0, y1);
      k.addColorStop(0, a);
      k.addColorStop(1, b);
      return k;
    };
  g.fillStyle = grad(0, H * 0.75, P[0], P[1]);
  g.fillRect(0, 0, W, H);
  // 해와 햇살
  const sx = W * 0.5,
    sy = H * 0.125;
  if (!dark) {
  g.save();
  g.translate(sx, sy);
  g.fillStyle = '#ffffff24';
  for (let i = 0; i < 12; i++) {
    g.rotate(TAU / 12);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(H, -H * 0.09);
    g.lineTo(H, H * 0.09);
    g.fill();
  }
  g.restore();
  disc(sx, sy, 48, '#fff6cf80');
  disc(sx, sy, 31, '#ffe48a');
  }
  const cloud = (x, y, z) => {
    for (const [f, dy] of [['#c9dcf0aa', 6], ['#ffffffee', 0]])
      for (const [a, b, r] of [[-34, 4, 15], [-12, -8, 22], [16, -3, 18], [36, 6, 12], [0, 8, 24]]) disc(x + a * z, y + (b + dy) * z, r * z, f, r * z * 0.8);
  };
  cloud(W * 0.16, H * 0.13, 0.9);
  cloud(W * 0.8, H * 0.09, 0.65);
  cloud(W * 0.95, H * 0.3, 0.8);
  cloud(W * 0.03, H * 0.42, 0.7);
  const hy = (base, a, f, p) => (x) => base + Math.sin((x / W) * f + p) * a,
    hill = (fn, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, fn(x));
      g.lineTo(W, H);
      g.fill();
    };
  hill(hy(H * 0.6, 26, 5, 0.4), P[2]);
  const mid = hy(H * 0.72, 20, 4.2, 2.4);
  hill(mid, grad(H * 0.68, H * 0.86, P[3], P[4]));
  // 밭이랑
  g.lineWidth = 3;
  g.strokeStyle = P[5] + '55';
  for (let i = -6; i < 14; i++) {
    g.beginPath();
    g.moveTo(W * 0.42 + i * 13, mid(W * 0.42 + i * 13) + 12);
    g.quadraticCurveTo(W * 0.4 + i * 32, H * 0.79, W * 0.36 + i * 66, H * 0.88);
    g.stroke();
  }
  const tree = (x, y, z) => {
    g.fillStyle = '#9a6b45';
    g.fillRect(x - 3.5 * z, y - 18 * z, 7 * z, 20 * z);
    if (snow) {
      for (let i = 0; i < 3; i++) {
        const w = (25 - i * 6) * z,
          t = y - (12 + i * 15) * z;
        for (const [f, k, d] of [[P[6], 1, 0], ['#ffffffe8', 0.62, -8 * z]]) {
          g.fillStyle = f;
          g.beginPath();
          g.moveTo(x - w * k, t + d);
          g.quadraticCurveTo(x, t + d + 5 * z, x + w * k, t + d);
          g.lineTo(x, t - 24 * z);
          g.fill();
        }
      }
      return;
    }
    for (const [a, b, r] of [[-15, -28, 15], [15, -28, 15], [0, -42, 19], [0, -26, 17]]) disc(x + a * z, y + b * z, r * z, P[6]);
    for (const [a, b, r] of [[-12, -34, 9], [5, -48, 10], [14, -33, 6]]) disc(x + a * z, y + b * z, r * z, P[7]);
    if (th === 'summer') for (const [a, b] of [[-8, -22], [9, -40], [16, -22]]) disc(x + a * z, y + b * z, 3.4 * z, '#ff5b62');
  };
  for (const [x, z] of [[0.05, 1], [0.15, 0.75], [0.62, 0.6], [0.7, 0.7], [0.97, 1.05]]) tree(W * x, mid(W * x) + 10, z);
  // 농장 집
  const bx = W * 0.83,
    by = mid(bx) + 14;
  g.fillStyle = '#fff3e0';
  g.fillRect(bx - 24, by - 32, 48, 34);
  g.fillStyle = '#00000012';
  g.fillRect(bx + 8, by - 32, 16, 34);
  g.fillStyle = snow ? '#ffffff' : th === 'love' ? '#ff6f9c' : '#ef6a55';
  g.beginPath();
  g.moveTo(bx - 32, by - 29);
  g.lineTo(bx, by - 56);
  g.lineTo(bx + 32, by - 29);
  g.fill();
  g.fillStyle = dark ? '#ffd76a' : '#8fc8ea';
  g.fillRect(bx - 16, by - 24, 12, 11);
  g.fillStyle = '#b57a4c';
  g.beginPath();
  g.roundRect(bx + 2, by - 22, 14, 24, [7, 7, 0, 0]);
  g.fill();
  // 울타리
  const fy = hy(H * 0.86, 5, 3, 1);
  g.fillStyle = '#fffaf0';
  for (let x = -4; x < W + 10; x += 24) {
    const y = fy(x);
    g.beginPath();
    g.moveTo(x, y + 4);
    g.lineTo(x, y - 20);
    g.lineTo(x + 5, y - 26);
    g.lineTo(x + 10, y - 20);
    g.lineTo(x + 10, y + 4);
    g.fill();
  }
  g.strokeStyle = '#fffaf0';
  g.lineWidth = 5;
  for (const d of [-15, -5]) {
    g.beginPath();
    for (let x = -8; x < W + 10; x += 8) g.lineTo(x, fy(x) + d);
    g.stroke();
  }
  // 앞 풀밭과 수박밭
  hill(fy, grad(H * 0.85, H, P[4], P[5]));
  for (let i = 0; i < 40; i++) {
    const x = R() * W,
      y = fy(x) + 8 + R() * (H - fy(x));
    if (snow) disc(x, y, 3 + R() * 6, '#dfe9f7', 2);
    else {
      g.strokeStyle = P[i % 2 ? 7 : 5] + (th === 'summer' || th === 'spring' ? '' : 'aa');
      if (th === 'spring' || th === 'love') g.strokeStyle = '#6bb75e';
      g.lineWidth = 2;
      g.lineCap = 'round';
      for (const d of [-4, 0, 4]) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + d, y - 8);
        g.stroke();
      }
    }
  }
  const melon = (x, y, r) => {
    disc(x, y + r * 0.85, r * 1.1, '#00000018', r * 0.25);
    disc(x, y, r, '#3fae55', r * 0.92);
    g.save();
    g.beginPath();
    g.ellipse(x, y, r, r * 0.92, 0, 0, TAU);
    g.clip();
    g.strokeStyle = '#1f7f3f';
    g.lineWidth = r * 0.17;
    for (const k of [-0.75, -0.3, 0.3, 0.75]) {
      g.beginPath();
      g.ellipse(x, y, Math.abs(k) * r, r * 0.95, 0, k < 0 ? 1.57 : -1.57, k < 0 ? 4.71 : 1.57);
      g.stroke();
    }
    g.restore();
    disc(x - r * 0.38, y - r * 0.42, r * 0.2, '#ffffff99', r * 0.12, -0.6);
    if (snow) disc(x, y - r * 0.78, r * 0.62, '#fff', r * 0.24);
  };
  const flower = (x, y, f) => {
    for (let i = 0; i < 5; i++) disc(x + Math.cos(i * 1.257) * 3.6, y + Math.sin(i * 1.257) * 3.6, 2.9, f);
    disc(x, y, 2.4, '#ffd84a');
  };
  melon(W * 0.09, H * 0.905, 19);
  melon(W * 0.2, H * 0.915, 12);
  melon(W * 0.9, H * 0.9, 16);
  if (!snow) for (let i = 0; i < 14; i++) flower(((i * 0.173 + 0.31) % 1) * W, H * (0.89 + ((i * 0.37) % 1) * 0.1), ['#ffffff', '#ffb3c9', '#fff0a0'][i % 3]);
  else {
    const x = W * 0.74,
      y = H * 0.895;
    disc(x, y, 15, '#fff');
    disc(x, y - 20, 11, '#fff');
    disc(x - 4, y - 22, 1.6, '#3a2a22');
    disc(x + 4, y - 22, 1.6, '#3a2a22');
    disc(x, y - 18, 3.4, '#ff8f3a', 1.6);
    g.fillStyle = '#e42950';
    g.fillRect(x - 10, y - 13, 20, 4.5);
  }
  if (dark) {
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = grad(0, H, '#22265a', '#4a4488');
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 46; i++) disc(R() * W, R() * H * 0.5, i % 6 ? 0.9 : 1.7, '#ffffffb0');
    disc(bx - 10, by - 18, 22, '#ffd76a30');
    // 초승달
    disc(sx, sy, 44, '#ffeec21c');
    g.fillStyle = '#ffeec2';
    g.beginPath();
    g.arc(sx, sy, 27, -1.9, 2.6);
    g.arc(sx - 11, sy - 7, 23, 2.05, -1.32, true);
    g.fill();
  }
}
addEventListener('resize', () => drawScene());
