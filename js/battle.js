/**
 * 대전 꾸밈: 과일 친구(캐릭터)와 필살기, 3판 2선승, 라운드 이벤트, VS 화면, 필살기 컷인, 얼굴 표정
 */
/* ---------- 과일 친구 ---------- */
// f: 과일 번호, c: 대표 색, sp: 필살기 이름

const EVENTS = {
  rain: ['과일비', '12초마다 작은 과일이 쏟아져요'],
  tilt: ['기울어진 판', '8초마다 판이 반대쪽으로 기울어요'],
  small: ['꼬마 과일 축제', '작은 과일만 나와요'],
  slip: ['미끌미끌', '과일이 잘 미끄러져요'],
};
/** 2·3라운드 이벤트는 씨앗값으로 정해서 두 사람이 같은 이벤트를 받는다 */
const eventFor = (n, seed) => (n <= 1 ? null : Object.keys(EVENTS)[(seed >>> 4) % 4]);

/** 캐릭터 얼굴: 과일 그림 위에 왕관, 머리띠, 투구, 날개를 그린다 */
// 모자와 날개가 그림판 밖으로 잘리지 않게 조금 작게, 아래로 내려 그린다. [배율, 내리는 정도]
const charFit = (ch) => (ch === 4 || ch === 7 ? [0.87, 0.105] : [0.93, 0.045]);
let charTmp = null;
function drawChar(c, ch, mood = 0) {
  const C = CHARS[ch],
    [z, dy] = charFit(ch);
  charTmp ||= document.createElement('canvas');
  Object.defineProperty(charTmp, 'clientWidth', { value: c.clientWidth || 60, configurable: true });
  drawIcon(charTmp, C.f, { m: mood });
  c.width = c.height = charTmp.width;
  const g = c.getContext('2d'),
    w = c.width,
    r = w / 2.65,
    x = w / 2,
    top = w / 2 - r;
  g.imageSmoothingQuality = 'high';
  g.save();
  g.translate((w * (1 - z)) / 2, w * (0.5 + dy - z / 2));
  g.scale(z, z);
  g.drawImage(charTmp, 0, 0);
  g.lineJoin = g.lineCap = 'round';
  if (ch === 0) {
    // 왕관
    g.fillStyle = '#ffcf3a';
    g.strokeStyle = '#d4920b';
    g.lineWidth = r * 0.06;
    g.beginPath();
    g.moveTo(x - r * 0.42, top + r * 0.1);
    g.lineTo(x - r * 0.5, top - r * 0.32);
    g.lineTo(x - r * 0.2, top - r * 0.08);
    g.lineTo(x, top - r * 0.42);
    g.lineTo(x + r * 0.2, top - r * 0.08);
    g.lineTo(x + r * 0.5, top - r * 0.32);
    g.lineTo(x + r * 0.42, top + r * 0.1);
    g.closePath();
    g.fill();
    g.stroke();
    for (const [dx, col] of [[-0.24, '#ff5f7a'], [0, '#4cc3ff'], [0.24, '#ff5f7a']]) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x + dx * r, top - r * 0.02, r * 0.07, 0, TAU);
      g.fill();
    }
  } else if (ch === 1) {
    // 빨간 머리띠와 휘날리는 끈
    g.strokeStyle = '#e8283c';
    g.lineWidth = r * 0.2;
    g.beginPath();
    g.arc(x, w / 2 + r * 0.05, r * 0.98, -2.55, -0.6);
    g.stroke();
    g.fillStyle = '#e8283c';
    g.beginPath();
    g.moveTo(x + r * 0.78, top + r * 0.42);
    g.quadraticCurveTo(x + r * 1.25, top + r * 0.25, x + r * 1.32, top + r * 0.55);
    g.quadraticCurveTo(x + r * 1.05, top + r * 0.55, x + r * 0.86, top + r * 0.62);
    g.fill();
    g.fillStyle = '#fff';
    g.font = `400 ${r * 0.28}px Jua, sans-serif`;
    g.textAlign = 'center';
    g.fillText('필승', x, top + r * 0.38);
  } else if (ch === 2) {
    // 은빛 투구와 깃털
    const s = g.createLinearGradient(x - r, 0, x + r, 0);
    s.addColorStop(0, '#e9edf5');
    s.addColorStop(0.5, '#ffffff');
    s.addColorStop(1, '#a9b2c6');
    g.fillStyle = s;
    g.strokeStyle = '#7d879e';
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.arc(x, w / 2 - r * 0.02, r * 1.02, Math.PI * 1.08, Math.PI * 1.92);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#e8283c';
    g.beginPath();
    g.ellipse(x + r * 0.05, top - r * 0.12, r * 0.14, r * 0.34, 0.4, 0, TAU);
    g.fill();
  } else if (ch === 3) {
    // 반짝이는 날개와 별
    g.fillStyle = '#d8f1ffcc';
    g.strokeStyle = '#8ccff5';
    g.lineWidth = r * 0.04;
    for (const sgn of [-1, 1]) {
      g.beginPath();
      g.ellipse(x + sgn * r * 1.08, w / 2 - r * 0.2, r * 0.34, r * 0.5, sgn * 0.5, 0, TAU);
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#ffd84a';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10 - TAU / 4,
        q = i % 2 ? r * 0.12 : r * 0.28;
      g.lineTo(x + r * 0.62 + Math.cos(a) * q, top + r * 0.02 + Math.sin(a) * q);
    }
    g.fill();
  } else if (ch === 4) {
    // 보라색 고깔 마법 모자와 별
    g.fillStyle = '#6b3fd1';
    g.strokeStyle = '#4a2a99';
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.moveTo(x - r * 0.62, top + r * 0.2);
    g.quadraticCurveTo(x - r * 0.1, top - r * 0.2, x + r * 0.28, top - r * 0.78);
    g.quadraticCurveTo(x + r * 0.22, top - r * 0.2, x + r * 0.62, top + r * 0.2);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#8f66ec';
    g.beginPath();
    g.ellipse(x, top + r * 0.2, r * 0.78, r * 0.13, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#ffd84a';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10 - TAU / 4,
        q = i % 2 ? r * 0.07 : r * 0.17;
      g.lineTo(x - r * 0.02 + Math.cos(a) * q, top - r * 0.12 + Math.sin(a) * q);
    }
    g.fill();
  } else if (ch === 5) {
    // 남색 경비 모자와 금색 배지
    g.fillStyle = '#26407a';
    g.beginPath();
    g.ellipse(x, top + r * 0.02, r * 0.74, r * 0.36, 0, Math.PI, TAU);
    g.fill();
    g.fillRect(x - r * 0.74, top, r * 1.48, r * 0.16);
    g.fillStyle = '#1a2b52';
    g.beginPath();
    g.ellipse(x, top + r * 0.2, r * 0.82, r * 0.12, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#ffcf3a';
    g.strokeStyle = '#d4920b';
    g.lineWidth = r * 0.03;
    g.beginPath();
    g.moveTo(x, top - r * 0.26);
    g.lineTo(x + r * 0.13, top - r * 0.17);
    g.lineTo(x + r * 0.1, top + r * 0.02);
    g.lineTo(x, top + r * 0.08);
    g.lineTo(x - r * 0.1, top + r * 0.02);
    g.lineTo(x - r * 0.13, top - r * 0.17);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (ch === 6) {
    // 검은 닌자 띠와 휘날리는 끈, 표창
    g.strokeStyle = '#23243a';
    g.lineWidth = r * 0.2;
    g.beginPath();
    g.arc(x, w / 2 + r * 0.05, r * 0.98, -2.6, -0.55);
    g.stroke();
    g.fillStyle = '#23243a';
    for (const k of [0, 1]) {
      g.beginPath();
      g.moveTo(x - r * 0.8, top + r * 0.42);
      g.quadraticCurveTo(x - r * 1.25, top + r * (0.2 + k * 0.3), x - r * 1.35, top + r * (0.45 + k * 0.35));
      g.quadraticCurveTo(x - r * 1.05, top + r * (0.5 + k * 0.2), x - r * 0.86, top + r * 0.6);
      g.fill();
    }
    g.fillStyle = '#c9d0e0';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        q = i % 2 ? r * 0.06 : r * 0.2;
      g.lineTo(x + r * 0.72 + Math.cos(a) * q, top + r * 0.05 + Math.sin(a) * q);
    }
    g.fill();
  } else if (ch === 7) {
    // 하얀 요리사 모자
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#d9dde8';
    g.lineWidth = r * 0.04;
    g.fillRect(x - r * 0.42, top - r * 0.08, r * 0.84, r * 0.3);
    g.strokeRect(x - r * 0.42, top - r * 0.08, r * 0.84, r * 0.3);
    for (const [dx, dy, rr] of [[-0.34, -0.22, 0.26], [0.34, -0.22, 0.26], [0, -0.38, 0.32]]) {
      g.beginPath();
      g.arc(x + dx * r, top + dy * r, rr * r, 0, TAU);
      g.fill();
      g.stroke();
    }
    g.fillRect(x - r * 0.4, top - r * 0.3, r * 0.8, r * 0.24);
  }
  g.restore();
}

/* ---------- 3판 2선승 ---------- */
let series = { wins: [0, 0], n: 1, chars: [0, 1] };
const newSeries = (chars) => (series = { wins: [0, 0], n: 1, chars });
const dots = (n) => '●'.repeat(n) + '○'.repeat(Math.max(0, 2 - n));
let myChar = store.get('suika-ch', 0);
let randCh = store.get('suika-rnd', false); // 랜덤을 골랐는지. 켜 두면 새 경기마다 다른 친구가 나온다
const rollChar = (not = myChar) => (not + 1 + ((Math.random() * (CHARS.length - 1)) | 0)) % CHARS.length;
const setRandom = (on) => {
  randCh = on;
  store.set('suika-rnd', on);
  for (const b of document.querySelectorAll('.rnd')) b.setAttribute('aria-pressed', on);
};
/** 내 과일 친구를 바꾸고 고르는 화면, 대기실, 상대에게 모두 알린다 */
function setChar(i) {
  myChar = i;
  store.set('suika-ch', i);
  drawPicker();
  if (peerLink.peer) sendState({ ch: myChar });
  if (view === 'wait') waitDraw();
}
/** 뽑기: 칸을 돌아가며 비추다가 한 친구에서 멈춘다 */
let rolling = 0;
function spinPick(box, to, done) {
  const cs = [...box.children],
    id = ++rolling;
  let n = reducedMotion.matches ? 0 : 12;
  const hop = () => {
    if (id !== rolling || box.offsetParent === null) return;
    cs.forEach((b) => b.setAttribute('aria-pressed', false));
    if (!n) {
      done(to);
      bounceElement(box.children[to]);
      return sfx('item');
    }
    cs[(to + n * 3) % cs.length].setAttribute('aria-pressed', true);
    sfx('tick', { rate: 1.6, vol: 0.5, vary: false });
    setTimeout(hop, 45 + (12 - n--) * 9);
  };
  hop();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.rnd');
  if (!b) return void (e.target.closest('.pick [data-c]') && (rolling++, setRandom(false)));
  setRandom(true);
  if (b.dataset.r !== 'charList') spinPick($(b.dataset.r), rollChar(), setChar);
}, true);
/** 랜덤을 켜 뒀으면 새 경기 전에 다른 친구로 바꾼다 */
const rerollChar = () => randCh && setChar(rollChar());

/** 과일 친구 고르기 화면. then(번호)로 고른 친구를 넘겨준다 */
function pickChar(title, sub, then, back = 'home', rules = false) {
  showScreen('chars');
  $('cRule').hidden = !rules;
  $('cTitle').textContent = title;
  $('cSub').textContent = sub;
  let pick = randCh ? rollChar() : myChar;
  const list = $('charList');
  list.innerHTML = CHARS.map(
    (c, i) =>
      `<button class="ch" data-c="${i}" aria-pressed="${i === pick}" style="--c:${c.c}"><canvas></canvas><span><b>${c.name}</b><em>${c.sp}</em><small>${c.desc}</small></span></button>`,
  ).join('');
  list.querySelectorAll('canvas').forEach((cv, i) => drawChar(cv, i, i === pick ? 1 : 0));
  const choose = (i) => {
    pick = i;
    list.querySelectorAll('.ch').forEach((x, i) => {
      x.setAttribute('aria-pressed', i === pick);
      drawChar(x.querySelector('canvas'), i, i === pick ? 1 : 0);
    });
  };
  list.onclick = (e) => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    rolling++;
    setRandom(false);
    choose(+b.dataset.c);
    bounceElement(b);
  };
  document.querySelector('.rnd[data-r=charList]').onclick = () => {
    const to = rollChar(pick);
    pick = to; // 돌아가는 중에 시작을 눌러도 뽑힌 친구로 시작한다
    spinPick(list, to, choose);
  };
  $('cGo').onclick = () => (rolling++, then(pick));
  $('cBack').onclick = () => showScreen(back);
}

/** 라운드 시작 소개: 1라운드는 VS 화면, 2·3라운드는 이벤트 안내 */
function showIntro() {
  const el = $('intro'),
    n = game.names,
    ch = series.chars,
    ev = game.me.event;
  const rule = game.o.rule && game.o.rule !== 'classic' ? RULES[game.o.rule] : null;
  el.className = game.party ? 'vs many' : series.n === 1 ? 'vs' : 'ev';
  if (game.party) {
    const all = [{ n: n[0], c: ch[0] }, ...game.party];
    el.innerHTML = all.map(() => '<div class="side"><canvas></canvas><b></b></div>').join('') + '<p></p>';
    all.forEach((q, i) => {
      drawChar(el.children[i].firstChild, q.c, 1);
      el.children[i].lastChild.textContent = q.n;
    });
    el.lastChild.textContent = `${rule ? rule.name + ' · ' : ''}${all.length}명 대전 · 최후의 1인이 이겨요`;
  } else if (series.n === 1) {
    el.innerHTML = `<div class="side"><canvas></canvas><b></b></div><strong>VS</strong><div class="side"><canvas></canvas><b></b></div><p></p>`;
    const [a, b] = el.querySelectorAll('.side');
    drawChar(a.firstChild, ch[0], 1);
    drawChar(b.firstChild, ch[1], 1);
    a.lastChild.textContent = n[0];
    b.lastChild.textContent = n[1];
    el.querySelector('p').textContent = game.o.sub === 'league' ? RIVALS[game.o.lg].twist || RIVALS[game.o.lg].hi : rule ? `${rule.name} 규칙 · ${rule.sub}` : '3판 2선승 · 1라운드';
  } else {
    el.innerHTML = `<p class="rn"></p><b></b><span></span>`;
    el.firstChild.textContent = `${series.n}라운드 · ${dots(series.wins[0])} : ${dots(series.wins[1])}`;
    el.children[1].textContent = ev ? EVENTS[ev][0] + '!' : '마지막 승부!';
    el.lastChild.textContent = ev ? EVENTS[ev][1] : '';
  }
  el.hidden = false;
  if (!reducedMotion.matches)
    el.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 450, easing: 'ease-out' });
  sfx('round');
  const g = game;
  setTimeout(() => game === g && (el.hidden = true), 2700);
}

/** 필살기 컷인: 캐릭터가 화면을 가로지르며 필살기 이름이 나온다 */
function cutIn(ch, side, who) {
  noteSpecial(side === 'op' || (game?.mode === 'local' && game.op?.sp === 0 && game.me.sp > 0) ? 1 : 0);
  const C = CHARS[ch],
    el = document.createElement('div');
  el.className = 'cutin ' + side;
  el.style.setProperty('--c', C.c);
  el.innerHTML = `<canvas></canvas><b></b><span></span>`;
  el.children[1].textContent = C.sp;
  el.children[2].textContent = side === 'op' ? who || '상대의 필살기' : C.name;
  document.body.append(el);
  themeSound(ch, side === 'op' ? 0.7 : 1);
  drawChar(el.firstChild, ch, 1);
  const from = side === 'op' ? '110%' : '-110%';
  el.animate(
    reducedMotion.matches
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
      : [{ transform: `translateX(${from}) skewY(-6deg)` }, { transform: 'translateX(0) skewY(-6deg)', offset: 0.22 }, { transform: 'translateX(0) skewY(-6deg)', offset: 0.8 }, { transform: `translateX(${from === '110%' ? '-110%' : '110%'}) skewY(-6deg)` }],
    { duration: 1150, easing: 'cubic-bezier(.2,.8,.3,1)' },
  ).onfinish = () => el.remove();
}

/** 라운드가 끝났을 때(경기가 아직 안 끝난 경우) 잠깐 보여 주는 결과 */
/** hold: 참을 돌려주는 동안은 카드를 둔 채 기다린다 */
function showRoundResult(w, why, then, hold) {
  const el = $('roundBox'),
    n = game.names,
    m = game.mode;
  const title =
    w === 2 ? '이번 라운드는 비겼어요' : m === 'local' ? `${n[w]} 라운드 승리!` : w ? '이번 라운드는 졌어요' : '라운드 승리!';
  el.innerHTML = `<div class="card w${w}"><h2></h2><small class="why"></small><div class="score"><div><canvas></canvas><b></b><i></i></div><strong></strong><div><canvas></canvas><b></b><i></i></div></div><p></p></div>`;
  el.querySelector('h2').textContent = title;
  el.querySelector('.why').textContent = why;
  const sides = el.querySelectorAll('.score > div');
  sides.forEach((s, i) => {
    drawChar(s.firstChild, series.chars[i], w === 2 ? 0 : w === i ? 1 : 3);
    s.children[1].textContent = n[i];
    s.children[2].textContent = dots(series.wins[i]);
  });
  el.querySelector('strong').textContent = `${series.wins[0]} : ${series.wins[1]}`;
  el.querySelector('p').textContent = m === 'online' && !match.host ? '방장이 곧 다음 라운드를 시작해요' : '잠시 뒤 다음 라운드가 시작돼요';
  el.hidden = false;
  jingle(w === 2 ? 'draw' : m === 'local' || !w ? 'win' : 'lose');
  if (!w || (m === 'local' && w < 2)) confetti();
  const g = game,
    go = () => {
      if (game !== g) return;
      if (hold?.()) {
        el.querySelector('p').textContent = '친구가 돌아오기를 기다리고 있어요';
        return void setTimeout(go, 300);
      }
      el.hidden = true;
      then();
    };
  setTimeout(go, 3400);
}

/* ---------- 얼굴 표정과 필살기 버튼 ---------- */
// 막대의 내 얼굴(0)과 상대 얼굴(1): 상황에 따라 표정이 바뀐다
/** 판 안에 작게 그릴 캐릭터 얼굴. 한 번 그려 두고 쓴다 */
const headPics = new Map();
function headPic(ch, mood = 0) {
  const k = [ch, mood, prog.skin || 0].join();
  if (!headPics.has(k)) {
    const c = document.createElement('canvas');
    drawChar(c, ch, mood);
    headPics.set(k, c);
  }
  return headPics.get(k);
}
const faces = [
  { m: -1, until: 0 },
  { m: -1, until: 0 },
];
function react(i, m, ms = 1200) {
  const now = performance.now(),
    f = faces[i],
    p = $('pe' + i);
  f.want = m;
  f.until = now + ms;
  // 공격할 때는 과일 친구마다 다른 몸짓을 한다
  if (m === 1 && !p.hidden && !(now < f.busy)) (f.busy = now + 640), pose(p, faceOf(i), 'hit', null, i ? -1 : 1);
}
const faceOf = (i) => (game.mode !== 'solo' ? series.chars[i] : i ? game.dare.c : myChar);
function drawFaces() {
  if (!game) return;
  const now = performance.now(),
    me = game.me,
    op = game.op;
  const base = [me.over > 0.3 ? 3 : me.fever > 0 ? 1 : 0, op ? (op.over > 0.3 ? 3 : op.fever > 0 ? 1 : 0) : 0];
  for (const i of game.mode === 'solo' && !game.dare ? [0] : [0, 1]) {
    const f = faces[i],
      ch = faceOf(i),
      // 숙련도 5부터: 가끔 고유 표정을 짓는다
      own = !i && !base[0] && now % 7000 < 1200 && masterHas(ch, 'face') && !reducedMotion.matches,
      m = now < f.until ? f.want : own ? OWN_FACE[ch] : base[i],
      key = ch + '|' + m;
    if (f.key === key) continue;
    f.key = key;
    drawChar($('av' + i), ch, m);
    const p = $('pe' + i);
    for (const q of [$('av' + i), p]) i ? (q.style.filter = '') : wearTint(q, ch);
    if (!p.hidden) {
      drawChar(p, ch, m);
      p.className = 'perch ' + ({ 1: 'hop', 2: 'jolt', 3: 'sob2' }[m] || '');
    }
  }
}
/** 필살 버튼: 게이지가 원을 따라 차고, 다 차면 빛난다 */
function drawSpecial(i, b) {
  if (b.isLab) return drawLabButton(i, b);
  const btn = $('t' + i).querySelector('.sp');
  if (!btn || b.ch < 0) return;
  const p = Math.floor(b.sp),
    key = b.ch + '|' + p;
  if (btn.dataset.k === key) return;
  if (btn.dataset.ch !== String(b.ch)) {
    btn.dataset.ch = b.ch;
    drawChar(btn.querySelector('canvas'), b.ch, 1);
    btn.style.setProperty('--c', CHARS[b.ch].c);
  }
  btn.dataset.k = key;
  btn.style.setProperty('--p', p + '%');
  const ready = p >= 100;
  if (ready && !btn.classList.contains('ready')) bounceElement(btn);
  btn.classList.toggle('ready', ready);
  btn.setAttribute('aria-label', ready ? CHARS[b.ch].sp + ' 쓰기' : `필살 게이지 ${p}%`);
}

/* ---------- 과일 줄다리기 ---------- */
// 점수가 앞선 만큼 밧줄이 온다. 끝까지 끌어오면(BALANCE.tug점 차이) 판이 덜 찼어도 이긴다
const tugOn = () => !!BALANCE.tug && game && (game.mode !== 'solo' || !!game.dare) && !game.co && !game.party && !game.noTug;
/** 지금 밧줄 위치: 1이면 내가 다 끌어옴, -1이면 다 끌려감 */
function tugNow() {
  if (!tugOn()) return 0;
  const his = game.op ? game.op.score : game.rp;
  if (his == null) return 0;
  return Math.max(-1, Math.min(1, (game.me.score - his) / BALANCE.tug));
}
function drawTug(dt) {
  const on = tugOn(),
    perched = $('a1').classList.contains('perched'),
    v = tugNow(),
    before = game.tugV ?? 0;
  game.tugV = before + (v - before) * Math.min(1, dt * 7);
  if (on && !game.dare) noteFlow();
  if (on && game.live && !game.done) game.low = Math.min(game.low || 0, game.me.score - (game.op ? game.op.score : (game.rp ?? game.rs) | 0)); // 가장 크게 뒤졌던 점수(역전 기록)
  $('rope').hidden = !on || !perched;
  // 판 위에 자리가 없으면(짧은 화면, 한 폰으로 둘이) 판 안쪽 맨 위에 막대로 그린다
  game.me.tugBar = on && !perched ? game.tugV : null;
  if (game.op) game.op.tugBar = on && game.mode === 'local' ? -game.tugV : null;
  if (!on) return;
  if (perched) $('a1').style.setProperty('--tug', (-game.tugV * game.ropeStep).toFixed(1) + 'px');
  // 이기기까지(또는 지기까지) 몇 점 남았는지
  const gap = game.dare ? game.me.score - (game.rp || 0) : Math.round(v * BALANCE.tug),
    tiny = $('rope').classList.contains('tiny'),
    txt = tiny
      ? Math.abs(gap) < 10 ? (game.dare ? '도전장' : '줄다리기') : `${gap > 0 ? '+' : ''}${gap}점`
      : game.dare ? (!game.live ? `${game.dare.p.toLocaleString()}점을 넘으면 이겨요` : Math.abs(gap) < 10 ? '막상막하예요' : gap > 0 ? `그때보다 ${gap}점 앞서요` : `그때보다 ${-gap}점 뒤져요`)
      : Math.abs(gap) >= BALANCE.tug ? (gap > 0 ? '끝까지 끌어왔어요!' : '끝까지 끌려갔어요!')
      : !game.live || Math.abs(gap) < 10 ? '점수가 앞서면 당겨요' : gap > 0 ? `${BALANCE.tug - gap}점 더 앞서면 승리` : `${-gap}점 뒤지고 있어요`;
  if ($('ropeTxt').textContent !== txt) $('ropeTxt').textContent = txt;
  $('ropeTxt').className = gap >= 10 ? 'win' : gap <= -10 ? 'lose' : '';
  if (!game.live || game.done) return;
  const zone = game.dare ? 0 : v > 0.7 ? 1 : v < -0.7 ? -1 : 0;
  if (zone && zone !== game.tugZone) {
    game.me.say(zone > 0 ? '조금만 더 당겨요!' : '끌려가고 있어요!');
    sfx(zone > 0 ? 'go' : 'counter');
    if (game.mode === 'local') game.op.say(zone > 0 ? '끌려가고 있어요!' : '조금만 더 당겨요!');
  }
  game.tugZone = zone;
}

/* ---------- 대전 막대: 상대 판의 위험도, 필살 게이지, 다음 공격 예고 ---------- */
/** 위험도 0 안전, 1 주의, 2 위험. d는 dangerOf(online.js)의 0~1. 경계에서 깜빡이지 않게 내려갈 때는 조금 더 기다린다 */
const dangerLv = (d, was = 0) => (d > (was === 2 ? 0.54 : 0.62) ? 2 : d > (was ? 0.3 : 0.38) ? 1 : 0);
const DANGER = ['', '주의', '위험!'];
const chip = (id, txt, kind) => {
  const e = $(id);
  if (e.textContent !== txt) e.textContent = txt;
  const k = 'fxc' + (txt ? ' ' + kind : '');
  if (e.className !== k) e.className = k;
};
/** 콤보·피버 상태 한 마디. 급한 것부터 */
const stateChip = (q) => (q.fever > 0 ? ['피버!', 'fv'] : q.combo >= 2 ? [`${q.combo}콤보`, 'cb' + Math.min(3, Math.floor(q.combo / 2))] : ['', '']);
function drawHud(me, op) {
  const g = game;
  if (me.pend > 0) chip('myFx', `씨앗 ${me.pend}개`, me.pt >= BALANCE.counterFrom ? 'seed hot' : 'seed');
  else chip('myFx', ...stateChip({ fever: me.fever, combo: me.ct > 0 ? me.combo : 0 }));
  if (g.party) return;
  // 온라인 상대는 online.js가 game.foe = {sp, fever, combo, danger, pend}로 알려 준다. 모르는 값은 표시하지 않는다
  const f = op ? { sp: op.ch >= 0 ? op.sp : null, fever: op.fever, combo: op.ct > 0 ? op.combo : 0, danger: dangerOf(op) } : g.foe,
    card = $('opp'),
    dg = g.done ? 0 : dangerLv(f?.danger || 0, g.dg || 0),
    sp = f?.sp ?? null,
    ready = sp >= 100;
  if (dg !== g.dg) {
    g.dg = dg;
    card.dataset.dg = dg;
    setText('opDg', DANGER[dg]);
  }
  if (f) card.classList.toggle('fv', f.fever > 0);
  if (ready) chip('opFx', '필살 준비!', 'sp');
  else chip('opFx', ...stateChip(f || {}));
  const bar = $('opSp');
  bar.hidden = sp == null;
  if (sp != null) {
    const p = Math.min(100, Math.floor(sp)) + '%';
    if (bar.dataset.p !== p) (bar.dataset.p = p), (bar.firstChild.style.height = p);
    bar.classList.toggle('full', ready);
    // 다음 공격 예고: 상대 필살기가 막 준비됐을 때 한 번 알려 준다
    if (ready && !g.spTold && g.live && !g.done) {
      const ch = op ? op.ch : series.chars[1];
      me.label(me.W / 2, me.line + 60, `조심! 상대가 ${CHARS[ch]?.sp || '필살기'} 준비 중`);
      sfx('tick', { rate: 0.8 });
    }
    g.spTold = ready;
  }
}

/* ---------- 결과에 쓰는 경기 기록 ---------- */
// 경기 하나(3판 2선승이면 모든 라운드) 동안 실제로 일어난 일만 센다. 레벨 경험치와 업적은 시작할 때와 끝났을 때를 견준다
let mark = null;
const newMark = () => ({ lv: levelNow(), ach: new Set(Object.keys(prog.ach)), n: {}, rounds: 0, time: 0, combo: 0, top: -1, gave: 0, sent: 0, up: [], shown: false });
/** 판을 시작할 때마다 부른다. 라운드가 이어지는 중이면 그대로 둔다 */
function startMark(was) {
  if (!mark || mark.shown || (was !== 'game' && was !== 'mplay')) mark = newMark();
  $('eRec').hidden = $('eGap').hidden = $('xpBox').hidden = $('eAch').hidden = $('eStars').hidden = $('eNext').hidden = $('flow').hidden = $('coMade').hidden = true; // 지난 결과의 글이 남지 않게
}
const count = (k, n = 1) => (k === 'special' && questAdd('sp', n), mark && (mark.n[k] = (mark.n[k] || 0) + n));
function addRound(b) {
  if (!mark) return;
  mark.rounds++;
  mark.time += Math.max(0, game.t);
  mark.combo = Math.max(mark.combo, b.maxCombo);
  mark.top = Math.max(mark.top, b.topL);
  mark.gave += b.gave || 0;
  mark.sent += b.sent;
}
/** 결과 화면의 기록 칸. 한 번도 안 한 일은 0으로 보여 준다 */
function fillStats(b, solo) {
  if (mark && !mark.rounds) addRound(b); // 3~4명 대전처럼 라운드가 따로 없는 경기
  const M = mark || newMark(),
    local = game.mode === 'local',
    top = local ? b.topL : M.top,
    n = M.n,
    tiles = [
      ['<canvas></canvas>', top < 0 ? '합체 없음' : FRUITS[top][0] + '까지'],
      [local ? b.maxCombo : M.combo, '최대 콤보'],
      [formatTime(M.time), solo ? '버틴 시간' : '경기 시간'],
    ];
  if (local) tiles.push([b.sent, '보낸 씨앗']);
  else if (!solo) tiles.push([n.attack || 0, '성공한 공격'], [n.seeds || 0, '보낸 씨앗'], [n.counter || 0, '반격']);
  if (!solo && !local && b.skills) tiles.push([M.gave, '배달']);
  if (!solo && !local && b.ch >= 0) tiles.push([n.special || 0, '필살기']);
  const el = $('stats');
  el.className = 'stats n' + tiles.length;
  el.innerHTML = tiles.map(([v, k]) => `<div>${String(v).startsWith('<') ? v : `<b class="num">${v}</b>`}<span>${k}</span></div>`).join('') + (M.rounds > 1 && !local ? `<p>${M.rounds}라운드를 모두 더한 기록이에요</p>` : '');
  drawIcon(el.querySelector('canvas'), Math.max(0, top), { m: 1 });
  drawFlow();
}
$('stats').onclick = $('stats').onkeydown = (e) => {
  if (e.key && e.key !== 'Enter' && e.key !== ' ') return;
  $('stats').classList.remove('short');
  for (const k of ['role', 'tabindex', 'aria-label']) $('stats').removeAttribute(k);
};
/** 얻은 경험치와 새 업적. 기록에서 바로 계산한 레벨의 앞뒤 차이라서 부풀릴 수 없다 */
function drawGains() {
  if (!mark || mark.shown) return;
  mark.shown = true;
  const a = mark.lv,
    b = levelNow(),
    got = b.xp - a.xp,
    up = b.l > a.l,
    pct = (x) => Math.max(0, Math.min(100, ((x - b.from) / (b.to - b.from)) * 100)) + '%';
  $('xpBox').hidden = !got;
  if (got) {
    $('xpL').textContent = 'Lv ' + b.l;
    $('xpG').textContent = `+${got} EXP${up ? ' · 레벨 업!' : ''}`;
    $('xpBox').classList.toggle('up', up);
    const s = $('xpS');
    s.style.transition = 'none';
    s.style.width = up ? '0%' : pct(a.xp);
    void s.offsetWidth;
    s.style.transition = '';
    s.style.width = pct(b.xp);
    if (up) setTimeout(() => sfx('record', { vary: false }), 500);
  }
  const news = [...roadGot(a.l, b.l).map((r) => [{ title: '새 칭호', skin: '새 스킨', theme: '새 배경' }[r[1]], r[2], 10]), ...mark.up, ...ACH.filter((q) => prog.ach[q[0]] && !mark.ach.has(q[0])).map((q) => ['새 업적', q[1], q[3]])],
    box = $('eAch');
  box.hidden = !news.length;
  box.innerHTML = news.map(() => '<div><canvas></canvas><span><small></small><b></b></span></div>').join('');
  news.forEach(([kind, name, l], i) => {
    drawIcon(box.children[i].firstChild, l, { m: 1 });
    box.children[i].querySelector('small').textContent = kind;
    box.children[i].querySelector('b').textContent = name;
  });
  drawNextGoal();
  // 새로 열린 스킨과 배경은 선물 상자로 한 번 더 보여 준다. 온라인에서는 친구가 기다리므로 글로만 알린다
  const gifts = [
    ...roadGot(a.l, b.l).filter((r) => r[1] !== 'title').map((r) => ({ kind: r[1], v: r[3], name: r[2].replace(/ (스킨|배경)$/, ''), why: `레벨 ${r[0]} 선물이에요`, ok: 1 })),
    ...SKINS.map(([name, id], v) => ({ kind: 'skin', v, name, id })),
    { kind: 'theme', v: 'festa', name: THEMES.festa, id: 'fest8' },
    { kind: 'theme', v: 'love', name: THEMES.love, id: 's3000' },
  ].filter((q) => q.ok || (typeof q.id === 'string' && prog.ach[q.id] && !mark.ach.has(q.id)));
  for (const q of gifts) if (!q.ok) q.why = `업적 ‘${ACH.find((x) => x[0] === q.id)[1]}’ 선물이에요`;
  if (gifts.length && (game || mini)?.mode !== 'online' && game?.net !== 'online') {
    // 새로운 발견 카드가 떠 있으면 그것을 닫은 다음에 준다
    const give = () => ($('end').hidden ? 0 : document.querySelector('.found') ? setTimeout(give, 300) : showGift(gifts));
    setTimeout(give, $('eStars').hidden ? 1500 : 2500);
  }
  $('leave').textContent = game && game.mode !== 'online' && game.net !== 'online' && !game.kind && game.o?.sub !== 'league' && !['chaos', 'lab', 'quirk'].includes(game.o?.rule) ? '다른 놀이 고르기' : '나가기';
}

/* ---------- 캐릭터 탭 ---------- */
let mcAt = 0;
function openChars() {
  mcAt = myChar;
  showScreen('mychar');
  $('mcList').innerHTML = CHARS.map((c, i) => `<button data-c="${i}" style="--c:${c.c}"><canvas></canvas><b>${c.name}</b><small>Lv ${masterOf(i).l}</small></button>`).join('');
  $('mcList').querySelectorAll('canvas').forEach((c, i) => (drawChar(c, i, 0), setRank(c.parentNode, rankOf(i))));
  drawChars();
}
function drawChars() {
  const C = CHARS[mcAt],
    m = masterOf(mcAt),
    r = prog.ch[mcAt] || { g: 0, w: 0 },
    mine = mcAt === myChar;
  $('mychar').style.setProperty('--c', C.c);
  $('mcCnt').textContent = `${CHARS.filter((_, i) => prog.ch[i]?.x).length}/${CHARS.length}명과 놀았어요`;
  drawChar($('mcC'), mcAt, 1);
  $('mcN').textContent = C.name;
  $('mcL').textContent = '숙련도 ' + m.l;
  $('mcX').style.width = (m.to ? ((m.x - m.from) / (m.to - m.from)) * 100 : 100) + '%';
  $('mcG').textContent = (r.g ? `${r.g}경기 ${r.w}승 · ` : '') + (m.to ? `다음 숙련도까지 ${m.to - m.x}점` : '숙련도를 모두 채웠어요');
  const k = rankOf(mcAt);
  setRank($('mcStage'), k);
  $('mcR').textContent = [masterHas(mcAt, 'title') && `칭호 ${OWN_TITLE[mcAt]}`, k && RANKS[k] + (k > 4 ? '을 썼어요' : '를 둘렀어요')].filter(Boolean).join(' · ');
  wearTint($('mcC'), mcAt);
  $('mcGift').innerHTML = MASTER_GIFT.map(([l, kind, name]) => `<li class="${m.l >= l ? 'on' : ''}"><i>${l}</i><b>${kind === 'title' && m.l >= l ? `칭호 '${OWN_TITLE[mcAt]}'` : name}</b>${kind === 'tint' && m.l >= l ? `<button class="alt" data-tint aria-pressed="${tintOn(mcAt)}">${tintOn(mcAt) ? '입는 중' : '입기'}</button>` : `<em>${m.l >= l ? '열렸어요' : ''}</em>`}</li>`).join('');
  $('mcS').textContent = C.sp;
  $('mcD').textContent = C.desc;
  $('mcGo').textContent = mine ? '지금 대표 캐릭터예요' : '대표 캐릭터로 정하기';
  $('mcGo').disabled = mine;
  for (const b of $('mcList').children) {
    b.setAttribute('aria-pressed', +b.dataset.c === mcAt);
    b.classList.toggle('mine', +b.dataset.c === myChar);
  }
}
$('mcList').onclick = (e) => {
  const b = e.target.closest('[data-c]');
  if (!b) return;
  mcAt = +b.dataset.c;
  drawChars();
  pose($('mcC'), mcAt, 'hit');
};
/** 누르면 고유 표정을 보여 준다. 승리 포즈가 열렸으면 그것도 */
$('mcC').onclick = () => {
  const at = mcAt;
  if (!masterHas(at, 'face')) return pose($('mcC'), at, 'hit');
  drawChar($('mcC'), at, OWN_FACE[at]);
  pose($('mcC'), at, masterHas(at, 'pose') ? 'ace' : 'hit');
  setTimeout(() => view === 'mychar' && mcAt === at && drawChar($('mcC'), at, 1), 1300);
};
$('mcGift').onclick = (e) => {
  if (!e.target.closest('[data-tint]')) return;
  (prog.noTint ||= {})[mcAt] = tintOn(mcAt) ? 1 : 0;
  saveProg();
  drawChars();
};
$('mcGo').onclick = () => {
  setRandom(false);
  setChar(mcAt);
  drawChars();
  drawChip();
  themeSound(mcAt, 0.8);
  bounceElement($('mcC'));
};
$('mcBack').onclick = () => showScreen('home');
