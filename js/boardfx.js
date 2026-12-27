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

/* ---------- 카오스 환경 ---------- */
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
    const f = g.createLinearGradient(0, 0, 0, H);
    f.addColorStop(0, '#2b2466');
    f.addColorStop(1, '#6f52b8');
    g.fillStyle = f;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      g.globalAlpha = q * (calm ? 0.8 : 0.45 + 0.45 * Math.sin(t * 2 + i));
      g.fillStyle = i % 5 ? '#fff' : '#ffe08a';
      g.beginPath();
      g.arc((i * 73) % W, (i * 113) % H, i % 7 ? 1.4 : 2.6, 0, TAU);
      g.fill();
    }
    g.globalAlpha = q;
    g.fillStyle = '#ffb39f';
    g.beginPath();
    g.arc(W * 0.82, H * 0.3, 22, 0, TAU);
    g.fill();
    g.strokeStyle = '#ffe3b0';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(W * 0.82, H * 0.3, 36, 9, -0.35, 0, TAU);
    g.stroke();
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
