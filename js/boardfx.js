/**
 * 규칙별 판 그림: 스킬 고르기 표시, 도착 예고, 카오스 환경, 연구소 결과, 스킬 아이콘
 */
/** 떠오르는 글자가 조준선을 가리지 않게 넓은 쪽으로 옮긴다. [x, 배율] */
function clearOfAim(b, e, w) {
  const W = b.W,
    half = w / 2 + 8;
  if (b.demo || b.frozen || b.dead || b.dim) return [Math.max(Math.min(half, W / 2), Math.min(W - Math.min(half, W / 2), e.x)), Math.min(1, (W - 12) / w)];
  const r = Math.max(16, RADIUS[b.cur] * 0.55);
  e.side ??= b.dx < W / 2 ? 1 : -1;
  const room = e.side > 0 ? W - (b.dx + r) : b.dx - r,
    at = e.x < b.dx ? -1 : 1;
  // 원래 자리가 이미 조준선 밖이면 그대로 둔다
  if (Math.abs(e.x - b.dx) > half + r) return [Math.max(half, Math.min(W - half, e.x)), 1];
  if (room < 40) e.side = -e.side;
  const free = Math.max(60, e.side > 0 ? W - (b.dx + r) : b.dx - r),
    z = Math.max(0.55, Math.min(1, (free - 6) / (w + 10))),
    c = e.side > 0 ? b.dx + r + (w * z) / 2 + 6 : b.dx - r - (w * z) / 2 - 6;
  return [Math.max((w * z) / 2 + 4, Math.min(W - (w * z) / 2 - 4, c)), z];
}

/* ---------- 타격감: 피버, 반격, 수박, 위험, 씨앗 ---------- */
/*
 * 판이 어떤 일을 겪었는지는 판의 값이 바뀌는 순간을 보고 알아낸다(판에는 아무것도 적지 않는다).
 * 크게 번지는 것은 모두 과일 뒤에 그려서 과일과 조준선을 가리지 않는다. 절전·효과 끄기·움직임 줄이기면 그리지 않는다
 */
const fxPics = new Map();
/** 미리 그려 둔 효과 그림. rays 햇살 바퀴, edge 가장자리 그늘 */
function fxPic(kind, col) {
  const key = kind + col;
  if (fxPics.has(key)) return fxPics.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (kind === 'rays') {
    const q = g.createRadialGradient(128, 128, 14, 128, 128, 128);
    q.addColorStop(0, `rgba(${col},1)`);
    q.addColorStop(0.5, `rgba(${col},.55)`);
    q.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = q;
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14,
        w = i % 2 ? 0.07 : 0.13;
      g.beginPath();
      g.moveTo(128, 128);
      g.lineTo(128 + Math.cos(a - w) * 130, 128 + Math.sin(a - w) * 130);
      g.lineTo(128 + Math.cos(a + w) * 130, 128 + Math.sin(a + w) * 130);
      g.fill();
    }
  } else
    for (const [x0, y0, x1, y1] of [[0, 0, 56, 0], [256, 0, 200, 0], [0, 0, 0, 96], [0, 256, 0, 216]]) {
      const q = g.createLinearGradient(x0, y0, x1, y1);
      q.addColorStop(0, `rgba(${col},.75)`);
      q.addColorStop(0.45, `rgba(${col},.22)`);
      q.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = q;
      g.fillRect(0, 0, 256, 256);
    }
  fxPics.set(key, c);
  return c;
}
const COMBO_COLOR = ['#ff9d2e', '#ff6b3d', '#ef2f5b', '#b03be0', '#3f6bff'],
  comboColor = (n) => COMBO_COLOR[Math.min(4, Math.max(0, (n - 2) >> 1))];
/* ---------- 합체: 만든 과일이 클수록, 콤보가 길수록 커진다 ---------- */
/*
 * 작은 과일(1~3)  짧은 고리와 작은 과즙
 * 중간(4~6)       둥근 빛 물결 두 겹과 잎사귀
 * 큰 과일(7~8)    물결 세 겹, 표면을 훑는 윤기, 뒤에서 번지는 햇살
 * 멜론(9)·수박(10) 이웃과 판 전체의 환호(js/mind.js), 햇살 바퀴, 수박은 머리에 왕관
 * 과즙은 늘 과일 바깥으로만 튀고 반 초 안에 사라진다. 조준선과 쌓인 과일을 가리지 않게 가운데는 비워 둔다
 */
function drawMergeWave(g, e, love) {
  const q = e.t / e.life,
    tier = e.L < 4 ? 0 : e.L < 7 ? 1 : 2,
    rich = OPT.fx && !perf.low,
    out = easeBack(q),
    r = e.r * (1 + out * 0.35);
  // 빛 물결: 겹마다 조금씩 늦게 퍼진다
  for (let i = 0; i <= (rich ? tier : 0); i++) {
    const u = Math.max(0, Math.min(1, q * 1.25 - i * 0.14));
    if (u <= 0 || u >= 1) continue;
    g.globalAlpha = (1 - u) * (i ? 0.5 : 0.85);
    g.strokeStyle = i === 1 ? e.c : '#fff';
    g.lineWidth = (tier ? 10 : 6) * (1 - u) + 1;
    g.beginPath();
    g.arc(e.x, e.y, e.r * (1 + easeBack(u) * (0.35 + i * 0.3)), 0, TAU);
    g.stroke();
  }
  if (!rich) return;
  // 과즙 왕관: 과일 색 방울이 바깥으로 길게 튄다. 4콤보부터 한 겹 더 멀리
  g.fillStyle = e.c;
  for (let k = 0; k < (e.n >= 4 ? 2 : 1); k++) {
    const n = (tier ? 9 : 6) + (e.r > 60 ? 3 : 0);
    g.globalAlpha = (1 - q * q) * (k ? 0.75 : 1);
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const a = ((i + k * 0.5) * TAU) / n + e.r,
        d = r * (0.86 + (0.42 + k * 0.38) * out + (i % 3) * 0.05),
        w = Math.max(0.5, e.r * 0.085 * (1 - q) * (i % 2 ? 0.7 : 1) * (k ? 0.75 : 1)),
        c = Math.cos(a),
        u = Math.sin(a);
      g.moveTo(e.x + c * (d - w * 3), e.y + u * (d - w * 3));
      g.lineTo(e.x + c * d - u * w, e.y + u * d + c * w);
      g.arc(e.x + c * d, e.y + u * d, w, a + TAU / 4, a - TAU / 4, true);
      g.closePath();
    }
    g.fill();
  }
  if (!tier) return;
  // 잎사귀: 빙글 돌며 떨어진다
  const n = tier > 1 ? 7 : 5,
    z = Math.min(15, 6 + e.r * 0.1);
  g.globalAlpha = Math.min(1, (1 - q) * 2.4);
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n + e.r * 0.7,
      d = e.r * (0.9 + 0.75 * (1 - (1 - q) ** 2) + (i % 2) * 0.12);
    g.save();
    g.translate(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d - 16 * q + 54 * q * q);
    g.rotate(a + q * (i % 2 ? 5 : -5));
    g.scale(1, 0.55 + 0.45 * Math.cos(q * 9 + i)); // 뒤집히며 얇아졌다 넓어진다
    if (love) {
      // 단짝 5단계: 잎 대신 하트
      brushes(g).heart(0, 0, z * 0.8, i % 2 ? '#ff8fb0' : '#ff5f86');
      g.restore();
      continue;
    }
    g.beginPath();
    g.moveTo(-z, 0);
    g.quadraticCurveTo(0, -z * 0.85, z, 0);
    g.quadraticCurveTo(0, z * 0.85, -z, 0);
    g.fillStyle = i % 2 ? '#7fd06a' : '#3fa758';
    g.fill();
    g.strokeStyle = '#ffffff90';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-z * 0.8, 0);
    g.lineTo(z * 0.8, 0);
    g.stroke();
    g.restore();
  }
}
/** 갓 태어난 큰 과일: 표면을 훑고 지나가는 윤기. 수박에는 왕관이 내려앉는다 */
function drawShowy(g, f, S, x, y, now) {
  const t = now - S.hopAt;
  if (t < 0 || t > 4.2) return;
  const q = (t - 0.12) / 0.5;
  if (q > 0 && q < 1 && OPT.fx && !perf.low) {
    g.save();
    g.beginPath();
    g.arc(x, y, f.r * 0.95, 0, TAU);
    g.clip();
    g.translate(x, y);
    g.rotate(-0.6);
    g.globalAlpha = 0.6 * Math.sin(q * Math.PI);
    g.fillStyle = '#fff';
    const s = f.r * (q * 3 - 1.5);
    g.fillRect(s, -f.r * 1.2, f.r * 0.34, f.r * 2.4);
    g.fillRect(s + f.r * 0.44, -f.r * 1.2, f.r * 0.1, f.r * 2.4);
    g.restore();
  }
  if (f.l !== 10) return;
  // 대장의 왕관: 위에서 떨어져 통통 튀며 앉고, 환호가 끝나면 사라진다
  const u = Math.min(1, t / 0.55),
    drop = (1 - u) ** 2 * f.r * 0.9 - (u < 1 ? 0 : Math.abs(Math.sin((t - 0.55) * 7)) * f.r * 0.07 * Math.max(0, 1 - (t - 0.55) / 0.9)),
    w = f.r * 0.36,
    h = f.r * 0.3;
  g.save();
  g.globalAlpha = Math.min(1, u * 2, (4.2 - t) * 2.5);
  g.translate(x, y - f.r * 0.9 - drop);
  g.rotate(-0.1);
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-w, 0);
  g.lineTo(-w * 1.16, -h * 0.92);
  g.lineTo(-w * 0.5, -h * 0.44);
  g.lineTo(0, -h * 1.25);
  g.lineTo(w * 0.5, -h * 0.44);
  g.lineTo(w * 1.16, -h * 0.92);
  g.lineTo(w, 0);
  g.quadraticCurveTo(0, h * 0.26, -w, 0);
  g.closePath();
  g.lineWidth = f.r * 0.07;
  g.strokeStyle = '#a86a00';
  g.stroke();
  const c = g.createLinearGradient(0, -h, 0, 0);
  c.addColorStop(0, '#fff3a6');
  c.addColorStop(1, '#ffb41f');
  g.fillStyle = c;
  g.fill();
  for (const [dx, dy, col] of [[-w * 1.16, -h * 0.98, '#ff5f7a'], [0, -h * 1.32, '#6fd0ff'], [w * 1.16, -h * 0.98, '#ff5f7a']]) {
    g.fillStyle = col;
    g.beginPath();
    g.arc(dx, dy, f.r * 0.055, 0, TAU);
    g.fill();
  }
  g.restore();
}
/** 바뀐 값을 보고 연출을 시작한다 */
function noticeFx(b, A, now) {
  if (b.fever > 0 && !A.fever) A.feverAt = now;
  A.fever = b.fever > 0;
  if (b.pend > A.pend) A.pendAt = now;
  A.pend = b.pend;
  if (b.melons > (A.melons ?? b.melons)) {
    const f = b.fs.find((q) => q.l === 10 && q.age < 0.8),
      e = f || b.fx.find((q) => q.ring);
    if (e) (A.melonAt = now), (A.mx = e.x), (A.my = e.y);
  }
  A.melons = b.melons;
  if (b.combo !== A.combo) {
    if (b.combo >= 10 && b.combo > A.combo) A.partyAt = now;
    (A.combo = b.combo), (A.comboAt = now);
  }
  for (let i = b.fx.length - 1; i >= 0; i--) {
    const e = b.fx[i];
    if (!e.txt || e.r_seen) continue;
    e.r_seen = 1;
    if (e.txt.includes('반격') && !b.demo) (A.counterAt = now), (A.cx = e.x), (A.cy = e.y);
  }
}
/** 과일 뒤에 그리는 연출 */
function drawBackFx(g, b, A, now) {
  if (!OPT.fx || perf.low || reducedMotion.matches || b.demo) return;
  const { W, H } = b,
    rays = (x, y, r, col, a, spin) => {
      g.save();
      g.globalAlpha = a;
      g.translate(x, y);
      g.rotate(spin);
      g.drawImage(fxPic('rays', col), -r, -r, r * 2, r * 2);
      g.restore();
    };
  if (b.fever > 0 && !b.dead) {
    // 피버: 들어서는 순간 바닥에서 햇살이 확 펼쳐지고, 끝날 때까지 천천히 돈다
    const q = Math.min(1, (now - A.feverAt) / 0.55),
      z = easeBack(q);
    rays(W / 2, H * 1.02, H * 0.66 * Math.max(0.05, z), '255,200,80', (0.42 + 0.4 * (1 - q)) * Math.min(1, b.fever), now * 0.25);
  }
  if (b.combo >= 7 && b.ct > 0) {
    // 7콤보부터: 판 뒤로 오로라가 흐른다. 과일과 조준선보다 옅게
    const k = Math.min(1, b.ct * 2, (now - A.comboAt) * 4 + (b.combo > 7 ? 1 : 0));
    for (let i = 0; i < 3; i++) {
      const y = H * (0.3 + i * 0.17),
        f = g.createLinearGradient(0, y - 46, 0, y + 64);
      f.addColorStop(0, `hsla(${(now * 50 + i * 70) % 360},95%,70%,0)`);
      f.addColorStop(0.45, `hsla(${(now * 50 + i * 70) % 360},95%,70%,${0.34 * k})`);
      f.addColorStop(1, `hsla(${(now * 50 + i * 70 + 50) % 360},95%,70%,0)`);
      g.fillStyle = f;
      g.beginPath();
      for (let x = 0; x <= W; x += 24) g.lineTo(x, y - 46 + Math.sin(x / 70 + now * 1.6 + i * 2) * 18);
      for (let x = W; x >= 0; x -= 24) g.lineTo(x, y + 64 + Math.sin(x / 70 + now * 1.6 + i * 2) * 18);
      g.fill();
    }
  }
  // 큰 과일이 태어난 자리 뒤에서 햇살이 잠깐 번진다
  const B = A.born;
  if (B && !B.gone && B.l > 6 && B.l < 10) {
    const S = FRUIT_ART.get(B),
      q = (now - S.hopAt) / (B.l === 9 ? 1.2 : 0.7);
    if (q >= 0 && q < 1) rays(S.x, S.y, B.r * (B.l === 9 ? 2.5 : 1.95) * easeBack(Math.min(1, q * 4)), B.l === 9 ? '170,240,130' : '255,226,140', 0.8 * (1 - q), now * 0.8);
  }
  const m = (now - A.melonAt) / 1.7;
  if (m < 1) {
    // 수박 탄생: 수박 뒤에서 금빛과 연둣빛 햇살이 엇갈려 돈다
    const z = easeBack(Math.min(1, m * 4)),
      a = Math.min(1, (1 - m) * 2.2);
    rays(A.mx, A.my, W * 0.62 * z, '255,214,84', 0.95 * a, now * 0.7);
    rays(A.mx, A.my, W * 0.48 * z, '140,235,130', 0.8 * a, -now * 0.9);
  }
  // 떨어지는 수박씨 뒤의 붉은 꼬리: 어디서 와서 어디로 가는지 보인다
  g.fillStyle = '#d8374f';
  g.globalAlpha = 0.3;
  g.beginPath();
  for (const f of b.fs) {
    if (f.l !== SEED || f.hit || f.vy < 160) continue;
    const v = Math.hypot(f.vx, f.vy),
      ux = f.vx / v,
      uy = f.vy / v,
      n = Math.min(80, v * 0.11);
    g.moveTo(f.x - uy * f.r * 0.8, f.y + ux * f.r * 0.8);
    g.lineTo(f.x - ux * n, f.y - uy * n);
    g.lineTo(f.x + uy * f.r * 0.8, f.y - ux * f.r * 0.8);
    g.closePath();
  }
  g.fill();
  g.globalAlpha = 1;
}
/** 위험: 가장자리가 심장 박동처럼 붉어지고, 선 위의 막대가 남은 시간만큼 줄어든다 */
function drawDanger(g, b, now) {
  const { W, H } = b,
    q = Math.min(1, b.over / 2),
    calm = reducedMotion.matches || !OPT.fx,
    beat = calm ? 0.6 : Math.max(0, Math.sin(now * (6 + q * 8))) ** 2;
  g.globalAlpha = 0.35 + q * 0.3 + beat * 0.3;
  g.drawImage(fxPic('edge', '232,38,76'), 0, 0, W, H);
  g.globalAlpha = 1;
  const w = (W - 24) * (1 - q);
  g.fillStyle = '#ffffffb0';
  g.beginPath();
  g.roundRect(12, b.line - 12, W - 24, 6, 3);
  g.fill();
  g.fillStyle = q > 0.6 ? '#e42950' : '#ff8a3d';
  g.beginPath();
  g.roundRect((W - w) / 2, b.line - 12, w, 6, 3);
  g.fill();
}
/** 과일 앞에 그리는 연출: 10콤보 축하, 반격 */
function drawFrontFx(g, b, A, now) {
  if (reducedMotion.matches || b.demo) return;
  const p = (now - (A.partyAt ?? -9)) / 2;
  if (p < 1 && OPT.fx && !perf.low) {
    // 10콤보부터: 색종이가 위에서 흩날린다. 얇고 작아서 과일을 가리지 않는다
    g.save();
    for (let i = 0; i < 26; i++) {
      const u = (i * 0.618) % 1,
        y = b.H * (((i * 0.7549) % 1) * 0.5 - 0.5 + p * (1.05 + u * 0.4)),
        a = now * (3 + u * 4) + i;
      if (y < 0) continue;
      g.globalAlpha = Math.min(1, (1 - p) * 3);
      g.save();
      g.translate(((i * 0.5698 + 0.06) % 1) * b.W + Math.sin(now * 2.4 + i) * 14, y);
      g.rotate(a * 0.5);
      g.scale(1, Math.cos(a));
      g.fillStyle = ['#ff6f8f', '#ffd24a', '#6fd39a', '#74c0ff', '#c79bff'][i % 5];
      g.fillRect(-4.5, -3, 9, 6);
      g.restore();
    }
    g.restore();
  }
  const q = (now - A.counterAt) / 0.6;
  if (q >= 1 || q < 0) return;
  // 반격: 금빛 방패 고리가 튕겨 나가고 칼날 같은 빛 두 줄이 위로 엇갈린다
  const z = easeBack(q * 1.6),
    r = 46 * z;
  g.save();
  g.translate(Math.max(50, Math.min(b.W - 50, A.cx)), Math.max(b.line + 60, A.cy + 30));
  g.lineCap = 'round';
  g.globalAlpha = 1 - q * q;
  for (const [w, c] of [[11 * (1 - q) + 3, '#d98a00'], [6 * (1 - q) + 1.5, '#ffe27a']]) {
    g.lineWidth = w;
    g.strokeStyle = c;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + q * 2.4;
      g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      g.arc(0, 0, r, a, a + 1.5);
    }
    g.stroke();
  }
  if (OPT.fx && !perf.low)
    for (const s of [-1, 1]) {
      g.fillStyle = '#fffbe0';
      g.beginPath();
      const n = 74 * z,
        t = 6 * (1 - q);
      g.moveTo(-s * n * 0.6, n * 0.6);
      g.quadraticCurveTo(s * t, t, s * n * 0.75, -n * 0.75);
      g.quadraticCurveTo(-s * t, -t, -s * n * 0.6, n * 0.6);
      g.fill();
    }
  g.restore();
}

/* ---------- 카오스 환경 ---------- */
/** 우주: 성운, 고리 행성, 과일 행성, 달 표면. 한 번 그려 두고 쓴다 */
let spaceArt = null;
function spacePic(W, H) {
  if (spaceArt?.key === W + 'x' + H) return spaceArt;
  const c = document.createElement('canvas');
  c.width = W * 1.5;
  c.height = H * 1.5;
  c.key = W + 'x' + H;
  const g = c.getContext('2d');
  g.scale(1.5, 1.5);
  g.lineCap = 'round';
  const K = landKit(g, W, H, SCENE.orchard, 31),
    { disc, halo, ball } = K;
  g.fillStyle = K.grad(0, H, '#1d1a4e', '#3b2f80', '#6a4fae');
  g.fillRect(0, 0, W, H);
  for (const [x, y, r, col] of [[0.2, 0.5, 170, '#8f5fd8'], [0.55, 0.38, 150, '#4f6fe0'], [0.9, 0.62, 170, '#d86fb0']]) halo(W * x, H * y, r, col, '55');
  K.stars(70, H * 0.86);
  // 고리 행성: 고리 뒤쪽, 행성, 고리 앞쪽 순서
  const x = W * 0.82,
    y = H * 0.33,
    ring = (a0, a1) => {
      for (const [w, col] of [[8, '#c98a5a'], [5, '#ffe3b0']]) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        g.ellipse(x, y, 42, 11, -0.35, a0, a1);
        g.stroke();
      }
    };
  ring(Math.PI, TAU);
  ball(x, y, 25, '#ffd6b8', '#e0705f');
  g.fillStyle = '#ffffff30';
  for (const [d, w] of [[-9, 3], [3, 4]]) g.beginPath(), g.ellipse(x, y + d, 22, w, -0.35, 0, TAU), g.fill();
  ring(0, Math.PI);
  ball(W * 0.13, H * 0.56, 13, '#bff0d8', '#3f9f94');
  ball(W * 0.4, H * 0.27, 6, '#fff3c0', '#d99a50');
  // 달 표면
  disc(W * 0.5, H * 1.14, W * 0.85, '#8f7fc4', H * 0.22);
  disc(W * 0.5, H * 1.15, W * 0.85, '#7a69b4', H * 0.22);
  for (const [a, b, r] of [[0.16, 0.965, 20], [0.45, 0.95, 13], [0.78, 0.968, 24], [0.62, 0.985, 10]]) disc(W * a, H * b, r, '#6354a0', r * 0.3), disc(W * a + 1, H * b + 2, r * 0.86, '#8878c2', r * 0.2);
  return (spaceArt = c);
}
/** 과일 뒤에 그리는 환경 */
function drawEnvBack(g, b) {
  const E = b.env;
  if (!E?.on) return;
  const k = E.k,
    q = Math.min(1, E.at / 0.6, E.left / 0.6),
    t = b.t,
    calm = reducedMotion.matches,
    { W, H } = b;
  g.save();
  g.globalAlpha = q;
  if (k === 'ice') {
    const f = g.createLinearGradient(0, 0, 0, H);
    f.addColorStop(0, '#dff4ff');
    f.addColorStop(1, '#a9defa');
    g.fillStyle = f;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#ffffffb0';
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const x = (i * 97) % W,
        y = b.line + 40 + ((i * 131) % (H - b.line - 60));
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 26, y - 9);
      g.moveTo(x + 8, y + 7);
      g.lineTo(x + 24, y + 1);
      g.stroke();
    }
    g.fillStyle = '#ffffffd0';
    g.fillRect(0, H - 9, W, 9);
  } else if (k === 'space') {
    g.drawImage(spacePic(W, H), 0, 0, W, H);
    for (let i = 0; i < (perf.low ? 10 : 22); i++) {
      g.globalAlpha = q * (calm ? 0.8 : 0.45 + 0.45 * Math.sin(t * 2 + i));
      g.fillStyle = i % 5 ? '#fff' : '#ffe08a';
      g.beginPath();
      g.arc((i * 73) % W, (i * 113) % H, i % 7 ? 1.4 : 2.6, 0, TAU);
      g.fill();
    }
  } else if (k === 'beach') {
    const f = g.createLinearGradient(0, 0, 0, H * 0.45);
    f.addColorStop(0, '#bfeaff');
    f.addColorStop(1, '#fff3d6');
    g.fillStyle = f;
    g.fillRect(0, 0, W, H);
  } else if (k === 'wind') {
    g.fillStyle = '#c9dcd8';
    g.globalAlpha = q * 0.75;
    g.fillRect(0, 0, W, H);
  } else if (k === 'volcano') {
    const f = g.createLinearGradient(0, 0, 0, H);
    f.addColorStop(0, '#5a2b3a');
    f.addColorStop(0.7, '#c4523a');
    f.addColorStop(1, '#ffb03a');
    g.globalAlpha = q * 0.85;
    g.fillStyle = f;
    g.fillRect(0, 0, W, H);
  } else if (k === 'magnet') {
    g.fillStyle = '#f3e3ea';
    g.globalAlpha = q * 0.6;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = q * 0.5;
    g.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const r = 40 + ((i * 60 + (calm ? 0 : t * 40)) % 300);
      for (const [x, c] of [[0, '#e5484d'], [W, '#3f6fd8']]) {
        g.strokeStyle = c;
        g.beginPath();
        g.arc(x, H * 0.62, r, 0, TAU);
        g.stroke();
      }
    }
  }
  g.restore();
}
/** 과일 앞에 그리는 환경과 위쪽의 이름·남은 시간. 색과 함께 글자로도 알린다 */
function drawEnvFront(g, b) {
  const E = b.env;
  if (!E || b.demo) return;
  const { W, H } = b,
    t = b.t,
    calm = reducedMotion.matches;
  if (E.on) {
    const q = Math.min(1, E.at / 0.6, E.left / 0.6);
    g.save();
    if (E.k === 'beach') {
      g.globalAlpha = 0.32 * q;
      const y0 = H * 0.45,
        f = g.createLinearGradient(0, y0, 0, H);
      f.addColorStop(0, '#5fd3ee');
      f.addColorStop(1, '#1b8fc4');
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W; x += 12) g.lineTo(x, y0 + (calm ? 0 : Math.sin(x / 34 + t * 2.4) * 6));
      g.lineTo(W, H);
      g.fill();
      g.globalAlpha = 0.9 * q;
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      for (let x = 0; x <= W; x += 12) g.lineTo(x, y0 + (calm ? 0 : Math.sin(x / 34 + t * 2.4) * 6));
      g.stroke();
    } else if (E.k === 'wind' && !calm) {
      const s = Math.sign(b.engine.gravity.x) || 1;
      g.strokeStyle = '#ffffff';
      g.lineCap = 'round';
      g.lineWidth = 3;
      for (let i = 0; i < (perf.low ? 5 : 11); i++) {
        const y = b.line + 20 + ((i * 71) % (H - b.line - 30)),
          x = (((i * 137 + s * t * (260 + i * 12)) % (W + 160)) + W + 160) % (W + 160) - 80;
        g.globalAlpha = 0.6 * q;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 26 * s, y - 8, x + 54 * s, y);
        g.stroke();
      }
    } else if (E.k === 'volcano' && !calm) {
      g.fillStyle = '#ffd36b';
      for (let i = 0; i < (perf.low ? 6 : 14); i++) {
        const u = (t * 0.5 + i * 0.19) % 1;
        g.globalAlpha = (1 - u) * 0.9 * q;
        g.beginPath();
        g.arc(((i * 61) % W) + Math.sin(t * 2 + i) * 8, H - u * H * 0.8, 2 + (i % 3), 0, TAU);
        g.fill();
      }
    }
    g.restore();
  }
  // 예고와 남은 시간: 조준선 아래가 아니라 판 맨 위 구석에 작은 알약으로
  const show = E.on || E.phase === 'warn';
  if (!show || b.frozen) return;
  const v = ENVS[E.next || E.k],
    n = Math.max(0, Math.ceil(E.left)),
    txt = E.on ? `${v.name} ${n}초` : `${n}초 뒤 ${v.name}`,
    left = b.dx > W / 2;
  g.save();
  g.font = gameFont(15);
  const w = g.measureText(txt).width + 38,
    x = left ? 8 : W - 8 - w,
    y = (b.tugBar != null ? 20 : 8) + (b.H < 460 && left ? 46 : 0),
    pulse = !E.on && !calm ? 1 + 0.05 * Math.sin(t * 12) : 1;
  g.translate(x + w / 2, y + 14);
  g.scale(pulse, pulse);
  g.fillStyle = E.on ? v.icon : '#fff';
  g.strokeStyle = E.on ? '#fff' : v.icon;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(-w / 2, -14, w, 28, 14);
  g.fill();
  g.stroke();
  drawEnvIcon(g, E.next || E.k, -w / 2 + 16, 0, 9, E.on ? '#fff' : v.icon);
  g.fillStyle = E.on ? (E.k === 'ice' ? '#0b4a6b' : '#fff') : '#33231f';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(txt, -w / 2 + 29, 1);
  g.restore();
}
function drawEnvIcon(g, k, x, y, r, c) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = g.fillStyle = c;
  g.lineWidth = r * 0.3;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (k === 'ice') for (let i = 0; i < 3; i++) g.moveTo(Math.cos(i * 1.047) * r, Math.sin(i * 1.047) * r), g.lineTo(-Math.cos(i * 1.047) * r, -Math.sin(i * 1.047) * r);
  else if (k === 'space') g.arc(0, 0, r * 0.55, 0, TAU), g.moveTo(r, -r * 0.4), g.ellipse(0, 0, r, r * 0.35, -0.4, 0, TAU);
  else if (k === 'beach') for (const s of [-0.5, 0.3]) g.moveTo(-r, s * r), g.quadraticCurveTo(-r / 2, s * r - r * 0.6, 0, s * r), g.quadraticCurveTo(r / 2, s * r + r * 0.6, r, s * r);
  else if (k === 'wind') for (const s of [-0.5, 0.1, 0.7]) g.moveTo(-r, s * r), g.lineTo(r * (0.9 - Math.abs(s) * 0.5), s * r);
  else if (k === 'magnet') g.arc(0, 0, r * 0.7, 0, Math.PI), g.moveTo(-r * 0.7, 0), g.lineTo(-r * 0.7, -r * 0.8), g.moveTo(r * 0.7, 0), g.lineTo(r * 0.7, -r * 0.8);
  else g.moveTo(-r, r * 0.8), g.lineTo(-r * 0.3, -r * 0.5), g.lineTo(r * 0.3, -r * 0.5), g.lineTo(r, r * 0.8), g.closePath();
  g.stroke();
  g.restore();
}

/* ---------- 도착 예고와 고르기 표시 ---------- */
/** 곧 도착할 과일: 떨어질 자리에 그림자와 화살표, 남은 초를 보여 준다 */
function drawIncoming(g, b) {
  for (const q of b.incoming) {
    const r = RADIUS[q.l],
      x = Math.max(r, Math.min(b.W - r, q.x)),
      y = landingY(b, x, r),
      u = reducedMotion.matches ? 0.5 : 0.5 + 0.5 * Math.sin(b.t * 9),
      c = q.from === 'op' ? '#ff7a3d' : '#12a594';
    g.save();
    g.strokeStyle = c;
    g.globalAlpha = 0.35 + 0.35 * u;
    g.lineWidth = r * 0.5;
    g.beginPath();
    g.moveTo(x, b.line - 4);
    g.lineTo(x, Math.max(b.line, y - r));
    g.stroke();
    g.globalAlpha = 1;
    g.lineWidth = 3.5;
    g.setLineDash([7, 6]);
    g.beginPath();
    g.arc(x, y, r + 2, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 0.6;
    drawFruit(g, q.l, x, y, r, 0, { m: 1 });
    g.globalAlpha = 1;
    const s = 17;
    drawFruit(g, q.l, x, 22, s, Math.sin(b.t * 6) * 0.15, { m: 1 });
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x - 24, 42, 48, 20, 10);
    g.fill();
    g.fillStyle = '#fff';
    g.font = gameFont(13);
    g.textAlign = 'center';
    g.fillText((q.from === 'op' ? '배달 ' : q.from === 'help' ? '도움 ' : '') + Math.max(1, Math.ceil(q.left)), x, 57);
    g.restore();
  }
}
/** 고르는 중: 고를 수 있는 과일은 밝은 고리, 나머지는 어둡게. 고른 것은 체크로 표시한다 */
function drawPicks(g, b, side = 'me', list = b.fs, picker = b) {
  const s = picker.sel,
    S = s && SKILLS[s.t],
    lab = side === 'me' && b.labSel,
    help = side === 'me' && b.sendSel;
  if (!lab && !help && (!s || !S.pick.includes(side))) return;
  const turn = lab || help || S.pick[s.got.length] === side,
    ok = (f) => (lab ? f.l <= 10 && RECIPES.some((r) => r.a === f.l || r.b === f.l) : help ? b.canPick(f, { key: 'help', min: 0, max: HELP.max }) : turn && picker.canPick(f, S)),
    got = lab ? b.labSel.got : s?.got || [],
    u = reducedMotion.matches ? 0.5 : 0.5 + 0.5 * Math.sin(b.t * 8);
  g.save();
  g.fillStyle = '#1c1730';
  g.globalAlpha = 0.42;
  g.fillRect(0, 0, b.W, b.H);
  for (const f of list) {
    if (!ok(f) && !got.includes(f)) continue;
    const on = got.includes(f),
      r = f.r ?? RADIUS[f.l];
    g.globalAlpha = 1;
    drawFruit(g, f.l, f.x, f.y, r, f.a, { m: on ? 1 : 6 });
    g.strokeStyle = on ? '#ffd84a' : '#ffffff';
    g.globalAlpha = on ? 1 : 0.55 + 0.45 * u;
    g.lineWidth = on ? 6 : 3.5;
    g.beginPath();
    g.arc(f.x, f.y, r + (on ? 3 : 2 + u * 2), 0, TAU);
    g.stroke();
    if (on) {
      g.fillStyle = '#ffd84a';
      g.beginPath();
      g.arc(f.x + r * 0.7, f.y - r * 0.7, 10, 0, TAU);
      g.fill();
      g.strokeStyle = '#33231f';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(f.x + r * 0.7 - 5, f.y - r * 0.7);
      g.lineTo(f.x + r * 0.7 - 1, f.y - r * 0.7 + 4);
      g.lineTo(f.x + r * 0.7 + 5, f.y - r * 0.7 - 4);
      g.stroke();
    }
  }
  g.restore();
}
/** 화면 좌표(판 기준 px)에서 고를 과일을 찾는다. 작은 과일도 누르기 쉽게 22px까지 넉넉히 본다 */
function fruitAt(list, x, y, ok) {
  let best = null,
    d = 1e9;
  for (const f of list) {
    if (!ok(f)) continue;
    const q = Math.hypot(f.x - x, f.y - y) - (f.r ?? RADIUS[f.l]);
    if (q < 22 && q < d) (d = q), (best = f);
  }
  return best;
}
/** 조합으로 태어난 과일이 떠올랐다 사라진다 */
function drawMade(g, e) {
  const q = e.t / e.life,
    z = reducedMotion.matches ? 1 : easeBack(Math.min(1, e.t * 3)) * (1 + Math.max(0, q - 0.75) * 2);
  g.globalAlpha = Math.min(1, (1 - q) * 4);
  g.fillStyle = '#fff6c8';
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24 + e.t,
      r = e.r * z * (i % 2 ? 1.35 : 2);
    g.lineTo(e.x + Math.cos(a) * r, e.y - q * 40 + Math.sin(a) * r);
  }
  g.fill();
  drawFruit(g, e.made, e.x, e.y - q * 40, e.r * z, Math.sin(e.t * 5) * 0.12, { m: 1 });
  g.globalAlpha = 1;
}

/* ---------- 스킬 아이콘(10~14)과 새 아이템 이름표 ---------- */
for (const k in SKILLS) ITEMS[k] = [SKILLS[k].name, SKILLS[k].desc];
function drawAnyItem(c, t) {
  if (t < 10) return drawItemIcon(c, t);
  const s = (c.width = c.height = 120),
    g = c.getContext('2d'),
    line = (w, col, ...p) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke();
    };
  g.scale(s / 100, s / 100);
  g.lineCap = g.lineJoin = 'round';
  const arrow = (x, y, a, z = 1, col = '#fff') => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(z, z);
    line(15, '#33231f', -20, 0, 18, 0);
    line(15, '#33231f', 6, -13, 20, 0, 6, 13);
    line(8, col, -20, 0, 18, 0);
    line(8, col, 6, -13, 20, 0, 6, 13);
    g.restore();
  };
  if (t === 10) {
    // 상자에 담긴 체리와 화살표
    drawFruit(g, 1, 46, 34, 24, 0, { m: 1 });
    g.fillStyle = '#e0a45c';
    g.strokeStyle = '#7a4b1f';
    g.lineWidth = 5;
    g.beginPath();
    g.roundRect(12, 48, 68, 42, 8);
    g.fill();
    g.stroke();
    line(7, '#fff3d6', 46, 51, 46, 87);
    arrow(80, 28, -0.6, 0.75, '#ffd84a');
  } else if (t === 11) {
    line(9, '#7a4b1f', 14, 90, 60, 10);
    line(4, '#fff', 60, 10, 78, 44);
    drawFruit(g, 2, 74, 66, 25, 0.2, { m: 2 });
  } else if (t === 12) {
    drawFruit(g, 4, 28, 62, 25, 0, { m: 1 });
    drawFruit(g, 0, 74, 62, 23, 0, { m: 1 });
    arrow(50, 16, 0, 0.8, '#ffd84a');
    arrow(50, 92, Math.PI, 0.6, '#ff9fb0');
  } else if (t === 13) {
    drawFruit(g, 3, 28, 60, 26, -0.2, { m: 1 });
    drawFruit(g, 3, 73, 60, 26, 0.2, { m: 1 });
    line(9, '#33231f', 54, 8, 44, 34, 56, 40, 46, 62);
    line(4, '#ffd84a', 54, 8, 44, 34, 56, 40, 46, 62);
  } else {
    drawFruit(g, 5, 28, 28, 25, 0, { m: 1 });
    drawFruit(g, 1, 74, 74, 23, 0, { m: 1 });
    arrow(72, 30, 1.2, 0.7, '#ffd84a');
    arrow(28, 74, 1.2 + Math.PI, 0.7, '#ffd84a');
  }
}

/* ---------- 필살기마다 다른 판 위 연출 ---------- */
/** e: {spx 과일 친구, t, life}. 1초 안에 사라지고, 과일과 조준을 가리지 않게 옅게 그린다 */
function drawSpx(g, b, e) {
  if (reducedMotion.matches || !OPT.fx) return;
  const q = Math.min(1, e.t / e.life),
    out = 1 - q,
    W = b.W,
    H = b.H,
    cx = W / 2,
    C = CHARS[e.spx].c,
    lite = perf.low,
    up = 1 - (1 - q) ** 3, // 빠르게 나왔다 느려진다
    rnd = (i) => (((i * 7919 + 13) % 97) + 0.5) / 97;
  if (e.gold && !lite) {
    // 숙련도 30의 황금 필살기: 금빛 햇살과 반짝이가 함께 퍼진다
    g.save();
    g.globalAlpha = out * 0.8;
    g.translate(cx, H * 0.45);
    g.rotate(q * 0.8);
    const r = W * 0.7 * up;
    g.drawImage(fxPic('rays', '255,206,74'), -r, -r, r * 2, r * 2);
    g.restore();
    const k = brushes(g);
    g.globalAlpha = out;
    for (let i = 0; i < 12; i++) k.spark(W * rnd(i), H * (rnd(i + 30) * 0.8 + 0.1) - up * 30, 5 + 7 * rnd(i + 60) * Math.sin(q * Math.PI), '#ffe27a');
    g.globalAlpha = 1;
  }
  g.save();
  g.lineCap = g.lineJoin = 'round';
  if (e.spx === 0) {
    // 수박 쿵: 바닥에서 충격파가 번지고 수박 줄무늬가 갈라진다
    for (let i = 0; i < 3; i++) {
      const r = Math.max(0, up * W * 0.75 - i * 34);
      g.globalAlpha = out * 0.75;
      g.strokeStyle = i % 2 ? '#bdf0a8' : '#2fa65a';
      g.lineWidth = 12 * out + 2;
      g.beginPath();
      g.ellipse(cx, H - 8, r, r * 0.42, 0, Math.PI, TAU);
      g.stroke();
    }
    g.globalAlpha = out;
    g.fillStyle = '#7bc86a';
    for (let i = 0; i < (lite ? 6 : 14); i++) {
      const x = W * rnd(i);
      g.beginPath();
      g.arc(x, H - 12 - Math.sin(q * Math.PI) * (60 + 130 * rnd(i + 20)), 3 + 5 * rnd(i + 40), 0, TAU);
      g.fill();
    }
  } else if (e.spx === 1) {
    // 귤 폭죽: 세 번 터지는 불꽃
    for (let k = 0; k < 3; k++) {
      const p = Math.max(0, Math.min(1, q * 1.7 - k * 0.3));
      if (!p || p >= 1) continue;
      const x = W * [0.25, 0.72, 0.5][k],
        y = H * [0.3, 0.24, 0.45][k],
        n = lite ? 8 : 14;
      g.globalAlpha = 1 - p * p;
      g.strokeStyle = ['#ffb020', '#ff6b3d', '#ffe27a'][k];
      g.lineWidth = 5 * (1 - p) + 1;
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n + k,
          r = 84 * (1 - (1 - p) ** 2);
        g.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55 + p * 12);
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r + p * 18);
      }
      g.stroke();
    }
  } else if (e.spx === 2) {
    // 자두 방패: 육각 방패가 펼쳐진다
    g.translate(cx, H * 0.44);
    g.scale(0.5 + up * 0.55, 0.5 + up * 0.55);
    g.globalAlpha = out * 0.85;
    g.strokeStyle = '#c79bff';
    g.fillStyle = '#9b5de533';
    g.lineWidth = 7;
    for (const r of [W * 0.4, W * 0.26]) {
      g.beginPath();
      for (let i = 0; i < 6; i++) g.lineTo(Math.cos((i * TAU) / 6 + TAU / 12) * r, Math.sin((i * TAU) / 6 + TAU / 12) * r * 1.1);
      g.closePath();
      g.fill();
      g.stroke();
    }
  } else if (e.spx === 3) {
    // 복숭아 행운: 꽃잎이 흩날린다
    for (let i = 0; i < (lite ? 8 : 20); i++) {
      const x = W * rnd(i) + Math.sin(q * 6 + i) * 18,
        y = H * (rnd(i + 30) * 0.9 - 0.25 + q * 0.5);
      g.save();
      g.globalAlpha = Math.min(1, out * 1.6) * 0.9;
      g.translate(x, y);
      g.rotate(i + q * 5);
      g.fillStyle = i % 3 ? '#ffb3c4' : '#fff0b8';
      g.beginPath();
      g.ellipse(0, 0, 9, 5, 0, 0, TAU);
      g.fill();
      g.restore();
    }
  } else if (e.spx === 4) {
    // 뻥튀기 마법: 마법진이 돌며 별이 튄다
    g.translate(cx, H * 0.4);
    g.rotate(q * 2.4);
    g.globalAlpha = out * 0.9;
    g.strokeStyle = '#ff8f7a';
    g.lineWidth = 4;
    const r = W * 0.36 * up;
    for (const z of [1, 0.84]) {
      g.beginPath();
      g.arc(0, 0, r * z, 0, TAU);
      g.stroke();
    }
    g.strokeStyle = '#ffe27a';
    for (const o of [0, Math.PI / 3]) {
      g.beginPath();
      for (let i = 0; i < 3; i++) g.lineTo(Math.cos((i * TAU) / 3 + o) * r * 0.84, Math.sin((i * TAU) / 3 + o) * r * 0.84);
      g.closePath();
      g.stroke();
    }
  } else if (e.spx === 5) {
    // 멜론 철벽: 그물 덩굴이 아래에서 자라 올라온다
    g.globalAlpha = Math.min(1, out * 1.8) * 0.75;
    g.strokeStyle = '#4fae62';
    g.lineWidth = 6;
    g.beginPath();
    for (let i = 0; i <= 5; i++) {
      const x = (W * i) / 5,
        h = (H - b.line) * up;
      g.moveTo(x, H);
      g.bezierCurveTo(x + 30, H - h * 0.35, x - 30, H - h * 0.7, x + (i % 2 ? 12 : -12), H - h);
    }
    g.stroke();
    g.strokeStyle = '#d3f0b8';
    g.lineWidth = 3;
    g.beginPath();
    for (let y = 1; y <= 4; y++) if (up > y / 5) g.moveTo(0, H - ((H - b.line) * y) / 5), g.quadraticCurveTo(cx, H - ((H - b.line) * y) / 5 - 16, W, H - ((H - b.line) * y) / 5);
    g.stroke();
  } else if (e.spx === 6) {
    // 블루베리 연막: 표창이 가로지르고 연기가 인다
    g.fillStyle = '#6a76c8';
    for (let i = 0; i < (lite ? 5 : 10); i++) {
      g.globalAlpha = out * 0.26;
      g.beginPath();
      g.arc(W * rnd(i), H * (0.25 + 0.5 * rnd(i + 9)), 24 + 56 * up * (0.5 + rnd(i + 3)), 0, TAU);
      g.fill();
    }
    for (let k = 0; k < 3; k++) {
      const p = q * 1.5 - k * 0.16;
      if (p < 0 || p > 1) continue;
      g.save();
      g.globalAlpha = 0.95;
      g.translate(-30 + (W + 60) * p, H * (0.22 + k * 0.17) + Math.sin(p * 3) * 14);
      g.rotate(p * 16);
      g.fillStyle = '#dfe4ff';
      g.strokeStyle = '#2b2f6b';
      g.lineWidth = 2.5;
      g.beginPath();
      for (let i = 0; i < 8; i++) g.lineTo(Math.cos((i * TAU) / 8) * (i % 2 ? 6 : 18), Math.sin((i * TAU) / 8) * (i % 2 ? 6 : 18));
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }
  } else {
    // 체리 짝꿍: 하트 둘이 가운데에서 만난다
    const gap = W * 0.42 * (1 - Math.min(1, up * 1.15)),
      hop = Math.sin(Math.min(1, q * 1.4) * Math.PI) * 30;
    g.globalAlpha = Math.min(1, out * 2);
    for (const s of [-1, 1]) {
      g.save();
      g.translate(cx + s * (gap + 17), H * 0.36 - hop);
      g.rotate(s * 0.22);
      g.scale(1.5, 1.5);
      g.fillStyle = s < 0 ? '#ff4d6d' : '#ff86a8';
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 14);
      g.bezierCurveTo(-26, -4, -14, -24, 0, -10);
      g.bezierCurveTo(14, -24, 26, -4, 0, 14);
      g.stroke();
      g.fill();
      g.restore();
    }
  }
  // 가장자리를 친구 색으로 한 번 밝힌다
  g.globalAlpha = 1;
  g.restore();
  g.globalAlpha = out * 0.6;
  g.strokeStyle = C;
  g.lineWidth = 14 * out;
  g.strokeRect(0, 0, W, H);
  g.globalAlpha = 1;
}
