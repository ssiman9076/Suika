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
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', readColors);
const gameFont = (n) => `400 ${n}px Jua,Pretendard,"Apple SD Gothic Neo",sans-serif`;
const backdropCache = new Map();
function backdrop(W, H) {
  const dark = COLORS.bg === '#1b1a2b',
    k = W + 'x' + H + dark;
  if (backdropCache.has(k)) return backdropCache.get(k);
  if (backdropCache.size > 8) backdropCache.clear();
  const c = document.createElement('canvas');
  c.width = W * 2;
  c.height = H * 2;
  const g = c.getContext('2d');
  g.scale(2, 2);
  const s = g.createLinearGradient(0, 0, 0, H);
  s.addColorStop(0, dark ? '#23264a' : '#cfeaff');
  s.addColorStop(0.75, dark ? '#453a68' : '#fff4e2');
  g.fillStyle = s;
  g.fillRect(0, 0, W, H);
  const o = (x, y, r, f) => {
    g.fillStyle = f;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  };
  if (dark) {
    for (let i = 0; i < 34; i++)
      o((i * 97.3) % W, (i * 53.7) % (H * 0.7), i % 5 ? 1 : 1.8, '#ffffff80');
    g.fillStyle = '#ffeec2';
    g.beginPath();
    g.arc(W * 0.8, H * 0.27, 26, -1.9, 2.6);
    g.arc(W * 0.8 - 11, H * 0.27 - 7, 23, 2.05, -1.32, true);
    g.fill();
  } else {
    o(W * 0.8, H * 0.29, 46, '#fff3c780');
    o(W * 0.8, H * 0.29, 30, '#ffe69c');
  }
  const cl = (x, y, z) => {
    const f = dark ? '#5a5285' : '#ffffffd9';
    g.save();
    g.translate(x, y);
    g.scale(z, z);
    g.fillStyle = f;
    g.beginPath();
    g.arc(-26, 0, 17, 0, TAU);
    g.arc(0, -11, 24, 0, TAU);
    g.arc(28, 0, 18, 0, TAU);
    g.rect(-26, -2, 54, 19);
    g.fill();
    g.restore();
  };
  cl(W * 0.24, H * 0.36, 1);
  cl(W * 0.68, H * 0.5, 0.75);
  const hill = (y, a, p, f) => {
    g.fillStyle = f;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, H - y + Math.sin((x / W) * 5 + p) * a);
    g.lineTo(W, H);
    g.fill();
  };
  hill(H * 0.21, 20, 0, dark ? '#3e4a6e' : '#d9f2cf');
  hill(H * 0.13, 14, 2.2, dark ? '#36526a' : '#c0e8b8');
  hill(H * 0.05, 6, 4, dark ? '#2f5a5f' : '#a6dba0');
  backdropCache.set(k, c);
  return c;
}
const easeBack = (o) => {
  o = Math.max(0, Math.min(1, o));
  const q = o - 1;
  return 1 + 2.7 * q * q * q + 1.7 * q * q;
};
/** 물리는 60분의 1초 단위로 움직이지만 화면은 더 자주 그릴 수 있어서, 두 단계 사이를 이어 그린다 */
const at = (b, f) => {
  const k = b.alpha ?? 1;
  return [f.px + (f.x - f.px) * k, f.py + (f.y - f.py) * k, f.pa + (f.a - f.pa) * k];
};
function drawFruits(g, b) {
  if (perf.low) b.fx = b.fx.filter((e, i) => !e.p || i % 2 === 0); // 파편을 절반만
  for (const e of b.fx)
    if (e.ghost) {
      const q = Math.min(1, e.t / e.life),
        s = 1 - q * 0.25;
      g.globalAlpha = 1 - q * 0.5;
      for (const [x, y, a] of [e.a, e.b])
        drawFruit(g, e.l, x + (e.x - x) * q * q, y + (e.y - y) * q * q, e.r * s, a, { m: 1 });
      g.globalAlpha = 1;
    }
  for (const f of b.fs) {
    const h = b.H - f.y - f.r;
    if (h < 50) {
      g.fillStyle = '#2b402b';
      g.globalAlpha = 0.16 * (1 - h / 50);
      g.beginPath();
      g.ellipse(f.x, b.H - 2, f.r * 0.85, 5, 0, 0, TAU);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  const tx = b.dx,
    ty = b.line - 30;
  for (const f of b.fs) {
    const v = Math.hypot(f.vx, f.vy),
      m = b.dead
        ? 3
        : f.joy > 0
          ? 1
          : b.over > 0.3 || (f.age > 1.4 && f.y - f.r < b.line + 26 && !b.demo)
            ? 3
            : v > 300
              ? 2
              : f.still > 8 && f.id % 3 === 0
                ? 4
                : 0;
    let sq = f.sq,
      n = f.sn;
    if (!f.hit && v > 260 && Math.abs(sq) < 0.05) {
      sq = -Math.min(0.1, (v - 260) / 5000);
      n = Math.atan2(f.vy, f.vx);
    }
    const d = Math.hypot(tx - f.x, ty - f.y) || 1,
      ca = Math.cos(-f.a),
      sa = Math.sin(-f.a),
      lx = ((tx - f.x) / d) * 5,
      ly = ((ty - f.y) / d) * 5;
    if (sq < 0 && f.hit) sq *= 0.6;
    const [x, y, a] = at(b, f);
    drawFruit(g, f.l, x, y, f.r * Math.min(1.06, f.z), a, {
      m,
      s: reducedMotion.matches ? 0 : sq,
      n,
      b: (b.t + f.id * 1.73) % 3.7 < 0.13,
      lx: lx * ca - ly * sa,
      ly: lx * sa + ly * ca,
    });
    if (m === 4) {
      g.globalAlpha = 0.7;
      g.fillStyle = COLORS.ink;
      g.font = gameFont(13);
      g.textAlign = 'left';
      const q = (b.t * 0.5 + f.id * 0.3) % 1;
      g.globalAlpha = 0.7 * (1 - q);
      g.fillText('z', x + f.r * 0.5 + q * 6, y - f.r * 0.7 - q * 16);
      g.globalAlpha = 1;
    }
  }
  for (const e of b.fx) {
    if (e.ghost) continue;
    if (e.p) {
      const q = e.t / e.life;
      g.globalAlpha = 1 - q * q;
      g.fillStyle = e.c;
      g.beginPath();
      g.arc(e.x, e.y, e.r * (1 - q * 0.5), 0, TAU);
      g.fill();
    } else if (e.ring) {
      if (reducedMotion.matches) continue;
      const q = e.t / e.life;
      g.globalAlpha = (1 - q) * 0.8;
      g.strokeStyle = '#fff';
      g.lineWidth = 10 * (1 - q) + 1;
      g.beginPath();
      g.arc(e.x, e.y, e.r * (1 + easeBack(q) * 0.35), 0, TAU);
      g.stroke();
    } else {
      g.globalAlpha = Math.min(1, (1.1 - e.t) * 3);
      g.textAlign = 'center';
      const x = Math.max(76, Math.min(b.W - 76, e.x)),
        z = reducedMotion.matches ? 1 : easeBack(e.t * 5);
      g.save();
      g.translate(x, Math.max(120, e.y - e.t * 36));
      g.scale(z, z);
      g.font = gameFont(e.big ? 34 : 23);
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
const perf = { low: false, avg: 16 };
const fitCanvas = (c, w, h) => {
  const d = perf.low ? 1 : Math.min(2, devicePixelRatio || 1);
  c.style.width = w + 'px';
  c.style.height = h + 'px';
  c.width = Math.round(w * d);
  c.height = Math.round(h * d);
};
function drawBoard(c, b, name) {
  const g = c.getContext('2d'),
    k = c.width / b.W;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.imageSmoothingQuality = 'high';
  g.drawImage(backdrop(b.W, b.H), 0, 0, b.W, b.H);
  if (b.shake > 0 && !reducedMotion.matches)
    g.translate((Math.sin(b.t * 70) * 4 * b.shake) / 0.3, 0);
  const warn = b.over > 0.3;
  if (warn) {
    const p = 0.5 + 0.5 * Math.sin(b.t * 9),
      q = g.createLinearGradient(0, 0, 0, b.H * 0.55);
    q.addColorStop(0, `rgba(240,50,80,${0.2 + 0.25 * p})`);
    q.addColorStop(1, 'rgba(240,50,80,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, b.W, b.H * 0.55);
  }
  g.lineCap = 'round';
  g.strokeStyle = warn ? COLORS.red : '#ffffffcc';
  g.lineWidth = warn ? 5 : 4;
  g.setLineDash([2, 11]);
  g.beginPath();
  g.moveTo(0, b.line);
  g.lineTo(b.W, b.line);
  g.stroke();
  g.setLineDash([]);
  if (warn && !b.dead) {
    g.fillStyle = COLORS.red;
    g.font = gameFont(18);
    g.textAlign = 'center';
    g.fillText('위험해요!', b.W / 2, b.line + 20);
  }
  if (name) {
    g.fillStyle = COLORS.sub;
    g.textAlign = 'left';
    g.font = gameFont(14);
    g.fillText(name, 14, 24);
    g.fillStyle = COLORS.ink;
    g.font = gameFont(28);
    g.fillText(b.score, 14, 50);
    g.textAlign = 'right';
    g.fillStyle = COLORS.sub;
    g.font = gameFont(14);
    g.fillText('다음', b.W - 46, 28);
    if (b.blind > 0) {
      g.fillStyle = '#4d5bd6';
      g.font = gameFont(22);
      g.textAlign = 'center';
      g.fillText('?', b.W - 26, 32);
    } else drawFruit(g, b.next, b.W - 26, 24, 14);
  }
  if (!b.dead && !b.frozen) {
    const r = RADIUS[b.cur],
      y = b.line - r - 8,
      x = b.dx + (b.wobbleX?.() || 0),
      q = b.cool > 0 ? easeBack(1 - b.cool / (b.cd || 0.5)) : 1;
    if (b.cool <= 0) {
      const land = landingY(b, x, r);
      g.fillStyle = '#ffffffd0';
      for (let yy = b.line + 8 + ((b.t * 26) % 16); yy < land - r; yy += 16) {
        g.beginPath();
        g.arc(x, yy, 2.6, 0, TAU);
        g.fill();
      }
      // 떨어질 자리에 옅은 테두리를 그린다
      g.strokeStyle = '#ffffffb0';
      g.lineWidth = 3;
      g.setLineDash([6, 7]);
      g.beginPath();
      g.arc(x, land, r, 0, TAU);
      g.stroke();
      g.setLineDash([]);
    }
    if (q > 0)
      drawFruit(
        g,
        b.cur,
        x,
        y + (reducedMotion.matches ? 0 : Math.sin(b.t * 4) * 2),
        r * Math.max(0.01, q),
        reducedMotion.matches
          ? 0
          : Math.max(-0.4, Math.min(0.4, (b.x - x) * 0.012)) + Math.sin(b.t * 2.6) * 0.06,
        {
          m: b.over > 0.3 ? 3 : 0,
          b: b.t % 3.1 < 0.13,
        },
      );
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
  if (b.pend) {
    const n = Math.min(8, b.pend);
    for (let i = 0; i < n; i++)
      drawFruit(
        g,
        SEED,
        16 + i * 20,
        b.line + 16 + Math.abs(Math.sin(b.t * 7 + i * 0.6)) * -4,
        8.5,
      );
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
  drawFruits(g, b);
  // 자두 방패: 판 위쪽을 덮는 반짝이는 보라색 막
  if (b.shield > 0) {
    const q = Math.min(1, b.shield, 8.3 - b.shield),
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
    const q = Math.min(1, b.guard, 7.3 - b.guard);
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
  if (b.combo >= 3 && b.ct > 0 && !reducedMotion.matches) {
    const k = Math.min(1, b.ct / 0.5),
      w = Math.min(26, 6 + b.combo * 3);
    g.globalAlpha = 0.55 * k;
    g.strokeStyle = b.combo >= 6 ? '#ff5a7a' : '#ffc04a';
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
    g.lineWidth = 10;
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
  if (b.flash > 0 && !reducedMotion.matches) {
    g.fillStyle = `rgba(255,255,255,${b.flash})`;
    g.fillRect(0, 0, b.W, b.H);
  }
  if (b.dead) {
    g.globalAlpha = 0.45;
    g.fillStyle = COLORS.box;
    g.fillRect(0, 0, b.W, b.H);
    g.globalAlpha = 1;
  }
}
const drawMiniBoard = (fs, W, H, line) => {
  const c = $('mini'),
    d = 2;
  if (c.width !== 69 * d) {
    c.width = 69 * d;
    c.height = 100 * d;
  }
  const g = c.getContext('2d'),
    k = c.width / W;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(k, 0, 0, k, 0, 0);
  g.strokeStyle = COLORS.line;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, line);
  g.lineTo(W, line);
  g.stroke();
  for (const f of fs) drawFruit(g, f.l, f.x, f.y, f.r, f.a);
};

