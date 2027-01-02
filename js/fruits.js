/**
 * 과일 그림: 캔버스로 과일, 표정, 아이템 아이콘을 그린다
 * 빛은 언제나 왼쪽 위에서 온다. 과일이 굴러도 빛은 돌지 않도록 그림을 세 장으로 나눈다
 *   몸(fruitSprites): 색, 무늬, 테두리. 과일과 함께 돈다
 *   빛(lightOf): 광택, 그늘, 테두리 빛. 화면에 고정된다
 *   잎(leafOf): 꼭지와 잎. 과일과 함께 돌지만 움직임보다 조금 늦게 따라온다
 */
/* ---------- 과일 그림 ---------- */
// iOS 15에는 roundRect가 없어서 만들어 준다(장면, 캐릭터, 스킨 그림도 함께 쓴다)
for (const C of [CanvasRenderingContext2D, window.Path2D])
  if (C && !C.prototype.roundRect)
    C.prototype.roundRect = function (x, y, w, h, r = 0) {
      const m = Math.min(w, h) / 2,
        [a, b, c, d] = (Array.isArray(r) ? (r.length > 3 ? r : [r[0], r[1] ?? r[0], r[2] ?? r[0], r[3] ?? r[1] ?? r[0]]) : [r, r, r, r]).map((v) => Math.min(v, m));
      this.moveTo(x + a, y);
      this.arcTo(x + w, y, x + w, y + h, b);
      this.arcTo(x + w, y + h, x, y + h, c);
      this.arcTo(x, y + h, x, y, d);
      this.arcTo(x, y, x + w, y, a);
      this.closePath();
    };
const SPRITE_HALF = 130; // 그림 가운데에서 가장자리까지의 길이. 과일 반지름이 100이다
/** 도형: 중심에서 본 각도마다 반지름 비율. 크기와 충돌은 원 그대로이고 겉모양만 조금 다르다 */
const SHAPE = (() => {
  const T = -Math.PI / 2,
    B = Math.PI / 2,
    bump = (a, c, w) => Math.exp(-((Math.atan2(Math.sin(a - c), Math.cos(a - c)) / w) ** 2)),
    sides = (a, c, w) => bump(a, B - c, w) + bump(a, B + c, w);
  return {
    round: () => 1,
    cherry: (a) => 1 - 0.09 * bump(a, T, 0.3),
    berry: (a) => 1 - 0.075 * sides(a, 0.86, 0.56) - 0.03 * bump(a, T, 0.4),
    plum: (a) => 1 - 0.07 * bump(a, T + 0.08, 0.2) - 0.02 * sides(a, 0.8, 0.4),
    flat: (a) => 1 - 0.045 * Math.sin(a) ** 2 - 0.025 * bump(a, T, 0.3),
    square: (a) => 1 - 0.028 * (1 + Math.cos(4 * a)) - 0.02 * bump(a, T, 0.3),
    apple: (a) => 1 - 0.12 * bump(a, T, 0.3) - 0.04 * bump(a, B, 0.22) - 0.03 * sides(a, 0.95, 0.5),
    peach: (a) => 1 - 0.09 * bump(a, T + 0.1, 0.17) - 0.022 * sides(a, 0.8, 0.5),
    pear: (a) => 1 - 0.085 * (bump(a, T - 0.86, 0.46) + bump(a, T + 0.86, 0.46)),
    heart: (a) => 1 - 0.24 * bump(a, T, 0.3) - 0.15 * sides(a, 0.82, 0.52),
    love: (a) => 0.97 - 0.34 * bump(a, T, 0.36) + 0.05 * sides(a, Math.PI - 0.72, 0.42) - 0.16 * sides(a, 0.86, 0.5) + 0.03 * bump(a, B, 0.22),
    mochi: (a) => 1 - 0.1 * Math.sin(a) ** 2 - 0.02 * bump(a, B, 0.5),
    gem: (a) => Math.cos(Math.PI / 12) / Math.cos((((a + TAU) % (TAU / 12)) + TAU / 12) % (TAU / 12) - TAU / 24),
  };
})();
const shapePath = (f, s = 1) => {
  const p = new Path2D();
  for (let i = 0; i < 120; i++) {
    const a = (i * TAU) / 120,
      r = 100 * s * f(a);
    p.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  p.closePath();
  return p;
};
/** 그림 도구: 캔버스 하나에 쓸 붓 모음 */
const brushes = (g) => {
  const ell = (x, y, a, b, col, rot = 0) => {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, y, a, b, rot, 0, TAU);
      g.fill();
    },
    curve = (w, col, x0, y0, x1, y1, x2, y2) => {
      g.lineWidth = w;
      g.strokeStyle = col;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x1, y1, x2, y2);
      g.stroke();
    },
    /** 가운데에서 바깥으로 옅어지는 색 번짐 */
    glow = (x, y, r, col, a0 = 'cc', a1 = '00') => {
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, col + a0);
      q.addColorStop(1, col + a1);
      g.fillStyle = q;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    },
    lin = (x0, y0, x1, y1, ...cs) => {
      const q = g.createLinearGradient(x0, y0, x1, y1);
      cs.forEach((c, i) => q.addColorStop(i / (cs.length - 1), c));
      return q;
    },
    /** 꼭지: 어두운 테두리, 몸, 왼쪽 빛 */
    stem = (w, col, dark, ...p) => {
      curve(w + 5, dark, ...p);
      curve(w, col, ...p);
      curve(w * 0.28, '#ffffff66', ...p.map((v, i) => v - (i % 2 ? 0 : w * 0.2)));
    },
    /** 잎: 밝은 위쪽, 어두운 아래쪽, 잎맥 */
    leaf = (x, y, rot, len, wid, c = ['#8ee06c', '#36a853', '#1d7340']) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(len * 0.2, -wid * 1.15, len * 0.7, -wid, len, 0);
      g.bezierCurveTo(len * 0.7, wid, len * 0.2, wid * 1.15, 0, 0);
      g.closePath();
      g.lineWidth = 5;
      g.strokeStyle = c[2];
      g.stroke();
      const up = Math.cos(rot) >= 0 ? 1 : -1;
      g.fillStyle = lin(0, -wid * up, 0, wid * up, c[0], c[1]);
      g.fill();
      curve(2.4, c[2] + '88', len * 0.1, 0, len * 0.45, -wid * 0.12, len * 0.82, 0);
      curve(3, '#ffffff70', len * 0.22, -wid * 0.45 * up, len * 0.45, -wid * 0.7 * up, len * 0.68, -wid * 0.42 * up);
      g.restore();
    },
    /** n각 별. q는 안쪽 반지름 비율 */
    star = (x, y, r, n, q, fill, line, w = 3, rot = -TAU / 4, sy = 1) => {
      g.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = (i * TAU) / (n * 2) + rot,
          k = i % 2 ? r * q : r;
        g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k * sy);
      }
      g.closePath();
      if (line) {
        g.lineWidth = w;
        g.strokeStyle = line;
        g.stroke();
      }
      g.fillStyle = fill;
      g.fill();
    },
    spark = (x, y, r, col = '#fffdf0') => star(x, y, r, 4, 0.26, col),
    heart = (x, y, s, fill, line, w = 3) => {
      g.beginPath();
      g.moveTo(x, y + s);
      g.bezierCurveTo(x - s * 1.7, y - s * 0.1, x - s * 0.9, y - s * 1.35, x, y - s * 0.45);
      g.bezierCurveTo(x + s * 0.9, y - s * 1.35, x + s * 1.7, y - s * 0.1, x, y + s);
      g.closePath();
      if (line) {
        g.lineWidth = w;
        g.strokeStyle = line;
        g.stroke();
      }
      g.fillStyle = fill;
      g.fill();
    },
    /** 점들을 이은 도형 */
    poly = (p, fill, line, w = 4) => {
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.closePath();
      if (line) {
        g.lineWidth = w;
        g.strokeStyle = line;
        g.stroke();
      }
      g.fillStyle = fill;
      g.fill();
    },
    /** 과육에 고르게 뿌린 점 */
    dots = (n, k, fn) => {
      for (let i = 0; i < n; i++) fn(Math.cos(i * 2.4) * k * Math.sqrt(i + 0.6), Math.sin(i * 2.4) * k * Math.sqrt(i + 0.6), i);
    },
    /** 수박 줄무늬: 지그재그이고 위아래 끝에서 가늘어진다 */
    stripes = (cols, wid = 24, n = 2, zig = 7) => {
      for (let i = -n; i <= n; i++) {
        g.fillStyle = cols[(i + n) % cols.length];
        g.beginPath();
        const side = [];
        for (let y = -108; y <= 108; y += 18) {
          const w = Math.sqrt(Math.max(0, 1 - (y / 112) ** 2)),
            j = Math.round(y / 18) % 2 ? 1 : -1,
            x = i * (92 / n) * w * (1 - Math.abs(i) * 0.02) + j * zig * w,
            h = (wid / 2) * (0.35 + 0.75 * w) * (j > 0 ? 1.12 : 0.88);
          g.lineTo(x - h, y);
          side.push([x + h, y]);
        }
        for (const [x, y] of side.reverse()) g.lineTo(x, y);
        g.closePath();
        g.fill();
      }
    },
    /** 멜론 그물: 어두운 골 위에 밝은 줄 */
    net = (hi, lo) => {
      for (const [w, col, o] of [[6, lo, 1.6], [3.6, hi, 0]])
        for (let i = -3; i < 4; i++) {
          const q = i % 2 ? 5 : -5;
          curve(w, col, i * 24 - 12 + o, -110 + o, i * 50 + q + o, -10 + o, i * 30 + 12 + o, 110 + o);
          curve(w, col, -110 + o, i * 27 + 12 + o, q + o, i * 47 + q + o, 110 + o, i * 31 - 12 + o);
        }
    };
  return { g, ell, curve, glow, lin, stem, leaf, star, spark, heart, poly, dots, stripes, net };
};
const CORAL = '#ff7d7a',
  GOLD = ['#fff0a0', '#ffc928', '#b87700'],
  RAINBOW = ['#ff7f8f', '#ffb05e', '#ffe46b', '#7fdc93', '#74c0ff', '#b79bff'];
/**
 * 과일마다의 그림. c: [밝은 곳, 가운데, 그늘, 테두리, 속에서 번지는 빛]
 * under: 몸 뒤, skin: 겉면 무늬(몸 안에만), over: 몸 앞(장식), leaf: 흔들리는 잎과 꼭지, shine: 화면에 고정된 반짝임
 * mat 재질: jelly 또렷한 광택, wax 넓고 은은한 광택, fuzz 솜털(광택 없이 뽀얀 빛), pore 껍질 구멍에 끊긴 광택
 * sway 잎이 흔들리는 정도
 */
const ART = {
  0: {
    c: ['#d3ddff', '#7d95ff', '#4a62e6', '#2c3aa6', '#7fb2ff'],
    skin: (b) => (b.glow(-36, 50, 58, '#e6ecff', '70'), b.glow(62, -20, 46, '#dfe7ff', '60'), b.glow(-58, -44, 40, '#dfe7ff', '50')), // 하얀 분
    shine: (b) => (b.spark(58, -50, 17), b.spark(78, -20, 8), b.spark(-80, 22, 8)),
    over: (b) => {
      b.star(0, -85, 40, 5, 0.6, '#4a5bd8', '#26328f', 6, TAU / 4, 0.5);
      b.star(0, -87, 33, 5, 0.6, '#8b9dfb', 0, 0, TAU / 4, 0.44);
      b.ell(0, -86, 15, 7, '#2a368f');
    },
  },
  1: {
    sh: SHAPE.cherry,
    c: ['#ffa3a8', '#f73a55', '#cf123c', '#8a0a2a', '#ff5040'],
    gloss: 1.25,
    sway: 1.5,
    over: (b) => b.ell(0, -86, 20, 7, '#7c0a2680'),
    leaf: (b) => {
      b.stem(7, '#6cb24a', '#2f6b34', 0, -86, 2, -116, 34, -122);
      b.leaf(20, -117, 0.42, 62, 16);
    },
  },
  2: {
    sh: SHAPE.berry,
    c: ['#ffd0cc', '#ff7d8e', '#fb4668', '#bd1f46', '#ff7a50'],
    skin: (b) => {
      for (let y = -58, r = 0; y < 96; y += 31, r++)
        for (let x = -100 + (r % 2 ? 19 : 0); x < 100; x += 38) {
          if (y > -20 && y < 62 && Math.abs(x) < 58) continue; // 얼굴 자리는 비운다
          b.ell(x, y + 1.5, 6.5, 8.8, '#c4244a88');
          b.ell(x, y, 4.4, 6.6, '#ffe79a');
          b.ell(x - 1.2, y - 2, 1.5, 2.2, '#ffffffcc');
        }
    },
    mat: 'wax',
    sway: 0.4,
    over: (b) => b.ell(0, -84, 52, 13, '#a3143a55'),
    leaf: (b) => {
      for (const [r, n] of [[0.22, 58], [2.92, 58], [0.82, 48], [2.32, 48], [1.57, 42]]) b.leaf(0, -94, r, n, 15);
      b.stem(8, '#7cc25a', '#1d7340', 0, -92, 0, -106, 7, -116);
    },
  },
  3: {
    sh: SHAPE.plum,
    c: ['#ebc6ff', '#b574ee', '#8340cc', '#502088', '#b04ce0'],
    skin: (b) => {
      b.glow(-48, 34, 50, '#f3e4ff', '4d');
      b.glow(52, -34, 48, '#f3e4ff', '55');
      b.curve(9, '#5b249455', 4, -100, 44, -62, 26, -24);
      b.curve(3, '#ecd0ff88', 0, -98, 38, -62, 21, -26);
    },
    leaf: (b) => {
      b.stem(8, '#a0703f', '#5d3719', 2, -86, 2, -106, -8, -118);
      b.leaf(4, -100, -0.12, 44, 13);
    },
  },
  4: {
    sh: SHAPE.flat,
    c: ['#ffe9a4', '#ffbb3e', '#ff9518', '#c9610a', '#ffa020'],
    skin: (b) => {
      b.dots(46, 14.5, (x, y) => (b.ell(x + 0.8, y + 0.9, 2.7, 2.7, '#d8690077'), b.ell(x - 0.6, y - 0.6, 1.5, 1.5, '#fff2c088')));
      for (const a of [-0.7, -0.25, 0.25, 0.7]) b.curve(5, '#e2780a44', 0, -92, Math.sin(a) * 34, -86, Math.sin(a) * 78, -62 + Math.abs(a) * 12);
    },
    mat: 'pore',
    sway: 1.2,
    over: (b) => b.ell(0, -88, 26, 8, '#c9610a55'),
    leaf: (b) => {
      b.leaf(4, -96, -0.32, 56, 17);
      b.star(0, -92, 20, 5, 0.5, '#6cc25a', '#1d7340', 5, TAU / 4, 0.62);
      b.ell(0, -93, 5, 3.4, '#d9efb0');
    },
  },
  5: {
    sh: SHAPE.square,
    c: ['#ffd09c', '#ff8a40', '#ea5c18', '#9e3508', '#ff8020'],
    skin: (b) => {
      for (const a of [-1, 1]) b.curve(9, '#b63c0644', a * 6, -100, a * 74, -52, a * 66, 24), b.curve(3, '#ffd6a866', a * 2, -100, a * 68, -52, a * 60, 24);
      b.curve(8, '#b63c0633', 0, 100, 2, 86, 0, 70);
    },
    mat: 'wax',
    sway: 0.25,
    over: (b) => b.ell(0, -80, 58, 13, '#9e350855'),
    leaf: (b) => {
      const c = ['#a9c96a', '#6f9440', '#40601f'];
      for (const r of [-0.02, Math.PI + 0.02, 0.72, 2.42]) b.leaf(0, -90, r, r > 0.5 && r < 3 ? 50 : 62, 22, c);
      b.ell(0, -91, 15, 7.5, '#40601f');
      b.ell(-1, -93, 11, 5, '#c79a5e');
    },
  },
  6: {
    sh: SHAPE.apple,
    c: ['#ffbba4', '#fb4b45', '#dc2033', '#8d0f22', '#ff6030'],
    gloss: 1.15,
    skin: (b) => {
      b.glow(0, -84, 62, '#ffd86a', 'aa'); // 꼭지 둘레는 노르스름
      for (let i = -4; i < 5; i++) b.curve(i % 2 ? 3 : 5, '#ffd9a022', i * 9, -92, i * 34, -20, i * 22, 90);
      for (const [x, y] of [[-72, 14], [70, -30], [58, 66], [-50, 70], [80, 16], [-22, 84]]) b.ell(x, y, 2.4, 2.4, '#ffe6bb99');
    },
    over: (b) => b.ell(0, -84, 24, 8, '#8d0f2277'),
    leaf: (b) => {
      b.stem(9, '#a0703f', '#5d3719', 0, -82, 0, -104, 12, -120);
      b.leaf(5, -98, -0.22, 58, 17);
    },
  },
  7: {
    sh: SHAPE.peach,
    c: ['#fff6ea', '#ffcfbe', '#ffa0a8', '#d95c78', '#ffb080'],
    gloss: 0.8,
    mat: 'fuzz',
    sway: 0.9,
    skin: (b) => {
      b.glow(54, 34, 84, '#ff5f86', '88');
      b.glow(-70, 40, 46, '#ff7f96', '55');
      b.curve(10, '#ea5f7c55', 8, -100, 52, -58, 30, -14);
      b.curve(3.5, '#fff4ec99', 3, -98, 45, -58, 24, -16);
    },
    over: (b) => b.ell(4, -88, 26, 7, '#d95c7866'),
    leaf: (b) => {
      b.leaf(4, -96, Math.PI + 0.3, 50, 16);
      b.leaf(6, -97, -0.3, 60, 19);
      b.stem(8, '#a0703f', '#5d3719', 5, -86, 5, -102, 10, -112);
    },
  },
  8: {
    sh: SHAPE.pear,
    c: ['#fff8cf', '#ffdc78', '#eeb03c', '#a8701a', '#ffd060'],
    skin: (b) => b.dots(58, 13.4, (x, y, i) => b.ell(x, y, i % 3 ? 2 : 3, i % 3 ? 2 : 3, '#b9802a88')),
    mat: 'wax',
    sway: 0.5,
    over: (b) => b.ell(0, -88, 24, 7, '#8a5c1a66'),
    shine: (b) => (b.spark(62, -52, 12), b.spark(79, -28, 6)),
    leaf: (b) => {
      b.stem(12, '#9a6a3c', '#54331a', 0, -88, -2, -108, 14, -122);
      b.ell(15, -122, 8, 5, '#c79a66', 0.5);
    },
  },
  9: {
    c: ['#f8ffd8', '#cdee8c', '#93d05a', '#4b9440', '#b8e860'],
    skin: (b) => (b.net('#f8fde0', '#7cab4a88'), faceGlow(b, '#dcf4a4')),
    mat: 'wax',
    sway: 0.3,
    shine: (b) => (b.spark(62, -56, 12), b.spark(80, -32, 6)),
    over: (b) => b.ell(0, -92, 22, 7, '#4b944066'),
    leaf: (b) => {
      b.stem(11, '#8cbf5a', '#43722c', 0, -94, 1, -106, 0, -116);
      b.stem(10, '#8cbf5a', '#43722c', -25, -121, 0, -114, 25, -121);
    },
  },
  10: {
    c: ['#d2f9a8', '#74de74', '#35bd5f', '#0c6638', '#7ade58'],
    gloss: 1.1,
    skin: (b) => (b.stripes(['#138048']), faceGlow(b, '#86e684')),
    sway: 0.8,
    shine: (b) => (b.spark(60, -58, 14), b.spark(80, -34, 7)),
    over: (b) => b.ell(0, -92, 20, 6, '#0c663877'),
    leaf: (b) => {
      b.leaf(4, -100, 0.02, 50, 17);
      b.stem(9, '#6cb24a', '#1f6334', 0, -92, -2, -110, -16, -116);
      b.curve(4.5, '#1f6334', -14, -115, -34, -126, -38, -112);
    },
  },
  // 수박씨: 물방울처럼 위가 살짝 뾰족한 반들반들한 씨앗. 못마땅한 눈
  11: {
    c: ['#a48a7a', '#5d4638', '#36261e', '#1c110c', '#8a6450'],
    gloss: 1.2,
    skin: (b) => {
      b.curve(7, '#d9bda444', -78, 44, 0, 100, 78, 44);
      b.curve(4, '#d9bda433', -66, 62, 0, 108, 66, 62);
    },
    over: (b) => {
      b.poly([-17, -91, 0, -114, 17, -91], '#7a5d4c', '#1c110c', 6);
      grumpy(b, 6);
    },
  },
  // 폭탄: 심지에 불꽃
  12: {
    c: ['#a9a4d6', '#5b5785', '#34304f', '#1b1830', '#ff8a7a'],
    gloss: 1.2,
    over: (b) => {
      b.g.fillStyle = b.lin(-28, 0, 28, 0, '#8e89b8', '#454165');
      b.g.strokeStyle = '#1b1830';
      b.g.lineWidth = 5;
      b.g.beginPath();
      b.g.roundRect(-27, -105, 54, 22, 8);
      b.g.stroke();
      b.g.fill();
      b.curve(12, '#8a5a30', 4, -106, 14, -124, 44, -116);
      b.curve(7, '#e0b27a', 4, -106, 14, -124, 44, -116);
      b.glow(62, -104, 26, '#ffcf4a', 'aa');
      b.star(62, -104, 22, 7, 0.55, '#ff9a2e', '#e8541e', 3, 0.2);
      b.star(62, -104, 13, 7, 0.55, '#fff3a8', 0, 0, 0.6);
      grumpy(b, 10);
      b.curve(9, '#fff', -15, 56, 0, 44, 15, 56);
    },
  },
  // 무지개: 비눗방울처럼 맑은 구슬
  13: {
    c: ['#ffffff', '#fff5f8', '#ffe9ff', '#a57fd6', '#ffffff'],
    gloss: 1.2,
    skin: (b) => {
      b.g.save();
      b.g.rotate(-0.6);
      RAINBOW.forEach((k, i) => {
        b.g.fillStyle = k;
        b.g.beginPath();
        b.g.ellipse(0, 130, 230 - i * 34, 236 - i * 36, 0, 0, TAU);
        b.g.fill();
      });
      b.g.restore();
      b.glow(0, 24, 74, '#ffffff', 'b0');
    },
    over: (b) => (b.spark(60, -56, 14), b.spark(80, -30, 7)),
  },
  // 러브베리(딸기 + 체리): 하트 모양, 하트 씨, 체리 꼭지 두 줄
  14: {
    sh: SHAPE.heart,
    c: ['#ffc2cf', '#ff5f86', '#dd2458', '#9c1040', '#ff9c9c'],
    gloss: 1.1,
    skin: (b) => {
      for (const [x, y] of [[-78, -8], [78, -8], [-62, 34], [62, 34], [-26, 66], [26, 66], [0, 88], [-20, -56], [22, -56], [58, -58]]) b.heart(x, y, 6.5, '#fff0b8', '#b51a4c77', 3);
    },
    over: (b) => {
      b.stem(6, '#6cb24a', '#2f6b34', -4, -74, -22, -104, 6, -122);
      b.stem(6, '#6cb24a', '#2f6b34', 6, -74, 30, -100, 6, -122);
      b.leaf(8, -120, 0.35, 44, 13);
      for (const r of [0.5, 1.57, 2.64]) b.leaf(0, -80, r, 32, 11);
    },
  },
  // 번개베리(블루베리 + 귤): 번개 모양으로 갈라진 두 색
  15: {
    c: ['#c6d3ff', '#7088fb', '#4158de', '#26328f', '#5070ff'],
    skin: (b) => {
      const z = [-110, 46, -66, 30, -72, 60, -26, 56, -34, 86, 20, 62, 14, 84, 62, 40, 56, 62, 110, 8];
      b.poly([...z, 110, 120, -110, 120], '#ffa526', '#fff3a0', 9);
      b.dots(20, 14, (x, y) => b.ell(x * 1.1, 92 + y * 0.35, 2, 2, '#d8690077'));
    },
    over: (b) => {
      b.star(0, -84, 38, 5, 0.6, '#4a5bd8', '#26328f', 6, TAU / 4, 0.46);
      b.poly([6, -124, -22, -94, -5, -94, -13, -66, 23, -102, 6, -102, 21, -124], '#ffe04a', '#c97a00', 6);
      b.poly([7, -118, -10, -99, 1, -99], '#fff8c8');
      b.spark(74, -44, 10, '#fff3a0');
      b.spark(-86, -6, 7, '#fff3a0');
    },
  },
  // 핑크애플(사과 + 복숭아): 분홍 사과에 꽃 한 송이
  16: {
    sh: SHAPE.apple,
    c: ['#fff0ec', '#ff9fb4', '#f0608c', '#b0325f', '#ffd0a0'],
    skin: (b) => {
      b.glow(0, -80, 66, '#fff0b0', 'cc');
      b.glow(56, 40, 74, '#ff4f86', '66');
      b.curve(10, '#d94a7a44', 0, -90, 46, -56, 30, -14);
      b.curve(3.5, '#ffffff88', -4, -88, 40, -56, 25, -16);
    },
    over: (b) => {
      b.leaf(0, -94, Math.PI + 0.25, 54, 16);
      b.leaf(2, -94, -0.28, 58, 17);
      for (let i = 0; i < 5; i++) b.ell(2 + Math.cos((i * TAU) / 5 - 1.57) * 15, -98 + Math.sin((i * TAU) / 5 - 1.57) * 14, 13, 13, '#d9688f');
      for (let i = 0; i < 5; i++) b.ell(2 + Math.cos((i * TAU) / 5 - 1.57) * 15, -98 + Math.sin((i * TAU) / 5 - 1.57) * 14, 10.5, 10.5, '#fff4f6');
      b.ell(2, -98, 8, 8, '#ffcf3a');
    },
  },
  // 마법자두(자두 + 감): 소용돌이와 별
  17: {
    sh: SHAPE.square,
    c: ['#ecc8ff', '#a862ea', '#7032be', '#3f1575', '#8040c0'],
    skin: (b) => {
      for (let k = 0; k < 4; k++) {
        const pt = [];
        for (let i = 0; i <= 16; i++) pt.push([i, 0]);
        b.g.beginPath();
        for (const [i] of pt) {
          const a = k * (TAU / 4) + i * 0.13,
            r = i * 7.4;
          b.g.lineTo(Math.cos(a) * r, 14 + Math.sin(a) * r);
        }
        for (const [i] of pt.reverse()) {
          const a = k * (TAU / 4) + i * 0.13 + 0.62,
            r = i * 7.4;
          b.g.lineTo(Math.cos(a) * r, 14 + Math.sin(a) * r);
        }
        b.g.fillStyle = '#ff9a4c';
        b.g.fill();
      }
      b.glow(0, 16, 74, '#c78af5', 'ff');
      for (const [x, y, r] of [[-78, 4, 6], [74, -36, 8], [78, 42, 5], [-52, 68, 7], [30, 80, 5]]) b.spark(x, y, r, '#fff3b0');
    },
    over: (b) => {
      const c = ['#ffe58a', '#e0a020', '#8a5600'];
      for (const r of [0.02, Math.PI - 0.02, 0.8, 2.34]) b.leaf(0, -88, r, 48, 17, c);
      b.star(0, -100, 27, 5, 0.5, '#ffd83d', '#b87700', 6);
      b.star(-2, -102, 14, 5, 0.5, '#fff6b8');
    },
  },
  // 요정멜론(복숭아 + 멜론): 작은 요정 날개
  18: {
    c: ['#fffaec', '#ffdcbc', '#ffaf9e', '#c0626c', '#a0c060'],
    under: (b) => {
      for (const s of [-1, 1])
        for (const [x, y, rx, ry, r] of [[98, 24, 22, 15, 0.5], [94, -34, 38, 21, -0.95]]) {
          b.g.fillStyle = b.lin(s * 70, y - 20, s * 128, y + 20, '#f4fffb', '#a9e6e0');
          b.g.strokeStyle = '#5fb7b4';
          b.g.lineWidth = 4;
          b.g.beginPath();
          b.g.ellipse(s * x, y, rx, ry, s * r, 0, TAU);
          b.g.fill();
          b.g.stroke();
          b.ell(s * (x + 4), y - 4, rx * 0.5, ry * 0.4, '#ffffffcc', s * r);
        }
    },
    skin: (b) => ((b.g.fillStyle = b.lin(-20, -10, 24, 96, '#a6dc7200', '#a6dc72', '#6fc05a')), b.g.fillRect(-100, -100, 200, 200), b.net('#fffbe8', '#b0764a55'), faceGlow(b, '#ffe2cc')),
    over: (b) => {
      b.stem(7, '#8cbf5a', '#43722c', 0, -92, 0, -104, 0, -110);
      b.leaf(0, -106, -0.55, 34, 11);
      b.leaf(0, -106, Math.PI + 0.55, 34, 11);
      b.ell(0, -112, 9, 9, '#c94f74');
      b.ell(0, -112, 6.5, 6.5, '#ff9fba');
      b.spark(60, -58, 12);
    },
  },
  // 황금수박(실험실, 멜론 + 수박): 황금 껍질
  19: {
    c: ['#fffcd8', '#ffde52', '#f9b41c', '#9a620a', '#ffb830'],
    gloss: 1.25,
    skin: (b) => (b.stripes(['#e8940e']), faceGlow(b, '#ffe88a')),
    over: (b) => {
      b.leaf(4, -100, 0.02, 46, 15);
      b.stem(9, '#ffd84a', '#96600a', 0, -92, -2, -110, -16, -116);
      b.curve(5, '#96600a', -14, -115, -34, -126, -38, -112);
      for (const [x, y, r] of [[62, -58, 18], [84, -26, 9], [-84, -30, 8], [-66, 60, 11], [72, 56, 8]]) b.spark(x, y, r, '#fffef2');
    },
  },
  // 황금수박(같이하기): 월계관을 두르고 메달을 건 우승 수박
  20: {
    c: ['#fffdea', '#ffe69a', '#f5bd4c', '#96621a', '#e8a840'],
    skin: (b) => {
      for (const i of [-2, -1, 0, 1, 2]) b.curve(15 - Math.abs(i) * 2, '#d08c1c99', i * 10, -108, i * 78, 0, i * 10, 108); // 곧고 매끈한 줄
      faceGlow(b, '#ffefb8');
    },
    over: (b) => {
      const c = ['#a8e27a', '#3da457', '#1b6b3c'];
      for (const s of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const a = Math.PI / 2 - s * (0.55 + i * 0.38);
          b.leaf(Math.cos(a) * 92, Math.sin(a) * 92, a - s * 1.05, 34, 10, c);
        }
      b.poly([-30, 64, -8, 64, 10, 92, -8, 98], CORAL, '#b03a4a', 5);
      b.poly([30, 64, 8, 64, -10, 92, 8, 98], '#ff9d94', '#b03a4a', 5);
      b.ell(0, 101, 24, 24, '#96600a');
      b.ell(0, 101, 20, 20, '#ffc928');
      b.ell(-2, 99, 15, 15, '#ffe27a');
      b.star(0, 101, 13, 5, 0.5, '#fff', '#d08c10', 3);
      b.stem(9, '#e0b050', '#8f6222', 0, -92, 0, -108, 10, -116);
      b.spark(56, -62, 13);
    },
  },
  // 무지개수박
  21: {
    c: ['#ffffff', '#fff2f6', '#ffdcee', '#8a5fc0', '#ffffff'],
    gloss: 1.15,
    skin: (b) => (b.stripes(['#ff6f86', '#ff9f45', '#ffd43b', '#55cc7c', '#4fb0ff', '#9a7bff', '#ff7fc0'], 27, 3, 6), faceGlow(b, '#fff6fa', 'f2')),
    over: (b) => {
      b.stem(9, '#6cb24a', '#1f6334', 0, -92, -2, -108, 8, -116);
      for (const [f, o] of [['#b9a5e6', 3.5], ['#ffffff', 0]]) for (const [x, y, r] of [[-40, -92, 13], [-22, -100, 16], [-2, -94, 14], [20, -100, 16], [40, -92, 13]]) b.ell(x, y, r + o, r + o, f);
      b.star(0, -112, 16, 5, 0.5, '#ffd83d', '#c98700', 5);
      b.spark(70, -46, 11);
      b.spark(-84, 34, 8);
    },
  },
  // 크리스탈수박: 각지고 투명한 보석
  22: {
    sh: SHAPE.gem,
    c: ['#f4fffd', '#a4ecdf', '#53bfc0', '#1d7f8a', '#d9fff0'],
    gloss: 0.9,
    skin: (b) => {
      const p = (i, r) => [Math.cos((i * TAU) / 12) * r, Math.sin((i * TAU) / 12) * r],
        light = (a) => Math.cos(a + 2.36); // 왼쪽 위를 보는 면이 밝다
      for (let i = 0; i < 12; i++) {
        const v = light(((i + 0.5) * TAU) / 12),
          tint = i % 2 ? '#1fa56c' : '#c2ffe6';
        b.poly([...p(i, 100), ...p(i + 1, 100), ...p(i + 0.5, 72)], v > 0 ? `rgba(255,255,255,${0.2 + v * 0.55})` : `rgba(16,110,130,${0.12 - v * 0.34})`);
        b.poly([...p(i + 0.5, 72), ...p(i + 1, 100), ...p(i + 1.5, 72)], tint + '66');
        b.poly([...p(i + 0.5, 72), ...p(i + 1.5, 72), 0, 4], v > 0 ? `rgba(255,255,255,${v * 0.4})` : `rgba(20,130,140,${-v * 0.26})`);
        b.g.strokeStyle = '#ffffff99';
        b.g.lineWidth = 2;
        b.g.beginPath();
        b.g.moveTo(...p(i, 100));
        b.g.lineTo(...p(i + 0.5, 72));
        b.g.lineTo(...p(i + 1, 100));
        b.g.moveTo(...p(i + 0.5, 72));
        b.g.lineTo(...p(i + 1.5, 72));
        b.g.stroke();
      }
      b.glow(0, 18, 66, '#e4fff8', 'cc');
    },
    over: (b) => {
      const c = ['#e2fff2', '#6fd8b4', '#1d7f6a'];
      b.poly([0, -92, 12, -108, 0, -126, -12, -108], '#8ff0d4', '#1d7f6a', 5);
      b.poly([0, -92, 0, -126, -12, -108], '#e2fff6');
      b.leaf(8, -98, -0.1, 34, 11, c);
      b.leaf(-8, -98, Math.PI + 0.1, 34, 11, c);
      b.spark(64, -54, 17);
      b.spark(-80, 40, 10);
      b.spark(82, 26, 8);
    },
  },
  // 왕수박: 왕관, 흰 털 깃, 붉은 망토
  23: {
    c: ['#b6f29a', '#4cc766', '#1f9850', '#0a4d2b', '#5fc050'],
    gloss: 1.1,
    under: (b) => {
      b.g.beginPath();
      b.g.moveTo(-88, 4);
      b.g.bezierCurveTo(-112, 40, -122, 74, -120, 104);
      b.g.quadraticCurveTo(-92, 122, -62, 108);
      b.g.quadraticCurveTo(0, 126, 62, 108);
      b.g.quadraticCurveTo(92, 122, 120, 104);
      b.g.bezierCurveTo(122, 74, 112, 40, 88, 4);
      b.g.closePath();
      b.g.lineWidth = 6;
      b.g.strokeStyle = '#8a1230';
      b.g.stroke();
      b.g.fillStyle = b.lin(-110, 0, 110, 60, '#ff7f7c', '#c41f45');
      b.g.fill();
    },
    skin: (b) => (b.stripes(['#0b5a30']), faceGlow(b, '#70da7c')),
    over: (b) => {
      const a = [];
      for (let i = -5; i <= 5; i++) a.push([Math.sin(i * 0.2) * 98, 34 + Math.cos(i * 0.2) * 58 - (i % 2 ? 0 : 3)]);
      for (const [x, y] of a) b.ell(x, y, 16.5, 16.5, '#a89a9e');
      for (const [x, y] of a) b.ell(x, y, 13.5, 13.5, '#fffaf4');
      for (const [x, y] of a.filter((_, i) => i % 2)) b.ell(x, y + 2, 2.6, 5, '#3a2a35');
      b.ell(0, 97, 15, 13, '#96600a');
      b.ell(0, 97, 11, 9.5, '#ff5f7a');
      b.ell(-3, 94, 4, 3, '#ffffffcc');
      b.poly([-46, -68, -57, -108, -26, -90, 0, -114, 26, -90, 57, -108, 46, -68], b.lin(-50, 0, 50, 0, '#fff0a0', '#ffc928', '#e89a10'), '#96600a', 7);
      b.curve(9, '#e89a10', -44, -71, 0, -63, 44, -71);
      for (const [x, y, k] of [[-57, -110, CORAL], [0, -118, '#5fc8ff'], [57, -110, CORAL]]) b.ell(x, y, 8, 8, '#96600a'), b.ell(x, y, 5.6, 5.6, k);
      b.heart(0, -85, 9, '#ff5f7a', '#b03a4a', 3);
      b.curve(4, '#ffffffaa', -46, -96, -44, -84, -41, -76);
    },
  },
  // 은하수박: 밤하늘과 별, 둘레의 고리
  24: {
    c: ['#b9a8ff', '#5b4fd0', '#2c2a86', '#14113f', '#8a5cff'],
    gloss: 1.1,
    skin: (b) => {
      b.stripes(['#1b1858', '#3b2f9a'], 22, 2, 8);
      b.glow(-40, -40, 60, '#ff8fd8', '66');
      b.glow(56, 44, 64, '#58c8ff', '66');
      for (const [x, y, r] of [[-62, -38, 3.5], [-30, -72, 2.6], [34, -70, 3.4], [70, -26, 2.6], [-78, 18, 2.8], [76, 30, 3.4], [-50, 70, 3], [44, 74, 2.6], [4, 88, 3]]) b.ell(x, y, r, r, '#ffffff');
      faceGlow(b, '#8f82f0', 'd8');
    },
    over: (b) => {
      b.g.save();
      b.g.rotate(-0.22);
      for (const [w, c] of [[15, '#7a4a10'], [10, '#ffd66b'], [4, '#fff6cf']]) {
        b.g.strokeStyle = c;
        b.g.lineWidth = w;
        b.g.beginPath();
        b.g.ellipse(0, 54, 112, 26, 0, 0.12, Math.PI - 0.12);
        b.g.stroke();
      }
      b.g.restore();
      b.stem(9, '#c9b8ff', '#3a2f90', 0, -92, -2, -108, 10, -117);
      b.star(12, -116, 17, 5, 0.5, '#ffe27a', '#b57a10', 5);
      b.spark(62, -56, 14);
      b.spark(-82, -20, 9);
    },
  },
  // 불새수박: 불꽃 깃과 날개
  25: {
    c: ['#fff0a8', '#ffb13a', '#f0532a', '#8f1a12', '#ffd24c'],
    gloss: 1.15,
    under: (b) => {
      for (const s of [-1, 1]) {
        b.poly([s * 60, 30, s * 124, -58, s * 112, -14, s * 132, -2, s * 112, 20, s * 124, 44, s * 70, 66], '#ff7a2e', '#8f1a12', 6);
        b.poly([s * 62, 32, s * 106, -26, s * 100, 2, s * 110, 12, s * 70, 52], '#ffd24c');
      }
    },
    skin: (b) => (b.stripes(['#c2331a', '#ffd24c'], 22, 3, 8), faceGlow(b, '#ffdf8a')),
    over: (b) => {
      b.poly([-34, -84, -42, -124, -17, -103, 0, -138, 17, -103, 42, -124, 34, -84, 0, -76], '#ff5a2a', '#8f1a12', 6);
      b.poly([-17, -86, -12, -106, 0, -122, 12, -106, 17, -86, 0, -80], '#ffd84a');
      b.heart(0, -90, 7, '#fff6cf', '#d8690077', 2);
      b.spark(70, -44, 12, '#fff3a0');
      b.spark(-78, 46, 8, '#fff3a0');
    },
  },
  /* 26부터는 둘이 함께 만드는 과일(js/coop-rules.js의 FUSIONS) */
  // 쌍둥이 사과: 사과 둘이 꼭 붙어 있다. duo면 몸 하나가 아니라 과일 둘을 겹쳐 그린다
  26: { duo: [6, 6], c: ['#ffbba4', '#fb4b45', '#dc2033', '#8d0f22', '#ff6030'] },
  // 하트 복숭아
  27: {
    sh: SHAPE.love,
    c: ['#fff4ee', '#ffc3c8', '#ff8aa6', '#cf4470', '#ffb090'],
    mat: 'fuzz',
    under: (b) => {
      // 작은 날개
      for (const s of [-1, 1])
        for (const [a, l] of [[-0.55, 46], [-0.15, 40], [0.25, 32]]) {
          b.g.save();
          b.g.translate(s * 84, 0);
          b.g.scale(s, 1);
          b.g.rotate(a);
          b.ell(l * 0.55, 0, l * 0.62, 11.5, '#d98fae');
          b.ell(l * 0.55, 0, l * 0.56, 8.5, '#ffffff');
          b.g.restore();
        }
    },
    skin: (b) => {
      b.glow(50, 30, 84, '#ff5f92', '88');
      b.glow(-64, 34, 50, '#ff7fa4', '66');
      for (const [x, y, r] of [[-66, -36, 7], [64, -34, 8], [-46, 58, 6], [50, 56, 7], [0, 82, 5]]) b.heart(x, y, r, '#ffffffc0');
    },
    over: (b) => {
      b.stem(7, '#8cbf5a', '#43722c', 0, -60, 0, -84, 8, -98);
      b.leaf(3, -82, Math.PI + 0.5, 38, 13);
      b.leaf(6, -82, -0.5, 42, 14);
      b.heart(74, -72, 12, '#ff6f96', '#b03060', 4);
    },
  },
  // 오로라 멜론: 그물 사이로 밤하늘의 빛이 흐른다
  28: {
    c: ['#e4fff8', '#6fdcd0', '#3f7fd0', '#1f2f7a', '#b98aff'],
    gloss: 1.05,
    skin: (b) => {
      for (const [y, c0, c1] of [[-46, '#8affc8', '#6fe0ff'], [-6, '#7fe8ff', '#b48aff'], [36, '#c58aff', '#ff8fd0']]) {
        b.g.beginPath();
        b.g.moveTo(-110, y + 16);
        b.g.bezierCurveTo(-50, y - 34, 30, y + 40, 110, y - 12);
        b.g.lineTo(110, y + 30);
        b.g.bezierCurveTo(30, y + 78, -50, y + 6, -110, y + 54);
        b.g.closePath();
        b.g.fillStyle = b.lin(-100, 0, 100, 0, c0 + 'c8', c1 + 'c8');
        b.g.fill();
      }
      b.net('#f4fffc', '#1f4f9a66');
      faceGlow(b, '#a6f2e6', 'e0');
    },
    over: (b) => {
      b.stem(11, '#8fe0c8', '#2a5f8a', 0, -94, 1, -106, 0, -116);
      b.stem(10, '#8fe0c8', '#2a5f8a', -25, -121, 0, -114, 25, -121);
      b.spark(62, -58, 16, '#fff6c8');
      b.spark(-82, -14, 9, '#d8fff4');
      b.spark(80, 24, 8, '#ffd8f4');
    },
  },
  // 우주 수박: 줄무늬 사이로 성운이 번지고, 뒤로 돌아가는 고리에 작은 달이 걸려 있다
  29: {
    c: ['#c8fff0', '#2fbfa8', '#145a8c', '#0b1846', '#ff7ad8'],
    gloss: 1.15,
    under: (b) => {
      b.g.save();
      b.g.rotate(0.3);
      for (const [w, c] of [[17, '#3b1a6a'], [12, '#ff9fe0'], [5, '#ffe6fa']]) {
        b.g.strokeStyle = c;
        b.g.lineWidth = w;
        b.g.beginPath();
        b.g.ellipse(0, 18, 113, 30, 0, Math.PI * 0.97, TAU * 1.02);
        b.g.stroke();
      }
      b.g.restore();
    },
    skin: (b) => {
      b.stripes(['#122a66', '#4a2a9c'], 24, 2, 9);
      b.glow(-46, -44, 62, '#ff8fe0', '88');
      b.glow(54, 48, 66, '#6fe8ff', '77');
      for (const [x, y, r] of [[-66, -30, 3.4], [-28, -74, 2.8], [30, -72, 3.6], [72, -24, 2.6], [-80, 22, 2.8], [76, 34, 3.4], [-48, 72, 3], [42, 76, 2.8], [0, 90, 3.2]]) b.ell(x, y, r, r, '#ffffff');
      faceGlow(b, '#55cfc0', 'e0');
    },
    over: (b) => {
      b.g.save();
      b.g.rotate(0.3);
      for (const [w, c] of [[17, '#3b1a6a'], [12, '#ff9fe0'], [5, '#ffe6fa']]) {
        b.g.strokeStyle = c;
        b.g.lineWidth = w;
        b.g.beginPath();
        b.g.ellipse(0, 18, 113, 30, 0, 0.08, Math.PI - 0.08);
        b.g.stroke();
      }
      b.g.restore();
      b.ell(-88, 14, 15, 15, '#5a3a10');
      b.ell(-88, 14, 11.5, 11.5, '#ffe08a');
      b.ell(-91, 11, 4, 3, '#ffffffb0');
      b.stem(9, '#8ff0d4', '#1d4f7a', 0, -92, -2, -108, 10, -117);
      b.star(12, -116, 17, 5, 0.5, '#fff3a8', '#b57a10', 5);
      b.spark(64, -54, 14);
    },
  },
  // 찰떡 과일: 말랑한 찰떡 속에 과일이 비친다
  30: {
    sh: SHAPE.mochi,
    c: ['#ffffff', '#fff3f0', '#ffdcdc', '#c2858f', '#ffe9e0'],
    mat: 'wax',
    gloss: 0.8,
    skin: (b) => {
      b.glow(-44, 48, 54, '#ff8fa4', '88');
      b.glow(46, 52, 52, '#ffc66a', '80');
      b.glow(2, 74, 46, '#9fdc8a', '78');
      b.dots(70, 12, (x, y, i) => b.ell(x, y, 1.6 + (i % 3) * 0.7, 1.4 + (i % 3) * 0.6, '#ffffffc8')); // 떡고물
    },
    over: (b) => {
      b.leaf(-2, -84, Math.PI + 0.5, 44, 15);
      b.leaf(2, -84, -0.5, 44, 15);
      b.ell(0, -90, 17, 16, '#9c1040');
      b.ell(0, -90, 13.5, 12.5, '#ff5f86');
      b.ell(-4, -95, 4.5, 3.2, '#ffffffb8');
      b.heart(66, -50, 10, '#ff8fb0', '#c2557a', 3);
    },
  },
};
/** 무늬가 있는 과일은 얼굴 자리를 부드럽게 비운다 */
function faceGlow(b, col, a = 'e6') {
  b.g.save();
  b.g.translate(0, 20);
  b.g.scale(1, 0.68);
  const q = b.g.createRadialGradient(0, 0, 0, 0, 0, 84);
  q.addColorStop(0, col + a);
  q.addColorStop(0.62, col + a);
  q.addColorStop(1, col + '00');
  b.g.fillStyle = q;
  b.g.fillRect(-90, -90, 180, 180);
  b.g.restore();
}
/** 수박씨와 폭탄의 못마땅한 눈 */
function grumpy(b, y) {
  for (const s of [-1, 1]) {
    b.ell(s * 31, y, 19, 21, '#fff');
    b.ell(s * 27, y + 4, 10.5, 12.5, '#17101a');
    b.ell(s * 27 - 4, y - 1, 4, 4.4, '#fff');
    b.poly([s * 60, y - 34, s * 6, y - 14, s * 6, y - 26, s * 60, y - 46], '#fff');
  }
}
const SPRITE_FULL = SPRITE_HALF * 2;
/** 과일 반지름 100을 k배로 그리는 빈 그림판. 반으로 줄이기 좋게 16의 배수로 만든다 */
function blankSprite(k, w = SPRITE_FULL, h = SPRITE_FULL, ox = SPRITE_HALF, oy = SPRITE_HALF) {
  const c = document.createElement('canvas'),
    n = Math.max(16, Math.round((SPRITE_FULL * k) / 16) * 16),
    z = n / SPRITE_FULL;
  c.width = Math.round(w * z);
  c.height = Math.round(h * z);
  const g = c.getContext('2d');
  g.scale(z, z);
  g.translate(ox, oy);
  g.lineCap = g.lineJoin = 'round';
  return [c, g, brushes(g)];
}
/** 몸: 어느 쪽으로 굴러도 어색하지 않게 빛의 방향이 없는 색과 무늬만 그린다 */
function paintBody(l, k) {
  const A = ART[l],
    [hi, mid, deep, rim] = A.c,
    [c, g, b] = blankSprite(k),
    P = shapePath(A.sh || SHAPE.round),
    full = () => g.fillRect(-SPRITE_HALF, -SPRITE_HALF, SPRITE_FULL, SPRITE_FULL);
  // 이웃 과일과 배경에 드리우는 옅은 그늘. 몸 그림에 담아 두면 따로 찍지 않아도 된다
  let q = g.createRadialGradient(0, 0, 84, 0, 0, 124);
  q.addColorStop(0, '#3a1c3450');
  q.addColorStop(0.45, '#3a1c3420');
  q.addColorStop(1, '#3a1c3400');
  g.fillStyle = q;
  full();
  A.under?.(b);
  g.save();
  g.clip(P);
  q = g.createRadialGradient(0, 0, 0, 0, 0, 104);
  q.addColorStop(0, mid);
  q.addColorStop(0.6, mid);
  q.addColorStop(1, deep);
  g.fillStyle = q;
  full();
  A.skin?.(b);
  SURFACE[l]?.skin?.(b); // 과일마다 다른 살결(js/surface.js)
  // 가장자리로 갈수록 어두워지는 두께
  q = g.createRadialGradient(0, 0, 58, 0, 0, 104);
  q.addColorStop(0, rim + '00');
  q.addColorStop(0.6, rim + '18');
  q.addColorStop(1, rim + '90');
  g.fillStyle = q;
  full();
  g.strokeStyle = rim + '24';
  for (const w of [20, 13, 8]) (g.lineWidth = w), g.stroke(P);
  g.restore();
  g.lineWidth = 5;
  g.strokeStyle = rim;
  g.stroke(shapePath(A.sh || SHAPE.round, 0.975));
  if (l < SEED) A.over?.(b);
  return c;
}
/** 씨앗·폭탄·특별한 과일의 광택. 과일 열한 가지는 저마다의 빛을 js/surface.js에 둔다 */
function glossOf(b, mat, s) {
  const g = b.g;
  g.save();
  g.translate(-41, -55);
  g.rotate(-0.68);
  g.globalAlpha = Math.min(1, 0.88 * s);
  if (mat === 'fuzz') {
    // 솜털: 또렷한 광택 대신 뽀얗게 번진다
    g.scale(1, 0.6);
    b.glow(2, 6, 44, '#ffffff', 'b0');
  } else if (mat === 'wax') {
    g.fillStyle = b.lin(0, -17, 0, 15, '#ffffffd8', '#ffffff10');
    g.beginPath();
    g.ellipse(0, 0, 37, 14, 0, 0, TAU);
    g.fill();
  } else {
    // 젤리: 콩 모양으로 휘어진 또렷한 광택
    g.fillStyle = b.lin(0, -18, 0, 16, '#fffffffa', '#ffffff50');
    g.beginPath();
    g.moveTo(-34, 7);
    g.bezierCurveTo(-34, -15, -12, -18, 4, -17);
    g.bezierCurveTo(24, -16, 35, -4, 33, 5);
    g.bezierCurveTo(31, 13, 18, 7, 2, 8);
    g.bezierCurveTo(-12, 9, -32, 19, -34, 7);
    g.fill();
    if (mat === 'pore') {
      g.globalCompositeOperation = 'destination-out';
      for (const [x, y, r] of [[-20, 0, 2.6], [-8, -9, 2.3], [4, -2, 2.8], [15, -9, 2.2], [22, 0, 2.6], [-4, 5, 2]]) b.ell(x, y, r, r, '#000000a0');
      g.globalCompositeOperation = 'source-over';
    }
  }
  g.restore();
  if (mat !== 'fuzz') b.ell(-74, -20, 5.5, 9, `rgba(255,255,255,${0.8 * Math.min(1.2, s)})`, 0.35);
}
/** 빛: 화면에 고정된 광택과 그늘. 과일이 어느 쪽으로 돌아도 몸 밖으로 새지 않게 가장자리에서 사라진다 */
function paintLight(l, k) {
  const A = ART[l],
    [hi, , , rim, glow] = A.c,
    [c, g, b] = blankSprite(k),
    s = A.gloss || 1,
    mat = A.mat || 'jelly',
    own = SURFACE[l],
    full = () => g.fillRect(-SPRITE_HALF, -SPRITE_HALF, SPRITE_FULL, SPRITE_FULL);
  // 왼쪽 위의 넓은 빛
  let q = g.createRadialGradient(-36, -46, 0, -24, -30, 98);
  q.addColorStop(0, hi + (mat === 'fuzz' ? 'f0' : 'c4'));
  q.addColorStop(0.45, hi + '4c');
  q.addColorStop(1, hi + '00');
  g.fillStyle = q;
  full();
  // 오른쪽 아래로 넘어가는 그늘
  q = g.createRadialGradient(-34, -42, 62, -26, -34, 150);
  q.addColorStop(0, rim + '00');
  q.addColorStop(0.5, rim + '30');
  q.addColorStop(1, rim + 'b8');
  g.fillStyle = q;
  full();
  // 과육을 지나 오른쪽 아래로 번진 빛
  b.glow(42, 50, 56, glow, mat === 'fuzz' ? '60' : '9c');
  // 바닥에서 되비친 가는 빛: 초승달 모양이라 끝이 자연스럽게 사라진다
  g.beginPath();
  g.arc(0, 0, 91, TAU / 8 - 1.61, TAU / 8 + 1.61);
  g.arc(-4.6, -4.6, 91, TAU / 8 + 1.53, TAU / 8 - 1.53, true);
  g.closePath();
  const edge = own?.rim || (mat === 'fuzz' ? '80' : 'd8');
  g.fillStyle = b.lin(68, -68, -68, 68, '#ffffff00', '#ffffff30', '#ffffff' + edge, '#ffffff' + edge, '#ffffff30', '#ffffff00');
  g.fill();
  // 재질마다 다른 광택
  if (own) own.light(b);
  else glossOf(b, mat, s);
  A.shine?.(b);
  // 몸 밖으로 새지 않게 다듬는다. 14번부터는 거의 돌지 않으므로 겉모양대로 자른다
  g.globalCompositeOperation = 'destination-in';
  if (l >= RAIN) {
    g.fillStyle = '#000';
    g.fill(shapePath(A.sh || SHAPE.round, 0.965));
  } else {
    q = g.createRadialGradient(0, 0, 88, 0, 0, 97);
    q.addColorStop(0, '#000');
    q.addColorStop(1, '#0000');
    g.fillStyle = q;
    full();
  }
  return c;
}
const LIT_SIZE = 98 / SPRITE_HALF,
  LIT_EDGE = (1 - LIT_SIZE) / 2;
const LEAF_BOX = [-88, -134, 176, 96], // 잎 그림이 차지하는 자리(x, y, 너비, 높이)
  FULL_BOX = [-SPRITE_HALF, -SPRITE_HALF, SPRITE_FULL, SPRITE_FULL]; // 특별 과일은 왕관, 메달, 눈까지 빛 위에 얹는다
/** 화면에 그려질 크기에 맞춘 또렷함. 판은 2.5배, 아이콘은 3배 화면까지 맞춘다 */
const spriteScale = (l) => {
  const d = Math.max(1, devicePixelRatio || 1);
  return Math.max(1, ((RADIUS[l] || 60) * 1.05 * Math.min(2.4, d)) / 100, 0.45 * Math.min(3, d));
};
/* 작은 크기: 큰 그림을 한 번에 몇 배로 줄이면 흐리고 지글거린다. 반씩 줄인 그림을 만들어 두고 가장 가까운 것을 쓴다 */
const mipCache = new WeakMap();
function mip(c, px) {
  if (c.width < px * 1.96) return c;
  let m = mipCache.get(c);
  if (!m) mipCache.set(c, (m = []));
  let p = c;
  for (let i = 0; p.width >= px * 1.96 && p.width > 24; i++) {
    if (!m[i]) {
      const h = (m[i] = document.createElement('canvas'));
      h.width = Math.ceil(p.width / 2);
      h.height = Math.ceil(p.height / 2);
      const g = h.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(p, 0, 0, h.width, h.height);
    }
    p = m[i];
  }
  return p;
}
let spriteVer = 0; // 스킨이 바뀔 때마다 늘어난다. 이 그림으로 만들어 둔 것들을 다시 만들게 한다
const fruitSprites = FRUITS.slice(0, 14).map((f, l) => {
  const c = paintBody(l, spriteScale(l)),
    g = c.getContext('2d'),
    k = c.width / SPRITE_FULL,
    move = g.translate,
    wipe = g.clearRect;
  g.setTransform(1, 0, 0, 1, 0, 0);
  // 스킨(extra.js)은 가운데로 옮긴 뒤 반지름 100 단위로 덧그린다. 그림이 더 촘촘해도 그대로 맞게 배율을 넣어 준다
  g.translate = (x, y) => {
    move.call(g, x * k, y * k);
    if (x === SPRITE_HALF && y === SPRITE_HALF) g.scale(k, k);
  };
  // 스킨을 갈아입히려고 지우는 순간, 줄여 둔 그림도 버린다
  g.clearRect = (...a) => {
    wipe.apply(g, a);
    mipCache.delete(c);
    spriteVer++;
  };
  return c;
});
const specialSprites = new Map(), // 14번부터의 특별 과일은 처음 쓸 때 그린다
  lightSprites = new Map(),
  leafSprites = new Map();
const lazy = (m, l, make) => {
  if (!m.has(l)) m.set(l, make());
  return m.get(l);
};
const spriteOf = (l) => fruitSprites[l] || (ART[l] ? lazy(specialSprites, l, () => paintBody(l, spriteScale(l))) : fruitSprites[0]);
const lightOf = (l) => lazy(lightSprites, l, () => paintLight(l, spriteScale(l)));
/** 빛 위에 얹는 것을 그리는 함수(잎과 꼭지, 특별 과일의 장식). 없으면 null */
const topOf = (l) => ART[l].leaf || (l >= SEED ? ART[l].over : null) || null;
const leafOf = (l) =>
  lazy(leafSprites, l, () => {
    const top = topOf(l);
    if (!top) return null;
    const [x, y, n, h] = l < SEED ? LEAF_BOX : FULL_BOX,
      [c, , b] = blankSprite(spriteScale(l), n, h, -x, -y);
    top(b);
    return c;
  });
/* 게임 중에 처음 그리느라 멈칫하지 않게, 앱이 뜬 뒤 쉬는 틈에 한 장씩 미리 만들어 둔다 */
(function warm(l) {
  if (l > RAIN) return;
  setTimeout(() => (lightOf(l), leafOf(l), warm(l + 1)), l ? 70 : 900);
})(0);
/** 왕관(2), 산타 모자(4), 유니콘 뿔(9), 솜사탕 모자(11), 밀짚모자(12)를 쓰면 잎은 모자에 가려진다 */
const skinNow = () => {
  try {
    return prog.skin || 0;
  } catch {
    return 0; // 아직 기록을 읽기 전
  }
};
/* 첫 화면처럼 과일을 아주 크게 그릴 때는 그 크기로 새로 그린다(작은 그림을 늘리면 흐리다). 세 장까지만 담는다 */
const bigSprites = new Map();
function bigOf(l, px) {
  const n = Math.min(1040, Math.ceil(px / 208) * 208),
    key = l * 2000 + n;
  let v = bigSprites.get(key);
  if (!v) {
    if (bigSprites.size > 2) bigSprites.delete(bigSprites.keys().next().value);
    const [c, , b] = blankSprite(n / SPRITE_FULL),
      top = topOf(l);
    if (top) top(b);
    bigSprites.set(key, (v = [paintBody(l, n / SPRITE_FULL), paintLight(l, n / SPRITE_FULL), c]));
  }
  return v;
}
/** 얼굴을 뺀 과일을 g의 원점에 그린다. px 화면에서 그림의 너비(픽셀), w 잎이 늦게 따라오는 각도 */
function drawLayers(g, l, r, a, w, px) {
  const k = (r * SPRITE_HALF) / 100,
    z = r / 100,
    leaf = leafOf(l),
    hat = leaf && l <= 10 ? skinNow() : 0;
  if (px > 380 && px > spriteOf(l).width * 1.2 && !(l <= 10 && skinNow())) {
    const [body, light, top] = bigOf(l, px),
      s = w ? w * (ART[l].sway ?? 1) : 0;
    if (a) g.rotate(a);
    g.drawImage(body, -k, -k, k * 2, k * 2);
    if (a) g.rotate(-a);
    g.drawImage(light, -k, -k, k * 2, k * 2);
    if (a) g.rotate(a);
    if (s) g.translate(0, -88 * z), g.rotate(s), g.translate(0, 88 * z);
    g.drawImage(top, -k, -k, k * 2, k * 2);
    if (s) g.translate(0, -88 * z), g.rotate(-s), g.translate(0, 88 * z);
    return;
  }
  if (a) g.rotate(a);
  g.drawImage(mip(spriteOf(l), px), -k, -k, k * 2, k * 2);
  if (a) g.rotate(-a);
  // 빛은 몸 안쪽(반지름의 98%)에만 있다. 빈 가장자리까지 찍지 않는다
  const lit = mip(lightOf(l), px),
    e = lit.width * LIT_EDGE,
    n0 = lit.width - e * 2;
  g.drawImage(lit, e, e, n0, n0, -k * LIT_SIZE, -k * LIT_SIZE, k * 2 * LIT_SIZE, k * 2 * LIT_SIZE);
  if (a) g.rotate(a);
  if (leaf && ![2, 4, 9, 11, 12].includes(hat)) {
    const [x, y, n, h] = l < SEED ? LEAF_BOX : FULL_BOX,
      s = w && l < SEED ? w * (ART[l].sway ?? 1) : 0;
    if (s) g.translate(0, -88 * z), g.rotate(s), g.translate(0, 88 * z);
    g.drawImage(mip(leaf, (px * n) / SPRITE_FULL), x * z, y * z, n * z, h * z);
    if (s) g.translate(0, -88 * z), g.rotate(-s), g.translate(0, 88 * z);
  }
}
/** 예전 이름: 몸, 빛, 잎을 한 장에 담은 그림(앱 아이콘 도구가 쓴다) */
function paintSprite(l, k = 1) {
  const [c, g] = blankSprite(k);
  g.drawImage(paintBody(l, k), -SPRITE_HALF, -SPRITE_HALF, SPRITE_FULL, SPRITE_FULL);
  g.drawImage(paintLight(l, k), -SPRITE_HALF, -SPRITE_HALF, SPRITE_FULL, SPRITE_FULL);
  topOf(l)?.(brushes(g));
  return c;
}

/* ---------- 표정 ---------- */
/**
 * 얼굴 생김새. z 크기(작은 과일일수록 크게), gap 눈 사이, rx·ry 눈 크기, w 흰자가 있는 눈, ink 선 색
 * q 특징(성격), mouth 평소 입
 */
const FACE = {
  0: { cheek: '#ff7fa8d8', z: 1.52, gap: 27, rx: 15, ry: 17.5, w: 1, ink: '#1a1450', q: 'sparkle', mouth: 'open', blush: 1.1 },
  1: { z: 1.42, gap: 27, rx: 12.5, ry: 15, w: 1, ink: '#3d0518', q: 'lash', mouth: 'cheeky' },
  2: { z: 1.3, gap: 28, rx: 12, ry: 15, ink: '#4a0a22', q: 'shy', mouth: 'shy', blush: 1.45, dx: 2.5, dy: 2 },
  3: { z: 1.22, gap: 29, rx: 14, ry: 14, w: 1, ink: '#260c48', q: 'calm', lid: '#a566e6', hl: 'star', mouth: 'smirk' },
  4: { z: 1.16, gap: 32, rx: 11.5, ry: 15, ink: '#4a1d0a', q: 'beam', mouth: 'laugh' },
  5: { z: 1.08, gap: 35, rx: 10, ry: 11.5, ink: '#451405', q: 'thick', mouth: 'flat' },
  6: { z: 1.04, gap: 32, rx: 11.5, ry: 14.5, ink: '#43060f', q: 'proud', mouth: 'side' },
  7: { z: 1, gap: 33, rx: 11, ry: 15, ink: '#5a1f30', q: 'lash', blush: 1.6, mouth: 'small' },
  8: { z: 1, gap: 31, rx: 9.5, ry: 12, ink: '#452a0d', q: 'glasses' },
  9: { cheek: '#ff908cd8', z: 1, gap: 35, rx: 11, ry: 14.5, ink: '#24401a', q: 'gentle', mouth: 'cat', blush: 1.25 },
  10: { cheek: '#ff908ce0', z: 1.04, gap: 33, rx: 12.5, ry: 16, ink: '#122f1c', q: 'brave', mouth: 'laugh', blush: 1.15 },
  13: { z: 1.2, gap: 30, rx: 11.5, ry: 15, ink: '#43306b', mouth: 'open' },
  14: { z: 1.08, gap: 30, rx: 12.5, ry: 15, ink: '#4a0620', q: 'lash', hl: 'heart', mouth: 'open' },
  15: { cheek: '#ff7fa8c8', z: 1.14, gap: 29, rx: 13, ry: 14.5, w: 1, ink: '#181248', q: 'bolt', mouth: 'grin' },
  16: { z: 1.04, gap: 32, rx: 11.5, ry: 15, ink: '#5a1234', q: 'fanglash', blush: 1.4 },
  17: { z: 1.08, gap: 30, rx: 13, ry: 14.5, w: 1, ink: '#230a42', q: 'cocky', hl: 'star', mouth: 'smirk' },
  18: { z: 1, gap: 32, rx: 11, ry: 15, ink: '#5a2a30', q: 'lash', blush: 1.3, mouth: 'cat' },
  19: { z: 1, gap: 32, rx: 11.5, ry: 14.5, ink: '#5a3000', q: 'brave', hl: 'star', mouth: 'open' },
  20: { z: 0.96, gap: 32, rx: 11, ry: 14.5, ink: '#54330c', blush: 1.2, mouth: 'open' },
  21: { z: 1, gap: 32, rx: 12, ry: 15.5, ink: '#3f2c66', q: 'tongue', hl: 'star' },
  22: { cheek: '#ff908cd8', z: 1, gap: 32, rx: 11, ry: 14, ink: '#0d4550', q: 'cool', mouth: 'smirk' },
  23: { cheek: '#ff908cd8', z: 0.94, gap: 32, rx: 11, ry: 13, ink: '#0a2a18', q: 'king', mouth: 'open' },
  24: { cheek: '#ff9fd8d8', z: 1, gap: 32, rx: 12, ry: 15, ink: '#14103c', q: 'cocky', hl: 'star', mouth: 'smirk' },
  25: { cheek: '#ff7a5cd8', z: 0.98, gap: 32, rx: 11.5, ry: 14, ink: '#4a0d08', q: 'brave', hl: 'star', mouth: 'grin' },
  27: { z: 1.02, gap: 31, rx: 12, ry: 15.5, ink: '#5a1234', q: 'lash', hl: 'heart', blush: 1.6, mouth: 'open' },
  28: { cheek: '#ff9fd8d8', z: 1, gap: 33, rx: 11.5, ry: 15, ink: '#12234f', q: 'gentle', hl: 'star', blush: 1.2, mouth: 'cat' },
  29: { cheek: '#ff9fd8d8', z: 1.02, gap: 32, rx: 12.5, ry: 15.5, ink: '#08183a', q: 'brave', hl: 'star', mouth: 'laugh' },
  30: { cheek: '#ff7fa0c8', z: 1, gap: 30, rx: 11.5, ry: 14.5, ink: '#4a2430', blush: 1.7, mouth: 'cat' },
};
/** 평소 얼굴에 붙는 과일마다의 특징 */
function quirk(F, b, line, lx, ly) {
  const { g, ell, curve } = b,
    q = F.q,
    e = F.gap,
    both = (fn) => (fn(-1), fn(1));
  if (q === 'calm' || q === 'cool')
    both((s) => {
      // 졸린(도도한) 눈꺼풀
      g.save();
      g.beginPath();
      g.ellipse(s * e, 11, F.rx + 4, F.ry + 3, 0, 0, TAU);
      g.clip();
      g.fillStyle = F.lid || '#7ddcd2';
      g.fillRect(s * e - 24, -14, 48, q === 'cool' ? 15 : 17);
      g.restore();
      const y = q === 'cool' ? 1 : 3;
      line(5, s * e - F.rx - 4, y, s * e + F.rx + 4, y);
      if (q === 'cool') line(4, s * (e + F.rx + 3), y, s * (e + F.rx + 10), y - 7);
    });
  if (q === 'lash' || q === 'fanglash') both((s) => line(4.5, s * (e + 11), 2, s * (e + 20), -5, s * (e + 7), -4, s * (e + 13), -13)); // 속눈썹
  if (q === 'shy')
    both((s) => {
      // 발그레한 볼의 빗금과 살짝 처진 눈썹
      line(3, s * (e + 13), 36, s * (e + 17), 28, s * (e + 21), 37, s * (e + 25), 29, s * (e + 29), 36, s * (e + 32), 30);
      line(4.5, s * (e + 10), -10, s * (e - 6), -15);
    });
  if (q === 'beam') both((s) => curve(6, F.ink, s * (e - 11), -13, s * (e + 1), -22, s * (e + 13), -14)); // 활짝 올라간 눈썹
  if (q === 'gentle') both((s) => (curve(5, F.ink, s * (e - 13), -1, s * (e + 1), -9, s * (e + 16), 4), curve(4.5, F.ink + 'aa', s * (e - 8), -19, s * (e + 4), -24, s * (e + 15), -16))); // 순하게 처진 눈매
  if (q === 'proud') curve(7.5, F.ink, -47, -20, -32, -20, -18, -11), curve(7.5, F.ink, 18, -13, 32, -26, 47, -22); // 자신 있게 올린 눈썹
  if (q === 'cocky') line(6.5, -44, -9, -20, -9, 18, -17, 42, -13); // 한쪽만 치켜올린 눈썹
  if (q === 'thick') line(9, -48, -14, -22, -13, 22, -13, 48, -14); // 진한 일자 눈썹
  if (q === 'brave') line(9, -48, -16, -21, -20 + 6, 21, -14, 48, -16); // 늠름한 눈썹
  if (q === 'bolt') line(7, -46, -20, -20, -11, 20, -11, 46, -20);
  if (q === 'king') {
    line(9, -48, -14, -22, -16, 22, -16, 48, -14);
    // 멋진 콧수염
    both((s) => {
      g.fillStyle = F.ink;
      g.beginPath();
      g.moveTo(0, 25);
      g.quadraticCurveTo(s * 14, 18, s * 24, 29);
      g.quadraticCurveTo(s * 31, 33, s * 35, 24);
      g.quadraticCurveTo(s * 34, 41, s * 18, 38);
      g.quadraticCurveTo(s * 6, 36, 0, 29);
      g.fill();
    });
  }
  if (q === 'cat') both((s) => line(3.6, s * 52, 22, s * 69, 18, s * 52, 30, s * 69, 32)); // 고양이 수염
}
/** 배의 동그란 안경. 부딪히면 삐뚤어지고, 잠시 뒤 고쳐 쓴다 */
function glasses(b, F, line, tilt) {
  const { g, ell } = b,
    e = F.gap;
  g.save();
  g.translate(tilt * 1.5, Math.abs(tilt) * 4);
  g.rotate(tilt * 0.13);
  g.lineWidth = 4.5;
  for (const s of [-1, 1]) {
    ell(s * e, 11, 22, 22, '#ffffff3d');
    g.strokeStyle = '#6b431d';
    g.beginPath();
    g.arc(s * e, 11, 22, 0, TAU);
    g.stroke();
    line(3, s * e - 13, 2, s * e - 7, -4);
  }
  line(4.5, -9, 9, 9, 9, -53, 8, -62, 4, 53, 8, 62, 4);
  g.restore();
}
// 표정: 0 기본, 1 기쁨, 2 놀람, 3 걱정, 4 잠, 5 찡그림, 6 기대, 7 별눈(수박 완성), 8 땀(위험선 근처), 9 읏(떨어지는 중)
//       10 눌림(끙), 11 눈물, 12 깜짝(세게 부딪힘), 13 당황(날아가는 중), 14 승리
//       15 홍조, 16 무심, 17 버팀, 18 흐뭇, 19 집중, 20 긴장, 21 피곤, 22 두근(합쳐지기 직전), 23 답답(사이에 낌)
// b: 1 두 눈 깜박임, 2 한쪽 눈 윙크. tilt: 안경이 삐뚤어진 정도(-2~2)
const drawFace = (g, l, o) => {
  const m = o?.m || 0,
    F = FACE[l] || FACE[4],
    ink = F.ink,
    e = F.gap,
    b = brushes(g),
    { ell, curve } = b,
    calm = m === 0,
    lx = (o?.lx || 0) + (calm ? F.dx || 0 : 0),
    ly = (o?.ly || 0) + (calm ? F.dy || 0 : 0),
    both = (fn) => (fn(-1), fn(1)),
    line = (w, ...p) => {
      g.lineWidth = w;
      g.strokeStyle = ink;
      g.beginPath();
      for (let i = 0; i < p.length; i += 4) g.moveTo(p[i], p[i + 1]), g.lineTo(p[i + 2], p[i + 3]);
      g.stroke();
    },
    arc = (x, y, q, a0, a1, w = 6.5) => {
      g.lineWidth = w;
      g.strokeStyle = ink;
      g.beginPath();
      g.arc(x, y, q, a0, a1);
      g.stroke();
    },
    /** 활짝 벌린 입과 혀 */
    openMouth = (y, r, teeth) => {
      g.save();
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(-r, y);
      g.quadraticCurveTo(0, y + 3, r, y);
      g.bezierCurveTo(r, y + r * 1.25, -r, y + r * 1.25, -r, y);
      g.closePath();
      g.lineWidth = 3.5;
      g.strokeStyle = ink;
      g.stroke();
      g.fill();
      g.clip();
      ell(0, y + r * 0.95, r * 0.72, r * 0.5, '#ff7a88');
      if (teeth) (g.fillStyle = '#fff'), g.fillRect(-r * 0.72, y - 1, r * 1.44, r * 0.32);
      g.restore();
    },
    /** 물방울(땀, 눈물) */
    dropAt = (x, y, z) => {
      g.save();
      g.translate(x, y);
      g.scale(z, z);
      g.beginPath();
      g.moveTo(3, -19);
      g.bezierCurveTo(16, 0, 14, 13, 0, 13);
      g.bezierCurveTo(-14, 13, -11, 0, 3, -19);
      g.closePath();
      g.lineWidth = 5;
      g.strokeStyle = '#1f7fc4';
      g.stroke();
      g.fillStyle = b.lin(-8, -12, 8, 12, '#e2f7ff', '#6cc8ff');
      g.fill();
      ell(-4, 2, 2.8, 4.4, '#fff', 0.3);
      g.restore();
    },
    wavy = (y, w, h, lw = 6) => {
      g.beginPath();
      g.moveTo(-w, y);
      g.quadraticCurveTo(-w * 0.66, y - h, -w * 0.33, y);
      g.quadraticCurveTo(0, y + h, w * 0.33, y);
      g.quadraticCurveTo(w * 0.66, y - h, w, y);
      g.lineWidth = lw;
      g.strokeStyle = ink;
      g.stroke();
    };
  g.translate(0, F.z > 1.15 ? -5 : 0);
  g.scale(F.z, F.z);
  g.lineCap = g.lineJoin = 'round';
  const cheek = e + 21 - (F.z > 1.35 ? 5 : 0),
    cw = m === 15 ? 17 : m === 23 ? 15 : m === 18 ? 12.5 * Math.max(1, F.blush || 1) : 11.5 * (F.blush || 1),
    /** 반쯤 감은 눈: 눈꺼풀 선 아래로만 눈을 그린다. h 감긴 깊이, tilt 바깥쪽이 처진 정도 */
    lid = m === 16 ? [F.ry + 1, 0] : m === 21 ? [F.ry + 5, 3] : null,
    lidY = lid && 8 - F.ry + lid[0];
  both((s) => (ell(s * cheek, 32, cw, cw * 0.62, m === 15 ? '#ff3f6cd0' : F.cheek || (m === 9 || m === 1 || m === 10 || m === 14 || m === 18 || m === 23 ? '#ff4f71a6' : '#ff4f717a')), ell(s * cheek - 3, 29.5, 3, 1.8, '#ffffff77')));
  // ---- 눈
  if (o?.shade && m !== 7) {
    // 선글라스 스킨을 쓰면 눈은 안 보인다
  } else if (m === 5) both((s) => line(7.5, s * (e + 11), 1, s * (e - 8), 11, s * (e - 8), 11, s * (e + 11), 20));
  else if (m === 9)
    both((s) => {
      // 질끈 감은 눈: 위로 눌린 굵은 선, 바깥쪽 주름, 처진 눈썹
      curve(8, ink, s * (e + 14), 17, s * (e + 2), 3, s * (e - 12), 13);
      line(4.5, s * (e + 15), 9, s * (e + 22), 5);
      line(5.5, s * (e + 11), -13, s * (e - 7), -19);
    });
  else if (m === 7) both((s) => b.star(s * e, 8, 22, 5, 0.46, '#ffdb45', '#c97a00', 5));
  else if (m === 10)
    both((s) => {
      // 끙: 한쪽은 질끈, 한쪽은 가늘게 뜨고 버틴다
      if (s < 0) curve(8, ink, s * (e + 14), 16, s * (e + 2), 4, s * (e - 12), 14);
      else {
        ell(s * e, 11, F.rx + 1, 7.5, ink);
        ell(s * e - 3, 9, 3.2, 2.6, '#fff');
        line(6, s * (e - 13), 3, s * (e + 14), 3);
      }
      line(6, s * (e + 14), -14, s * (e - 9), -7);
    });
  else if (m === 11)
    both((s) => {
      // 눈물이 그렁그렁
      ell(s * e, 12, 14, 15, ink);
      ell(s * e - 4, 6, 5, 5.5, '#fff');
      ell(s * e + 4, 19, 6.5, 4.5, '#a9e2ff');
      line(6, s * (e + 14), -11, s * (e - 8), -20);
    });
  else if (m === 12 || m === 13) {
    both((s) => {
      const r = m === 12 ? 17 : 15 + s * 2;
      if (!o?.tiny) ell(s * e, 9, r + 3.5, r + 4.5, ink);
      ell(s * e, 9, r, r + 1, '#fff');
      ell(s * e + (m === 13 ? s * 3 : 0), m === 13 ? 6 : 10, 5, 5.5, ink);
      if (m === 12) line(5, s * (e + 9), -22, s * (e + 14), -31, s * (e - 4), -24, s * (e - 5), -33);
      else line(5.5, s * (e + 14), -16, s * (e - 7), -24);
    });
  } else if (m === 1 || m === 14 || m === 18) both((s) => arc(s * e, 18, m === 18 ? 11.5 : 12.5, Math.PI * 1.08, Math.PI * 1.92, m === 18 ? 6.5 : 7.5));
  else if (m === 23)
    // 답답: 두 눈을 가늘게 찌푸린다
    both((s) => {
      curve(7, ink, s * (e + 13), 6, s * (e + 1), 15, s * (e - 12), 12);
      line(6, s * (e + 14), -8, s * (e - 9), -2);
    });
  else if (m === 20)
    both((s) => {
      // 긴장: 눈이 커지고 눈동자가 작아진다
      if (!o?.tiny) ell(s * e, 10, 17, 18, ink);
      ell(s * e, 10, o?.tiny ? 16 : 13.5, o?.tiny ? 17 : 14.5, '#fff');
      ell(s * e + lx * 1.1, 11 + ly, 5.6, 6.4, ink);
      ell(s * e - 1.8 + lx * 1.1, 9 + ly, 2, 2, '#fff');
      line(5.5, s * (e + 12), -15, s * (e - 8), -20);
    });
  else if (m === 4 || o?.b === 1) both((s) => arc(s * e, 6, 12, 0.35, Math.PI - 0.35, 6.5));
  else if (m === 8) {
    both((s) => {
      if (!o?.tiny) ell(s * e, 11, 17, 18, ink);
      ell(s * e, 11, o?.tiny ? 16 : 13.5, o?.tiny ? 17 : 14.5, '#fff');
      ell(s * e + lx, 12 + ly, 6.5, 7.5, ink);
      ell(s * e - 2 + lx, 9.5 + ly, 2.4, 2.4, '#fff');
      line(6, s * (e + 13), -13, s * (e - 9), -21);
    });
  } else {
    const k = m === 2 ? 1.2 : m === 6 ? 1.14 : m === 22 ? 1.26 : 1;
    g.save();
    if (lid) {
      g.beginPath();
      for (const s of [-1, 1]) g.moveTo(s * (e - 26), lidY - lid[1]), g.lineTo(s * (e + 26), lidY + lid[1]), g.lineTo(s * (e + 26), 60), g.lineTo(s * (e - 26), 60), g.closePath();
      g.clip();
    }
    both((s) => {
      const x = s * e,
        rx = F.rx * k,
        ry = F.ry * k;
      if (o?.b === 2 && s > 0) return arc(x, 17, 11, Math.PI * 1.08, Math.PI * 1.92, 7); // 윙크
      if (F.w) {
        // 짙은 과일은 흰자를 두어 작아도 또렷하다
        // 아주 작게 그릴 때는 테두리를 빼서 흰자와 눈동자만 남긴다(테두리가 섞이면 회색으로 뭉갠다)
        if (!o?.tiny) ell(x, 11, rx + 3.5, ry + 3, ink);
        ell(x, 11, rx + (o?.tiny ? 2 : 0.5), ry + (o?.tiny ? 1 : 0), '#fff');
        ell(x + lx, 12 + ly * 0.7, rx * (o?.tiny ? 0.64 : 0.74), ry * (o?.tiny ? 0.72 : 0.78), ink);
      } else ell(x + lx, 11 + ly, rx, ry, ink);
      const hx = x - rx * 0.26 + lx * 1.15,
        hy = 11 - ry * 0.34 + ly;
      if (F.hl === 'heart') b.heart(hx + 1, hy + 2, rx * 0.42, '#fff');
      else if (F.hl === 'star') b.star(hx + 1, hy + 1, rx * 0.58, 5, 0.5, '#fff6b0');
      else ell(hx, hy, rx * 0.4, ry * 0.36, '#fff');
      if (!o?.tiny) ell(x + rx * 0.3 + lx, 11 + ry * 0.42 + ly, rx * 0.22, rx * 0.22, '#ffffffc0');
      if (m === 22) {
        // 두근: 눈 안에서 별이 반짝인다
        if (o?.tiny) ell(x + rx * 0.24 + lx, 11 + ry * 0.36 + ly, rx * 0.32, rx * 0.32, '#fff3a8');
        else b.star(x + rx * 0.28 + lx, 11 + ry * 0.3 + ly, rx * 0.56, 5, 0.48, '#fff3a8'), b.spark(s * (e + F.rx + 15), -10, 8);
      } else if (m === 6 && !o?.tiny) b.spark(x + rx * 0.3 + lx, 11 + ry * 0.34 + ly, rx * 0.62, '#fff'); // 기대: 눈이 반짝
      else if (m === 6 || F.q === 'sparkle') ell(x + rx * 0.24 + lx, 11 + ry * 0.36 + ly, rx * 0.27, rx * 0.27, '#fff');
    });
    g.restore();
    if (lid) both((s) => line(5.5, s * (e - F.rx - 4), lidY - lid[1] * 0.6, s * (e + F.rx + 4), lidY + lid[1] * 0.6));
    if (m === 0 || m === 6 || m === 22) quirk(F, b, line, lx, ly);
    if (m === 16) line(6, -F.gap - 14, -12, -F.gap + 11, -12, F.gap - 11, -15, F.gap + 14, -15); // 무심: 반쯤 감은 눈
    if (m === 21) both((s) => curve(3.4, ink + '80', s * (e - 9), 11 + F.ry + 7, s * e, 11 + F.ry + 11, s * (e + 10), 11 + F.ry + 6)); // 피곤: 처진 눈꺼풀과 눈 밑 그늘
    if (m === 17) both((s) => line(7.5, s * (e + 15), -16, s * (e - 11), -8)); // 버팀: 힘이 들어간 눈썹
    if (m === 19) both((s) => line(5.5, s * (e + 12), -14, s * (e - 9), -11)); // 집중
    if (m === 15)
      both((s) => {
        // 홍조: 볼의 빗금과 처진 눈썹
        line(3.4, s * (cheek - 9), 37, s * (cheek - 5), 27, s * cheek, 38, s * (cheek + 4), 28, s * (cheek + 9), 37, s * (cheek + 12), 29);
        line(4.8, s * (e + 11), -9, s * (e - 7), -16);
      });
    if (m === 3) both((s) => line(6.5, s * (e + 13), -12, s * (e - 9), -20));
  }
  if (F.q === 'glasses' && !o?.shade) glasses(b, F, line, o?.tilt || 0);
  // ---- 입
  if (m === 15) wavy(33, 9, 5, 5.5);
  else if (m === 16) line(6.5, -9, 35, 10, 35);
  else if (m === 17) {
    // 이를 악문 씩씩한 웃음
    g.beginPath();
    g.moveTo(-18, 26);
    g.quadraticCurveTo(0, 31, 18, 24);
    g.quadraticCurveTo(15, 43, 0, 42);
    g.quadraticCurveTo(-15, 41, -18, 26);
    g.closePath();
    g.lineWidth = 6;
    g.strokeStyle = ink;
    g.stroke();
    g.fillStyle = '#fff';
    g.fill();
    line(2.8, -15, 34, 15, 33);
  } else if (m === 18) arc(0, 24, 11, 0.25, Math.PI - 0.25, 6);
  else if (m === 19) ell(0, 36, 5.5, 5, ink);
  else if (m === 20) wavy(38, 12, 5, 6);
  else if (m === 21) curve(6, ink, -8, 37, 0, 33, 8, 37);
  else if (m === 22) openMouth(28, 12);
  else if (m === 23) {
    // 볼이 밀려 삐죽 나온 입
    ell(0, 36, 8, 6.5, ink);
    ell(0, 36.5, 4.6, 3, '#ff7a88');
  } else if (m === 5) {
    g.beginPath();
    g.moveTo(-14, 37);
    g.quadraticCurveTo(-7, 28, 0, 35);
    g.quadraticCurveTo(7, 42, 14, 33);
    g.lineWidth = 6.5;
    g.strokeStyle = ink;
    g.stroke();
  } else if (m === 9) {
    // 앙다문 입: 읏!
    g.fillStyle = '#fff';
    g.strokeStyle = ink;
    g.lineWidth = 5.5;
    g.beginPath();
    g.roundRect(-18, 28, 36, 14, 7);
    g.stroke();
    g.fill();
    if (o?.tiny) line(3, -14, 35, 14, 35);
    else line(2.6, -16, 35, 16, 35, -6, 30, -6, 40, 6, 30, 6, 40);
  } else if (m === 8) {
    g.beginPath();
    g.moveTo(-16, 40);
    g.quadraticCurveTo(-11, 31, -5, 37);
    g.quadraticCurveTo(0, 43, 5, 37);
    g.quadraticCurveTo(11, 31, 16, 40);
    g.lineWidth = 6;
    g.strokeStyle = ink;
    g.stroke();
    dropAt(Math.min(54, 75 / F.z), -26, 1); // 땀방울
  } else if (m === 7) openMouth(25, 23);
  else if (m === 10) {
    wavy(37, 15, 7);
    if (!o?.tiny) dropAt(-Math.min(56, 76 / F.z), -20, 0.7);
  } else if (m === 11) {
    arc(0, 48, 12, Math.PI * 1.12, Math.PI * 1.88);
    both((s) => dropAt(s * (e + 7), 41, o?.tiny ? 0.8 : 0.62));
  } else if (m === 12) ell(0, 42, 8, 11, ink), ell(0, 48, 5, 4, '#ff7a88');
  else if (m === 13) {
    g.beginPath();
    g.ellipse(0, 41, 13, 9, 0, 0, TAU);
    g.fillStyle = ink;
    g.fill();
    ell(0, 45, 7, 3.6, '#ff7a88');
    dropAt(Math.min(56, 76 / F.z), -24, 0.85);
  } else if (m === 14) openMouth(25, 20, 1);
  else if (m === 1) openMouth(26, 17);
  else if (m === 6) openMouth(28, 11);
  else if (m === 2) ell(0, 37, 8.5, 11.5, ink), ell(0, 42.5, 5, 4, '#ff7a88');
  else if (m === 3) arc(0, 46, 12, Math.PI * 1.15, Math.PI * 1.85);
  else if (m === 4) ell(0, 31, 5.5, 4.5, ink);
  else if (F.q === 'king') ell(0, 42, 7, 4.5, ink);
  else if (F.mouth === 'open') openMouth(26, F.q === 'sparkle' ? 9 : 13);
  else if (F.mouth === 'laugh') openMouth(25, 17, 1);
  else if (F.mouth === 'shy') wavy(31, 8.5, 5, 5);
  else if (F.mouth === 'cheeky') {
    // 한쪽으로 내민 혀
    g.save();
    g.translate(7, 34);
    g.rotate(-0.35);
    ell(0, 5, 8.5, 10, ink);
    ell(0, 5, 6, 7.5, '#ff7a88');
    g.restore();
    curve(6.5, ink, -14, 26, 2, 39, 16, 23);
  } else if (F.mouth === 'side') {
    // 한쪽 입꼬리를 올린 자신 있는 웃음
    g.beginPath();
    g.moveTo(-13, 31);
    g.quadraticCurveTo(4, 33, 18, 23);
    g.quadraticCurveTo(17, 44, 1, 42);
    g.quadraticCurveTo(-9, 41, -13, 31);
    g.closePath();
    g.lineWidth = 4;
    g.strokeStyle = g.fillStyle = ink;
    g.stroke();
    g.fill();
    b.poly([-8, 32.5, 5, 32, 15, 26.5, 14, 32, 4, 37, -6, 36.5], '#fff');
  }
  else if (F.mouth === 'cat') arc(-7.5, 25, 7.5, 0.1, Math.PI - 0.1, 5.5), arc(7.5, 25, 7.5, 0.1, Math.PI - 0.1, 5.5);
  else if (F.mouth === 'smirk') curve(6.5, ink, -11, 32, 6, 39, 15, 26);
  else if (F.mouth === 'small') arc(0, 26, 7.5, 0.2, Math.PI - 0.2, 5.5);
  else if (F.mouth === 'flat') curve(7, ink, -10, 33, 0, 36, 10, 33);
  else if (F.mouth === 'grin') {
    b.poly([-19, 27, 19, 27, 12, 41, -12, 41], '#fff', ink, 7);
    line(3, -6, 28, -6, 40, 6, 28, 6, 40);
  } else {
    if (F.q === 'tongue') {
      // 메롱
      ell(5, 40, 9.5, 10.5, ink);
      ell(5, 40, 7, 8, '#ff7a88');
      line(2.4, 5, 38, 5, 43);
    }
    if (F.q === 'fang' || F.q === 'fanglash') b.poly([2, 36, 13, 33, 9, 45], '#fff', ink, 3); // 덧니
    arc(0, 24, 12.5, 0.2, Math.PI - 0.2, 6.5);
  }
};
/* 얼굴은 선을 여러 번 그려야 해서 비싸다. 표정·눈 방향·화면 크기별로 한 번 그린 그림을 저장해 두고 찍어 쓴다 */
const faceCache = new Map();
let faceBytes = 0;
/** 화면 크기와 거의 같은 크기로 그려야 또렷하다. 작을수록 촘촘하게 나눈다 */
const faceSize = (px) => {
  const s = px < 64 ? 8 : px < 160 ? 16 : 32;
  return Math.max(24, Math.min(736, Math.ceil(px / s) * s));
};
function faceImage(l, o, px) {
  const m = o?.m || 0,
    b = +(o?.b || 0),
    // 눈 방향은 아홉 가지면 충분하다. 더 잘게 나누면 눈을 굴릴 때마다 얼굴을 새로 그리느라 느려진다
    lx = Math.round((o?.lx || 0) / 4) * 4,
    ly = Math.round((o?.ly || 0) / 4) * 4,
    size = faceSize(px),
    shade = l <= 10 && skinNow() === 3,
    tilt = o?.tilt ? Math.round(o.tilt * 2) : 0,
    key = (((((l * 32 + m) * 3 + b) * 2 + (shade ? 1 : 0)) * 5 + tilt + 2) * 1024 + size) * 256 + (lx / 4 + 8) * 16 + ly / 4 + 8;
  let c = faceCache.get(key);
  if (!c) {
    // 24MB까지만 담고, 넘치면 먼저 담은 것부터 버린다
    for (const [k, v] of faceCache) {
      if (faceBytes < 24e6) break;
      faceBytes -= v.width * v.height * 4;
      faceCache.delete(k);
    }
    // 얼굴이 있는 가운데만 담는다(빈 곳까지 찍으면 그만큼 느리다)
    c = document.createElement('canvas');
    c.width = size;
    c.height = Math.round(size * FACE_RATIO);
    faceBytes += c.width * c.height * 4;
    const g = c.getContext('2d');
    g.scale(size / 180, size / 180);
    g.translate(90, 75);
    drawFace(g, l, { m, b, lx, ly, shade, tilt, tiny: size <= 60 });
    faceCache.set(key, c);
  }
  return c;
}
const FACE_RATIO = 150 / 180;
const hasFace = (l) => l < SEED || l >= RAIN;
/**
 * 과일 한 개. o: m 표정, b 깜박임, lx·ly 눈 방향, tilt 삐뚤어진 안경(-1~1), s·n 찌그러짐과 그 방향, w 잎이 늦게 따라오는 각도,
 * k 화면 배율(알면 넘긴다), pic 미리 합쳐 둔 그림(가만히 있는 과일), bare 얼굴 없이
 */
const drawFruit = (g, l, x, y, r, a = 0, o) => {
  if (!ART[l]) l = 0;
  g.save();
  g.translate(x, y);
  if (ART[l].duo) {
    // 둘이 한 몸: 뒤의 과일이 앞의 과일에 기대고, 머리 위에 하트가 뜬다
    const [p, q] = ART[l].duo,
      b = brushes(g),
      f = { ...o, pic: null, s: 0 };
    if (a) g.rotate(a);
    drawFruit(g, q, r * 0.38, r * 0.16, r * 0.66, 0.16, { ...f, m: f.m ? f.m : 18 });
    drawFruit(g, p, -r * 0.34, r * 0.2, r * 0.7, -0.12, f);
    g.save();
    g.translate(r * 0.03, -r * 0.84);
    g.scale(r / 100, r / 100);
    b.heart(0, 0, 21, '#ff6f96', '#a81f4c', 6);
    b.ell(-8, -8, 4.5, 3.2, '#ffffffc0', -0.5);
    g.restore();
    return g.restore();
  }
  if (o?.s) {
    g.rotate(o.n);
    g.translate(-r * o.s, 0);
    g.scale(1 - o.s, 1 + 0.6 * o.s);
    g.rotate(-o.n);
  }
  let k = o?.k;
  if (!k) {
    const t = g.getTransform();
    k = Math.hypot(t.a, t.b);
  }
  if (o?.pic) {
    const h = (o.pic.half * r) / o.pic.r;
    g.drawImage(o.pic.c, -h, -h, h * 2, h * 2);
    if (a) g.rotate(a);
  } else drawLayers(g, l, r, a, o?.w || 0, r * 2.6 * k);
  if (hasFace(l) && !o?.bare) g.drawImage(faceImage(l, o, 1.8 * r * k), -r * 0.9, -r * 0.75, r * 1.8, r * 1.5);
  g.restore();
};
/** 아이콘 아래에 깔리는 부드러운 그림자 */
const iconShadow = (g, w, y = 0.89, rx = 0.27) => {
  g.save();
  g.translate(w / 2, w * y);
  g.scale(1, 0.2);
  const q = g.createRadialGradient(0, 0, 0, 0, 0, w * rx);
  q.addColorStop(0, '#4a1e1855');
  q.addColorStop(1, '#4a1e1800');
  g.fillStyle = q;
  g.fillRect(-w / 2, -w / 2, w, w);
  g.restore();
};
/** 아이콘이 화면에서 차지하는 크기(CSS px). 아직 숨어 있는 화면이면 스타일에 적힌 크기를 읽는다 */
const iconSize = (c) => {
  if (c.clientWidth) return c.clientWidth;
  const w = c.isConnected ? getComputedStyle(c).width : '';
  return /^[\d.]+px$/.test(w) && parseFloat(w) > 8 ? parseFloat(w) : 60;
};
const drawIcon = (c, l, o) => {
  c.width = c.height = Math.round(iconSize(c) * (perf.low ? 2 : Math.max(2, Math.min(3, devicePixelRatio || 1))));
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  if (l != null) {
    iconShadow(g, c.width);
    drawFruit(g, l, c.width / 2, c.width / 2, c.width / 2.65, 0, o);
  }
};
// 아이템: 앞의 셋은 나에게, 뒤의 셋은 상대에게
const ITEMS = [
  ['폭탄', '주변 과일을 터뜨려요'],
  ['무지개', '아무 과일과나 합쳐져요'],
  ['흔들기', '내 판을 와르르 흔들어요'],
  ['안개', '상대 판을 6초 동안 가려요'],
  ['얼음', '상대 판 과일이 6초 동안 꽁꽁 얼어요'],
  ['거대 사과', '상대 다음 과일이 커다래져요'],
  ['자석', '5초 동안 같은 과일끼리 끌어당겨요'],
  ['마법봉', '내 판의 가장 작은 과일 3개를 한 단계 키워요'],
  ['거꾸로', '상대 조준이 6초 동안 좌우 반대로 움직여요'],
  ['대포', '상대에게 수박씨 4개를 바로 날려요'],
];
const drawItemIcon = (c, t) => {
  if (t < 2) return drawIcon(c, t ? RAIN : BOMB);
  if (t === 5) return drawIcon(c, 6, { m: 2 });
  drawIcon(c);
  const g = c.getContext('2d'),
    k = c.width / 100,
    b = brushes(g),
    { lin, ell, curve } = b;
  iconShadow(g, c.width, 0.9, 0.32);
  g.scale(k, k);
  g.lineCap = g.lineJoin = 'round';
  /** 진한 테두리 위에 색을 채운다 */
  const shape = (fill, line, draw, w = 6) => {
    g.beginPath();
    draw();
    g.lineWidth = w;
    g.strokeStyle = line;
    g.stroke();
    g.fillStyle = fill;
    g.fill();
  };
  if (t === 2) {
    // 흔들리는 귤
    for (const [w, col] of [[11, '#c9610a'], [6, '#ffc24a']])
      for (const s of [-1, 1])
        for (const [r, a] of [[35, 0.5], [45, 0.36]]) {
          g.lineWidth = w;
          g.strokeStyle = col;
          g.beginPath();
          g.arc(50, 50, r, s < 0 ? Math.PI - a : -a, s < 0 ? Math.PI + a : a);
          g.stroke();
        }
    drawFruit(g, 4, 50, 50, 25, 0.25, { m: 2 });
  }
  if (t === 3) {
    // 뭉게구름 안개
    const puffs = [[28, 57, 17], [47, 41, 22], [70, 54, 19], [50, 62, 19]];
    for (const [x, y, r] of puffs) ell(x, y, r + 3, r + 3, '#8b93bd');
    for (const [x, y, r] of puffs) ell(x, y, r, r, '#dfe4f8');
    for (const [x, y, r] of puffs) ell(x - r * 0.18, y - r * 0.2, r * 0.74, r * 0.7, '#ffffff');
    curve(5, '#aab2d6', 24, 82, 50, 77, 78, 82);
  }
  if (t === 4) {
    // 얼음
    shape(lin(18, 16, 82, 84, '#effcff', '#9fe0ff', '#5cb8f2'), '#2f86c4', () => g.roundRect(17, 15, 66, 66, 16));
    g.lineWidth = 3;
    g.strokeStyle = '#ffffffaa';
    g.beginPath();
    g.roundRect(23, 21, 54, 54, 11);
    g.stroke();
    curve(8, '#ffffffe6', 31, 45, 34, 33, 46, 29);
    ell(33, 56, 4, 4, '#ffffffcc');
    b.spark(63, 58, 13, '#ffffff');
  }
  if (t === 6) {
    // U자 자석
    for (const [w, col] of [[24, '#9c1638'], [17, '#ff4f64']]) {
      g.lineWidth = w;
      g.strokeStyle = col;
      g.lineCap = 'butt';
      g.beginPath();
      g.moveTo(28, w > 20 ? 15 : 18);
      g.lineTo(28, 50);
      g.arc(50, 50, 22, Math.PI, 0, true);
      g.lineTo(72, w > 20 ? 15 : 18);
      g.stroke();
    }
    g.lineCap = 'round';
    for (const x of [28, 72]) {
      g.fillStyle = lin(x - 9, 0, x + 9, 0, '#ffffff', '#c9d0e2');
      g.fillRect(x - 8.5, 18, 17, 14);
      g.fillStyle = '#9c1638';
      g.fillRect(x - 8.5, 32, 17, 3);
    }
    curve(4.5, '#ffffffb8', 25, 42, 25, 60, 37, 69);
  }
  if (t === 7) {
    // 별 마법봉
    curve(13, '#4a2a99', 22, 82, 38, 64, 54, 46);
    curve(7.5, '#a77bff', 22, 82, 38, 64, 54, 46);
    curve(2.5, '#ffffff99', 21, 79, 36, 62, 50, 46);
    b.star(61, 37, 27, 5, 0.5, lin(40, 14, 80, 62, '#fff6b0', '#ffd23a', '#ffab1f'), '#b87700', 7);
    ell(54, 32, 5, 3, '#ffffffcc', -0.6);
    b.spark(27, 32, 9, '#ff9fc0');
    b.spark(82, 72, 8, '#8fd4ff');
  }
  if (t === 8)
    // 서로 엇갈린 화살표
    for (const [y, d, hi, lo, edge] of [[33, 1, '#ffd06a', '#ff9518', '#b85a00'], [67, -1, '#a5ecb0', '#35b562', '#146b3a']]) {
      const X = (v) => 50 + d * v;
      shape(
        lin(0, y - 16, 0, y + 16, hi, lo),
        edge,
        () => {
          for (const [x, q] of [[-34, -6], [8, -6], [8, -16], [36, 0], [8, 16], [8, 6], [-34, 6]]) g.lineTo(X(x), y + q);
          g.closePath();
        },
        7,
      );
      curve(2.6, '#ffffffaa', X(-30), y - 3, X(-12), y - 3.5, X(6), y - 3);
    }
  if (t === 9) {
    // 대포와 날아가는 수박씨
    g.save();
    g.translate(42, 57);
    g.rotate(-0.62);
    shape(lin(0, -16, 0, 16, '#8e8fc0', '#4b4a75', '#312f52'), '#1b1830', () => g.roundRect(-24, -15, 46, 30, 13));
    shape(lin(0, -18, 0, 18, '#a9abd6', '#57567f'), '#1b1830', () => g.roundRect(17, -18, 11, 36, 5), 5);
    curve(3.5, '#ffffff77', -13, -8, 0, -9, 12, -8);
    g.restore();
    ell(35, 76, 14.5, 14.5, '#5d3719');
    ell(35, 76, 11, 11, '#c98d55');
    ell(35, 76, 4, 4, '#5d3719');
    for (const [x, y] of [[74, 34], [87, 47], [70, 15]]) {
      ell(x, y, 6, 8.5, '#2a1a12', 0.8);
      ell(x - 1.5, y - 2, 1.8, 2.8, '#ffffff99', 0.8);
    }
  }
};
$('ilist').innerHTML = ITEMS.map(
  (v, i) => `<div><b><canvas data-i="${i}"></canvas>${v[0]}</b>${v[1]}</div>`,
).join('');
$('chain').innerHTML = FRUITS.slice(0, 11)
  .map((f, i) => `<div><canvas data-f="${i}"></canvas>${f[0]}</div>`)
  .join('');

