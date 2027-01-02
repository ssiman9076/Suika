/**
 * 놀이 고르기: 방에서 고르는 게임 목록, 놀이마다의 소개 화면, 대전 규칙 고르기
 */
// 방에 저장·전송되는 이름(열쇠)은 바꾸거나 다시 쓰지 않는다. run, tower는 없앤 게임의 이름이라 비워 둔다
const MODES = {
  pang: { name: '팡팡 대전', short: '팡팡 대전', f: 1, rule: 'pang', max: 2, neo: 1, sub: '과일을 배달하고 낚고 맞바꿔요 · 2명' },
  suika: { name: '클래식 대전', short: '클래식', f: 10, rule: 'classic', max: 4, sub: '2명은 3판 2선승, 3~4명은 최후의 1인' },
  chaos: {
    name: '카오스', short: '카오스', f: 13, rule: 'chaos', max: 4, neo: 1, sub: '여섯 가지 환경이 번갈아 와요 · 4명까지',
    how: ['빙판, 우주, 해변, 태풍, 자석 지대, 화산이 차례로 와요.', '오기 <b>3초 전</b>에 알려 주고, 12초가 지나면 원래대로 돌아와요.', '모두에게 같은 때에 같은 환경이 와요.'],
  },
  lab: {
    name: '과일 연구소', short: '연구소', f: 14, rule: 'lab', max: 2, neo: 1, sub: '두 과일을 조합해 새 과일을 발견해요 · 2명',
    how: ['같은 과일을 합치면 <b>조합 게이지</b>가 차요.', '다 차면 플라스크 단추를 누르고 <b>서로 다른 두 과일</b>을 골라요.', '새 과일 6가지를 모두 발견해 도감을 채워 봐요.'],
  },
  coop: {
    name: '함께 만들기', short: '함께 만들기', f: 21, rule: 'coop', max: 2, neo: 1, sub: '한 판에서 번갈아 떨어뜨려요 · 2명',
    how: ['판 하나를 <b>둘이 번갈아</b> 채워요.', '친구 차례에 판을 누르면 <b>놓을 자리를 가리켜</b> 줄 수 있어요.', '하트가 다 차면 <b>하이파이브</b>! 둘이 같이 누르면 작은 과일이 쑥쑥 자라요.', '미션을 이루면 별을 받고, 별이 모이면 특별한 수박이 열려요.'],
  },
  help: {
    name: '서로 돕기', short: '서로 돕기', f: 20, rule: 'coop', max: 2, neo: 1, sub: '각자 판에서 과일을 주고받아요 · 2명',
    how: ['각자 자기 판을 채우면서 <b>필요한 과일을 부탁</b>해요.', '내 과일을 친구에게 보낼 수 있고, 바쁘면 받지 않을 수도 있어요.', '친구 판에 <b>씨앗 소나기</b>가 쏟아지거나 넘칠 것 같으면, 얼른 합쳐서 <b>밧줄</b>을 보내고 같이 당겨 구해요.', '하트가 다 차면 <b>하이파이브</b>! 둘이 같이 누르면 작은 과일이 쑥쑥 자라요.', '한 명이라도 선을 넘으면 함께 져요.'],
  },
  omok: {
    name: '과일 오목', short: '오목', f: 4, max: 4, sub: '다섯 개를 먼저 이으면 승리 · 4명까지',
    how: ['가로, 세로, 대각선으로 <b>다섯 개 이상</b> 먼저 이으면 이겨요. 금지된 수는 없어요.', '자리를 누르고 <b>여기에 두기</b>를 눌러요. 댄 채 움직이면 돋보기로 보여요.'],
  },
};
/** 방에서 고르지 않고 혼자만 하는 놀이 */
const SOLO_MODES = {
  quirk: {
    name: '별난 과일', short: '별난 과일', f: 0, rule: 'quirk', max: 1, sub: '과일마다 튀고 구르는 게 달라요',
    how: ['블루베리는 <b>통통 튀고</b>, 딸기는 잘 안 구르고, 사과는 <b>묵직하게</b> 밀어내요.', '과일마다 다른 버릇을 알아 두면 어디로 굴러갈지 보여요.', '점수는 따로 기록해요. 다른 놀이는 예전 그대로예요.'],
  },
};
const GONE = { run: '과일 달리기', tower: '과일탑 쌓기' }; // 없앤 게임. 옛 버전 방장이 고른 방에 들어왔을 때 알려 준다
const PROTO = 25; // 새 놀이를 할 수 있는 버전이라는 표시. 방에 들어올 때 서로 알린다

/* ---------- 대전 규칙(팡팡 / 클래식) ---------- */
let ruleKey = store.get('fp-rule', 'pang') === 'classic' ? 'classic' : 'pang';
const setRule = (k) => {
  ruleKey = k;
  store.set('fp-rule', k);
  for (const b of document.querySelectorAll('[data-rule]')) b.setAttribute('aria-pressed', b.dataset.rule === k);
};
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-rule]');
  if (b) setRule(b.dataset.rule), sfx('click');
});

/* ---------- 놀이 소개 화면 ---------- */
let modeAt = 'omok';
const modeRow = (m, f, t, s, main) => `<button data-m="${m}"${main ? ' class="main"' : ''}><canvas data-f="${f}"></canvas><span><b>${t}</b><span class="sub">${s}</span></span></button>`;
function openMode(kind) {
  modeAt = kind;
  const M = MODES[kind] || SOLO_MODES[kind],
    co = kind === 'coop' || kind === 'help',
    best = getBest(kind);
  showScreen('mhome');
  $('mhT').textContent = co ? '협동' : M.name;
  $('mhS').textContent = co ? '한 팀이 되어 미션을 깨요' : M.sub.replace(/ · .*/, '') + (best ? ` · 내 최고 ${best}점` : '');
  drawIcon($('mhC'), co ? topStage(growth().stars)?.art ?? 10 : M.f, { m: 1 });
  $('mhHow').innerHTML = M.how.map((t) => `<li>${t}</li>`).join('');
  $('mhTabs').hidden = $('mhGrow').hidden = $('mhMis').hidden = !co;
  if (co) {
    for (const b of $('mhTabs').children) b.setAttribute('aria-pressed', b.dataset.k === kind);
    drawGrowth($('mhGrow'));
    drawMissions($('mhMis'));
  }
  $('mhLab').hidden = kind !== 'lab';
  if (kind === 'lab') drawLabStrip($('mhLab'));
  const rec = (k) => {
    const r = omokRecord(k);
    return r[0] + r[1] + r[2] ? ' · ' + recordText(r) : '';
  };
  $('mhM').innerHTML =
    kind === 'omok'
      ? modeRow('online', 6, '온라인으로 친구와', '2명부터 4명까지', 1) + modeRow('local', 7, '한 폰으로 둘이', '번갈아 놓아요') + omokLevels(rec) + omokExtras()
      : co
        ? modeRow('online', 7, '온라인으로 친구와', '각자 폰으로 함께', 1) + modeRow('local', 3, '한 폰으로 둘이', kind === 'coop' ? '번갈아 떨어뜨려요' : '마주 앉아 주고받아요') + modeRow('ai', 4, '컴퓨터 친구와', '혼자서도 연습할 수 있어요')
        : kind === 'quirk'
          ? modeRow('solo', 0, '혼자 하기', best ? `최고 ${best}점` : '기록에 도전해요', 1) + `<div class="traits">${Object.entries(TRAIT).map(([l, t]) => `<div><canvas data-f="${l}"></canvas><b>${FRUITS[l][0]}</b><small>${t.say}</small></div>`).join('')}</div>`
        : modeRow('online', 7, '온라인으로 친구와', M.max > 2 ? '2명부터 4명까지' : '둘이서 겨뤄요', 1) + modeRow('solo', 9, '혼자 하기', best ? `최고 ${best}점` : kind === 'lab' ? '새 과일을 발견해요' : '기록에 도전해요') + modeRow('ai', 4, '컴퓨터와 대결', '난이도를 골라요') + modeRow('local', 3, '한 폰으로 둘이', '마주 앉아 겨뤄요') + (kind === 'chaos' ? modeRow('quirk', 0, '별난 과일', '과일마다 튀고 구르는 게 달라요 · 혼자') : '');
  for (const c of $('mhM').querySelectorAll('canvas')) drawIcon(c, +c.dataset.f);
  if ($('mhM').querySelector('.olg')) drawModeIcon($('mhM').querySelector('.olg canvas'), 'omok');
}
$('mhTabs').onclick = (e) => {
  const k = e.target.closest('[data-k]')?.dataset.k;
  if (k) openMode(k);
};
$('mhM').onclick = (e) => {
  const m = e.target.closest('[data-m]')?.dataset.m,
    kind = modeAt;
  if (!m) return;
  if (m === 'quirk') return openMode('quirk');
  if (m === 'online') {
    match.gm = kind;
    showScreen('lobby');
    return lobbyDraw();
  }
  if (kind === 'omok') {
    if (m === 'log') return openOmokLog();
    const me = { id: 'me', n: m === 'local' ? '1번' : '나', c: myChar },
      { t: lim, f: face } = omokOpt();
    if (m === 'local') startOmok('local', { seats: [me, { id: 'p2', n: '2번', c: (myChar + 1) % CHARS.length }], lim, face });
    else startOmok('ai', { seats: [me, { id: 'b0', n: OMOK_AI[m[2]], c: [6, 1, 0, 5][m[2]] }], lv: +m[2], lim }); // 이름과 같은 과일로. 내 과일과 같으면 startOmok이 바꾼다
    return;
  }
  if (kind === 'coop' || kind === 'help') return startCoop(kind, m, { mission: coopMission, level: coopLevel });
  if (m === 'solo') return startGame('solo', { names: ['나', '최고 기록'], sub: kind, rule: (MODES[kind] || SOLO_MODES[kind]).rule });
  if (m === 'local') return startLocal(MODES[kind].rule, 'mhome');
  openLevels(MODES[kind].rule, 'mhome');
};
$('mhBack').onclick = () => (modeAt === 'quirk' ? openMode('chaos') : showScreen('home'));
$('newMenu').onclick = (e) => {
  const k = e.target.closest('[data-k]')?.dataset.k;
  if (k) openMode(k);
};
$('mOmok').onclick = () => openMode('omok');

/* ---------- 첫 화면 단추 그림: 과일 그림과 도형을 섞어 놀이마다 다른 모양으로 ---------- */
function drawModeIcon(c, k) {
  const n = c.clientWidth || 56,
    d = Math.max(2, Math.min(3, devicePixelRatio || 1)),
    s = (c.width = c.height = n * d),
    g = c.getContext('2d'),
    round = (x, y, w, h, r, f, st, lw = 4) => {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      if (f) (g.fillStyle = f), g.fill();
      if (st) (g.strokeStyle = st), (g.lineWidth = lw), g.stroke();
    },
    dot = (x, y, r, f) => {
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fillStyle = f;
      g.fill();
    },
    line = (w, col, ...p) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke();
    },
    fruit = (l, x, y, r, a = 0, m = 1) => drawFruit(g, l, x, y, r, a, { m }),
    star = (x, y, r, f, st) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 - TAU / 4,
          q = i % 2 ? r * 0.5 : r;
        g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      g.closePath();
      if (st) (g.strokeStyle = st), (g.lineWidth = 7), g.stroke();
      g.fillStyle = f;
      g.fill();
    };
  g.scale(s / 100, s / 100);
  g.lineCap = g.lineJoin = 'round';
  g.imageSmoothingQuality = 'high';
  const ink = '#3a2430';
  if (k === 'solo') {
    // 왕관을 쓴 멜론: 기록에 도전
    fruit(9, 50, 58, 34);
    g.beginPath();
    for (const [x, y] of [[28, 32], [23, 8], [39, 19], [50, 3], [61, 19], [77, 8], [72, 32]]) g.lineTo(x, y);
    g.closePath();
    g.strokeStyle = '#8a5200';
    g.lineWidth = 6;
    g.stroke();
    g.fillStyle = '#ffcf3a';
    g.fill();
    for (const [x, f] of [[37, '#ff5f7a'], [50, '#4cc3ff'], [63, '#ff5f7a']]) dot(x, 26, 3.4, f);
  } else if (k === 'local') {
    // 폰 하나를 사이에 두고 마주 본 둘
    round(27, 6, 46, 88, 11, '#4b3a56', '#fff', 5);
    round(33, 14, 34, 72, 5, '#d9f1ff');
    line(3, '#ffffff', 35, 50, 65, 50);
    g.save();
    g.translate(50, 32);
    g.rotate(Math.PI);
    drawFruit(g, 3, 0, 0, 19, 0, { m: 1 });
    g.restore();
    fruit(7, 50, 69, 20);
  } else if (k === 'ai') {
    // 새싹 안테나를 단 귤 로봇
    line(6, '#2f7d3a', 50, 26, 50, 13);
    g.fillStyle = '#58c26b';
    for (const q of [-1, 1]) {
      g.beginPath();
      g.ellipse(50 + q * 11, 11, 11, 6, q * -0.4, 0, TAU);
      g.fill();
    }
    round(6, 48, 14, 24, 6, '#c96a00');
    round(80, 48, 14, 24, 6, '#c96a00');
    const f = g.createLinearGradient(0, 24, 0, 92);
    f.addColorStop(0, '#ffd27a');
    f.addColorStop(1, '#ff9a1f');
    round(15, 25, 70, 65, 24, f, '#fff', 5);
    round(24, 38, 52, 32, 14, '#3b2f55');
    for (const x of [39, 61]) round(x - 5, 46, 10, 15, 5, '#7df0ff');
    line(5, '#9a4a00', 40, 79, 60, 79);
  } else if (k === 'omok') {
    // 나무판 위의 과일 돌 다섯
    round(8, 8, 84, 84, 14, '#f3cf95', '#fff', 5);
    for (const q of [28, 50, 72]) line(2.6, '#a8713a', 16, q, 84, q), line(2.6, '#a8713a', q, 16, q, 84);
    for (const [x, y, l] of [[28, 72, 0], [50, 50, 0], [72, 28, 0], [28, 28, 2], [72, 72, 2]]) drawFruit(g, l, x, y, 13, 0, { m: 0 });
  } else if (k === 'coop') {
    fruit(4, 28, 62, 25, -0.12);
    fruit(7, 72, 62, 25, 0.12);
    star(50, 22, 20, '#ffd84a', '#a86a00');
  } else if (k === 'chaos') {
    // 고리를 두른 과일 행성
    g.strokeStyle = '#ffd84a';
    g.lineWidth = 8;
    g.beginPath();
    g.ellipse(50, 54, 47, 14, -0.35, Math.PI * 0.95, Math.PI * 2.05);
    g.stroke();
    fruit(3, 50, 52, 29, 0, 2);
    g.beginPath();
    g.ellipse(50, 54, 47, 14, -0.35, -0.1, Math.PI * 1.05);
    g.stroke();
    star(16, 18, 8, '#fff');
    star(86, 84, 7, '#fff');
  } else if (k === 'lab') {
    round(39, 5, 22, 30, 5, '#eafffb', '#0b6f64', 5);
    dot(50, 62, 33, '#eafffb');
    g.save();
    g.beginPath();
    g.arc(50, 62, 30, 0, TAU);
    g.clip();
    g.fillStyle = '#ff8fb0';
    g.fillRect(10, 62, 80, 40);
    fruit(2, 50, 63, 21);
    g.restore();
    g.strokeStyle = '#0b6f64';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(50, 62, 33, 0, TAU);
    g.stroke();
    round(33, 3, 34, 9, 4, '#0b6f64');
  } else if (k === 'day') {
    round(12, 18, 76, 72, 14, '#fff', ink, 5);
    g.save();
    g.beginPath();
    g.roundRect(12, 18, 76, 72, 14);
    g.clip();
    g.fillStyle = '#ff5668';
    g.fillRect(12, 18, 76, 22);
    g.restore();
    line(8, ink, 32, 10, 32, 26);
    line(8, ink, 68, 10, 68, 26);
    fruit(2, 50, 65, 18);
  } else if (k === 'time') {
    round(41, 3, 18, 15, 5, ink);
    line(9, ink, 78, 22, 85, 29);
    dot(50, 56, 38, '#ffcf3a');
    dot(50, 56, 31, '#fff');
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(50, 56, 38, 0, TAU);
    g.stroke();
    g.fillStyle = '#ff5668';
    g.beginPath();
    g.moveTo(50, 56);
    g.arc(50, 56, 27, -TAU / 4, TAU * 0.12);
    g.fill();
    dot(50, 56, 5, ink);
  }
}
