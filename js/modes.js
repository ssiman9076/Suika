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
    how: ['판 하나를 <b>둘이 번갈아</b> 채워요.', '내 차례에만 떨어뜨릴 수 있고, 상대가 조준하는 것도 보여요.', '미션을 이루면 별을 받고, 별이 모이면 특별한 수박이 열려요.'],
  },
  help: {
    name: '서로 돕기', short: '서로 돕기', f: 20, rule: 'coop', max: 2, neo: 1, sub: '각자 판에서 과일을 주고받아요 · 2명',
    how: ['각자 자기 판을 채우면서 <b>필요한 과일을 부탁</b>해요.', '내 과일을 친구에게 보낼 수 있고, 바쁘면 받지 않을 수도 있어요.', '한 명이라도 선을 넘으면 함께 져요.'],
  },
  omok: {
    name: '과일 오목', short: '오목', f: 4, max: 4, sub: '다섯 개를 먼저 이으면 승리 · 4명까지',
    how: ['판을 누르면 놓을 자리가 보이고, <b>여기에 두기</b>를 누르면 놓여요.', '손가락을 댄 채 움직이면 돋보기로 가려진 자리가 보여요.', '가로, 세로, 대각선으로 다섯 개 이상 먼저 이으면 이겨요. 금지된 수는 없어요.'],
  },
};
const GONE = { run: '과일 달리기', tower: '과일탑 쌓기' }; // 없앤 게임. 옛 버전 방장이 고른 방에 들어왔을 때 알려 준다
const PROTO = 24; // 새 놀이를 할 수 있는 버전이라는 표시. 방에 들어올 때 서로 알린다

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
  const M = MODES[kind],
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
      ? modeRow('online', 6, '온라인으로 친구와', '2명부터 4명까지', 1) + modeRow('local', 7, '한 폰으로 둘이', '번갈아 놓아요') + modeRow('ai0', 0, '컴퓨터 · 쉬움', '천천히 배워요' + rec('ai0')) + modeRow('ai1', 4, '컴퓨터 · 보통', '제법 잘 막아요' + rec('ai1')) + modeRow('ai2', 10, '컴퓨터 · 어려움', '이기는 길을 찾아내요' + rec('ai2'))
      : co
        ? modeRow('online', 7, '온라인으로 친구와', '각자 폰으로 함께', 1) + modeRow('local', 3, '한 폰으로 둘이', kind === 'coop' ? '번갈아 떨어뜨려요' : '마주 앉아 주고받아요') + modeRow('ai', 4, '컴퓨터 친구와', '혼자서도 연습할 수 있어요')
        : modeRow('online', 7, '온라인으로 친구와', M.max > 2 ? '2명부터 4명까지' : '둘이서 겨뤄요', 1) + modeRow('solo', 9, '혼자 하기', best ? `최고 ${best}점` : kind === 'lab' ? '새 과일을 발견해요' : '기록에 도전해요') + modeRow('ai', 4, '컴퓨터와 대결', '난이도를 골라요') + modeRow('local', 3, '한 폰으로 둘이', '마주 앉아 겨뤄요');
  for (const c of $('mhM').querySelectorAll('canvas')) drawIcon(c, +c.dataset.f);
}
$('mhTabs').onclick = (e) => {
  const k = e.target.closest('[data-k]')?.dataset.k;
  if (k) openMode(k);
};
$('mhM').onclick = (e) => {
  const m = e.target.closest('[data-m]')?.dataset.m,
    kind = modeAt;
  if (!m) return;
  if (m === 'online') {
    match.gm = kind;
    showScreen('lobby');
    return lobbyDraw();
  }
  if (kind === 'omok') {
    const me = { id: 'me', n: m === 'local' ? '1번' : '나', c: myChar },
      other = (myChar + 1) % CHARS.length;
    if (m === 'local') startOmok('local', { seats: [me, { id: 'p2', n: '2번', c: other }] });
    else startOmok('ai', { seats: [me, { id: 'b0', n: OMOK_AI[m[2]], c: other }], lv: +m[2] });
    return;
  }
  if (kind === 'coop' || kind === 'help') return startCoop(kind, m, { mission: coopMission });
  if (m === 'solo') return startGame('solo', { names: ['나', '최고 기록'], sub: kind, rule: MODES[kind].rule });
  if (m === 'local') return startLocal(MODES[kind].rule, 'mhome');
  openLevels(MODES[kind].rule, 'mhome');
};
$('mhBack').onclick = () => showScreen('home');
$('newMenu').onclick = (e) => {
  const k = e.target.closest('[data-k]')?.dataset.k;
  if (k) openMode(k);
};
$('mOmok').onclick = () => openMode('omok');
