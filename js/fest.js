/**
 * 이번 주 축제: 첫 화면의 축제 단추, 축제 화면(도장첩과 별 선물), 판 위의 별 막대, 결과의 별, 그리고 모든 놀이의 '다음 목표'.
 * 규칙과 별 점수는 fest-rules.js에 있다. 최고 점수는 suika-best의 'fest-이름'에 남고, 별은 늘 거기서 계산한다
 */
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.800l3.100 6.500 7.100.9-5.200 4.900 1.300 7.100L12 17.800l-6.300 3.400 1.300-7.100L1.800 9.200l7.100-.9z"/></svg>';
/** 축제 선물. need는 모은 별 수. 선물은 업적(extra.js의 ACH)으로 열린다 */
const FEST_GIFTS = [
  { need: 3, name: '축제 머리띠', skin: 10 },
  { need: 8, name: '불꽃 축제 배경', theme: 'festa' },
  { need: 16, name: '솜사탕 모자', skin: 11 },
  { need: 24, name: '칭호 ‘축제의 왕’', l: 10 },
];
const festBest = (id) => getBest('fest-' + id);
/* ---------- 친구와 견주는 축제 점수 ---------- */
// 서버 없이, 방에서 만나거나 도전장을 받을 때 서로의 최고 점수를 주고받아 이 기기에만 적어 둔다: fp-festpals { 닉네임: [적은 때, [여덟 축제 점수]] }
/** 방에 들어갈 때 보내는 내 점수표. 아직 없으면 보내지 않는다 */
const festCard = () => {
  const v = FESTS.map((f) => festBest(f.id));
  return v.some(Boolean) ? v : undefined;
};
const festPals = () => {
  const v = store.get('fp-festpals', {});
  return v && typeof v === 'object' ? Object.entries(v).filter(([, e]) => Array.isArray(e?.[1])) : [];
};
/** 친구의 점수표를 적어 둔다. 바뀐 것이 없으면 쓰지 않는다 */
function festMeet(nick, list) {
  if (!nick || nick === myNick() || !Array.isArray(list)) return;
  const all = new Map(festPals()),
    old = all.get(nick)?.[1] || [],
    now = FESTS.map((_, i) => Math.max(old[i] | 0, Math.min(99999, list[i] | 0)));
  if (now.every((v, i) => v === (old[i] | 0))) return;
  all.set(nick, [Date.now(), now]);
  store.set('fp-festpals', Object.fromEntries([...all].sort((a, b) => b[1][0] - a[1][0]).slice(0, 20)));
}
/** 이 축제에 점수가 있는 친구 [닉네임, 점수], 높은 순 */
const festRank = (F) =>
  festPals()
    .map(([n, v]) => [n, v[1][FESTS.indexOf(F)] | 0])
    .filter((r) => r[1] > 0)
    .sort((a, b) => b[1] - a[1]);
const startFest = () => startGame('solo', { names: ['나', '다음 별'], sub: 'fest', fest: festNow().id, limit: FEST_TIME });

/* ---------- 그림 ---------- */
/** 축제 그림: 그 주의 규칙이 한눈에 보이는 작은 무대. small이면 첫 화면 단추용(글자 없이 꽉 차게) */
function drawFestArt(cv, F, small) {
  const q = Math.min(3, devicePixelRatio || 1),
    W = cv.clientWidth || (small ? 64 : 350),
    H = cv.clientHeight || (small ? 64 : 180),
    g = ((cv.width = Math.round(W * q)), (cv.height = Math.round(H * q)), cv.getContext('2d')),
    k = small ? W / 110 : H / 180, // 그림의 크기
    cx = small ? W / 2 : W * 0.74,
    cy = small ? H * 0.56 : H * 0.6,
    dot = (x, y, r, c, ry = r) => ((g.fillStyle = c), g.beginPath(), g.ellipse(x, y, r, ry, 0, 0, TAU), g.fill()),
    fruit = (l, x, y, r, m = 1, a = 0) => drawFruit(g, l, cx + x * k, cy + y * k, r * k, a, { m });
  g.scale(q, q);
  g.lineCap = g.lineJoin = 'round';
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, F.d);
  sky.addColorStop(1, F.c);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // 무대 조명
  g.fillStyle = '#ffffff1c';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI + (i * Math.PI) / 8.5;
    g.beginPath();
    g.moveTo(cx, cy + 50 * k);
    g.lineTo(cx + Math.cos(a) * W, cy + 50 * k + Math.sin(a) * W);
    g.lineTo(cx + Math.cos(a + 0.17) * W, cy + 50 * k + Math.sin(a + 0.17) * W);
    g.fill();
  }
  dot(cx, cy + 54 * k, 74 * k, '#00000026', 15 * k);
  dot(cx, cy + 49 * k, 70 * k, '#ffffff38', 13 * k);
  const S = {
    moon() {
      dot(cx - 34 * k, cy - 34 * k, 20 * k, '#ffe9a8');
      dot(cx - 27 * k, cy - 38 * k, 17 * k, F.d);
      for (const [x, y] of [[-58, 4], [46, -48], [58, -8], [8, -58], [-20, 26]]) dot(cx + x * k, cy + y * k, 2.2 * k, '#fff6cf');
      fruit(0, 6, 8, 30, 1, -0.2);
      g.strokeStyle = '#ffffffb0';
      g.lineWidth = 3 * k;
      g.beginPath();
      g.arc(cx + 6 * k, cy + 8 * k, 39 * k, 0, TAU);
      g.stroke();
      g.beginPath();
      g.arc(cx + 6 * k, cy + 8 * k, 33 * k, -2.6, -1.8);
      g.stroke();
      fruit(1, 48, 22, 12, 0, 0.3);
    },
    twin() {
      fruit(1, -27, 12, 30, 1, -0.1);
      fruit(1, 29, 12, 30, 7, 0.1);
    },
    giant() {
      fruit(5, 8, -4, 50, 1);
      fruit(0, -52, 34, 13, 8);
    },
    bounce() {
      g.strokeStyle = '#ffffffa0';
      g.lineWidth = 3.5 * k;
      g.setLineDash([1, 9 * k]);
      g.beginPath();
      g.moveTo(cx - 66 * k, cy + 36 * k);
      g.quadraticCurveTo(cx - 40 * k, cy - 50 * k, cx - 14 * k, cy + 38 * k);
      g.quadraticCurveTo(cx + 8 * k, cy - 20 * k, cx + 26 * k, cy - 10 * k);
      g.stroke();
      g.setLineDash([]);
      fruit(4, 28, -12, 32, 1, 0.25);
    },
    seed() {
      for (const [x, y, r] of [[-50, -30, 9], [-20, -50, 8], [18, -36, 10], [50, -46, 8], [58, -6, 9], [-60, 12, 8]]) {
        g.strokeStyle = '#ffffff70';
        g.lineWidth = 2.5 * k;
        g.beginPath();
        g.moveTo(cx + x * k, cy + (y - 22) * k);
        g.lineTo(cx + x * k, cy + (y - 12) * k);
        g.stroke();
        fruit(SEED, x, y, r, 0);
      }
      fruit(10, 0, 20, 34, 8);
    },
    boat() {
      g.save();
      g.translate(cx, cy + 30 * k);
      g.rotate(-0.12);
      g.translate(-cx, -cy - 30 * k);
      fruit(3, 0, 2, 28, 1);
      g.fillStyle = '#b9784a';
      g.beginPath();
      g.moveTo(cx - 52 * k, cy + 18 * k);
      g.lineTo(cx + 52 * k, cy + 18 * k);
      g.quadraticCurveTo(cx + 42 * k, cy + 48 * k, cx + 24 * k, cy + 48 * k);
      g.lineTo(cx - 24 * k, cy + 48 * k);
      g.quadraticCurveTo(cx - 42 * k, cy + 48 * k, cx - 52 * k, cy + 18 * k);
      g.fill();
      g.fillStyle = '#e0a875';
      g.fillRect(cx - 52 * k, cy + 18 * k, 104 * k, 7 * k);
      g.restore();
      for (const [y, c] of [[46, '#8fd6ff'], [54, '#d9f3ff']]) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, H);
        for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, cy + (y + Math.sin(x / k / 9 + y) * 3.5) * k);
        g.lineTo(W, H);
        g.fill();
      }
    },
    combo() {
      fruit(2, 0, 16, 32, 7);
      [['2', -46, -14, 13], ['3', -18, -44, 16], ['4', 24, -48, 19], ['5', 56, -18, 22]].forEach(([t, x, y, r]) => {
        dot(cx + x * k, cy + y * k, r * k, '#fff4c8');
        g.fillStyle = F.d;
        g.font = `400 ${r * 1.35 * k}px Jua, Pretendard, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(t, cx + x * k, cy + (y + 1.5) * k);
      });
    },
    fever() {
      for (const [r, c] of [[60, '#ff8a3c'], [48, '#ffc13d'], [38, '#fff0a0']]) {
        g.fillStyle = c;
        g.beginPath();
        for (let i = 0; i <= 24; i++) {
          const a = (i * TAU) / 24,
            R = r * (i % 2 ? 0.8 : 1.08) * (Math.sin(a) < 0 ? 1.15 : 0.92);
          g.lineTo(cx + Math.cos(a) * R * k, cy + (6 + Math.sin(a) * R) * k);
        }
        g.fill();
      }
      fruit(6, 0, 8, 31, 1);
    },
  }[F.id];
  S?.();
  // 만국기
  const flags = ['#ff6b81', '#ffd34d', '#59c98a', '#6bb8ff', '#ffffff'];
  for (const [y0, dip, n] of small ? [[3, 9, 5]] : [[8, 26, 11], [4, 12, 8]]) {
    const at = (t) => [W * t, y0 + Math.sin(t * Math.PI) * dip];
    g.strokeStyle = '#ffffffb8';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i <= 20; i++) g.lineTo(...at(i / 20));
    g.stroke();
    for (let i = 0; i < n; i++) {
      const [x, y] = at((i + 0.5) / n),
        s = small ? 5 : 9;
      g.fillStyle = flags[(i + n) % flags.length];
      g.beginPath();
      g.moveTo(x - s, y - 1);
      g.lineTo(x + s, y - 1);
      g.lineTo(x, y + s * 1.5);
      g.fill();
    }
  }
}
/** 도장: 별이 없으면 빈 자리, 있으면 그 축제 색의 동그란 도장 */
function drawStamp(cv, F, n) {
  const q = Math.min(3, devicePixelRatio || 1),
    s = cv.clientWidth || 64,
    g = ((cv.width = cv.height = Math.round(s * q)), cv.getContext('2d')),
    r = s / 2;
  g.scale(q, q);
  g.translate(r, r);
  if (!n) {
    g.setLineDash([5, 5]);
    g.strokeStyle = COLORS.sub;
    g.globalAlpha = 0.5;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, r - 4, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 0.28;
    return drawFruit(g, F.f, 0, 0, r * 0.52, 0, { m: 0 });
  }
  g.rotate(-0.12);
  g.fillStyle = n === 3 ? '#f2b21b' : F.c;
  g.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i * TAU) / 72,
      R = r - 3 + Math.cos(a * 18) * 1.8;
    g.lineTo(Math.cos(a) * R, Math.sin(a) * R);
  }
  g.fill();
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.arc(0, 0, r * 0.74, 0, TAU);
  g.fill();
  g.strokeStyle = n === 3 ? '#f2b21b' : F.c;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(0, 0, r * 0.66, 0, TAU);
  g.stroke();
  drawFruit(g, F.f, 0, 0, r * 0.47, 0.05, { m: n === 3 ? 7 : 1 });
}

/* ---------- 특별한 날 ---------- */
/** 기념일 도장: 과일 친구와 그날의 장식. 아직 못 받은 날은 빈 자리 */
function drawDayStamp(cv, D, on) {
  const q = Math.min(3, devicePixelRatio || 1),
    s = cv.clientWidth || 64,
    g = ((cv.width = cv.height = Math.round(s * q)), cv.getContext('2d')),
    dot = (x, y, r, c, ry = r) => ((g.fillStyle = c), g.beginPath(), g.ellipse(x, y, r, ry, 0, 0, TAU), g.fill()),
    poly = (c, ...p) => {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.fill();
    },
    face = (y = 6, r = 22, m = 1) => drawFruit(g, D.f, 0, y, r, 0, { m });
  g.scale((s * q) / 100, (s * q) / 100);
  g.translate(50, 50);
  g.lineCap = g.lineJoin = 'round';
  if (!on) {
    g.setLineDash([7, 7]);
    g.strokeStyle = COLORS.sub;
    g.globalAlpha = 0.5;
    g.lineWidth = 3;
    g.strokeRect(-40, -40, 80, 80);
    g.globalAlpha = 0.28;
    return drawFruit(g, D.f, 0, 2, 24, 0, { m: 0 });
  }
  // 우표 모양
  g.fillStyle = '#ffffff';
  g.fillRect(-45, -45, 90, 90);
  for (let i = -4; i <= 4; i++) for (const [x, y] of [[i * 11, -45], [i * 11, 45], [-45, i * 11], [45, i * 11]]) (g.globalCompositeOperation = 'destination-out'), dot(x, y, 3.2, '#000');
  g.globalCompositeOperation = 'source-over';
  g.beginPath();
  g.rect(-38, -38, 76, 76);
  g.save();
  g.clip();
  const sky = g.createLinearGradient(0, -38, 0, 38);
  sky.addColorStop(0, D.c);
  sky.addColorStop(1, '#ffe9c8');
  g.fillStyle = sky;
  g.fillRect(-38, -38, 76, 76);
  ({
    new() {
      g.strokeStyle = '#ffe08a';
      g.lineWidth = 4;
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i * Math.PI) / 8;
        g.beginPath();
        g.moveTo(Math.cos(a) * 32, 16 + Math.sin(a) * 32);
        g.lineTo(Math.cos(a) * 44, 16 + Math.sin(a) * 44);
        g.stroke();
      }
      face(12, 25);
      poly('#3a6fc0', -40, 24, -20, 30, 0, 24, 20, 30, 40, 24, 40, 40, -40, 40);
    },
    seol() {
      face(8);
      // 복주머니
      dot(24, 22, 13, '#e0334f', 12);
      poly('#e0334f', 15, 13, 33, 13, 29, 4, 19, 4);
      g.strokeStyle = '#ffd34d';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(15, 12);
      g.lineTo(33, 12);
      g.stroke();
      dot(24, 23, 4.5, '#ffd34d');
    },
    love() {
      for (const [x, y, k] of [[-24, -20, 1], [26, -14, 1.3], [4, -28, 0.8]]) {
        g.fillStyle = '#ff5a86';
        g.beginPath();
        g.moveTo(x, y + 9 * k);
        g.bezierCurveTo(x - 15 * k, y - 2 * k, x - 7 * k, y - 12 * k, x, y - 4 * k);
        g.bezierCurveTo(x + 7 * k, y - 12 * k, x + 15 * k, y - 2 * k, x, y + 9 * k);
        g.fill();
      }
      face(10, 23);
    },
    kid() {
      for (const [x, y, c] of [[-24, -18, '#ff6b81'], [22, -24, '#ffd34d'], [0, -28, '#59c98a']]) {
        g.strokeStyle = '#ffffffb0';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y + 10);
        g.lineTo(x * 0.3, 18);
        g.stroke();
        dot(x, y, 10, c, 12);
      }
      face(18, 20);
    },
    melon() {
      poly('#ffffff40', -40, 40, -10, -40, 10, -40, 40, 40);
      face(6, 29, 7);
    },
    moon() {
      dot(0, -2, 30, '#fff3b8');
      dot(-9, -12, 5, '#f4dd8c');
      dot(12, 2, 4, '#f4dd8c');
      face(16, 20);
    },
    boo() {
      dot(20, -22, 9, '#ffe9a8');
      for (const [x, y] of [[-20, -20], [-4, -28]]) poly('#2b1a3d', x - 11, y - 4, x - 5, y, x, y - 4, x + 5, y, x + 11, y - 4, x + 5, y + 5, x, y + 3, x - 5, y + 5);
      face(10, 24, 2);
    },
    xmas() {
      for (const [x, y] of [[-28, -26], [-10, -32], [18, -28], [32, -10], [-32, 0], [30, 14]]) dot(x, y, 2.6, '#ffffff');
      face(12, 24);
      poly('#e02d3f', -20, -6, 4, -32, 22, -8);
      dot(5, -32, 5, '#ffffff');
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.roundRect(-24, -11, 48, 9, 4.5);
      g.fill();
    },
  })[D.id]();
  g.restore();
}
/** 특별한 날 첫 화면에서 선물을 한 번 건넨다. 초대나 도전장으로 들어온 때에는 다음 번에 */
function offerDay() {
  const D = specialDay();
  if (!D || getBest(dayMark(D)) || view !== 'home' || document.querySelector('.notice,.gift,.found') || !$('tut').hidden) return;
  saveBest(dayMark(D), 1);
  const e = document.createElement('div');
  e.className = 'gift day';
  e.setAttribute('role', 'dialog');
  e.setAttribute('aria-modal', 'true');
  e.innerHTML = `<div class="card" style="border-color:${D.c}"><small>${D.gap ? D.name + ' 선물' : '오늘은 ' + D.name}</small><div class="box"><i class="lid"></i><i class="body"></i><canvas></canvas></div><b>${D.hi}</b><p>기념일 도장과 EXP +${DAY_GIFT}</p><button class="go">고마워요</button></div>`;
  document.body.append(e);
  drawDayStamp(e.querySelector('canvas'), D, true);
  sfx('special', { vol: 0.5 });
  setTimeout(() => e.isConnected && (sfx('record', { vary: false }), OPT.fx && confetti()), reducedMotion.matches ? 0 : 620);
  e.querySelector('button').onclick = () => (e.remove(), drawChip());
  e.querySelector('button').focus({ preventScroll: true });
}

/* ---------- 첫 화면의 단추와 축제 화면 ---------- */
function leftText(ms = festLeft()) {
  const h = Math.max(0, Math.floor(ms / 3600e3)),
    d = Math.floor(h / 24);
  return d ? `${d}일 ${h % 24}시간` : h ? `${h}시간` : '곧';
}
function drawFestBtn() {
  const b = $('festBtn'),
    F = festNow(),
    n = festStars(F, festBest(F.id)),
    d = Math.max(0, Math.ceil(festLeft() / 864e5)),
    k = [F.id, n, d, store.get('fp-fest', -1) === weekNo()].join();
  if (b.dataset.k === k) return;
  b.dataset.k = k;
  b.style.setProperty('--c', F.d);
  drawFestArt(b.querySelector('canvas'), F, true);
  b.querySelector('small').textContent = 'D-' + d;
  b.querySelector('b').innerHTML = [0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">${STAR}</i>`).join('');
  b.querySelector('u').hidden = store.get('fp-fest', -1) === weekNo(); // 이번 주에 아직 안 했다는 점
  b.querySelector('.sr').textContent = ` 이번 주 ${F.name}, 별 ${n}개, ${d}일 남음`;
}
function openFest() {
  showScreen('fest');
  const F = festNow(),
    best = festBest(F.id),
    n = festStars(F, best),
    sum = festTotal(),
    next = festNow(weekNo() + 1);
  $('fsLeft').textContent = leftText() + ' 남았어요';
  drawFestArt($('fsArt'), F);
  $('fsName').textContent = F.name;
  $('fsRule').textContent = F.rule;
  $('fsGoal').innerHTML = F.star.map((s, i) => `<div class="${i < n ? 'on' : ''}">${STAR}<b class="num">${s.toLocaleString()}점</b></div>`).join('');
  $('fsBest').textContent = best ? `내 최고 ${best.toLocaleString()}점${n < 3 ? ` · 다음 별까지 ${(F.star[n] - best).toLocaleString()}점` : ' · 별을 모두 모았어요!'}` : '3분 동안 점수를 내면 별을 받아요';
  const pals = festRank(F),
    rows = [...pals, ...(best ? [[myNick(), best, 1]] : [])].sort((a, b) => b[1] - a[1] || (b[2] | 0) - (a[2] | 0));
  $('fsPals').innerHTML = pals.length ? rows.map(() => '<li><i></i><b></b><span class="num"></span></li>').join('') : '<li class="none"></li>';
  if (!pals.length) $('fsPals').firstChild.textContent = '친구와 방에서 만나거나 도전장을 받으면 서로의 점수를 여기서 견줘요.';
  else
    [...$('fsPals').children].forEach((e, i) => {
      const [n, v, mine] = rows[i];
      e.className = mine ? 'me' : '';
      e.children[0].textContent = rows.findIndex((r) => r[1] === v) + 1;
      e.children[1].textContent = mine ? `${n} (나)` : n;
      e.children[2].textContent = v.toLocaleString() + '점';
    });
  $('fsSum').textContent = `별 ${sum} / ${FESTS.length * 3}`;
  $('fsBook').innerHTML = FESTS.map((f) => {
    const k = festStars(f, festBest(f.id));
    return `<div class="${f === F ? 'now' : ''}${k ? '' : ' no'}"><canvas></canvas><b>${f.name}</b><small role="img" aria-label="별 ${k}개">${[0, 1, 2].map((i) => `<i class="${i < k ? 'on' : ''}">${STAR}</i>`).join('')}</small></div>`;
  }).join('');
  [...$('fsBook').children].forEach((e, i) => drawStamp(e.firstChild, FESTS[i], festStars(FESTS[i], festBest(FESTS[i].id))));
  const got = dayGifts();
  $('fsDays').innerHTML = SPECIAL_DAYS.map((D) => {
    const n = got.filter((k) => k.startsWith(`d-${D.id}-`)).length;
    return `<div class="${n ? '' : 'no'}"><canvas></canvas><b>${D.name}</b>${n > 1 ? `<small>${n}번</small>` : ''}</div>`;
  }).join('');
  [...$('fsDays').children].forEach((e, i) => drawDayStamp(e.firstChild, SPECIAL_DAYS[i], !e.className));
  const last = FEST_GIFTS.at(-1).need;
  $('fsBar').style.width = Math.min(100, (sum / last) * 100) + '%';
  $('fsGifts').innerHTML = FEST_GIFTS.map((x) => `<div class="${sum >= x.need ? 'on' : ''}"><canvas></canvas><span><b>${x.name}</b><small>${sum >= x.need ? '받았어요' : `별 ${x.need}개`}</small></span></div>`).join('');
  [...$('fsGifts').children].forEach((e, i) => {
    const x = FEST_GIFTS[i];
    if (x.skin) drawSkinPic(e.firstChild, x.skin);
    else if (x.theme) drawThemePic(e.firstChild, x.theme);
    else drawIcon(e.firstChild, x.l, { m: 7 });
  });
  $('fsNext').textContent = `다음 주 · ${next.name}: ${next.rule}`;
}
$('festBtn').onclick = openFest;
$('fsBack').onclick = () => showScreen('home');
$('fsGo').onclick = () => withTutorial(startFest);

/* ---------- 판 위의 별 막대 ---------- */
function drawFestBar() {
  const g = game,
    F = festOf(g.o.fest),
    el = $('festBar'),
    score = g.me.score,
    n = festStars(F, score);
  if (el.hidden) {
    el.hidden = false;
    el.style.setProperty('--c', F.c);
    g.pals = festRank(F).filter((r) => r[1] > score);
    el.innerHTML = '<u><s></s></u>' + F.star.map((s) => `<i style="left:${(s / F.star[2]) * 100}%">${STAR}</i>`).join('');
    g.starN = 0;
    store.set('fp-fest', weekNo());
  }
  el.querySelector('s').style.width = Math.min(100, (score / F.star[2]) * 100) + '%';
  // 다음 목표: 다음 별과 나보다 높은 친구 가운데 더 가까운 것
  while (g.pals.length && score > g.pals.at(-1)[1]) {
    const [n] = g.pals.pop();
    g.me.label(g.me.W / 2, g.me.line + 110, `${n} 앞질렀어요!`);
    sfx('special', { vol: 0.5 });
    react(0, 7, 1200);
  }
  const pal = g.pals.at(-1),
    star = n < 3 ? F.star[n] : Math.max(festBest(F.id), score),
    chase = pal && (n >= 3 || pal[1] < star);
  setText('gn1', chase ? pal[0] : n < 3 ? '다음 별' : '내 최고');
  countUp('s1', chase ? pal[1] : star);
  if (g.me.fest === 'boat') $('c1').style.rotate = reducedMotion.matches ? '' : ((g.me.sway || 0) * 1.6).toFixed(2) + 'deg';
  if (n <= g.starN) return;
  for (let i = g.starN; i < n; i++) el.querySelectorAll('i')[i].className = 'on';
  g.starN = n;
  g.me.label(g.me.W / 2, g.me.line + 70, `별 ${'하둘셋'[n - 1] + (n === 1 ? '나' : '')}!`);
  g.me.flash = 0.25;
  sfx('record', { vary: false, vol: 0.7 });
  buzz([20, 40, 30]);
  react(0, 7, 1500);
  if (n === 3 && OPT.fx) confetti();
}
/** 결과 화면의 별과 글. 예전 별보다 늘었는지도 알려 준다 */
function endFest(score, old) {
  const F = festOf(game.o.fest),
    n = festStars(F, score),
    was = festStars(F, old);
  $('eT').textContent = ['조금만 더!', '별 하나!', '별 둘!', '별 셋! 완벽해요'][n];
  $('eS').textContent = `${F.name} · ${n < 3 ? `다음 별까지 ${(F.star[n] - score).toLocaleString()}점` : '별을 모두 모았어요'}${n > was ? ' · 도장첩에 찍었어요' : ''}`;
  $('eStars').hidden = false;
  $('eStars').innerHTML = [0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}" style="--i:${i}">${STAR}</i>`).join('');
  $('eC').hidden = true;
  const pals = festRank(F),
    up = pals.filter((r) => r[1] > score);
  if (pals.length) {
    $('eRec').hidden = false;
    $('eRec').textContent = `친구들 사이에서 ${up.length + 1}등${up.length ? ` · ${up.at(-1)[0]}까지 ${(up.at(-1)[1] - score + 1).toLocaleString()}점` : `, ${pals[0][0]}보다 ${(score - pals[0][1]).toLocaleString()}점 높아요`}`;
  }
  for (let i = 0; i < n; i++) setTimeout(() => sfx('bell', { rate: 2 ** ([0, 4, 7][i] / 12), vary: false }), 1250 + i * 320);
  return n;
}

/* ---------- 다음 목표 ---------- */
/** 숫자로 셀 수 있는 업적의 [지금, 목표] */
const ACH_COUNT = {
  m1000: (p) => [p.merges, 1000], m10000: (p) => [p.merges, 10000], suika10: (p) => [p.made[10], 10], w10: (p) => [p.wins, 10], seed300: (p) => [p.sent, 300],
  s1000: () => [getBest('solo'), 1000], s2000: () => [getBest('solo'), 2000], s3000: () => [getBest('solo'), 3000], t800: () => [getBest('time'), 800],
  day3: (p) => [p.days, 3], day7: (p) => [p.days, 7], fest3: () => [festTotal(), 3], fest8: () => [festTotal(), 8], fest16: () => [festTotal(), 16], fest24: () => [festTotal(), 24], league4: () => [leagueWins(), 4], league8: () => [leagueWins(), 8],
};
/** 가장 가까운 목표 하나 {t 글, now, to, l 그림}. 레벨, 업적, 오늘의 미션 가운데서 고른다 */
function nextGoal() {
  const L = levelNow(),
    list = [{ t: `레벨 ${L.l + 1}까지`, now: L.xp - L.from, to: L.to - L.from, u: ' EXP', l: 7, w: 0.9 }];
  for (const [id, name, , l, , gift] of ACH) {
    const c = !prog.ach[id] && ACH_COUNT[id]?.(prog);
    if (c) list.push({ t: gift ? `${name} · ${gift}` : name, now: c[0], to: c[1], u: '', l, w: 1 });
  }
  const pick = list.filter((g) => g.to > 0 && g.now < g.to).sort((a, b) => (b.now / b.to) * b.w - (a.now / a.to) * a.w)[0];
  return pick && pick.now / pick.to >= 0.35 ? pick : null;
}
function drawNextGoal() {
  const G = nextGoal(),
    el = $('eNext');
  // 이미 보여 줄 소식(새 업적, 레벨 업)이나 요령이 있으면 화면이 길어지지 않게 쉰다
  el.hidden = !G || !$('eAch').hidden || !$('tip').hidden;
  if (el.hidden) return;
  drawIcon(el.firstChild, G.l, { m: 0 });
  el.querySelector('b').textContent = G.t;
  el.querySelector('em').textContent = `${Math.floor(G.now).toLocaleString()} / ${Math.floor(G.to).toLocaleString()}${G.u}`;
  el.querySelector('s').style.width = Math.max(3, Math.min(100, (G.now / G.to) * 100)) + '%';
}
