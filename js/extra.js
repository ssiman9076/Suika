/**
 * 쌓이는 재미: 오늘의 도전, 타임어택, 도감, 업적, 캐릭터 숙련도, 꾸미기(스킨과 배경), 친구와의 기록
 * 모두 이 기기(localStorage)에만 저장하고, 광고나 결제는 없다. 예전 기록(suika-best, suika-rec)은 그대로 쓴다
 */
const PROG0 = { games: 0, wins: 0, losses: 0, streak: 0, bestStreak: 0, merges: 0, melons: 0, combo: 0, sent: 0, made: [], ch: {}, ach: {}, daily: {}, days: 0, lastDay: '', skin: 0, theme: 'auto' };
const prog = JSON.parse(JSON.stringify(PROG0));
{
  // 예전 버전이나 망가진 저장값에서도 종류가 맞는 것만 가져온다
  const old = store.get('suika-prog', {});
  if (old && typeof old === 'object')
    for (const k in old)
      if (!(k in PROG0) || (typeof old[k] === typeof PROG0[k] && Array.isArray(old[k]) === Array.isArray(PROG0[k]) && old[k] !== null)) prog[k] = old[k];
}

for (let i = 0; i < 11; i++) prog.made[i] = +prog.made[i] || 0;
const saveProg = () => store.set('suika-prog', prog);
/** 내 기기 날짜(자정에 바뀐다) */
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daySeed = (k) => [...('suika' + k)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

/* ---------- 캐릭터 숙련도 ---------- */
const MASTER = [0, 3, 8, 16, 30, 50, 80, 120, 170, 240]; // 레벨마다 필요한 경험치(한 경기 1, 이기면 3)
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
function checkAch() {
  for (const [id, name, , l, ok, gift] of ACH)
    if (!prog.ach[id] && ok(prog)) {
      prog.ach[id] = Date.now();
      // 결과 화면이 곧 뜨는 때에는 거기서 한꺼번에 보여 준다(drawGains)
      if ((game || mini)?.done) continue;
      toast('업적 달성! ' + name, gift ? gift + '을 열었어요' : ACH.find((a) => a[0] === id)[2], l);
    }
}
/** 한 판(라운드)이 끝날 때마다 내 판의 기록을 더한다 */
function addBoard(b) {
  prog.merges += b.merges;
  prog.sent += b.sent;
  prog.melons += b.melons;
  prog.combo = Math.max(prog.combo, b.maxCombo);
  b.made.forEach((n, i) => (prog.made[i] += n));
}
/** 한 경기가 끝났을 때. win: 이겼는지(혼자 하기는 null) */
function addGame(win, ch = -1, lv = -1) {
  prog.games++;
  if (win) prog.wins++, (prog.bestStreak = Math.max(prog.bestStreak, ++prog.streak));
  else if (win === false) prog.losses++, (prog.streak = 0);
  if (win && lv >= 0) prog['ai' + lv] = (prog['ai' + lv] || 0) + 1;
  if (ch >= 0) {
    const before = masterOf(ch).l,
      c = (prog.ch[ch] ||= { x: 0, w: 0, g: 0 });
    c.g++;
    c.x += win ? 3 : 1;
    if (win) c.w++;
    if (masterOf(ch).l > before) mark ? mark.up.push(['더 친해졌어요', `${CHARS[ch].name} 숙련도 ${masterOf(ch).l}`, CHARS[ch].f]) : toast(CHARS[ch].name + ' 숙련도 ' + masterOf(ch).l, '더 친해졌어요!', CHARS[ch].f);
  }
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
const shareText = async (t, btn) => {
  try {
    if (navigator.share) await navigator.share({ text: t });
    else {
      await navigator.clipboard.writeText(t);
      btn.textContent = '복사했어요';
    }
  } catch (e) {
    if (e.name !== 'AbortError') btn.textContent = '공유하지 못했어요';
  }
};

/* ---------- 꾸미기: 스킨 ---------- */
const SKINS = [
  ['기본', null],
  ['꽃', 'suika'],
  ['왕관', 'suika10'],
  ['선글라스', 'c8'],
  ['산타 모자', 'ai3'],
];
const plainSprites = fruitSprites.map((c) => {
  const d = document.createElement('canvas');
  d.width = c.width;
  d.height = c.height;
  d.getContext('2d').drawImage(c, 0, 0);
  return d;
});
const skinOpen = (i) => !SKINS[i][1] || !!prog.ach[SKINS[i][1]] || (i === 4 && new Date().getMonth() === 11); // 산타 모자는 12월에 모두에게 열린다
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
const THEMES = { auto: '계절 따라', orchard: '과수원', spring: '봄', summer: '여름', autumn: '가을', winter: '겨울', night: '밤', love: '하트' };
const themeOpen = (k) => k !== 'love' || !!prog.ach.s3000 || Object.keys(store.get('suika-rec', {})).length > 0; // 하트는 친구와 한 번이라도 대전하면 열린다
const themeNow = () => {
  if (prog.theme !== 'auto') return prog.theme;
  const m = new Date().getMonth();
  return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
};

/* ---------- 도감 화면 ---------- */
const DEX = ['눈이 반짝이는 통통한 막내예요.', '속눈썹이 자랑인 멋쟁이. 둘이 붙어 있는 걸 좋아해요.', '수줍음이 많아서 눈이 마주치면 살짝 피해요.', '느긋하고 차분한 신비주의자예요.', '기운이 넘쳐서 가장 높이 폴짝 뛰어요.', '말수는 적지만 믿음직한 친구예요.', '자신만만해요. 가끔 윙크도 해요.', '부끄러움이 많아서 볼이 늘 발그레해요.', '안경 쓴 척척박사. 다음 과일을 다 알고 있대요.', '느리고 포근해요. 곁에 있으면 마음이 놓여요.', '모두가 되고 싶어 하는 늠름한 대장이에요.'];
let dexTab = 'fruit';
function openDex(tab = dexTab) {
  dexTab = tab;
  showScreen('dex');
  for (const b of $('dxTabs').children) b.setAttribute('aria-pressed', b.dataset.t === tab);
  const el = $('dxBody');
  if (tab === 'fruit') {
    el.className = 'dxf';
    el.innerHTML = FRUITS.slice(0, 11).map(([n], l) => { const seen = l < 5 || prog.made[l] > 0; return `<div${seen ? '' : ' class="no"'}><canvas></canvas><div><b>${seen ? n : '???'}</b><small>${seen ? DEX[l] : '아직 만들지 못했어요'}</small><i>${l ? `만든 수 ${prog.made[l]}개` : ''}</i></div></div>`; }).join('');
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
    const lock = (id) => ACH.find((a) => a[0] === id)?.[1];
    el.innerHTML = `<h2>과일 스킨</h2><div class="opts">${SKINS.map(([n, id], i) => `<button data-s="${i}" aria-pressed="${prog.skin === i}"${skinOpen(i) ? '' : ' disabled'}>${n}${skinOpen(i) ? '' : `<small>업적 "${lock(id)}"</small>`}</button>`).join('')}</div><canvas id="dxP"></canvas><h2>배경</h2><div class="opts">${Object.entries(THEMES).map(([k, n]) => `<button data-b="${k}" aria-pressed="${prog.theme === k}"${themeOpen(k) ? '' : ' disabled'}>${n}${themeOpen(k) ? '' : '<small>친구와 대전하면 열려요</small>'}</button>`).join('')}</div>`;
    const c = $('dxP'),
      d = Math.min(3, devicePixelRatio || 1);
    c.width = c.clientWidth * d;
    c.height = c.clientHeight * d;
    const g = c.getContext('2d'),
      k = c.width / 440;
    g.scale(k, k);
    g.drawImage(backdrop(440, Math.round(c.height / k), true), 0, 0, 440, c.height / k);
    [10, 7, 4, 2].forEach((l, i) => drawFruit(g, l, [80, 210, 312, 390][i], c.height / k - [70, 56, 42, 30][i], [66, 52, 38, 26][i], 0, { m: 1 }));
  } else {
    el.className = 'dxs';
    const f = Object.entries(store.get('suika-rec', {})).sort((a, b) => b[1].at - a[1].at);
    const rows = [['한 게임', prog.games + '판'], ['대전 승리', prog.wins + '번'], ['과일 합치기', prog.merges.toLocaleString() + '번'], ['가장 긴 콤보', prog.combo + '콤보'], ['만든 수박', prog.made[10] + '개'], ['보낸 수박씨', prog.sent + '개'], ['오늘의 도전', prog.days + '일 연속']];
    el.innerHTML = rows.map(([a, b]) => `<div class="r"><span>${a}</span><b>${b}</b></div>`).join('') + (f.length ? '<h2>친구와의 기록</h2>' : '') + f.map(() => '<div class="fr"></div>').join('');
    el.querySelectorAll('.fr').forEach((e, i) => friendCard(e, f[i][0], f[i][1]));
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
  if (b.dataset.ff) return (foundFilter = b.dataset.ff), drawFoundDex($('dxBody'));
  if (b.dataset.s) applySkin((prog.skin = +b.dataset.s));
  if (b.dataset.b) (prog.theme = b.dataset.b), backdropCache.clear(), (document.documentElement.dataset.season = themeNow()), readColors(), drawScene();
  if (b.dataset.s || b.dataset.b) saveProg(), openDex('deco');
};

/* ---------- 둘만의 기록과 함께하는 미션 ---------- */
// [이름, 목표, 값] 두 사람의 기록을 합쳐서 채운다
const DUO = [
  ['같이 5경기 하기', 5, (e) => (e.r[0] + e.r[1] + e.r[2])],
  ['둘이 합쳐 합체 1,000번', 1000, (e) => e.co?.m || 0],
  ['둘이 합쳐 멜론 10개', 10, (e) => e.co?.l || 0],
  ['둘이 합쳐 수박 3개', 3, (e) => e.co?.w || 0],
  ['같이 30경기 하기', 30, (e) => (e.r[0] + e.r[1] + e.r[2])],
];
/** 라운드가 끝날 때 두 사람의 합체·멜론·수박 수를 더한다. 상대 것은 상대가 보내 준 값(c) */
function addDuo(nick, b, c) {
  const all = store.get('suika-rec', {}),
    e = (all[nick] ||= { r: [0, 0, 0], at: Date.now() }),
    n = (x) => Math.max(0, Math.min(2000, x | 0)),
    co = (e.co ||= { m: 0, l: 0, w: 0 }),
    was = DUO.map(([, goal, f]) => f(e) >= goal);
  co.m += b.merges + n(c?.[0]);
  co.l += b.made[9] + n(c?.[1]);
  co.w += b.made[10] + n(c?.[2]);
  store.set('suika-rec', all);
  DUO.forEach(([t, goal, f], i) => !was[i] && f(e) >= goal && toast('함께 해냈어요!', t, 7));
}
/** 이긴 쪽의 연승을 센다. 0 나, 1 상대, 2 무승부 */
function addStreak(nick, w) {
  const all = store.get('suika-rec', {}),
    e = all[nick];
  if (!e) return null;
  e.st = w > 1 ? null : e.st?.w === w ? { w, n: e.st.n + 1 } : { w, n: 1 };
  store.set('suika-rec', all);
  return e.st;
}
const streakText = (st) => (!st || st.n < 2 ? '' : st.w ? `상대가 ${st.n}연승 중` : `내가 ${st.n}연승 중`);
function friendCard(el, nick, e) {
  const next = DUO.find(([, g, f]) => f(e) < g),
    v = next && next[2](e);
  el.innerHTML = '<b></b><span></span><small></small><u><s></s></u>';
  el.children[0].textContent = nick;
  el.children[1].textContent = [recordText(e.r), streakText(e.st)].filter(Boolean).join(' · ');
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
  const L = levelNow();
  $('chipX').style.width = ((L.xp - L.from) / (L.to - L.from)) * 100 + '%';
}
$('qDay').onclick = () => withTutorial(startDaily);
$('qTime').onclick = () => withTutorial(startTime);
$('qDex').onclick = () => openDex('fruit');
$('share').onclick = () => game && shareText(`후르츠팡팡 오늘의 도전(${game.o.day}) ${game.me.score}점! 같은 과일 순서로 겨뤄 봐요\n${location.origin + location.pathname}?daily=1`, $('share'));
if (!SKINS[prog.skin] || !skinOpen(prog.skin)) prog.skin = 0;
if (!THEMES[prog.theme] || !themeOpen(prog.theme)) prog.theme = 'auto';
checkAch();
