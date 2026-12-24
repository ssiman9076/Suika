/**
 * 과일 달리기 그리기: 네 곳의 풍경(겹겹이 다른 속도로 흐른다), 장애물, 달리는 동작, 효과
 * 풍경은 곳마다 한 번만 그려 두고 옆으로 밀면서 쓴다
 */
const RUN_STAGES = [
  { name: '햇살 과수원', sky: ['#5fbdf5', '#c9efff', '#fff6d8'], far: ['#a9d8e6', '#8cc7cf'], mid: ['#a8dd86', '#7fc668'], near: '#58ac52', top: '#7ed957', edge: '#4fb03c', soil: ['#b9794a', '#8d5632'], dot: '#d79a66' },
  { name: '노을 해변', sky: ['#ff8f70', '#ffc58a', '#fff0b8'], far: ['#e39aa5', '#c57f9b'], mid: ['#4fb8c9', '#2f95b3'], near: '#d8864e', top: '#ffe3a1', edge: '#f2c069', soil: ['#eab672', '#c98a4c'], dot: '#fff1cc' },
  { name: '눈꽃 마을', sky: ['#7fb2ee', '#cfe4fb', '#f6faff'], far: ['#d3e2f6', '#a9c3e6'], mid: ['#e8f1fc', '#c9dcf2'], near: '#4d9483', top: '#ffffff', edge: '#cfe2f6', soil: ['#a9bedb', '#7f97bd'], dot: '#dfeaf8' },
  { name: '별밤 축제', sky: ['#1b1b52', '#4a3a8c', '#c0679d'], far: ['#4b3f86', '#3a3272'], mid: ['#3d4a86', '#2f3a70'], near: '#26305f', top: '#5fd0a0', edge: '#37987a', soil: ['#5b4680', '#3c2f61'], dot: '#8a6fb8' },
];
const RUN_TW = 880; // 풍경 한 장의 너비. 이만큼 가면 되풀이된다
const runLayers = new Map();
const ell = (g, x, y, rx, ry, f, a = 0) => {
  g.fillStyle = f;
  g.beginPath();
  g.ellipse(x, y, rx, ry, a, 0, TAU);
  g.fill();
};
const vgrad = (g, y0, y1, ...c) => {
  const q = g.createLinearGradient(0, y0, 0, y1);
  c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v));
  return q;
};
const poly = (g, f, ...p) => {
  g.fillStyle = f;
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.fill();
};
const rr = (g, x, y, w, h, r, f) => {
  g.fillStyle = f;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
/** 풍경 소품. 모두 (x, y)가 바닥 가운데 */
const PROP = {
  tree(g, x, y, z, a, b, fruit) {
    rr(g, x - 7 * z, y - 62 * z, 14 * z, 64 * z, 4 * z, '#8a5a3a');
    rr(g, x - 7 * z, y - 62 * z, 5 * z, 64 * z, 4 * z, '#a87350');
    for (const [dx, dy, r] of [[-34, -78, 30], [34, -78, 30], [0, -112, 42], [0, -74, 36]]) ell(g, x + dx * z, y + dy * z, r * z, r * z * 0.94, a);
    for (const [dx, dy, r] of [[-28, -88, 20], [8, -124, 25], [32, -90, 16]]) ell(g, x + dx * z, y + dy * z, r * z, r * z * 0.9, b);
    if (fruit) for (const [dx, dy] of [[-36, -66], [-10, -92], [22, -112], [38, -70], [6, -58]]) {
      ell(g, x + dx * z, y + dy * z, 6.5 * z, 6.5 * z, fruit);
      ell(g, x + (dx - 2) * z, y + (dy - 2.5) * z, 2 * z, 1.5 * z, '#ffffffb0');
    }
  },
  pine(g, x, y, z, a, snow) {
    rr(g, x - 6 * z, y - 24 * z, 12 * z, 26 * z, 3, '#7b5a48');
    for (let i = 0; i < 4; i++) {
      const w = (50 - i * 10) * z,
        t = y - (20 + i * 30) * z;
      for (const [f, q, d] of [[a, 1, 0], [snow, 0.66, -13 * z]]) {
        g.fillStyle = f;
        g.beginPath();
        g.moveTo(x - w * q, t + d);
        g.quadraticCurveTo(x, t + d + 12 * z, x + w * q, t + d);
        g.lineTo(x, t - 46 * z);
        g.fill();
      }
    }
  },
  palm(g, x, y, z, a, b) {
    g.strokeStyle = '#a5683c';
    g.lineWidth = 11 * z;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 8 * z, y - 80 * z, x + 34 * z, y - 142 * z);
    g.stroke();
    g.strokeStyle = '#c68952';
    g.lineWidth = 3 * z;
    for (let i = 1; i < 7; i++) {
      const t = i / 7,
        X = x + (16 * t * (1 - t) + 34 * t * t) * z,
        Y = y - (160 * t * (1 - t) + 142 * t * t) * z;
      g.beginPath();
      g.moveTo(X - 5 * z, Y);
      g.lineTo(X + 5 * z, Y - 2 * z);
      g.stroke();
    }
    const X = x + 34 * z,
      Y = y - 142 * z;
    [[-78, 14], [-60, -30], [-14, -52], [40, -46], [76, -8], [64, 34], [-44, 44]].forEach(([dx, dy], i) => {
      g.fillStyle = i % 2 ? a : b;
      g.beginPath();
      g.moveTo(X, Y);
      g.quadraticCurveTo(X + dx * 0.5 * z, Y + (dy - 34) * z, X + dx * z, Y + dy * z);
      g.quadraticCurveTo(X + dx * 0.42 * z, Y + (dy - 6) * z, X, Y + 7 * z);
      g.fill();
    });
    ell(g, X - 7 * z, Y + 9 * z, 8 * z, 8 * z, '#7a4a28');
    ell(g, X + 9 * z, Y + 10 * z, 8 * z, 8 * z, '#8f5a33');
  },
  house(g, x, y, z, wall, roof, win, snow) {
    rr(g, x - 42 * z, y - 56 * z, 84 * z, 58 * z, 4, wall);
    g.fillStyle = '#00000014';
    g.fillRect(x + 14 * z, y - 56 * z, 28 * z, 58 * z);
    rr(g, x + 16 * z, y - 104 * z, 13 * z, 34 * z, 2, '#b0644a');
    poly(g, roof, x - 56 * z, y - 52 * z, x, y - 102 * z, x + 56 * z, y - 52 * z);
    if (snow) {
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(x - 60 * z, y - 50 * z);
      g.lineTo(x, y - 108 * z);
      g.lineTo(x + 60 * z, y - 50 * z);
      for (let i = 0; i < 4; i++) g.quadraticCurveTo(x + (46 - i * 30) * z, y - (i % 2 ? 80 : 74) * z, x + (30 - i * 30) * z, y - (i % 2 ? 58 : 66) * z);
      g.fill();
      rr(g, x + 13 * z, y - 108 * z, 19 * z, 8 * z, 4, '#fff');
    }
    for (const d of [-30, 10]) {
      rr(g, x + d * z, y - 42 * z, 20 * z, 18 * z, 3, '#fff');
      rr(g, x + (d + 2) * z, y - 40 * z, 16 * z, 14 * z, 2, win);
      g.fillStyle = '#fff';
      g.fillRect(x + (d + 9) * z, y - 41 * z, 2 * z, 16 * z);
    }
    rr(g, x - 8 * z, y - 30 * z, 16 * z, 32 * z, [8 * z, 8 * z, 0, 0], '#9a5d3c');
  },
  windmill(g, x, y, z) {
    poly(g, '#fff3e2', x - 24 * z, y, x - 15 * z, y - 92 * z, x + 15 * z, y - 92 * z, x + 24 * z, y);
    poly(g, '#00000012', x + 4 * z, y, x + 4 * z, y - 92 * z, x + 15 * z, y - 92 * z, x + 24 * z, y);
    g.fillStyle = '#ef6a55';
    g.beginPath();
    g.ellipse(x, y - 90 * z, 19 * z, 20 * z, 0, Math.PI, TAU);
    g.fill();
    rr(g, x - 7 * z, y - 26 * z, 14 * z, 26 * z, [7, 7, 0, 0], '#9a5d3c');
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(x, y - 92 * z);
      g.rotate(i * 1.571 + 0.5);
      rr(g, -2 * z, 0, 4 * z, 56 * z, 2, '#8a5a3a');
      rr(g, 2 * z, 14 * z, 15 * z, 42 * z, 2, '#fffaf0');
      g.restore();
    }
    ell(g, x, y - 92 * z, 5 * z, 5 * z, '#8a5a3a');
  },
  parasol(g, x, y, z, a) {
    g.save();
    g.translate(x, y);
    g.rotate(0.12);
    rr(g, -2.5 * z, -88 * z, 5 * z, 90 * z, 2, '#fff');
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#fff' : a;
      g.beginPath();
      g.moveTo(0, -96 * z);
      g.arc(0, -66 * z, 52 * z, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6);
      g.fill();
    }
    g.restore();
    rr(g, x - 60 * z, y - 9 * z, 52 * z, 7 * z, 3, a);
    rr(g, x - 66 * z, y - 26 * z, 8 * z, 26 * z, 3, a);
  },
  stall(g, x, y, z, a) {
    rr(g, x - 48 * z, y - 82 * z, 6 * z, 84 * z, 2, '#7a5638');
    rr(g, x + 42 * z, y - 82 * z, 6 * z, 84 * z, 2, '#7a5638');
    rr(g, x - 42 * z, y - 74 * z, 84 * z, 40 * z, 2, '#ffd98a');
    rr(g, x - 50 * z, y - 36 * z, 100 * z, 38 * z, 4, '#a8683f');
    rr(g, x - 50 * z, y - 38 * z, 100 * z, 8 * z, 3, '#c98a55');
    [-32, -11, 10, 31].forEach((d, i) => ell(g, x + d * z, y - 45 * z, 9 * z, 9 * z, ['#ff5b62', '#ffa63d', '#8a5bd0', '#5fc46a'][i]));
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#fff' : a;
      g.beginPath();
      g.moveTo(x + (-48 + i * 16) * z, y - 98 * z);
      g.lineTo(x + (-32 + i * 16) * z, y - 98 * z);
      g.lineTo(x + (-36 + i * 18) * z, y - 74 * z);
      g.arc(x + (-45 + i * 18) * z, y - 74 * z, 9 * z, 0, Math.PI);
      g.fill();
    }
  },
  lantern(g, x, y, z, a) {
    ell(g, x, y, 26 * z, 26 * z, a + '35');
    ell(g, x, y, 11 * z, 13 * z, a);
    ell(g, x - 3 * z, y - 2 * z, 4 * z, 8 * z, '#ffffff80');
    rr(g, x - 6 * z, y - 15 * z, 12 * z, 4 * z, 1, '#6a3a2a');
    rr(g, x - 6 * z, y + 11 * z, 12 * z, 4 * z, 1, '#6a3a2a');
  },
  fence(g, x, y, col) {
    for (const d of [-20, -9]) rr(g, x - 34, y + d, 68, 5, 2, col);
    for (const d of [-26, -4, 18]) poly(g, col, x + d, y + 2, x + d, y - 27, x + d + 5, y - 33, x + d + 10, y - 27, x + d + 10, y + 2);
  },
};
/** 풍경 한 겹을 그려 둔 캔버스. i: 0 먼 산, 1 가운데, 2 가까운 나무, 3 땅 */
function runLayer(st, i, k, low) {
  const key = [st, i, k.toFixed(3), low].join();
  if (runLayers.has(key)) return runLayers.get(key);
  if (runLayers.size > 12) runLayers.clear();
  const P = RUN_STAGES[st],
    h = [340, 250, 260, 330][i],
    up = [0, 60, 90, 0][i], // 키 큰 소품이 잘리지 않게 위쪽에 남겨 두는 자리
    q = k * (low ? 0.6 : i < 2 ? 0.75 : 1),
    c = document.createElement('canvas');
  c.width = Math.round(RUN_TW * q);
  c.height = Math.round((h + up) * q);
  c.up = up;
  const g = c.getContext('2d');
  g.scale(c.width / RUN_TW, q);
  g.translate(0, up);
  g.lineJoin = g.lineCap = 'round';
  let s = 7 + st * 31 + i * 7;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
    // 가장자리에 걸친 것은 반대쪽에도 그려서 이음매를 없앤다
    each = (list, fn) => list.forEach((a) => [-RUN_TW, 0, RUN_TW].forEach((o) => a[0] + o > -190 && a[0] + o < RUN_TW + 190 && fn(a[0] + o, ...a.slice(1)))),
    land = (base, amp, n, f, ph = 0) => {
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= RUN_TW; x += 8) g.lineTo(x, base - Math.sin((x / RUN_TW) * TAU * n + ph) * amp - Math.sin((x / RUN_TW) * TAU * (n + 2) + ph * 2) * amp * 0.35);
      g.lineTo(RUN_TW, h);
      g.fill();
    };
  if (i === 0) {
    if (st === 1) {
      // 바다 건너 섬과 돛단배
      each([[120, 1], [560, 1.4]], (x, z) => {
        ell(g, x, 262, 120 * z, 58 * z, P.far[0]);
        ell(g, x + 50 * z, 266, 80 * z, 40 * z, P.far[1]);
      });
      g.fillStyle = vgrad(g, 255, 340, '#ffb98a', '#4fb8c9');
      g.fillRect(0, 258, RUN_TW, 90);
      for (let n = 0; n < 46; n++) rr(g, R() * RUN_TW, 264 + R() * 70, 14 + R() * 30, 2, 1, '#ffffff70');
      each([[330, 1], [780, 0.7]], (x, z) => {
        poly(g, '#fff', x, 262 - 70 * z, x, 262 - 12 * z, x - 34 * z, 262 - 12 * z);
        poly(g, '#ffe0d0', x + 4, 262 - 58 * z, x + 4, 262 - 12 * z, x + 28 * z, 262 - 12 * z);
        poly(g, '#c4574a', x - 38 * z, 262 - 8 * z, x + 34 * z, 262 - 8 * z, x + 22 * z, 262 + 8 * z, x - 26 * z, 262 + 8 * z);
      });
    } else {
      const peaks = st === 0 ? [[90, 150, 190], [300, 200, 230], [520, 140, 180], [720, 190, 220]] : [[60, 210, 190], [250, 270, 210], [450, 190, 180], [640, 285, 230], [820, 200, 170]];
      each(peaks, (x, ph, w) => {
        poly(g, P.far[0], x - w, h, x, h - ph, x + w, h);
        poly(g, P.far[1], x, h - ph, x + w, h, x + w * 0.2, h, x - w * 0.08, h - ph * 0.55);
        if (st === 2) poly(g, '#fff', x, h - ph, x - w * 0.3, h - ph * 0.7, x - w * 0.12, h - ph * 0.76, x, h - ph * 0.64, x + w * 0.13, h - ph * 0.77, x + w * 0.3, h - ph * 0.7);
      });
      if (st === 0)
        // 열기구
        each([[410, 60]], (x, y) => {
          for (const [w, f] of [[34, '#ff6f61'], [22, '#fff3d6'], [9, '#ff6f61']]) ell(g, x, y, w, 40, f);
          poly(g, '#c4574a', x - 14, y + 34, x + 14, y + 34, x + 9, y + 46, x - 9, y + 46);
          rr(g, x - 9, y + 54, 18, 14, 3, '#a8683f');
          g.strokeStyle = '#8a5a3a';
          g.lineWidth = 1.5;
          g.strokeRect(x - 8, y + 44, 16, 11);
        });
    }
  } else if (i === 1) {
    if (st === 1) {
      g.fillStyle = vgrad(g, 150, 250, '#58c4cf', '#2f95b3');
      g.fillRect(0, 158, RUN_TW, 100);
      for (let r = 0; r < 4; r++) {
        g.strokeStyle = '#ffffff90';
        g.lineWidth = 3;
        g.beginPath();
        for (let x = 0; x <= RUN_TW; x += 8) g.lineTo(x, 168 + r * 20 + Math.sin((x / RUN_TW) * TAU * 14 + r) * 3);
        g.stroke();
      }
    } else {
      land(130, 22, 2, vgrad(g, 90, 250, P.mid[0], P.mid[1]));
      if (st === 0) {
        // 밭이랑과 풍차
        g.strokeStyle = '#ffffff40';
        g.lineWidth = 4;
        for (let x = 20; x < RUN_TW; x += 34) {
          g.beginPath();
          g.moveTo(x, 172);
          g.lineTo(x - 26, 250);
          g.stroke();
        }
        each([[170, 1], [650, 0.8]], (x, z) => PROP.windmill(g, x, 132, z));
        each([[330, '#fff0dd', '#ef6a55'], [480, '#ffe3c4', '#5f9ee0']], (x, a, b) => PROP.house(g, x, 142, 0.62, a, b, '#8fc8ea'));
        each([[60], [270], [410], [560], [760], [830]], (x) => PROP.tree(g, x, 146, 0.42, '#5fb257', '#86cf72'));
      } else if (st === 2) {
        each([[110, '#ffd9b8', '#d9534f'], [240, '#cfe3ff', '#4f7fc4'], [470, '#ffe9c0', '#4f9e78'], [620, '#ffd0d0', '#8a5bb0'], [790, '#e6dcff', '#d9534f']], (x, a, b) => PROP.house(g, x, 150, 0.8, a, b, '#ffd76a', 1));
        each([[30], [175], [350], [400], [550], [710], [860]], (x) => PROP.pine(g, x, 152, 0.62, '#4d9483', '#f4f9ff'));
      } else {
        each([[150, 1], [600, 1.15]], (x, z) => {
          // 대관람차
          const y = 60;
          g.strokeStyle = '#8f86d6';
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(x - 30, 150);
          g.lineTo(x, y);
          g.lineTo(x + 30, 150);
          g.moveTo(x + 52 * z, y);
          g.arc(x, y, 52 * z, 0, TAU);
          g.stroke();
          g.lineWidth = 2;
          for (let n = 0; n < 8; n++) {
            const X = x + Math.cos(n * 0.785) * 52 * z,
              Y = y + Math.sin(n * 0.785) * 52 * z;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(X, Y);
            g.stroke();
            ell(g, X, Y + 6, 9, 9, ['#ff7fa5', '#ffd84a', '#7fe0c0', '#8fb8ff'][n % 4]);
          }
        });
        each([[60], [330], [420], [760]], (x) => PROP.tree(g, x, 140, 0.6, '#3a4a8c', '#4d61aa'));
      }
    }
  } else if (i === 2) {
    const y = 258;
    if (st === 0) {
      each([[70, 1.15], [300, 0.95], [520, 1.25], [760, 1]], (x, z) => PROP.tree(g, x, y, z, '#4aa84f', '#74cd66', x > 400 && x < 600 ? '#ffb23d' : '#ff4f57'));
      for (let x = 34; x < RUN_TW; x += 68) if (x % 5) PROP.fence(g, Math.round(x), y, '#fffaf0');
      each([[190], [430], [650]], (x) => {
        ell(g, x, y - 8, 46, 24, '#5cb858');
        for (let n = 0; n < 7; n++) ell(g, x - 34 + n * 11, y - 18 + (n % 3) * 8, 4, 4, ['#fff', '#ffb3c9', '#ffe07a'][n % 3]);
      });
    } else if (st === 1) {
      each([[60, 1.35], [470, 1.5], [700, 1.2]], (x, z) => PROP.palm(g, x, y, z, '#3aa06a', '#5cc07f'));
      each([[260, '#ff6f8a'], [620, '#4fa3ff']], (x, a) => PROP.parasol(g, x, y, 1.15, a));
      each([[370, 0]], (x) => {
        poly(g, '#eab672', x - 44, y, x - 34, y - 34, x + 34, y - 34, x + 44, y);
        for (const d of [-30, 0, 30]) rr(g, x + d - 9, y - 54, 18, 54, 2, '#f2c98a');
        poly(g, '#ff6f61', x, y - 80, x + 20, y - 72, x, y - 64);
        rr(g, x - 1, y - 82, 2.5, 30, 1, '#8a5a3a');
      });
    } else if (st === 2) {
      each([[50, 1.25], [210, 0.95], [470, 1.35], [600, 0.9], [800, 1.15]], (x, z) => PROP.pine(g, x, y, z, '#3f8f7c', '#ffffff'));
      each([[340], [700]], (x) => {
        for (const [d, r] of [[-22, 24], [-60, 18], [-88, 13]]) {
          ell(g, x, y + d, r, r, '#fff');
          ell(g, x + r * 0.35, y + d + r * 0.2, r * 0.6, r * 0.7, '#dbe8f8');
        }
        for (const d of [-5, 5]) ell(g, x + d, y - 91, 1.8, 1.8, '#3a2a22');
        poly(g, '#ff8f3a', x, y - 88, x + 13, y - 85, x, y - 83);
        rr(g, x - 14, y - 78, 28, 7, 3, '#e42950');
        rr(g, x - 12, y - 118, 24, 18, 2, '#4a4458');
        rr(g, x - 17, y - 102, 34, 4, 2, '#4a4458');
      });
      for (let n = 0; n < 9; n++) each([[n * 98 + 20]], (x) => ell(g, x, y + 4, 60, 16, '#fff'));
    } else {
      each([[90, '#ff6f8a'], [400, '#ffa63d'], [690, '#6fb0ff']], (x, a) => PROP.stall(g, x, y, 1.15, a));
      each([[240, 1.1], [560, 1.25], [840, 1]], (x, z) => PROP.tree(g, x, y, z, '#33427e', '#4a5ea3'));
      // 줄에 매단 등불
      g.strokeStyle = '#c9b8ff70';
      g.lineWidth = 2;
      for (let n = 0; n < 4; n++) {
        const x = n * 220;
        g.beginPath();
        g.moveTo(x, 34);
        g.quadraticCurveTo(x + 110, 100, x + 220, 34);
        g.stroke();
        for (const t of [0.2, 0.4, 0.6, 0.8]) PROP.lantern(g, x + 220 * t, 34 + 132 * t * (1 - t) + 12, 0.85, ['#ff7a5a', '#ffd04a', '#ff8fc0'][(n + t * 5) % 3 | 0]);
      }
    }
  } else {
    // 땅: 위쪽 풀(모래, 눈), 흙, 그 속의 과일 화석과 돌
    g.fillStyle = vgrad(g, 20, 300, ...P.soil);
    g.fillRect(0, 10, RUN_TW, h);
    for (let n = 0; n < 34; n++) {
      const x = 14 + R() * (RUN_TW - 28);
      ell(g, x, 66 + R() * 250, 5 + R() * 11, 4 + R() * 6, P.dot + '66', R());
    }
    each([[130, 128], [390, 100], [640, 140], [800, 96]], (x, y) => {
      // 땅속에 묻힌 수박 조각
      g.save();
      g.translate(x, y);
      g.rotate(x % 3 - 0.8);
      g.globalAlpha = 0.55;
      for (const [r, f] of [[27, P.soil[1]], [21, P.dot]]) {
        g.fillStyle = f;
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI);
        g.fill();
      }
      for (const d of [-10, 0, 10]) ell(g, d, 8 - Math.abs(d) * 0.2, 2, 3.2, P.soil[1]);
      g.restore();
    });
    g.fillStyle = P.edge;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(RUN_TW, 0);
    g.lineTo(RUN_TW, 26);
    for (let x = RUN_TW; x > 0; x -= 22) g.quadraticCurveTo(x - 11, x % 44 ? 52 : 40, x - 22, 26);
    g.fill();
    rr(g, 0, 0, RUN_TW, 20, 0, P.top);
    g.fillStyle = '#ffffff70';
    g.fillRect(0, 0, RUN_TW, 4);
    if (st === 0 || st === 3)
      for (let x = 6; x < RUN_TW; x += 18) {
        g.fillStyle = x % 4 ? P.edge : P.top;
        g.beginPath();
        g.moveTo(x, 13);
        g.lineTo(x + 3, 5);
        g.lineTo(x + 6, 13);
        g.fill();
      }
    else for (let n = 0; n < 40; n++) ell(g, R() * RUN_TW, 6 + R() * 11, 3, 1.6, P.edge);
  }
  runLayers.set(key, c);
  return c;
}
function drawRunScene(g, st, W, H, G, k, s, calm) {
  const P = RUN_STAGES[st],
    t = calm ? 0 : s.t;
  g.fillStyle = vgrad(g, 0, G, ...P.sky);
  g.fillRect(-20, 0, W + 40, H);
  if (st === 3) {
    for (let i = 0; i < 40; i++) {
      g.globalAlpha = 0.45 + 0.45 * Math.sin(t * 2 + i * 1.7);
      ell(g, (i * 83.7) % W, (i * 47.3) % (G * 0.6), i % 5 ? 1.4 : 2.4, i % 5 ? 1.4 : 2.4, '#fff');
    }
    g.globalAlpha = 1;
    ell(g, W * 0.76, G * 0.2, 64, 64, '#fff3c418');
    ell(g, W * 0.76, G * 0.2, 38, 38, '#fff1bd');
    for (const [a, b, r] of [[-12, -8, 7], [10, 10, 9], [12, -14, 5]]) ell(g, W * 0.76 + a, G * 0.2 + b, r, r, '#f0d98c');
    // 불꽃놀이
    if (!calm && !perf.low)
      for (let n = 0; n < 2; n++) {
        const T = (t * 0.45 + n * 0.5) % 1,
          seed = Math.floor(t * 0.45 + n * 0.5) * 7 + n * 3,
          x = 60 + ((seed * 97) % (W - 160)),
          y = G * (0.14 + ((seed * 31) % 20) / 100);
        g.globalAlpha = (1 - T) * 0.9;
        for (let i = 0; i < 14; i++) ell(g, x + Math.cos(i * 0.449) * 62 * T ** 0.5, y + Math.sin(i * 0.449) * 62 * T ** 0.5 + T * T * 22, 3 * (1 - T) + 0.8, 3 * (1 - T) + 0.8, ['#ffd84a', '#ff7fa5', '#7fe0ff'][seed % 3]);
      }
    g.globalAlpha = 1;
  } else {
    const x = st === 1 ? W * 0.62 : W * 0.78,
      y = st === 1 ? G - 210 : G * 0.17;
    g.save();
    g.translate(x, y);
    g.rotate(t * 0.03);
    g.fillStyle = '#ffffff1c';
    for (let i = 0; i < 10; i++) {
      g.rotate(TAU / 10);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(700, -80);
      g.lineTo(700, 80);
      g.fill();
    }
    g.restore();
    ell(g, x, y, 62, 62, '#fff6cf60');
    ell(g, x, y, 42, 42, st === 1 ? '#ffd56a' : '#fff0a8');
    for (let i = 0; i < 5; i++) {
      const X = ((((i * 173 - s.x * 0.05 - t * 5) % 620) + 620) % 620) - 90,
        Y = G * (0.1 + ((i * 3) % 5) * 0.09),
        z = 0.7 + (i % 3) * 0.22;
      for (const [f, d] of [['#b9d6ee70', 6], ['#ffffffe8', 0]]) for (const [a, b, r] of [[-32, 5, 16], [-10, -7, 24], [18, -2, 19], [38, 7, 13]]) ell(g, X + a * z, Y + (b + d) * z, r * z, r * z * 0.8, f);
    }
  }
  const low = perf.low;
  [[0.1, 340, G - 60], [0.28, 250, G + 6], [0.55, 260, G + 2]].forEach(([sp, h, bottom], i) => {
    const c = runLayer(st, i, k, low),
      off = (s.x * sp) % RUN_TW;
    if (i === 2) {
      // 먼 풍경과 가까운 나무 사이의 옅은 안개
      g.fillStyle = vgrad(g, G - 330, G, P.sky[2] + '00', P.sky[2] + '50');
      g.fillRect(-20, G - 330, W + 40, 332);
    }
    if (i === 0) {
      g.fillStyle = st === 1 ? '#4fb8c9' : P.far[1];
      g.fillRect(-20, bottom - 2, W + 40, 80);
    }
    for (let x = -off; x < W + 20; x += RUN_TW) g.drawImage(c, x - 0.3, bottom - h - c.up, RUN_TW + 0.6, h + c.up);
  });
}
function drawRunGround(g, st, W, H, G, k, s) {
  const c = runLayer(st, 3, k, perf.low);
  for (let x = -(s.x % RUN_TW); x < W + 20; x += RUN_TW) g.drawImage(c, x - 0.3, G, RUN_TW + 0.6, 330);
  // 구덩이는 땅을 파내고 안쪽을 그린다
  for (const o of s.obs) {
    if (o.k !== 4) continue;
    const x = o.x - s.x + RUN.at;
    if (x > W + 30 || x + o.w < -30) continue;
    g.fillStyle = vgrad(g, G, G + 190, st === 1 ? '#7fd8e0' : '#4a2f4f', st === 1 ? '#1f7f9f' : '#1c1226');
    g.beginPath();
    g.moveTo(x, G - 1);
    g.lineTo(x + o.w, G - 1);
    g.lineTo(x + o.w - 7, H);
    g.lineTo(x + 7, H);
    g.fill();
    g.strokeStyle = RUN_STAGES[st].edge;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x - 1, G + 4);
    g.lineTo(x + 4, G + 34);
    g.moveTo(x + o.w + 1, G + 4);
    g.lineTo(x + o.w - 4, G + 34);
    g.stroke();
    if (st === 1) {
      g.strokeStyle = '#ffffffb0';
      g.lineWidth = 3;
      g.beginPath();
      for (let q = 6; q <= o.w - 6; q += 4) g.lineTo(x + q, G + 46 + Math.sin(q / 9 + s.t * 5) * 3);
      g.stroke();
    } else
      for (let q = 12; q < o.w - 8; q += 17) poly(g, '#ffffff38', x + q - 7, G + 96, x + q, G + 62, x + q + 7, G + 96);
  }
}
const OBS_INK = '#5b3216';
function drawRunObs(g, o, x, G, s, st, calm) {
  const cx = x + o.w / 2,
    t = calm ? 0 : s.t,
    shadow = (w) => ell(g, cx, G + 5, w, 5, '#00000026');
  if (o.k < 2) {
    shadow(o.w * 0.72);
    for (let i = 0, y = G; y > G - o.h + 1; y -= 39, i++) {
      rr(g, x - 1, y - 39, o.w + 2, 39, 6, OBS_INK);
      rr(g, x + 2, y - 36, o.w - 4, 33, 4, '#e0a05a');
      rr(g, x + 2, y - 36, o.w - 4, 9, 3, '#f3c07c');
      rr(g, x + 2, y - 25, o.w - 4, 9, 2, '#d08d47');
      g.save();
      g.translate(cx, y - 19);
      g.rotate(i % 2 ? -0.75 : 0.75);
      rr(g, -20, -3.5, 40, 7, 2, '#f3c07c');
      g.restore();
      for (const d of [6, o.w - 6]) ell(g, x + d, y - 31, 1.8, 1.8, OBS_INK);
    }
    // 높은 상자 위에는 화난 고추
    if (o.k === 1) {
      const y = G - o.h - 4;
      ell(g, cx, y - 2, 13, 11, '#ff4d4d');
      ell(g, cx - 4, y - 6, 4, 2.5, '#ffffff90', -0.5);
      rr(g, cx - 3, y - 18, 6, 8, 3, '#3fa552');
      for (const d of [-1, 1]) {
        ell(g, cx + d * 5, y - 1, 2, 2.6, '#3a1a14');
        g.strokeStyle = '#3a1a14';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(cx + d * 9, y - 7);
        g.lineTo(cx + d * 3, y - 4);
        g.stroke();
      }
    }
  } else if (o.k === 2) {
    g.fillStyle = '#a3163a';
    g.beginPath();
    g.ellipse(cx, G + 7, o.w / 2 + 9, 13, 0, 0, TAU);
    g.fill();
    ell(g, cx, G + 4, o.w / 2 + 6, 10, '#f0385f');
    ell(g, cx - o.w * 0.18, G + 1, o.w * 0.2, 3, '#ffa3b6');
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.9 + i * 0.37) % 1,
        X = x + o.w * (0.2 + i * 0.3);
      g.globalAlpha = 1 - p;
      ell(g, X, G - p * 16, 3 + p * 4, 3 + p * 4, '#ff7b95');
      g.globalAlpha = 1;
    }
    // 쓰러진 잼 병
    g.save();
    g.translate(x - 2, G - 8);
    g.rotate(-1.35);
    rr(g, -11, -14, 22, 27, 6, '#ffffffc0');
    rr(g, -9, -6, 18, 17, 4, '#f0385f');
    rr(g, -10, -19, 20, 7, 3, '#ffd15c');
    g.restore();
  } else if (o.k === 3) {
    const y = G - o.y - o.h / 2 + Math.sin(t * 6 + o.id) * 4;
    ell(g, cx, G + 5, 15, 4, '#00000020');
    for (const [q, a] of [[-4, -0.5], [9, 0.35]]) ell(g, cx + q, y - 20, 8, 15 + (calm ? 0 : Math.sin(s.t * 60) * 4), '#e6f6ffd8', a);
    poly(g, '#4a3222', cx + 21, y - 4, cx + 33, y, cx + 21, y + 5);
    g.save();
    g.beginPath();
    g.ellipse(cx, y, 24, 17, 0, 0, TAU);
    g.fillStyle = '#ffd23c';
    g.fill();
    g.clip();
    g.fillStyle = '#4a3222';
    g.fillRect(cx - 1, y - 20, 7, 40);
    g.fillRect(cx + 11, y - 20, 7, 40);
    ell(g, cx - 4, y - 11, 16, 5, '#ffffff60');
    g.restore();
    g.strokeStyle = '#4a3222';
    g.lineWidth = 2.5;
    for (const d of [-14, -7]) {
      g.beginPath();
      g.moveTo(cx + d, y - 14);
      g.quadraticCurveTo(cx + d - 3, y - 25, cx + d - 9, y - 26);
      g.stroke();
      ell(g, cx + d - 9, y - 26, 2.6, 2.6, '#4a3222');
    }
    g.beginPath();
    g.moveTo(cx - 20, y - 9);
    g.lineTo(cx - 12, y - 6);
    g.stroke();
    ell(g, cx - 14, y - 1, 2.6, 3.2, '#4a3222');
    ell(g, cx - 9, y + 5, 3.5, 2, '#ff9c7a');
  } else if (o.k === 5) {
    // 위에서 내려온 포도 덩굴
    const sway = Math.sin(t * 1.6 + o.id) * 3,
      bot = G - o.y;
    g.strokeStyle = '#4d8a3c';
    g.lineWidth = 9;
    for (const d of [-13, 13]) {
      g.beginPath();
      g.moveTo(cx + d, -10);
      g.quadraticCurveTo(cx + d * 2 + sway, bot - 330, cx + d * 0.5, bot - 196);
      g.stroke();
    }
    const n = [4, 5, 5, 5, 4, 4, 3, 1];
    n.forEach((m, r) => {
      const y = bot - 184 + r * 24.4;
      for (let i = 0; i < m; i++) {
        const X = cx + (i - (m - 1) / 2) * 15.5 + (sway * r) / 7;
        ell(g, X, y, 11.5, 12.5, '#4b2a86');
        ell(g, X, y - 1, 10, 11, (r + i) % 2 ? '#8a55d6' : '#7a45c6');
        ell(g, X - 3, y - 5, 3.2, 2.4, '#ffffff90', -0.6);
      }
    });
    for (const [d, y, a] of [[-34, -196, -0.5], [34, -200, 0.5], [0, -212, 0]]) {
      ell(g, cx + d, bot + y, 26, 15, '#3f8f3a', a);
      ell(g, cx + d - 3, bot + y - 3, 19, 9, '#66bb52', a);
    }
    // 졸린 얼굴
    const fy = bot - 74;
    for (const d of [-11, 11]) {
      ell(g, cx + d, fy, 7, 7.5, '#fff');
      ell(g, cx + d - 2, fy + 2, 3.2, 4, '#2a1840');
      g.strokeStyle = '#2a1840';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx + d * 1.7, fy - 13);
      g.lineTo(cx + d * 0.4, fy - 8);
      g.stroke();
    }
    ell(g, cx, fy + 15, 6, 4, '#2a1840');
  } else if (o.k === 6) {
    // 흙더미가 들썩이다가 가까이 가면 튀어나온다
    const near = o.x - s.x < runSpeed(s.x) * 0.95;
    o.up = calm ? 1 : Math.min(1, (o.up || 0) + (near ? 0.09 : 0));
    const p = o.up ? easeBack(o.up) : 0,
      y = G - 46 * p + 6;
    g.save();
    g.beginPath();
    g.rect(x - 30, G - 90, o.w + 60, 94);
    g.clip();
    rr(g, cx - 18, y, 36, 70, 18, '#7b5a4a');
    ell(g, cx, y + 27, 12, 13, '#a98672');
    ell(g, cx - 3, y + 15, 6, 4.6, '#ff8fa0');
    for (const d of [-9, 5]) ell(g, cx + d, y + 9, 2.2, 2.8, '#2a1a14');
    rr(g, cx - 6, y + 20, 7, 5, 1, '#fff');
    for (const d of [-20, 20]) ell(g, cx + d, y + 26, 6, 8, '#ff9fae', d > 0 ? 0.5 : -0.5);
    ell(g, cx, y + 1, 20, 7, '#ffcf3a');
    rr(g, cx - 14, y - 9, 28, 11, [12, 12, 2, 2], '#ffcf3a');
    ell(g, cx - 13, y - 2, 5, 5, '#fff8d0');
    g.restore();
    const j = !o.up && !calm ? Math.sin(s.t * 30) * 1.5 : 0;
    for (const [d, r] of [[-22, 10], [-8, 13], [9, 13], [23, 10]]) ell(g, cx + d + j, G + 3, r, r * 0.62, RUN_STAGES[st].soil[(r / 13) | 0]);
  } else if (o.k === 7) {
    const q = o.used && !calm ? Math.exp(-(s.t - o.used) * 7) * Math.cos((s.t - o.used) * 26) : 0,
      h = 24 * (1 - q * 0.55),
      w = 34 * (1 + q * 0.3);
    shadow(30);
    rr(g, cx - 11, G - h, 22, h + 2, 7, '#fff3dc');
    ell(g, cx - 4, G - 7, 1.6, 2.2, '#5a3a2a');
    ell(g, cx + 4, G - 7, 1.6, 2.2, '#5a3a2a');
    g.fillStyle = '#e4384f';
    g.beginPath();
    g.ellipse(cx, G - h + 3, w, 25, 0, Math.PI, TAU);
    g.quadraticCurveTo(cx, G - h + 13, cx - w, G - h + 3);
    g.fill();
    for (const [a, b, r] of [[-17, -7, 5], [0, -15, 6.5], [17, -7, 5]]) ell(g, cx + a, G - h + b + 3, r, r * 0.8, '#fff');
    if (!o.used && !calm) {
      g.strokeStyle = '#fff';
      g.lineWidth = 4;
      for (let i = 0; i < 2; i++) {
        const y = G - 52 - ((s.t * 40 + i * 18) % 36);
        g.globalAlpha = Math.max(0, 1 - (G - 52 - y) / 36);
        g.beginPath();
        g.moveTo(cx - 9, y + 7);
        g.lineTo(cx, y);
        g.lineTo(cx + 9, y + 7);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }
}
function drawRunItem(g, kind, x, y, r) {
  ell(g, x, y, r * 1.5, r * 1.5, '#ffffff45');
  ell(g, x, y, r * 1.16, r * 1.16, '#fff');
  ell(g, x, y, r, r, { magnet: '#ff6f8a', giant: '#ffb02e', shield: '#4fa3ff' }[kind]);
  g.lineCap = 'butt';
  if (kind === 'magnet') {
    g.strokeStyle = '#fff';
    g.lineWidth = r * 0.34;
    g.beginPath();
    g.moveTo(x - r * 0.42, y - r * 0.55);
    g.lineTo(x - r * 0.42, y + r * 0.05);
    g.arc(x, y + r * 0.05, r * 0.42, Math.PI, 0, true);
    g.lineTo(x + r * 0.42, y - r * 0.55);
    g.stroke();
    g.fillStyle = '#c62f52';
    for (const d of [-0.42, 0.42]) g.fillRect(x + d * r - r * 0.17, y - r * 0.62, r * 0.34, r * 0.24);
  } else if (kind === 'giant') poly(g, '#fff', x, y - r * 0.68, x + r * 0.62, y, x + r * 0.26, y, x + r * 0.26, y + r * 0.58, x - r * 0.26, y + r * 0.58, x - r * 0.26, y, x - r * 0.62, y);
  else {
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(x, y - r * 0.68);
    g.lineTo(x + r * 0.55, y - r * 0.42);
    g.quadraticCurveTo(x + r * 0.55, y + r * 0.4, x, y + r * 0.7);
    g.quadraticCurveTo(x - r * 0.55, y + r * 0.4, x - r * 0.55, y - r * 0.42);
    g.fill();
  }
}
/** 달리는 과일 친구: 두 마디 다리와 팔, 뛰고 내릴 때 눌렸다 펴지는 몸 */
function drawRunner(g, o) {
  const { x, y, G, c, t, run, slide, big, calm } = o,
    R = 27 * (big || 1),
    ph = t * 15,
    air = y > 0,
    C = CHARS[c].c;
  g.globalAlpha = (o.al ?? 1) * 0.22;
  ell(g, x, G + 5, Math.max(9, (R + 3) * (1 - y / 420)), 5.5, '#101a10');
  g.globalAlpha = o.al ?? 1;
  g.save();
  g.translate(x, G - Math.max(-90, y));
  g.lineCap = g.lineJoin = 'round';
  const sq = calm ? 0 : o.squash || 0,
    bob = run && !calm && !air ? Math.abs(Math.sin(ph)) * 4 : 0,
    leg = R * 0.62;
  if (slide) {
    // 발을 앞으로 뻗고 눕는다
    g.strokeStyle = '#4a3024';
    g.lineWidth = 6;
    for (const [d, e] of [[-13, 0], [-6, 4]]) {
      g.beginPath();
      g.moveTo(R * 0.3, d);
      g.lineTo(R * 1.25 + e, d + 4);
      g.stroke();
      ell(g, R * 1.38 + e, d - 1, 6, 9, d < -8 ? '#fff' : '#f0e2d0', 0.15);
      ell(g, R * 1.44 + e, d - 1, 3, 7, C, 0.15);
    }
    g.translate(-4, -R * 0.62);
    g.rotate(-0.95);
    g.scale(1.06, 0.8);
    drawBuddy(g, c, 0, 0, R, o.m);
    g.restore();
    g.globalAlpha = 1;
    return;
  }
  const hip = -leg - 2 - bob;
  const limb = (px, py, a, b, l, w, col, foot) => {
    // a 첫 마디 각도, b 둘째 마디 각도(아래가 0, 앞이 +)
    const kx = px + Math.sin(a) * l,
      ky = py + Math.cos(a) * l,
      ex = kx + Math.sin(b) * l,
      ey = ky + Math.cos(b) * l;
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(kx, ky);
    g.lineTo(ex, ey);
    g.stroke();
    if (foot) {
      g.save();
      g.translate(ex, ey);
      g.rotate(-b * 0.6);
      ell(g, R * 0.12, 0, R * 0.32, R * 0.2, '#fff');
      ell(g, R * 0.12, R * 0.09, R * 0.33, R * 0.1, C);
      g.restore();
    } else {
      ell(g, ex, ey, R * 0.2, R * 0.2, '#fff');
      ell(g, ex - R * 0.05, ey + R * 0.05, R * 0.1, R * 0.07, '#e4dcec');
    }
  };
  const L = R * 0.36,
    swing = (q) => (air ? (o.vy > 0 ? [0.9, -0.5] : [0.35, 0.1])[q > 0 ? 0 : 1] : run && !calm ? Math.sin(ph + q) * 1.05 : q ? 0.12 : -0.12),
    knee = (q) => {
      const a = swing(q);
      return air ? a - (o.vy > 0 ? 1.1 : 0.4) : run && !calm ? a - Math.max(0, Math.cos(ph + q)) * 1.5 : a;
    };
  // 뒤쪽 팔다리, 몸, 앞쪽 팔다리 순서
  limb(R * 0.1, hip, swing(Math.PI), knee(Math.PI), L, R * 0.2, '#3b261c', 1);
  const arm = (q) => (air ? (o.glide ? 1.9 : o.vy > 0 ? 2.5 : 1.7) * (q ? 1 : -1) : run && !calm ? Math.sin(ph + q) * 1.1 : 0.4 * (q ? 1 : -1));
  g.save();
  g.translate(0, hip - R * 0.72);
  g.rotate((air ? (o.vy > 0 ? -0.14 : 0.1) : run ? 0.1 : 0) + (o.spin || 0));
  g.scale(1 + sq * 0.22, 1 - sq * 0.22);
  limb(R * 0.45, R * 0.15, arm(0), arm(0) + 0.9, L * 0.8, R * 0.17, '#3b261c');
  drawBuddy(g, c, 0, 0, R, o.m);
  g.restore();
  limb(-R * 0.1, hip, swing(0), knee(0), L, R * 0.2, '#4a3024', 1);
  g.save();
  g.translate(0, hip - R * 0.72);
  limb(-R * 0.62, R * 0.38, arm(Math.PI), arm(Math.PI) + 0.9, L * 0.8, R * 0.17, '#4a3024');
  g.restore();
  g.restore();
  g.globalAlpha = 1;
}
/** 먼지, 반짝이, 파편. x는 코스 좌표라서 달리면 뒤로 흘러간다 */
function runPuff(n, o) {
  const M = mini;
  if (reducedMotion.matches || !OPT.fx) return;
  M.parts ??= [];
  for (let i = 0; i < (perf.low ? n / 2 : n); i++) {
    const a = (o.a ?? 0) + (Math.random() - 0.5) * (o.sp ?? TAU),
      v = (o.v || 90) * (0.4 + Math.random() * 0.8);
    M.parts.push({ x: o.x, y: o.y, vx: Math.cos(a) * v + (o.vx || 0), vy: Math.sin(a) * v, r: (o.r || 5) * (0.6 + Math.random() * 0.7), c: Array.isArray(o.c) ? o.c[(Math.random() * o.c.length) | 0] : o.c, t: 0, life: (o.life || 0.5) * (0.7 + Math.random() * 0.5), g: o.g || 0, k: o.k || 0 });
  }
  if (M.parts.length > 160) M.parts.splice(0, M.parts.length - 160);
}
function drawRun(g, cw, ch, dt) {
  const M = mini,
    s = M.sims[M.my],
    W = RUN.view,
    k = cw / W,
    H = ch / k,
    G = H * 0.79,
    X = (x) => x - s.x + RUN.at,
    calm = reducedMotion.matches,
    alive = !s.dead;
  g.setTransform(k, 0, 0, k, 0, 0);
  if (M.shake > 0 && OPT.shake && !calm) g.translate(Math.sin(s.t * 70) * 14 * M.shake, Math.cos(s.t * 90) * 8 * M.shake);
  // 풍경: 다음 곳으로 넘어갈 때 천천히 섞인다
  const at = s.x / RUN.stage,
    st = Math.floor(at) % 4,
    mix = Math.max(0, (at % 1) - 0.94) / 0.06;
  drawRunScene(g, st, W, H, G, k, s, calm);
  if (mix > 0) {
    g.globalAlpha = 1;
    M.mixC ??= document.createElement('canvas');
    if (M.mixC.width !== cw || M.mixC.height !== ch) (M.mixC.width = cw), (M.mixC.height = ch);
    const q = M.mixC.getContext('2d');
    q.setTransform(k, 0, 0, k, 0, 0);
    drawRunScene(q, (st + 1) % 4, W, H, G, k, s, calm);
    drawRunGround(q, (st + 1) % 4, W, H, G, k, s);
    drawRunGround(g, st, W, H, G, k, s);
    g.globalAlpha = mix;
    g.drawImage(M.mixC, 0, 0, W, H);
    g.globalAlpha = 1;
  } else drawRunGround(g, st, W, H, G, k, s);
  if (M.place !== Math.floor(at)) {
    // 새로운 곳에 들어섰을 때 이름을 띄운다
    M.place = Math.floor(at);
    M.placeAt = s.t;
    if (M.place && alive) sfx('fever', { vol: 0.6 });
  }
  // 내 최고 기록 깃발
  const best = M.best;
  if (best > 30) {
    const x = X(best * 40);
    if (x > -60 && x < W + 60) {
      rr(g, x - 2.5, G - 130, 5, 132, 2, '#fff');
      const w = calm ? 0 : Math.sin(s.t * 6) * 5;
      g.fillStyle = '#e42950';
      g.beginPath();
      g.moveTo(x + 2, G - 130);
      g.quadraticCurveTo(x + 34, G - 138 + w, x + 68, G - 128);
      g.lineTo(x + 58, G - 113);
      g.lineTo(x + 68, G - 98);
      g.quadraticCurveTo(x + 34, G - 106 + w, x + 2, G - 98);
      g.fill();
      g.fillStyle = '#fff';
      g.font = gameFont(14);
      g.textAlign = 'center';
      g.fillText('내 최고', x + 32, G - 109);
    }
    if (!M.beat && alive && s.d > best) {
      M.beat = true;
      M.fx.push({ txt: '최고 기록 돌파!', c: '#e42950', t: 0 });
      jingle('record');
      confetti();
    }
  }
  for (const o of s.obs) if (!o.off && o.k !== 4) {
    const x = X(o.x);
    if (x < W + 70 && x + o.w > -70) drawRunObs(g, o, x, G, s, st, calm);
  }
  // 처음 하는 사람에게는 앞부분에서 무엇을 눌러야 하는지 알려 준다
  if (best < 150 && s.x < 6500 && alive)
    for (const o of s.obs) {
      const x = X(o.x) + o.w / 2,
        [txt, c] = o.k === 5 ? ['슬라이드!', '#f07a14'] : o.k === 3 ? ['그대로!', '#1f9d57'] : o.k === 1 ? ['2단 점프!', '#1f6be6'] : o.k === 7 ? ['밟아요!', '#1f9d57'] : ['점프!', '#1f6be6'];
      if (x < RUN.at || x > W + 30) continue;
      const y = G - (o.k === 5 ? 262 : o.k === 1 ? 128 : o.k === 3 ? 150 : 84);
      g.font = gameFont(17);
      g.textAlign = 'center';
      const w = g.measureText(txt).width + 22;
      rr(g, x - w / 2, y - 16, w, 28, 14, c);
      poly(g, c, x - 7, y + 10, x + 7, y + 10, x, y + 19);
      g.fillStyle = '#fff';
      g.fillText(txt, x, y + 5);
    }
  for (const c of s.coins) {
    const x = X(c.x);
    if (x > W + 20 || x < -20) continue;
    const y = G - c.y - (calm ? 0 : Math.sin(s.t * 5 + c.x * 0.02) * 3);
    if (c.big) ell(g, x, y, 25, 25, '#fff6b070');
    drawFruit(g, c.l, x, y, c.big ? 19 : 11.5, calm ? 0 : Math.sin(s.t * 3 + c.x * 0.02) * 0.18, { m: 1 });
  }
  for (const q of s.items) if (X(q.x) < W + 40) drawRunItem(g, q.kind, X(q.x), G - q.y - (calm ? 0 : Math.sin(s.t * 4) * 6), 19);
  for (const q of s.seeds) if (X(q.x) < W + 40) {
    drawFruit(g, SEED, X(q.x), G - 16, 17, -q.x / 15);
    if (!calm && Math.random() < 0.25) runPuff(1, { x: q.x + 12, y: 4, c: '#ffffffb0', r: 4, v: 30, life: 0.35 });
  }
  // 함께 달리는 사람들은 반투명하게 뒤에
  let slot = 0;
  M.seats.forEach((p, i) => {
    if (i === M.my) return;
    const q = miniState(i);
    slot++;
    if (!q || q.x || M.out.includes(i)) return;
    M.gy ??= {};
    const was = M.gy[i] ?? 0;
    M.gy[i] = was + ((q.y || 0) - was) * 0.45;
    const y = Math.abs(M.gy[i]) < 2 ? 0 : M.gy[i],
      x = alive ? RUN.at - 21 * slot + 6 : RUN.at + (slot - 1) * 74;
    drawRunner(g, { x, y, vy: M.gy[i] - was, G, c: p.c, t: s.t + i * 0.13, run: M.live && !M.done, slide: q.sl && y <= 0, m: 0, al: alive ? 0.45 : 1, big: q.gi ? 1.9 : 1, calm });
    if (!alive) {
      g.font = gameFont(13);
      g.textAlign = 'center';
      g.lineWidth = 5;
      g.strokeStyle = '#fff';
      g.strokeText(p.n, x, G - y - 82);
      g.fillStyle = '#33231f';
      g.fillText(p.n, x, G - y - 82);
    }
  });
  // 효과 알갱이
  M.parts = (M.parts || []).filter((p) => (p.t += dt) < p.life);
  for (const p of M.parts) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= p.g * dt;
    const q = 1 - p.t / p.life;
    g.globalAlpha = Math.min(1, q * 1.6);
    if (p.k) {
      const x = X(p.x),
        y = G - p.y;
      g.save();
      g.translate(x, y);
      g.rotate(p.t * 9 + p.r);
      if (p.k === 1) rr(g, -p.r, -p.r * 0.5, p.r * 2, p.r, 2, p.c);
      else poly(g, p.c, 0, -p.r * q * 1.6, p.r * 0.4, -p.r * 0.4, p.r * q * 1.6, 0, p.r * 0.4, p.r * 0.4, 0, p.r * q * 1.6, -p.r * 0.4, p.r * 0.4, -p.r * q * 1.6, 0, -p.r * 0.4, -p.r * 0.4);
      g.restore();
    } else ell(g, X(p.x), G - p.y, p.r * (0.5 + q * 0.6), p.r * (0.5 + q * 0.6), p.c);
  }
  g.globalAlpha = 1;
  if (alive) {
    const run = M.live && !M.done,
      slide = s.sliding,
      big = s.giant > 0 ? 1.95 : 1;
    M.big = (M.big ?? 1) + (big - (M.big ?? 1)) * Math.min(1, dt * 12);
    M.sq = (M.sq || 0) * Math.exp(-dt * 11);
    if (run && !calm && s.y <= 0 && Math.random() < dt * (slide ? 60 : 14)) runPuff(1, { x: s.x - 10, y: 3, a: 1.6, sp: 1.6, v: 40, vx: 60, r: slide ? 8 : 6, c: RUN_STAGES[st].top + 'd0', life: 0.4 });
    if (s.giant > 0 && Math.random() < dt * 40) runPuff(1, { x: s.x - 30 + Math.random() * 60, y: Math.random() * 90, c: ['#ffe15a', '#fff'], k: 2, r: 5, v: 40, life: 0.5 });
    if (s.magnet > 0) {
      g.strokeStyle = '#ff6f8a';
      g.lineWidth = 3;
      for (let i = 0; i < 2; i++) {
        const q = calm ? 0.5 : (s.t * 1.2 + i * 0.5) % 1;
        g.globalAlpha = q * 0.55;
        g.beginPath();
        g.arc(RUN.at, G - s.y - 32, 130 * (1 - q) + 34, 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    if (s.inv <= 0 || calm || s.bubble > 0 || Math.sin(s.t * 40) > -0.2)
      drawRunner(g, {
        x: RUN.at, y: s.y, vy: s.vy, G, c: M.seats[M.my].c, t: s.t, run, slide, big: M.big, squash: M.sq, calm,
        glide: s.ch === 3 && s.holdJump && s.vy < 0,
        spin: !calm && s.jumps > 1 && s.vy > 0 && !s.bounce ? (1 - s.vy / RUN.jump2) * TAU : 0,
        m: s.inv > (s.ch === 5 ? 2.2 : 0.9) ? 2 : s.giant > 0 ? 1 : s.y > 0 ? 1 : 0,
      });
    if (s.shield || s.bubble > 0) {
      const y = G - s.y - 33;
      ell(g, RUN.at, y, 45, 45, s.bubble > 0 ? '#ffffff38' : '#7fc4ff38');
      g.strokeStyle = s.bubble > 0 ? '#ffffffd0' : '#4fa3ffc0';
      g.lineWidth = 3.5;
      g.stroke();
      ell(g, RUN.at - 20, y - 24, 9, 5, '#ffffffb0', -0.7);
    }
  }
  // 빠르거나 거대할 때 바람 줄
  const fast = (runSpeed(s.x) - 380) / 140 + (s.giant > 0 ? 0.6 : 0);
  if (!calm && !perf.low && fast > 0 && M.live && !M.done) {
    g.strokeStyle = '#ffffff';
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const x = W + 80 - ((s.t * 1100 + i * 173) % (W + 260));
      g.globalAlpha = Math.min(0.4, fast * 0.35);
      g.lineWidth = 1.5 + (i % 3);
      g.beginPath();
      g.moveTo(x, G * (0.3 + ((i * 37) % 60) / 100));
      g.lineTo(x + 70, G * (0.3 + ((i * 37) % 60) / 100));
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  if (st === 2 && !calm && !perf.low)
    for (let i = 0; i < 26; i++) ell(g, ((((i * 71 - s.x * 0.8 - s.t * 20) % (W + 40)) + W + 40) % (W + 40)) - 20, (i * 53 + s.t * (40 + (i % 4) * 16)) % H, 2 + (i % 3), 2 + (i % 3), '#ffffffd0');
  drawRunHud(g, M, s, W);
  // 곳 이름
  const pt = s.t - (M.placeAt ?? 0);
  if (pt < 2.4 && (M.live || M.place) && alive) {
    const q = Math.min(1, pt * 3, (2.4 - pt) * 3),
      y = H * 0.2;
    g.globalAlpha = q;
    g.font = gameFont(27);
    g.textAlign = 'center';
    const n = RUN_STAGES[M.place % 4].name,
      w = g.measureText(n).width + 64;
    poly(g, '#c9294b', W / 2 - w / 2 - 16, y - 14, W / 2 - w / 2 + 16, y - 14, W / 2 - w / 2 + 16, y + 26, W / 2 - w / 2 - 16, y + 26, W / 2 - w / 2 - 6, y + 6);
    poly(g, '#c9294b', W / 2 + w / 2 + 16, y - 14, W / 2 + w / 2 - 16, y - 14, W / 2 + w / 2 - 16, y + 26, W / 2 + w / 2 + 16, y + 26, W / 2 + w / 2 + 6, y + 6);
    rr(g, W / 2 - w / 2, y - 24, w, 44, 10, '#f0476b');
    g.fillStyle = '#fff';
    g.fillText(n, W / 2, y + 8);
    g.globalAlpha = 1;
  }
  drawPops(g, W, H * 0.33);
}
/** 화면 안 표시: 과일 게이지, 켜진 아이템의 남은 시간 */
function drawRunHud(g, M, s, W) {
  if (s.dead) return;
  const n = s.fruits % s.every,
    x = 16,
    w = 150;
  rr(g, x, 14, w + 44, 30, 15, '#00000045');
  drawFruit(g, 6, x + 17, 28, 12, 0, { m: 1 });
  rr(g, x + 36, 23, w, 12, 6, '#ffffff50');
  if (n) rr(g, x + 36, 23, Math.max(12, (w * n) / s.every), 12, 6, vgrad(g, 23, 35, '#ffe15a', '#ff9d2e'));
  g.font = gameFont(12);
  g.textAlign = 'center';
  g.fillStyle = '#fff';
  g.lineWidth = 3;
  g.strokeStyle = '#7a3b00a0';
  const tx = `${n}/${s.every} ${s.solo ? '하트' : '공격'}`;
  g.strokeText(tx, x + 36 + w / 2, 33);
  g.fillText(tx, x + 36 + w / 2, 33);
  let ix = W - 36;
  for (const [kind, max] of [['giant', RUN.item.giant + (s.ch === 0 ? 3 : 0)], ['magnet', RUN.item.magnet * (s.ch === 4 ? 2 : 1)]]) {
    if (!(s[kind] > 0)) continue;
    drawRunItem(g, kind, ix, 32, 15);
    g.strokeStyle = '#ffd84a';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(ix, 32, 21, -TAU / 4, -TAU / 4 + (TAU * s[kind]) / max);
    g.stroke();
    ix -= 52;
  }
}
/** 달리기에서 일어나는 일마다 소리와 효과를 붙인다 */
function wireRun(s) {
  const M = mini,
    pop = (txt, c = '#d92f55') => M.fx.push({ txt, c, t: 0 }),
    st = () => RUN_STAGES[Math.floor(s.x / RUN.stage) % 4];
  M.best = getBest('run');
  s.onJump = (k) => {
    M.sq = -1.1;
    sfx('drop', { rate: 1 + k * 0.25, vol: 0.8 });
    runPuff(k > 1 ? 7 : 5, { x: s.x, y: k > 1 ? s.y + 4 : 3, a: k > 1 ? -1.57 : 1.57, sp: 2.4, v: 80, c: k > 1 ? ['#fff', '#fff2a8'] : st().top, r: k > 1 ? 5 : 6, k: k > 1 ? 2 : 0 });
  };
  s.onLand = () => {
    M.sq = 1;
    runPuff(6, { x: s.x, y: 3, a: 1.57, sp: 2.8, v: 70, c: st().top, r: 6, life: 0.4 });
    if (s.giant > 0) (M.shake = 0.18), sfx('thud');
  };
  s.onSlide = () => sfx('attack', { rate: 1.5, vol: 0.35 });
  s.onFruit = (c) => {
    // 이어서 먹을수록 지금 음악의 화음을 타고 올라간다
    M.run = s.t - (M.runAt ?? -9) < 0.45 ? M.run + 1 : 0;
    M.runAt = s.t;
    const chord = nowChord();
    if (chord && buffers.mallet) sfx('mallet', { rate: 2 ** ((ladder(chord, 3 + (M.run % 6)) - 72) / 12), vol: c.big ? 0.5 : 0.24, vary: false });
    else sfx('pop', { rate: 1.1 + (M.run % 10) * 0.05, vol: 0.6, vary: false });
    if (c.big) (sfx('sparkle'), pop('왕과일! +3', '#e07800'));
    runPuff(c.big ? 12 : 3, { x: c.x, y: c.y, c: ['#fff', '#ffe15a'], k: 2, r: c.big ? 8 : 5, v: c.big ? 130 : 60, vx: 200, life: 0.4 });
  };
  s.onHeart = () => (pop('하트 충전!', '#1f9d57'), sfx('item'), runPuff(12, { x: s.x, y: s.y + 30, c: ['#ff6f8a', '#ffb3c4'], r: 6, v: 120, vx: 250 }));
  s.onHit = (why) => {
    M.shake = 0.4;
    sfx('hit');
    buzz(50);
    pop(s.lives ? (why === 'pit' ? '풍덩!' : '아야!') : '탈락!');
    runPuff(12, { x: s.x + 14, y: s.y + 28, c: ['#fff', '#ffd84a', '#ff8fa3'], k: 2, r: 8, v: 170, vx: 150, g: 300 });
  };
  s.onShield = () => (pop('방패가 막았어요!', '#2272eb'), sfx('shield'), runPuff(16, { x: s.x, y: s.y + 30, c: ['#9fd4ff', '#fff'], r: 5, v: 200, vx: 250 }));
  s.onItem = (k) => {
    pop({ magnet: '자석!', giant: '거대 변신!', shield: '방패!' }[k], { magnet: '#e0406a', giant: '#e07800', shield: '#2272eb' }[k]);
    sfx(k === 'giant' ? 'fever' : 'item');
    duck(0.6);
    runPuff(18, { x: s.x + 10, y: s.y + 34, c: ['#fff', '#ffe15a', '#ff9db4'], k: 2, r: 8, v: 190, vx: 250, life: 0.6 });
  };
  s.onSmash = (o) => {
    M.shake = Math.max(M.shake, 0.22);
    sfx('bomb', { vol: 0.6, rate: 1.3 });
    buzz(20);
    const c = o.k === 5 ? ['#8a55d6', '#66bb52'] : o.k === 2 ? ['#f0385f', '#ff7b95'] : o.k === 3 ? ['#ffd23c', '#4a3222'] : ['#e0a05a', '#f3c07c', '#8f5a26'];
    runPuff(16, { x: o.x + o.w / 2, y: o.y + Math.min(60, o.h / 2), c, k: 1, r: 8, v: 330, vx: 320, g: 900, life: 0.8 });
  };
  s.onBounce = () => {
    M.sq = -1.6;
    sfx('use', { rate: 1.3 });
    runPuff(10, { x: s.x, y: 24, a: 1.57, sp: 2, v: 170, c: ['#fff', '#ffb3c4'], r: 6 });
  };
}
