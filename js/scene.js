/**
 * 화면 전체 배경: 과일 농장 풍경. 계절과 밤낮에 따라 바뀐다. 한 번만 그려 두므로 게임 속도에 영향이 없다
 * 과일이 잘 보이도록 크림빛이 섞인 옅은 색만 쓰고, 빛은 과일과 똑같이 왼쪽 위에서 온다
 */
const SCENE = {
  // 하늘 위, 아래, 먼 산, 언덕, 앞 풀밭, 풀밭 그늘, 나무, 나무 밝은 쪽
  summer: ['#a6dcfa', '#fff3dc', '#cfe9d8', '#cdeab0', '#a9dc93', '#7fc47c', '#74c280', '#b4e6a0'],
  spring: ['#c8e6fa', '#fff0ee', '#e2e4ec', '#d8efbd', '#b9e2a0', '#8fcb86', '#ffadc4', '#ffdce5'],
  autumn: ['#cfe3ea', '#fff0d2', '#ecdcc4', '#f6dca0', '#ebc07e', '#cd9a5c', '#f0935a', '#ffc983'],
  winter: ['#aed0f2', '#fbf6f2', '#dbe5f3', '#eef4fc', '#f9fbff', '#d3e0f0', '#6fae9a', '#a4d2bf'],
  love: ['#ffcbd8', '#fff3e6', '#fbd9e0', '#ffd3da', '#ffb9c6', '#f297ab', '#ff93ab', '#ffc4d0'],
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
    };
  g.fillStyle = grad(0, H * 0.66, P[0], P[1]);
  g.fillRect(0, 0, W, H);
  // 해와 햇살: 왼쪽 위
  const sx = W * 0.17,
    sy = H * 0.1;
  if (!dark) {
    halo(sx, sy, H * 0.55, '#fffaf0', 'c0');
    g.save();
    g.translate(sx, sy);
    g.fillStyle = '#ffffff1c';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(H, -H * 0.07);
      g.lineTo(H, H * 0.07);
      g.fill();
      g.rotate(TAU / 18);
    }
    g.restore();
    halo(sx, sy, 62, '#ffe9a0', 'cc');
    ball(sx, sy, 25, '#fffbe2', '#ffdf86');
  }
  const cloud = (x, y, z) => {
    const parts = [[-36, 5, 14], [-14, -7, 21], [14, -4, 18], [36, 6, 12], [0, 7, 22]];
    for (const [a, b, r] of parts) disc(x + (a + 2) * z, y + (b + 5) * z, r * z, snow ? '#c3d5ea66' : '#d8cfe044', r * z * 0.78);
    for (const [a, b, r] of parts) disc(x + a * z, y + b * z, r * z, '#ffffffee', r * z * 0.8);
    for (const [a, b, r] of parts.slice(1, 3)) disc(x + (a - 3) * z, y + (b - 3) * z, r * z * 0.6, '#ffffff', r * z * 0.42);
  };
  cloud(W * 0.55, H * 0.075, 0.75);
  cloud(W * 0.9, H * 0.15, 0.95);
  cloud(W * 0.04, H * 0.31, 0.8);
  cloud(W * 0.99, H * 0.4, 0.7);
  const hy = (base, a, f, p) => (x) => base + Math.sin((x / W) * f + p) * a,
    hill = (fn, col, rim) => {
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, fn(x));
      g.lineTo(W, H);
      g.fillStyle = col;
      g.fill();
      if (!rim) return;
      // 언덕마루에 닿은 빛
      g.strokeStyle = rim;
      g.lineWidth = 5;
      g.beginPath();
      for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, fn(x) + 2.5);
      g.stroke();
    };
  // 먼 산은 안개에 싸여 아래로 갈수록 옅다
  g.globalAlpha = 0.6;
  hill(hy(H * 0.56, 22, 6.4, 3.4), grad(H * 0.52, H * 0.68, P[2], P[1]));
  g.globalAlpha = 1;
  hill(hy(H * 0.62, 24, 5, 0.4), grad(H * 0.58, H * 0.74, P[2], P[3]), '#ffffff40');
  const mid = hy(H * 0.72, 20, 4.2, 2.4);
  hill(mid, grad(H * 0.69, H * 0.87, P[3], P[4]), '#ffffff66');
  // 밭이랑
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.strokeStyle = P[5] + '30';
  for (let i = -6; i < 14; i++) {
    g.beginPath();
    g.moveTo(W * 0.42 + i * 13, mid(W * 0.42 + i * 13) + 14);
    g.quadraticCurveTo(W * 0.4 + i * 32, H * 0.79, W * 0.36 + i * 66, H * 0.88);
    g.stroke();
  }
  const tree = (x, y, z) => {
    disc(x + 5 * z, y + 2 * z, 21 * z, P[5] + '55', 5 * z);
    g.fillStyle = '#b98d6c';
    g.beginPath();
    g.roundRect(x - 3.5 * z, y - 18 * z, 7 * z, 20 * z, 3 * z);
    g.fill();
    if (snow) {
      for (let i = 0; i < 3; i++) {
        const w = (25 - i * 6) * z,
          t = y - (12 + i * 15) * z;
        for (const [f, k, d] of [[grad(t - 24 * z, t, P[7], P[6]), 1, 0], ['#ffffffee', 0.62, -8 * z]]) {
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
    for (const [a, b, r] of [[15, -28, 15], [-15, -28, 15], [0, -26, 17], [1, -42, 19]]) ball(x + a * z, y + b * z, r * z, P[7], P[6]);
    if (th === 'summer') for (const [a, b] of [[-9, -24], [9, -40], [16, -23]]) ball(x + a * z, y + b * z, 3.6 * z, '#ffc2b4', '#ff7d7a');
  };
  for (const [x, z] of [[0.05, 1], [0.15, 0.75], [0.62, 0.6], [0.7, 0.7], [0.97, 1.05]]) tree(W * x, mid(W * x) + 10, z);
  // 농장 집
  const bx = W * 0.83,
    by = mid(bx) + 14,
    roof = snow ? ['#ffffff', '#ffb8ab'] : th === 'love' ? ['#ffb0c0', '#ff86a0'] : ['#ffa692', '#f27c70'];
  disc(bx + 6, by + 2, 34, P[5] + '55', 6);
  g.fillStyle = '#fff8ea';
  g.beginPath();
  g.roundRect(bx - 24, by - 32, 48, 34, 4);
  g.fill();
  g.fillStyle = '#c98d6a22';
  g.fillRect(bx + 6, by - 32, 18, 34);
  g.fillStyle = grad(by - 56, by - 28, ...roof);
  g.strokeStyle = g.fillStyle;
  g.lineWidth = 5;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(bx - 29, by - 31);
  g.lineTo(bx, by - 54);
  g.lineTo(bx + 29, by - 31);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = dark ? '#ffd76a' : '#a9d8ee';
  g.beginPath();
  g.roundRect(bx - 16, by - 24, 12, 11, 3);
  g.fill();
  g.fillStyle = '#c99570';
  g.beginPath();
  g.roundRect(bx + 2, by - 22, 14, 24, [7, 7, 0, 0]);
  g.fill();
  // 울타리: 끝이 둥근 흰 나무
  const fy = hy(H * 0.86, 5, 3, 1);
  for (const [col, o] of [['#b78f7a33', 2], ['#fffaf0', 0]]) {
    g.strokeStyle = g.fillStyle = col;
    g.lineWidth = 4.5;
    for (const d of [-15, -5]) {
      g.beginPath();
      for (let x = -8; x < W + 10; x += 8) g.lineTo(x + o, fy(x) + d + o);
      g.stroke();
    }
    for (let x = -4; x < W + 10; x += 26) {
      g.beginPath();
      g.roundRect(x + o, fy(x) - 25 + o, 10, 30, [5, 5, 0, 0]);
      g.fill();
    }
  }
  // 앞 풀밭과 수박밭
  hill(fy, grad(H * 0.855, H, P[4], P[5]), '#ffffff59');
  for (let i = 0; i < 34; i++) {
    const x = R() * W,
      y = fy(x) + 12 + R() * (H - fy(x));
    if (snow) disc(x, y, 3 + R() * 6, '#dfe9f7', 2);
    else {
      g.strokeStyle = P[i % 2 ? 3 : 5] + 'b0';
      if (th === 'love') g.strokeStyle = '#a5d59a';
      g.lineWidth = 2.4;
      for (const d of [-4, 0, 4]) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + d, y - 7 - (d ? 0 : 2));
        g.stroke();
      }
    }
  }
  // 게임 속 수박 그림에서 얼굴만 뺀 것
  const melon = (x, y, r, a) => {
    disc(x + r * 0.18, y + r * 0.86, r * 1.05, '#35503022', r * 0.24);
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.globalAlpha = 0.9;
    const k = (r * SPRITE_HALF) / 100;
    g.drawImage(fruitSprites[10], -k, -k, k * 2, k * 2);
    g.restore();
    if (snow) disc(x, y - r * 0.8, r * 0.6, '#fff', r * 0.24);
  };
  const flower = (x, y, f) => {
    for (let i = 0; i < 5; i++) disc(x + Math.cos(i * 1.257) * 3.6, y + Math.sin(i * 1.257) * 3.6, 2.9, f);
    disc(x, y, 2.4, '#ffdf7a');
  };
  g.imageSmoothingQuality = 'high';
  melon(W * 0.2, H * 0.913, 13, 0.3);
  melon(W * 0.09, H * 0.905, 20, -0.15);
  melon(W * 0.9, H * 0.9, 17, 0.2);
  if (!snow) for (let i = 0; i < 14; i++) flower(((i * 0.173 + 0.31) % 1) * W, H * (0.895 + ((i * 0.37) % 1) * 0.1), ['#ffffff', '#ffc4cf', '#fff3bd'][i % 3]);
  else {
    const x = W * 0.74,
      y = H * 0.895;
    ball(x, y, 15, '#ffffff', '#d9e5f3');
    ball(x, y - 20, 11, '#ffffff', '#dfe9f5');
    disc(x - 4, y - 22, 1.6, '#4a3a36');
    disc(x + 4, y - 22, 1.6, '#4a3a36');
    disc(x, y - 18, 3.4, '#ffab6a', 1.6);
    g.fillStyle = '#ff7d7a';
    g.beginPath();
    g.roundRect(x - 10.5, y - 13, 21, 5, 2.5);
    g.fill();
  }
  if (dark) {
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = grad(0, H, '#2b2c60', '#4c4684', '#565090');
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 46; i++) disc(R() * W, R() * H * 0.5, i % 6 ? 0.9 : 1.7, '#ffffffa0');
    halo(bx - 10, by - 18, 34, '#ffd76a', '66');
    // 초승달
    halo(sx, sy, 80, '#ffeec2', '3c');
    g.fillStyle = '#ffeec2';
    g.beginPath();
    g.arc(sx, sy, 25, -1.9, 2.6);
    g.arc(sx - 10, sy - 6.5, 21.3, 2.05, -1.32, true);
    g.fill();
  }
}
addEventListener('resize', () => drawScene());
