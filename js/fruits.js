/**
 * 과일 그림: 캔버스로 과일, 표정, 아이템 아이콘을 그린다
 */
/* ---------- 과일 그림 ---------- */
const SPRITE_HALF = 130; // 스프라이트 중심, 반지름 100
const fruitSprites = FRUITS.map((f, l) => {
  const c = document.createElement('canvas');
  c.width = c.height = SPRITE_HALF * 2;
  const g = c.getContext('2d');
  g.translate(SPRITE_HALF, SPRITE_HALF);
  g.lineCap = g.lineJoin = 'round';
  const ell = (x, y, a, b, col, rot = 0) => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, a, b, rot, 0, TAU);
    g.fill();
  };
  const ln = (w, col, ...p) => {
    g.lineWidth = w;
    g.strokeStyle = col;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    g.quadraticCurveTo(p[2], p[3], p[4], p[5]);
    g.stroke();
  };
  const gr = g.createRadialGradient(-35, -45, 10, 0, 0, 112);
  gr.addColorStop(0, f[2]);
  gr.addColorStop(1, f[3]);
  if (l === SEED) {
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, 100, 0, TAU);
    g.fill();
    ell(-34, -44, 24, 12, '#ffffff40', -0.6);
    ell(-30, 6, 13, 17, '#fff');
    ell(30, 6, 13, 17, '#fff');
    ell(-27, 10, 7, 9, '#111');
    ell(27, 10, 7, 9, '#111');
    ln(9, '#fff', -48, -22, -30, -16, -16, -10);
    ln(9, '#fff', 48, -22, 30, -16, 16, -10);
    return c;
  }
  if (l === BOMB) {
    ln(12, '#c98b4a', 10, -80, 20, -118, 52, -112);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      ln(
        6,
        '#ffb52e',
        58 + Math.cos(a) * 8,
        -110 + Math.sin(a) * 8,
        58 + Math.cos(a) * 14,
        -110 + Math.sin(a) * 14,
        58 + Math.cos(a) * 20,
        -110 + Math.sin(a) * 20,
      );
    }
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 6, 94, 0, TAU);
    g.fill();
    ell(0, -84, 28, 13, '#4b4866');
    ell(-40, -36, 22, 12, '#ffffff55', -0.6);
    ell(-28, 12, 14, 18, '#fff');
    ell(28, 12, 14, 18, '#fff');
    ell(-25, 16, 7, 9, '#111');
    ell(25, 16, 7, 9, '#111');
    ln(9, '#fff', -48, -18, -30, -12, -14, -4);
    ln(9, '#fff', 48, -18, 30, -12, 14, -4);
    ln(8, '#fff', -16, 52, 0, 42, 16, 52);
    return c;
  }
  g.save();
  g.beginPath();
  g.arc(0, 0, 100, 0, TAU);
  g.clip();
  if (l === RAIN) {
    const q = g.createLinearGradient(-80, -80, 80, 80);
    ['#ff6b81', '#ffa94a', '#ffe05c', '#6fd98a', '#67b7ff', '#b28bff'].forEach((k, i) =>
      q.addColorStop(i / 5, k),
    );
    g.fillStyle = q;
  } else g.fillStyle = gr;
  g.fillRect(-SPRITE_HALF, -SPRITE_HALF, SPRITE_HALF * 2, SPRITE_HALF * 2);
  if (l === 2)
    for (let y = -50; y < 95; y += 34)
      for (let x = -85; x < 95; x += 40)
        ell(x + (Math.round(y / 34) % 2 ? 20 : 0), y, 5, 8, '#ffe69a');
  if (l === 4)
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4,
        r = 16 * Math.sqrt(i);
      ell(Math.cos(a) * r, Math.sin(a) * r, 3, 3, '#e9780955');
    }
  if (l === 3 || l === 7) ln(7, l === 3 ? '#5a218a66' : '#f0607a88', 0, -100, 34, -55, 16, -22);
  if (l === 8)
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        r = 14.5 * Math.sqrt(i);
      ell(Math.cos(a) * r, Math.sin(a) * r, 3, 3, '#9c701f66');
    }
  if (l === 9) {
    for (let i = -3; i < 4; i++) {
      ln(4, '#f4fbd9', i * 34 - 14, -110, i * 48, 0, i * 34 + 16, 110);
      ln(4, '#f4fbd9', -110, i * 34 + 12, 0, i * 48, 110, i * 34 - 12);
    }
  }
  if (l === 10)
    for (let i = -2; i < 3; i++) {
      g.strokeStyle = '#0f5e2b';
      g.lineWidth = 19;
      g.beginPath();
      for (let y = -105; y <= 105; y += 15) {
        const w = Math.sqrt(Math.max(0, 1 - (y / 108) ** 2)),
          x = i * 43 * w + (Math.round(y / 15) % 2 ? 7 : -7) * w;
        y < -100 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
  // 과일마다 다른 겉면
  if (l === 1) ell(22, -10, 10, 30, '#ffffff22', 0.3); // 체리: 반질반질한 줄
  if (l === 3) for (const [x, y, r] of [[-40, 30, 34], [30, 50, 26], [45, -20, 22]]) ell(x, y, r, r * 0.8, '#ffffff14'); // 자두: 하얀 분
  if (l === 5) for (const a of [-0.9, -0.3, 0.3, 0.9]) ln(4, '#c2430855', 0, -100, Math.sin(a) * 90, -20, Math.sin(a) * 60, 100); // 감: 세로 골
  if (l === 6) for (let i = -3; i < 4; i++) ln(5, '#ffb3a822', i * 26, -100, i * 30, 0, i * 24, 100); // 사과: 은은한 줄무늬
  if (l === 7) {
    const blush = g.createRadialGradient(46, 40, 4, 46, 40, 80); // 복숭아: 한쪽이 발그레
    blush.addColorStop(0, '#ff5f8a77');
    blush.addColorStop(1, '#ff5f8a00');
    g.fillStyle = blush;
    g.fillRect(-SPRITE_HALF, -SPRITE_HALF, SPRITE_HALF * 2, SPRITE_HALF * 2);
  }
  g.fillStyle = '#00000014';
  g.beginPath();
  g.arc(0, 0, 130, 0, TAU);
  g.arc(-16, -20, 108, 0, TAU, true);
  g.fill('evenodd');
  g.restore();
  g.save();
  g.beginPath();
  g.arc(0, 0, 100, 0, TAU);
  g.clip();
  const rim = g.createRadialGradient(0, -26, 84, 0, -10, 116);
  rim.addColorStop(0, '#fff0');
  rim.addColorStop(1, '#ffffff66');
  g.fillStyle = rim;
  g.fillRect(-SPRITE_HALF, -SPRITE_HALF, SPRITE_HALF * 2, SPRITE_HALF * 2);
  g.restore();
  g.lineWidth = 15;
  g.strokeStyle = '#ffffff8c';
  g.beginPath();
  g.arc(0, 0, 76, -2.75, -2.1);
  g.stroke();
  ell(-18, -76, 8, 7, '#ffffff8c');
  // 바탕이 밝아도 과일끼리 구별되도록 진한 테두리
  g.lineWidth = 5;
  g.strokeStyle = l === RAIN ? '#ffffffcc' : f[3] + 'b0';
  g.beginPath();
  g.arc(0, 0, 97.5, 0, TAU);
  g.stroke();
  // 큰 과일(배, 멜론, 수박)은 반짝인다
  if (l >= 8 && l <= 10)
    for (const [x, y, s] of [[58, -58, 13], [74, -30, 7], [40, -80, 6]]) {
      g.fillStyle = '#fffbe6';
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8,
          r = i % 2 ? s * 0.28 : s;
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.fill();
    }
  const leaf = (x, y, r, s = 1) => {
    g.save();
    g.translate(x, y);
    g.rotate(r);
    g.scale(s, s);
    g.fillStyle = '#35a853';
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(22, -24, 52, 0);
    g.quadraticCurveTo(22, 20, 0, 0);
    g.fill();
    g.restore();
  };
  if (l === 0) {
    g.fillStyle = '#2c3a9e';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10 - TAU / 4,
        r = i % 2 ? 14 : 32;
      g.lineTo(Math.cos(a) * r, -72 + Math.sin(a) * r * 0.6);
    }
    g.fill();
  }
  if (l === 1) {
    ln(9, '#4c8a3a', 0, -88, 6, -112, 30, -122);
    leaf(16, -110, 0.25, 0.9);
  }
  if (l === 2) for (let i = -2; i < 3; i++) leaf(0, -98, Math.PI / 2 + i * 0.62, 1.05);
  if (l === 3 || l === 6 || l === 7 || l === 8) {
    ln(10, '#7a4b25', 0, -88, 2, -108, 10, -122);
    if (l !== 8) leaf(6, -104, -0.1, l === 7 ? 1.2 : 1);
  }
  if (l === 4) for (let i = 0; i < 5; i++) leaf(0, -88, (i * TAU) / 5, 0.5);
  if (l === 5) for (const r of [0.35, 1.1, 2.04, 2.79]) leaf(0, -94, r, 1.15);
  if (l === 9)
    (ln(12, '#5b8a35', -22, -120, 0, -116, 22, -120), ln(12, '#5b8a35', 0, -94, 0, -104, 0, -116));
  if (l === 10) {
    ln(11, '#2f7a35', 0, -94, 0, -124, 26, -116);
  }
  // 얼굴
  if (l === 10 || l === 9) {
    ell(0, 20, 62, 40, l === 10 ? '#4fc168' : '#c3e38a');
  }
  return c;
});
/** 평소 얼굴에 붙는 과일마다의 특징 */
function quirk(g, l, line, e, lx, ly) {
  if (l === 0) {
    // 블루베리: 졸린 눈꺼풀
    g.fillStyle = '#6172e6';
    for (const x of [-31, 31]) g.fillRect(x + lx - 13, ly - 6, 26, 11);
    line(5, -43 + lx, 5 + ly, -19 + lx, 5 + ly, 19 + lx, 5 + ly, 43 + lx, 5 + ly);
  } else if (l === 1 || l === 7) line(4.5, -43, 3, -51, -3, -40, -4, -46, -12, 43, 3, 51, -3, 40, -4, 46, -12); // 체리, 복숭아: 속눈썹
  else if (l === 2) for (const [x, y] of [[-60, 26], [-52, 22], [-45, 27], [60, 26], [52, 22], [45, 27]]) e(x, y, 2.6, 2.6, '#c2263fb0'); // 딸기: 주근깨
  else if (l === 3) line(6, -44, -12, -22, -15, 22, -20, 44, -13); // 자두: 한쪽만 치켜올린 눈썹
  else if (l === 4) e(5, 40, 7, 7, '#ff6d83'); // 귤: 메롱
  else if (l === 5) line(8, -44, -14, -20, -14, 20, -14, 44, -14); // 감: 진한 일자 눈썹
  else if (l === 6) {
    // 사과: 덧니
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(3, 35);
    g.lineTo(11, 34);
    g.lineTo(8, 43);
    g.fill();
  } else if (l === 8) {
    // 배: 동그란 안경
    g.lineWidth = 4.5;
    g.strokeStyle = '#6b4a2b';
    for (const x of [-31, 31]) {
      g.beginPath();
      g.arc(x, 11, 23, 0, TAU);
      g.stroke();
    }
    line(4.5, -8, 9, 8, 9);
  } else if (l === 10) line(9, -46, -16, -20, -20, 20, -20, 46, -16); // 수박: 늠름한 눈썹
}
// 표정: 0 기본, 1 기쁨, 2 놀람, 3 걱정, 4 잠, 5 찡그림, 6 기대, 7 별눈(수박 완성)
const drawFace = (g, l, o) => {
  const m = o?.m || 0,
    z = l < 2 ? 1.3 : l < 4 ? 1.12 : 1,
    ink = l === 0 || l === 3 ? '#1d1440' : '#3f1d1a';
  g.scale(z, z);
  g.lineCap = g.lineJoin = 'round';
  const e = (x, y, a, b, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, a, b, 0, 0, TAU);
      g.fill();
    },
    arc = (x, y, q, a, b, w = 7) => {
      g.lineWidth = w;
      g.strokeStyle = ink;
      g.beginPath();
      g.arc(x, y, q, a, b);
      g.stroke();
    };
  // 과일마다 다른 얼굴
  const line = (w, ...p) => {
    g.lineWidth = w;
    g.strokeStyle = ink;
    g.beginPath();
    for (let i = 0; i < p.length; i += 4) g.moveTo(p[i], p[i + 1]), g.lineTo(p[i + 2], p[i + 3]);
    g.stroke();
  };
  if (m === 5) {
    // 부딪혀서 질끈 감은 눈
    line(7, -42, 2, -24, 11, -42, 20, -24, 11, 42, 2, 24, 11, 42, 20, 24, 11);
    g.beginPath();
    g.moveTo(-13, 36);
    g.quadraticCurveTo(-6, 28, 0, 35);
    g.quadraticCurveTo(6, 42, 13, 33);
    g.lineWidth = 6;
    g.stroke();
    e(-52, 33, 14, 9, '#ff4f7180');
    e(52, 33, 14, 9, '#ff4f7180');
    return;
  }
  if (m === 7) {
    // 수박 완성: 별이 된 눈과 함박웃음
    for (const x of [-32, 32]) {
      g.fillStyle = '#ffd43b';
      g.strokeStyle = '#d98a00';
      g.lineWidth = 3;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 - TAU / 4,
          r = i % 2 ? 9 : 21;
        g.lineTo(x + Math.cos(a) * r, 8 + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.fillStyle = ink;
    g.beginPath();
    g.arc(0, 24, 24, 0, Math.PI);
    g.closePath();
    g.fill();
    g.save();
    g.clip();
    e(0, 46, 15, 11, '#ff6d83');
    g.restore();
    e(-56, 33, 14, 9, '#ff4f7199');
    e(56, 33, 14, 9, '#ff4f7199');
    return;
  }
  e(-52, 33, 14, 9, '#ff4f7180');
  e(52, 33, 14, 9, '#ff4f7180');
  const lx = o?.lx || 0,
    ly = o?.ly || 0;
  if (m === 1) {
    arc(-31, 17, 12, Math.PI * 1.1, Math.PI * 1.9);
    arc(31, 17, 12, Math.PI * 1.1, Math.PI * 1.9);
  } else if (m === 4 || o?.b) {
    arc(-31, 8, 11, 0.3, Math.PI - 0.3, 6);
    arc(31, 8, 11, 0.3, Math.PI - 0.3, 6);
  } else {
    const k = m === 2 ? 1.2 : m === 6 ? 1.15 : 1;
    for (const x of [-31, 31]) {
      e(x + lx, 11 + ly, 11 * k, 14 * k, ink);
      e(x + 4 + lx * 1.2, 5 + ly, 4.5 * k, 5 * k, '#fff');
      e(x - 4 + lx, 17 + ly, 2.4, 2.4, '#ffffffb0');
      if (m === 6) e(x - 3 + lx, 15 + ly, 4.5, 4.5, '#fff'); // 기대: 눈이 반짝
    }
    if (m === 0 || m === 6) quirk(g, l, line, e, lx, ly);
    if (m === 3) {
      g.lineWidth = 6;
      g.strokeStyle = ink;
      g.beginPath();
      g.moveTo(-44, -14);
      g.lineTo(-24, -21);
      g.moveTo(44, -14);
      g.lineTo(24, -21);
      g.stroke();
    }
  }
  if (m === 6) {
    e(0, 33, 9, 7, ink);
    e(0, 36, 5, 3, '#ff6d83');
  } else if (m === 1 || (m === 0 && (l === 10 || l === 2))) {
    g.fillStyle = ink;
    g.beginPath();
    g.arc(0, 25, m ? 18 : 14, 0, Math.PI);
    g.closePath();
    g.fill();
    g.save();
    g.clip();
    e(0, 42, 12, 9, '#ff6d83');
    g.restore();
  } else if (m === 2) e(0, 36, 8, 11, ink);
  else if (m === 3) arc(0, 46, 12, Math.PI * 1.15, Math.PI * 1.85, 6);
  else if (m === 4) e(0, 30, 5, 4, ink);
  else if (l === 9) {
    // 멜론: 고양이 입
    arc(-7, 25, 7, 0.1, Math.PI - 0.1, 5);
    arc(7, 25, 7, 0.1, Math.PI - 0.1, 5);
  } else if (l === 3) {
    // 자두: 씩 웃는 입
    g.lineWidth = 6;
    g.strokeStyle = ink;
    g.beginPath();
    g.moveTo(-10, 32);
    g.quadraticCurveTo(6, 38, 14, 26);
    g.stroke();
  }
  else arc(0, 25, 11, 0.25, Math.PI - 0.25, 6);
};
/* 얼굴은 선을 여러 번 그려야 해서 비싸다. 표정·눈 방향·화면 크기별로 한 번 그린 그림을 저장해 두고 찍어 쓴다 */
const faceCache = new Map();
function faceImage(l, o, px) {
  const m = o?.m || 0,
    b = o?.b ? 1 : 0,
    lx = Math.round((o?.lx || 0) / 2.5) * 2.5,
    ly = Math.round((o?.ly || 0) / 2.5) * 2.5,
    size = Math.min(256, Math.max(16, 2 ** Math.ceil(Math.log2(px)))),
    key = `${l}|${m}|${b}|${lx}|${ly}|${size}`;
  let c = faceCache.get(key);
  if (!c) {
    if (faceCache.size > 800) faceCache.clear();
    c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.scale(size / 200, size / 200);
    g.translate(100, 100);
    drawFace(g, l, { m, b, lx, ly });
    faceCache.set(key, c);
  }
  return c;
}
const drawFruit = (g, l, x, y, r, a = 0, o) => {
  const k = (r * SPRITE_HALF) / 100;
  g.save();
  g.translate(x, y);
  if (o?.s) {
    g.rotate(o.n);
    g.translate(-r * o.s, 0);
    g.scale(1 - o.s, 1 + 0.6 * o.s);
    g.rotate(-o.n);
  }
  g.rotate(a);
  g.drawImage(fruitSprites[l], -k, -k, k * 2, k * 2);
  if (l < SEED || l === RAIN) {
    const t = g.getTransform(),
      px = 2 * r * Math.hypot(t.a, t.b); // 화면에서 과일 지름(픽셀)
    g.drawImage(faceImage(l, o, px), -r, -r, r * 2, r * 2);
  }
  g.restore();
};
const drawIcon = (c, l, o) => {
  const n = c.clientWidth || 60,
    d = Math.min(3, devicePixelRatio || 1);
  c.width = c.height = n * d;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  if (l != null) drawFruit(g, l, c.width / 2, c.width / 2, c.width / 2.65, 0, o);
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
  if (t === 5)
    return drawIcon(c, 6, {
      m: 2,
    });
  drawIcon(c);
  const g = c.getContext('2d'),
    k = c.width / 100;
  g.scale(k, k);
  g.lineCap = g.lineJoin = 'round';
  if (t === 2) {
    g.lineWidth = 9;
    g.strokeStyle = '#ffb52e';
    for (const x of [-1, 1]) {
      g.beginPath();
      g.arc(50, 50, 38, x < 0 ? 2.5 : -0.65, x < 0 ? 3.8 : 0.65);
      g.stroke();
    }
    drawFruit(g, 4, 50, 50, 25, 0.3, {
      m: 2,
    });
  }
  if (t === 6) {
    // 빨간 U자 자석
    g.lineWidth = 16;
    g.strokeStyle = '#ff4d5e';
    g.beginPath();
    g.arc(50, 46, 22, Math.PI, 0, true);
    g.moveTo(28, 46);
    g.lineTo(28, 24);
    g.moveTo(72, 46);
    g.lineTo(72, 24);
    g.stroke();
    g.strokeStyle = '#dfe4ee';
    g.beginPath();
    g.moveTo(28, 30);
    g.lineTo(28, 20);
    g.moveTo(72, 30);
    g.lineTo(72, 20);
    g.stroke();
  }
  if (t === 7) {
    // 별 마법봉
    g.lineWidth = 8;
    g.strokeStyle = '#7a4fd6';
    g.beginPath();
    g.moveTo(26, 78);
    g.lineTo(56, 44);
    g.stroke();
    g.fillStyle = '#ffd84a';
    g.strokeStyle = '#e0a400';
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10 - Math.PI / 2,
        q = i % 2 ? 9 : 22;
      g.lineTo(64 + Math.cos(a) * q, 36 + Math.sin(a) * q);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
  if (t === 8) {
    // 서로 엇갈린 화살표
    g.lineWidth = 9;
    g.strokeStyle = '#ff8f12';
    for (const [y, d] of [[36, 1], [64, -1]]) {
      const a = 50 - d * 26,
        b = 50 + d * 26;
      g.beginPath();
      g.moveTo(a, y);
      g.lineTo(b, y);
      g.moveTo(b - d * 12, y - 11);
      g.lineTo(b, y);
      g.lineTo(b - d * 12, y + 11);
      g.stroke();
    }
  }
  if (t === 9) {
    // 대포와 날아가는 수박씨
    g.fillStyle = '#4a4f63';
    g.save();
    g.translate(42, 58);
    g.rotate(-0.5);
    g.beginPath();
    g.roundRect ? g.roundRect(-18, -12, 44, 24, 10) : g.rect(-18, -12, 44, 24);
    g.fill();
    g.restore();
    g.fillStyle = '#7a5a43';
    g.beginPath();
    g.arc(34, 74, 10, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3b2a20';
    for (const [x, y] of [[70, 30], [82, 44], [62, 18]]) {
      g.beginPath();
      g.ellipse(x, y, 5, 8, 0.6, 0, Math.PI * 2);
      g.fill();
    }
  }
  if (t === 3) {
    g.fillStyle = '#e9ecf8';
    g.strokeStyle = '#9aa3c4';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(32, 58, 19, 1.6, 4.6);
    g.arc(52, 42, 23, 3.6, 5.9);
    g.arc(72, 58, 18, 4.9, 1.57);
    g.closePath();
    g.fill();
    g.stroke();
  }
  if (t === 4) {
    g.fillStyle = '#a8e4ff';
    g.strokeStyle = '#4aa8dd';
    g.lineWidth = 5;
    g.beginPath();
    g.roundRect ? g.roundRect(16, 16, 68, 68, 14) : g.rect(16, 16, 68, 68);
    g.fill();
    g.stroke();
    g.strokeStyle = '#fff';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(30, 46);
    g.lineTo(46, 30);
    g.moveTo(32, 66);
    g.lineTo(66, 32);
    g.stroke();
  }
};
$('ilist').innerHTML = ITEMS.map(
  (v, i) => `<div><b><canvas data-i="${i}"></canvas>${v[0]}</b>${v[1]}</div>`,
).join('');
$('chain').innerHTML = FRUITS.slice(0, 11)
  .map((f, i) => `<div><canvas data-f="${i}"></canvas>${f[0]}</div>`)
  .join('');

