/**
 * 쌓이는 재미: 오늘의 도전, 타임어택, 도감, 업적, 캐릭터 숙련도, 꾸미기(스킨과 배경), 친구와의 기록
 * 모두 이 기기(localStorage)에만 저장하고, 광고나 결제는 없다. 예전 기록(suika-best, suika-rec)은 그대로 쓴다
 */
const PROG0 = { games: 0, wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0, merges: 0, melons: 0, combo: 0, sent: 0, made: [], ch: {}, ach: {}, daily: {}, days: 0, lastDay: '', skin: 0, theme: 'auto' };
const prog = JSON.parse(JSON.stringify(PROG0));
{
  // 예전 버전이나 망가진 저장값에서도 종류가 맞는 것만 가져온다
  const old = store.get('suika-prog', {});
  if (old && typeof old === 'object')
    for (const k in old)
      if (!(k in PROG0) || (typeof old[k] === typeof PROG0[k] && Array.isArray(old[k]) === Array.isArray(PROG0[k]) && old[k] !== null)) prog[k] = old[k];
}

for (let i = 0; i < 11; i++) prog.made[i] = +prog.made[i] || 0;
const saveProg = () => (store.set('suika-prog', prog), typeof keepSoon === 'function' && keepSoon());
/** 내 기기 날짜(자정에 바뀐다) */
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daySeed = (k) => [...('suika' + k)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

/* ---------- 캐릭터 숙련도 ---------- */
const MASTER = [0, 3, 8, 16, 30, 50, 80, 120, 170, 240]; // 레벨마다 필요한 경험치(한 경기 1, 이기면 3)
for (let l = 11; l <= 50; l++) MASTER.push(MASTER.at(-1) + 20 + l); // 11부터 50까지. 앞의 열 단계는 그대로라 이미 오른 숙련도가 내려가지 않는다
const masterOf = (i) => {
  const x = prog.ch[i]?.x || 0;
  let l = 1;
  while (l < MASTER.length && x >= MASTER[l]) l++;
  return { l, x, from: MASTER[l - 1], to: MASTER[l] ?? null };
};

/* ---------- 업적 ---------- */
const beatAi = (n) => (p) => p['ai' + n] > 0;
// [이름표, 이름, 설명, 과일 그림, 조건(p: 기록, g: 이번 판), 보상]
const ACH = [
  ['first', '첫 합체', '과일을 처음 합쳤어요', 0, (p) => p.merges >= 1],
  ['m1000', '합체 천 번', '과일을 1,000번 합쳤어요', 3, (p) => p.merges >= 1000],
  ['m10000', '합체 만 번', '과일을 10,000번 합쳤어요', 6, (p) => p.merges >= 10000],
  ['melon', '멜론이다!', '멜론을 처음 만들었어요', 9, (p) => p.made[9] >= 1],
  ['suika', '수박이다!', '수박을 처음 만들었어요', 10, (p) => p.made[10] >= 1, '꽃 스킨'],
  ['suika10', '수박 농부', '수박을 10개 만들었어요', 10, (p) => p.made[10] >= 10, '왕관 스킨'],
  ['c5', '다섯 콤보', '콤보를 5번 이었어요', 2, (p) => p.combo >= 5],
  ['c8', '환상 콤보', '콤보를 8번 이었어요', 4, (p) => p.combo >= 8, '선글라스 스킨'],
  ['s1000', '천 점 클럽', '혼자 하기 1,000점을 넘었어요', 5, () => getBest('solo') >= 1000],
  ['s2000', '이천 점 클럽', '혼자 하기 2,000점을 넘었어요', 7, () => getBest('solo') >= 2000],
  ['s3000', '삼천 점 클럽', '혼자 하기 3,000점을 넘었어요', 8, () => getBest('solo') >= 3000, '하트 배경'],
  ['t800', '바쁜 손', '타임어택 800점을 넘었어요', 1, () => getBest('time') >= 800],
  ['ai1', '귤을 이겼다', '보통 컴퓨터를 이겼어요', 4, beatAi(1)],
  ['ai2', '수박을 이겼다', '어려움 컴퓨터를 이겼어요', 10, beatAi(2)],
  ['ai3', '도사를 이겼다', '전문가 컴퓨터를 이겼어요', 9, beatAi(3), '산타 모자 스킨'],
  ['w10', '열 번의 승리', '대전에서 10번 이겼어요', 6, (p) => p.wins >= 10],
  ['seed300', '씨앗 폭격기', '수박씨를 모두 300개 보냈어요', SEED, (p) => p.sent >= 300],
  ['day3', '사흘 연속', '오늘의 도전을 3일 이어서 했어요', 2, (p) => p.days >= 3],
  ['day7', '일주일 개근', '오늘의 도전을 7일 이어서 했어요', 7, (p) => p.days >= 7],
  ['fest3', '축제 손님', '축제 별을 3개 모았어요', 1, () => festTotal() >= 3, '축제 머리띠 스킨'],
  ['fest8', '축제 단골', '축제 별을 8개 모았어요', 4, () => festTotal() >= 8, '불꽃 축제 배경'],
  ['fest16', '축제 주인공', '축제 별을 16개 모았어요', 7, () => festTotal() >= 16, '솜사탕 모자 스킨'],
  ['fest24', '축제의 왕', '여덟 축제에서 별을 모두 모았어요', 10, () => festTotal() >= 24],
  ['league4', '리그 도전자', '과일 마을 리그에서 네 명을 이겼어요', 2, () => leagueWins() >= 4, '밀짚모자 스킨'],
  ['league8', '마을 챔피언', '과일 마을 리그의 챔피언을 이겼어요', 10, () => leagueWins() >= 8, '금메달 스킨'],
  ['all8', '모두와 친구', '과일 친구 8명을 모두 써 봤어요', 3, (p) => CHARS.every((_, i) => p.ch[i]?.x)],
];
const toasts = [];
function toast(title, text, l) {
  toasts.push([title, text, l]);
  if (toasts.length === 1) nextToast();
}
function nextToast() {
  const [a, b, l] = toasts[0],
    e = document.createElement('div');
  e.className = 'toast';
  e.setAttribute('role', 'status');
  e.innerHTML = '<canvas></canvas><div><b></b><span></span></div>';
  e.querySelector('b').textContent = a;
  e.querySelector('span').textContent = b;
  document.body.append(e);
  drawIcon(e.firstChild, l, { m: 1 });
  sfx('item');
  setTimeout(() => {
    e.remove();
    toasts.shift();
    if (toasts.length) nextToast();
  }, 2600);
}
/** 새로 이룬 업적이 있으면 true. 저장은 부른 쪽에서 한다 */
function checkAch() {
  let got = false;
  for (const [id, name, , l, ok, gift] of ACH)
    if (!prog.ach[id] && ok(prog)) {
      prog.ach[id] = Date.now();
      got = true;
      // 결과 화면이 곧 뜨는 때에는 거기서 한꺼번에 보여 준다(drawGains)
      if ((game || mini)?.done) continue;
      toast('업적 달성! ' + name, gift ? gift + '을 열었어요' : ACH.find((a) => a[0] === id)[2], l);
    }
  return got;
}
/** 한 판(라운드)이 끝날 때마다 내 판의 기록을 더한다 */
function addBoard(b) {
  prog.merges += b.merges;
  prog.sent += b.sent;
  prog.melons += b.melons;
  prog.combo = Math.max(prog.combo, b.maxCombo);
  noteDex(b);
  b.made.forEach((n, i) => (prog.made[i] += n));
  questAdd('merge', b.merges);
  questAdd('peach', b.made[7]);
  questAdd('melon', b.made[9]);
  questAdd('seed', b.sent);
  questAdd('combo', b.maxCombo >= 4 ? 1 : 0);
}
/** 한 경기가 끝났을 때. kind는 OUT의 하나(js/outcome.js). 결과마다 무엇이 쌓이는지는 거기서 정한다 */
function addGame(kind, ch = -1, lv = -1) {
  const before = ch >= 0 ? masterOf(ch).l : 0,
    R = applyOutcome(prog, kind, ch, lv);
  if (R.q) questAdd('game');
  if (R.w) questAdd('win');
  if (ch >= 0 && masterOf(ch).l > before) masterNews(ch, before);
  checkAch();
  saveProg();
}

/* ---------- 오늘의 도전과 타임어택 ---------- */
const TIME_ATTACK = 120;
function startDaily() {
  const k = dayKey();
  startGame('solo', { names: ['나', '오늘 최고'], sub: 'daily', day: k, seed: daySeed(k) });
}
const startTime = () => startGame('solo', { names: ['나', '최고 기록'], sub: 'time', limit: TIME_ATTACK });
/** 오늘의 도전 점수를 저장하고 예전 최고 점수를 돌려준다 */
function saveDaily(k, score) {
  questAdd('daily');
  const old = prog.daily[k] || 0;
  if (!(k in prog.daily)) {
    const y = new Date(k + 'T12:00');
    y.setDate(y.getDate() - 1);
    prog.days = prog.lastDay === dayKey(y) ? prog.days + 1 : 1;
    prog.lastDay = k;
  }
  prog.daily[k] = Math.max(old, score);
  const keys = Object.keys(prog.daily).sort();
  while (keys.length > 60) delete prog.daily[keys.shift()];
  return old;
}

/* ---------- 꾸미기: 스킨 ---------- */
const SKINS = [
  ['기본', null],
  ['꽃', 'suika'],
  ['왕관', 'suika10'],
  ['선글라스', 'c8'],
  ['산타 모자', 'ai3'],
  // 여기부터는 레벨로 열린다(grow.js의 ROAD)
  ['리본', 2],
  ['고양이 귀', 4],
  ['헤드폰', 6],
  ['하트 안경', 12],
  ['유니콘', 18],
  // 이번 주 축제의 별로 열린다(fest.js)
  ['축제 머리띠', 'fest3'],
  ['솜사탕 모자', 'fest16'],
  // 과일 마을 리그에서 이기면 열린다(league.js)
  ['밀짚모자', 'league4'],
  ['금메달', 'league8'],
];
const plainSprites = fruitSprites.map((c) => {
  const d = document.createElement('canvas');
  d.width = c.width;
  d.height = c.height;
  d.getContext('2d').drawImage(c, 0, 0);
  return d;
});
const skinOpen = (i) => (typeof SKINS[i][1] === 'number' ? levelNow().l >= SKINS[i][1] : !SKINS[i][1]) || !!prog.ach[SKINS[i][1]] || (i === 4 && new Date().getMonth() === 11); // 산타 모자는 12월에 모두에게 열린다
function applySkin(k) {
  const pt = (g, ...p) => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.closePath();
    g.fill();
  };
  fruitSprites.forEach((c, l) => {
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(plainSprites[l], 0, 0);
    if (!k || l > 10) return;
    g.translate(SPRITE_HALF, SPRITE_HALF);
    g.lineJoin = 'round';
    if (k === 1) {
      for (let i = 0; i < 5; i++) {
        const a = (i * TAU) / 5 - 0.3;
        g.fillStyle = l === 7 ? '#fff' : '#ff9fc0';
        g.beginPath();
        g.ellipse(56 + Math.cos(a) * 15, -70 + Math.sin(a) * 15, 13, 9, a, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#ffd43b';
      g.beginPath();
      g.arc(56, -70, 9, 0, TAU);
      g.fill();
    } else if (k === 2) {
      g.fillStyle = '#ffcf3a';
      g.strokeStyle = '#d4920b';
      g.lineWidth = 5;
      pt(g, -40, -78, -48, -120, -20, -98, 0, -126, 20, -98, 48, -120, 40, -78);
      g.stroke();
    } else if (k === 3) {
      g.fillStyle = '#1d1b2e';
      for (const x of [-33, 33]) {
        g.beginPath();
        g.roundRect(x - 27, -10, 54, 36, 13);
        g.fill();
      }
      g.fillRect(-10, -4, 20, 7);
      g.fillStyle = '#ffffff55';
      pt(g, -50, -4, -34, -4, -46, 20, -54, 20);
      pt(g, 16, -4, 32, -4, 20, 20, 12, 20);
    } else if (k === 5) {
      // 리본
      g.strokeStyle = '#b81e55';
      g.lineWidth = 5;
      g.fillStyle = l === 1 || l === 2 || l === 6 ? '#ffe27a' : '#ff6f9f';
      for (const s of [-1, 1]) pt(g, 0, -84, s * 24, -112, s * 56, -116, s * 54, -66, s * 26, -66), g.stroke();
      g.fillStyle = l === 1 || l === 2 || l === 6 ? '#ffc93a' : '#ff4d86';
      g.beginPath();
      g.ellipse(0, -87, 13, 16, 0, 0, TAU);
      g.fill();
      g.stroke();
    } else if (k === 6) {
      // 고양이 귀
      for (const s of [-1, 1]) {
        g.fillStyle = FRUITS[l][3];
        g.strokeStyle = '#00000038';
        g.lineWidth = 5;
        pt(g, s * 24, -90, s * 62, -128, s * 80, -56);
        g.stroke();
        g.fillStyle = '#ffc4d4';
        pt(g, s * 39, -88, s * 60, -110, s * 69, -70);
      }
    } else if (k === 7) {
      // 헤드폰
      g.strokeStyle = '#3a3560';
      g.lineWidth = 15;
      g.beginPath();
      g.arc(0, 0, 99, Math.PI + 0.25, -0.25);
      g.stroke();
      g.strokeStyle = '#7f78c8';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(0, 0, 101, Math.PI + 0.35, -0.35);
      g.stroke();
      for (const s of [-1, 1]) {
        g.fillStyle = '#3a3560';
        g.beginPath();
        g.ellipse(s * 93, 2, 17, 30, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#ff7f6b';
        g.beginPath();
        g.ellipse(s * 97, 2, 9, 20, 0, 0, TAU);
        g.fill();
      }
    } else if (k === 8) {
      // 하트 안경
      const heart = (x) => {
        g.beginPath();
        g.moveTo(x, 36);
        g.bezierCurveTo(x - 46, 8, x - 32, -24, x, -6);
        g.bezierCurveTo(x + 32, -24, x + 46, 8, x, 36);
        g.fill();
        g.stroke();
      };
      g.strokeStyle = '#d81f5c';
      g.lineWidth = 6;
      g.fillStyle = '#ff6f9f66';
      heart(-35);
      heart(35);
      g.beginPath();
      g.moveTo(-8, 4);
      g.lineTo(8, 4);
      g.stroke();
    } else if (k === 9) {
      // 유니콘 뿔과 갈기
      ['#ff9fc0', '#ffd66b', '#8fe0b0', '#8fc8ff', '#c3a2ff'].forEach((c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(30 + i * 13, -86 + i * i * 4, 15, 12, 0.5, 0, TAU);
        g.fill();
      });
      g.fillStyle = '#fff2c0';
      g.strokeStyle = '#d9a428';
      g.lineWidth = 5;
      pt(g, -17, -82, 0, -125, 17, -82);
      g.stroke();
      g.lineWidth = 4;
      for (const y of [-93, -105]) {
        g.beginPath();
        g.moveTo(-(125 + y) * 0.34, y + 3);
        g.lineTo((125 + y) * 0.34, y - 3);
        g.stroke();
      }
    } else if (k === 10) {
      // 축제 머리띠: 양쪽에 별이 달려 있다
      g.strokeStyle = '#7a4fd0';
      g.lineWidth = 13;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(0, 6, 97, Math.PI + 0.62, -0.62);
      g.stroke();
      g.strokeStyle = '#b79bf5';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0, 4, 99, Math.PI + 0.75, -0.75);
      g.stroke();
      for (const s of [-1, 1]) {
        // 이 캔버스의 translate는 그림 배율까지 곱하므로(fruits.js) 자리를 직접 더한다
        g.fillStyle = '#ffd34d';
        g.strokeStyle = '#d9930f';
        g.lineWidth = 5;
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * TAU) / 10 - TAU / 4 + s * 0.35,
            r = i % 2 ? 11.5 : 24;
          g.lineTo(s * 60 + Math.cos(a) * r, -88 + Math.sin(a) * r);
        }
        g.closePath();
        g.stroke();
        g.fill();
      }
    } else if (k === 11) {
      // 솜사탕 모자: 막대 위에 부푼 분홍 구름
      g.fillStyle = '#fff6e6';
      g.strokeStyle = '#d8b48a';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(46, -92, 9, 40, 4);
      g.fill();
      g.stroke();
      const puff = [[-46, -74, 24], [-20, -90, 28], [15, -95, 29], [45, -79, 24], [-4, -73, 26], [26, -71, 23]];
      for (const [x, y, r] of puff) (g.fillStyle = '#e97fae'), g.beginPath(), g.arc(x + 2, y + 4, r + 2, 0, TAU), g.fill();
      for (const [x, y, r] of puff) (g.fillStyle = '#ffb3d3'), g.beginPath(), g.arc(x, y, r, 0, TAU), g.fill();
      for (const [x, y, r] of puff.slice(0, 4)) (g.fillStyle = '#ffdcea'), g.beginPath(), g.arc(x - r * 0.28, y - r * 0.3, r * 0.5, 0, TAU), g.fill();
      for (const [x, y, c] of [[-36, -84, '#7fd6ff'], [6, -104, '#fff3a8'], [35, -91, '#9df0c0'], [-8, -80, '#ffffff']]) (g.fillStyle = c), g.beginPath(), g.arc(x, y, 3.6, 0, TAU), g.fill();
    } else if (k === 12) {
      // 밀짚모자
      const hay = g.createLinearGradient(0, -128, 0, -66);
      hay.addColorStop(0, '#ffe7a3');
      hay.addColorStop(1, '#e9b755');
      g.strokeStyle = '#a8732a';
      g.lineWidth = 5;
      g.fillStyle = hay;
      g.beginPath();
      g.ellipse(0, -74, 90, 19, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-47, -76);
      g.bezierCurveTo(-46, -134, 46, -134, 47, -76);
      g.quadraticCurveTo(0, -62, -47, -76);
      g.fill();
      g.stroke();
      g.strokeStyle = '#e5484d';
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(-45, -86);
      g.quadraticCurveTo(0, -72, 45, -86);
      g.stroke();
      g.strokeStyle = '#c98f3a90';
      g.lineWidth = 2.5;
      for (const x of [-26, -9, 9, 26]) g.beginPath(), g.moveTo(x * 1.1, -95), g.quadraticCurveTo(x * 0.9, -110, x * 0.5, -116), g.stroke();
    } else if (k === 13) {
      // 금메달: 어깨에서 내려온 리본과 메달
      g.lineWidth = 15;
      g.lineCap = 'butt';
      for (const s of [-1, 1]) {
        g.strokeStyle = s < 0 ? '#3d7be0' : '#e5484d';
        g.beginPath();
        g.moveTo(s * 84, 24);
        g.quadraticCurveTo(s * 48, 52, 0, 60);
        g.stroke();
      }
      g.fillStyle = '#ffc93a';
      g.strokeStyle = '#b97b0c';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(0, 66, 21, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#fff3b8';
      g.beginPath();
      for (let i = 0; i < 10; i++) g.lineTo(Math.cos((i * TAU) / 10 - TAU / 4) * (i % 2 ? 5.5 : 12), 66 + Math.sin((i * TAU) / 10 - TAU / 4) * (i % 2 ? 5.5 : 12));
      g.closePath();
      g.fill();
    } else if (k === 4) {
      g.fillStyle = '#e02d3f';
      g.beginPath();
      g.moveTo(-58, -76);
      g.quadraticCurveTo(-16, -138, 66, -112);
      g.quadraticCurveTo(44, -92, 56, -72);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.roundRect(-66, -90, 132, 26, 13);
      g.fill();
      g.beginPath();
      g.arc(70, -108, 15, 0, TAU);
      g.fill();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  });
  stonePics.clear();
}
/* ---------- 꾸미기: 계절 배경 ---------- */
const THEMES = { auto: '계절 따라', orchard: '과수원', spring: '봄', summer: '여름', autumn: '가을', winter: '겨울', night: '밤', love: '하트', sunset: '노을', candy: '과자 나라', cloud: '구름 정원', space: '우주 정거장', labo: '과일 연구소', festa: '불꽃 축제' };
const THEME_LV = { sunset: 3, cloud: 7, candy: 8, labo: 11, space: 14 }; // 레벨로 열리는 배경(grow.js의 ROAD)
const themeOpen = (k) => (k === 'festa' ? !!prog.ach.fest8 : THEME_LV[k] ? levelNow().l >= THEME_LV[k] : k !== 'love' || !!prog.ach.s3000 || Object.keys(store.get('suika-rec', {})).length > 0); // 하트는 친구와 한 번이라도 대전하면 열린다
let themeTry = null; // 꾸미기 화면의 작은 그림을 그리는 동안만
const themeNow = () => {
  if (themeTry) return themeTry;
  if (prog.theme !== 'auto') return THEMES[prog.theme] ? prog.theme : 'orchard';
  const m = new Date().getMonth();
  return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
};

/** 작은 그림: 스킨을 잠깐 입혀 수박을 그리고 되돌린다 */
function drawSkinPics(list, ks = list.map((_, i) => i)) {
  const keep = prog.skin;
  list.forEach((c, i) => {
    applySkin((prog.skin = ks[i]));
    drawIcon(c, [10, 7, 9, 4, 6, 7, 4, 10, 2, 9, 1, 7, 4, 10][ks[i]] ?? 10, { m: 1 });
  });
  applySkin((prog.skin = keep));
}
const drawSkinPic = (c, k) => drawSkinPics([c], [k]);
function drawThemePic(c, k) {
  const w = c.clientWidth || 96,
    h = c.clientHeight || 64,
    d = Math.min(3, devicePixelRatio || 1);
  c.width = w * d;
  c.height = h * d;
  themeTry = k === 'auto' ? null : k;
  try {
    const p = backdrop(Math.round(w * 3), Math.round(h * 3), true);
    c.getContext('2d').drawImage(p, 0, 0, c.width, c.height);
  } finally {
    themeTry = null;
  }
}

/* ---------- 도감 화면 ---------- */
const DEX = ['눈이 반짝이는 통통한 막내예요.', '속눈썹이 자랑인 멋쟁이. 둘이 붙어 있는 걸 좋아해요.', '수줍음이 많아서 눈이 마주치면 살짝 피해요.', '느긋하고 차분한 신비주의자예요.', '기운이 넘쳐서 가장 높이 폴짝 뛰어요.', '말수는 적지만 믿음직한 친구예요.', '자신만만해요. 가끔 윙크도 해요.', '볼이 발그레한 다정한 친구. 곁에 있는 과일을 늘 챙겨요.', '안경 쓴 척척박사. 다음 과일을 다 알고 있대요.', '느리고 포근해요. 곁에 있으면 마음이 놓여요.', '모두가 되고 싶어 하는 늠름한 대장이에요.'];
let dexTab = 'fruit';
function openDex(tab = dexTab) {
  dexTab = tab;
  showScreen('dex');
  for (const b of $('dxTabs').children) b.setAttribute('aria-pressed', b.dataset.t === tab);
  const el = $('dxBody');
  if (tab === 'fruit') {
    el.className = 'dxf';
    el.innerHTML = FRUITS.slice(0, 11).map(([n], l) => { const seen = l < 5 || prog.made[l] > 0; return `<button class="${seen ? '' : 'no'}" data-l="${l}"><canvas></canvas><div><b>${seen ? n : '???'}</b><small>${seen ? DEX[l] : `${FRUITS[l - 1][0]} 두 개를 합치면 만나요`}</small><i>${l ? `만든 수 ${prog.made[l]}개` : ''}</i></div></button>`; }).join('');
    el.querySelectorAll('canvas').forEach((c, l) => drawIcon(c, l, { m: 0 }));
  } else if (tab === 'found') {
    drawFoundDex(el);
  } else if (tab === 'ach') {
    el.className = 'dxa';
    el.innerHTML = `<p class="sub">${ACH.filter((a) => prog.ach[a[0]]).length} / ${ACH.length}개 달성</p>` + ACH.map(([id, n, d, , , gift]) => `<div${prog.ach[id] ? '' : ' class="no"'}><canvas></canvas><div><b>${n}</b><small>${d}</small>${gift ? `<i>선물: ${gift}</i>` : ''}</div></div>`).join('');
    el.querySelectorAll('canvas').forEach((c, i) => drawIcon(c, ACH[i][3], { m: prog.ach[ACH[i][0]] ? 1 : 0 }));
  } else if (tab === 'char') {
    el.className = 'dxa';
    el.innerHTML = CHARS.map((c, i) => { const m = masterOf(i), r = prog.ch[i] || { g: 0, w: 0 }; return `<div><canvas></canvas><div><b>${c.name} <em>Lv ${m.l}</em></b><small>${r.g}경기 ${r.w}승</small><u><s style="width:${m.to ? ((m.x - m.from) / (m.to - m.from)) * 100 : 100}%;background:${c.c}"></s></u></div></div>`; }).join('');
    el.querySelectorAll('canvas').forEach((c, i) => drawChar(c, i, 1));
  } else if (tab === 'deco') {
    el.className = 'dxd';
    const why = (v) => (typeof v === 'number' ? `Lv ${v}에 열려요` : `업적 "${ACH.find((q) => q[0] === v)?.[1]}"`);
    el.innerHTML = `<h2>과일 스킨</h2><div class="opts pics">${SKINS.map(([n, id], i) => `<button data-s="${i}" aria-pressed="${prog.skin === i}"${skinOpen(i) ? '' : ' disabled'}><canvas></canvas><b>${n}</b>${skinOpen(i) ? '' : `<small>${why(id)}</small>`}</button>`).join('')}</div><h2>배경</h2><div class="opts pics land_">${Object.entries(THEMES).map(([k, n]) => `<button data-b="${k}" aria-pressed="${prog.theme === k}"${themeOpen(k) ? '' : ' disabled'}><canvas></canvas><b>${n}</b>${themeOpen(k) ? '' : `<small>${THEME_LV[k] ? why(THEME_LV[k]) : '친구와 대전하면 열려요'}</small>`}</button>`).join('')}</div>`;
    drawSkinPics([...el.querySelectorAll('[data-s] canvas')]);
    el.querySelectorAll('[data-b]').forEach((b) => drawThemePic(b.firstChild, b.dataset.b));
  } else {
    el.className = 'dxs';
    const f = friendsList();
    const rows = [['한 게임', prog.games + '판'], ['대전 승리', prog.wins + '번'], ['과일 합치기', prog.merges.toLocaleString() + '번'], ['가장 긴 콤보', prog.combo + '콤보'], ['만든 수박', prog.made[10] + '개'], ['보낸 수박씨', prog.sent + '개'], ['오늘의 도전', prog.days + '일 연속']];
    el.innerHTML = rows.map(([a, b]) => `<div class="r"><span>${a}</span><b>${b}</b></div>`).join('') + (f.length ? '<h2>친구와의 기록</h2>' : '') + f.map(() => '<div class="fr"></div>').join('');
    el.querySelectorAll('.fr').forEach((e, i) => friendCard(e, f[i].n, f[i]));
  }
}
$('dxTabs').onclick = (e) => {
  const t = e.target.closest('[data-t]')?.dataset.t;
  if (t) openDex(t);
};
$('dxBack').onclick = () => showScreen('home');
$('dxBody').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.l) return openFruit(+b.dataset.l);
  if (b.dataset.ff) return (foundFilter = b.dataset.ff), drawFoundDex($('dxBody'));
  if (b.dataset.s) applySkin((prog.skin = +b.dataset.s));
  if (b.dataset.b) (prog.theme = b.dataset.b), backdropCache.clear(), (document.documentElement.dataset.season = themeNow()), readColors(), drawScene();
  if (b.dataset.s || b.dataset.b) saveProg(), openDex('deco');
};

/* ---------- 둘만의 기록과 함께하는 미션 ---------- */
// [이름, 목표, 값] 두 사람의 기록을 합쳐서 채운다
const DUO = [
  ['같이 5경기 하기', 5, (e) => playedWith(e)],
  ['둘이 합쳐 합체 1,000번', 1000, (e) => e.co?.m || 0],
  ['둘이 합쳐 멜론 10개', 10, (e) => e.co?.l || 0],
  ['둘이 합쳐 수박 3개', 3, (e) => e.co?.w || 0],
  ['같이 30경기 하기', 30, (e) => playedWith(e)],
];
/** 함께 한 판 수. 겨룬 판과 협동한 판을 모두 센다 */
const playedWith = (e) => e.r[0] + e.r[1] + e.r[2] + (e.co?.p | 0);
/** 라운드가 끝날 때 두 사람의 합체·멜론·수박 수를 더한다. 상대 것은 상대가 보내 준 값(c) */
function addDuo(who, b, c) {
  const n = (x) => Math.max(0, Math.min(2000, x | 0)),
    old = friendOf(who) || { r: [0, 0, 0] },
    was = DUO.map(([, goal, f]) => f(old) >= goal),
    now = editRec(who, (e) => {
      const co = (e.co ||= { m: 0, l: 0, w: 0 });
      co.m += b.merges + n(c?.[0]);
      co.l += b.made[9] + n(c?.[1]);
      co.w += b.made[10] + n(c?.[2]);
      co.p = (co.p || 0) + 1;
      co.t = (co.t || 0) + Math.max(0, Math.min(3600, Math.round(game.t)));
    });
  DUO.forEach(([t, goal, f], i) => !was[i] && f(now) >= goal && toast('함께 해냈어요!', t, 7));
}
/** 이긴 쪽의 연승을 센다. 0 나, 1 상대, 2 무승부 */
const addStreak = (who, w) => editRec(who, (e) => (e.st = w > 1 ? null : e.st?.w === w ? { w, n: e.st.n + 1 } : { w, n: 1 })).st;
const streakText = (st) => (!st || st.n < 2 ? '' : st.w ? `상대가 ${st.n}연승 중` : `내가 ${st.n}연승 중`);
function friendCard(el, nick, e) {
  const next = DUO.find(([, g, f]) => f(e) < g),
    v = next && next[2](e);
  el.innerHTML = '<b></b><span></span><small></small><u><s></s></u><em class="bond"></em>';
  el.children[0].textContent = nick;
  el.lastChild.textContent = bondWith(e).name;
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.onclick = el.onkeydown = (ev) => (!ev.key || ev.key === 'Enter') && openPal(e.key);
  el.children[1].textContent = [e.r[0] + e.r[1] + e.r[2] || !e.co?.p ? recordText(e.r) : `협동 ${e.co.p}판`, streakText(e.st)].filter(Boolean).join(' · ');
  el.children[2].textContent = next ? `함께 미션: ${next[0]} (${v}/${next[1]})` : '함께 미션을 모두 해냈어요!';
  el.querySelector('s').style.width = next ? (v / next[1]) * 100 + '%' : '100%';
}

/* ---------- 첫 화면 단추 ---------- */
function drawQuick() {
  const k = dayKey(),
    d = prog.daily[k];
  $('qDay').querySelector('small').textContent = d ? `오늘 ${d}점` : prog.lastDay && prog.days > 1 ? `${prog.days}일 연속 중` : '모두 같은 순서';
  $('qDay').classList.toggle('new', !d);
  $('qTime').querySelector('small').textContent = getBest('time') ? `최고 ${getBest('time')}점` : '2분 승부';
  drawQuestBtn();
  const L = levelNow();
  $('chipX').style.width = ((L.xp - L.from) / (L.to - L.from)) * 100 + '%';
}
$('qDay').onclick = () => withTutorial(startDaily);
$('qTime').onclick = () => withTutorial(startTime);
$('qDex').onclick = () => openDex('fruit');
$('share').onclick = () => sendDare($('share'));
/** 저장된 스킨과 배경을 지금도 쓸 수 있는지. 레벨(levelNow)을 알아야 하므로 profile.js가 부른다.
 *  v25~v26은 여기서 바로 확인하다가, 레벨 보상을 고른 사람은 게임이 켜지지 않았다 */
function checkWear() {
  // 지난번에 켜지다 멈췄다면 꾸미기 때문일 수 있다. 저장까지 해야 다음에 또 멈추지 않는다
  if (window.safeBoot) (prog.skin = 0), (prog.theme = 'auto'), saveProg();
  if (!SKINS[prog.skin] || !skinOpen(prog.skin)) prog.skin = 0;
  if (!THEMES[prog.theme] || !themeOpen(prog.theme)) prog.theme = 'auto';
}
if (checkAch()) saveProg();
