/**
 * 과일 마을 리그: 혼자서도 목표가 있는 대전. 과일 친구 여덟 명을 차례로 만나 3판 2선승으로 겨룬다.
 * 상대마다 실력과 버릇이 다르고, 이기면 다음 상대가 열린다. 상대마다 별 세 개(이기기, 2:0으로 이기기, 저마다의 목표)를 모은다.
 * 이긴 기록은 suika-best의 'lg0a'(첫 상대의 첫째 별)처럼 1로 남는다. 기기를 바꿔도 합쳐지고, 잃지 않는다
 */
/** 저마다의 목표. ok는 그 경기의 기록(battle.js의 mark)을 본다 */
const LG_GOALS = {
  seed: (n) => [`수박씨 ${n}개 보내기`, (m) => m.sent >= n],
  combo: (n) => [`${n}콤보 이어 보기`, (m) => m.combo >= n],
  top: (l) => [`${FRUITS[l][0]} 만들기`, (m) => m.top >= l],
  sp: (n) => [`필살기 ${n}번 쓰기`, (m) => (m.n.special || 0) >= n],
};
/**
 * 상대. ch 과일 친구, lv는 LEVELS와 같은 꼴(두는 간격, 실수, 똑똑함, 엉뚱하게 놓을 확률)이고 자동 대전으로 맞췄다(docs/BALANCE_REPORT.md)
 *   twist 그 상대만의 규칙. event 내내 이어지는 판 이벤트, items 들고 오는 아이템, sp 필살 게이지가 차는 빠르기, fill 처음 게이지, guard 처음 막아 내는 시간(초)
 */
const RIVALS = [
  { ch: 6, name: '콩알 닌자', lv: [3, 300, 0, 0.85], goal: LG_GOALS.seed(30), hi: '살살 할게요. 따라와 봐요!', win: '꽤 하는데요? 다음 상대는 만만치 않아요.', lose: '아직은 내가 더 빨라요!' },
  { ch: 7, name: '새내기 셰프', lv: [2.2, 280, 0, 0.78], items: [5, 9], twist: '라운드마다 아이템 두 개를 들고 와요', goal: LG_GOALS.combo(5), hi: '오늘의 요리는 수박씨 볶음이에요.', win: '졌지만 맛있는 한 판이었어요.', lose: '간이 딱 맞았네요!' },
  { ch: 3, name: '구름 요정', lv: [1.9, 180, 0, 0.58], event: 'small', until: 60, twist: '처음 1분은 꼬마 과일만 나와요', goal: LG_GOALS.top(7), hi: '작은 것도 모이면 커진답니다.', win: '당신에게 행운이 따랐네요.', lose: '행운은 내 편이었어요.' },
  { ch: 1, name: '불꽃 귤', lv: [2, 200, 0, 0.6], sp: 1.3, twist: '필살기가 훨씬 빨리 차요', goal: LG_GOALS.seed(70), hi: '터질 준비 됐어요?', win: '으악, 내가 터져 버렸어요!', lose: '펑! 시원하죠?' },
  { ch: 2, name: '얼음성 기사', lv: [1.5, 70, 1, 0.24], event: 'slip', twist: '판이 내내 미끌미끌해요', goal: LG_GOALS.sp(5), hi: '이 방패를 넘을 수 있겠소?', win: '훌륭한 승부였소.', lose: '방패는 오늘도 튼튼하오.' },
  { ch: 4, name: '숲속 마법사', lv: [1.6, 80, 1, 0.26], event: 'tilt', twist: '판이 이쪽저쪽으로 기울어요', goal: LG_GOALS.combo(6), hi: '세상을 살짝 기울여 볼까요?', win: '마법보다 센 솜씨군요.', lose: '수리수리 마수리!' },
  { ch: 5, name: '성문 대장', lv: [1.55, 50, 1, 0.16], guard: 12, twist: '라운드마다 처음 12초는 공격을 막아요', goal: LG_GOALS.top(8), hi: '여기서부터는 아무나 못 지나가요.', win: '통과! 챔피언이 기다려요.', lose: '돌아가서 더 연습하고 와요.' },
  { ch: 0, name: '챔피언 수박왕', lv: [1.5, 40, 1, 0.12], rule: 'chaos', fill: 50, twist: '환경이 계속 바뀌고, 필살기를 반쯤 채우고 시작해요', goal: LG_GOALS.top(9), hi: '드디어 왔군요. 기다렸어요!', win: '새 챔피언이 태어났어요!', lose: '왕관은 아직 내 거예요.' },
];
const lgHas = (i, k) => !!getBest('lg' + i + k),
  lgStars = (i) => ['a', 'b', 'c'].filter((k) => lgHas(i, k)).length;
/** 지금 도전할 상대: 아직 못 이긴 첫 상대. 모두 이겼으면 마지막 상대 */
const lgNext = () => {
  const i = RIVALS.findIndex((_, i) => !lgHas(i, 'a'));
  return i < 0 ? RIVALS.length - 1 : i;
};
/**
 * 같은 상대에게 거듭 지면 과일 친구들이 응원하러 온다: 진 횟수(0~4)만큼 줄이 내 쪽으로 당겨진 채 라운드를 시작한다.
 * 이 기기에만 적어 두고, 이기거나 다른 상대에게 지면 잊는다. 상대를 느리게 하거나 처음에 공격을 막아 주는 것은 재 보니 도움이 되지 않았다(docs/BALANCE_REPORT.md)
 */
const LG_CHEER = 60, // 진 경기 하나에 미리 받는 점수
  lgLost = (i) => {
    const t = store.get('fp-lgtry', null);
    return t?.i === i ? Math.max(0, Math.min(4, t.n | 0)) : 0;
  },
  lgLevel = (R) => [R.name, '', CHARS[R.ch].f, ...R.lv];

/* ---------- 리그 화면 ---------- */
function openLeague(at = lgNext()) {
  showScreen('league');
  const now = lgNext(),
    done = leagueWins();
  $('lgSum').textContent = `${done} / ${RIVALS.length}명 · 별 ${leagueStars()}`;
  $('lgBar').style.width = (done / RIVALS.length) * 100 + '%';
  $('lgList').innerHTML = RIVALS.map((R, i) => {
    const open = i <= now,
      on = i === at;
    return `<div class="${open ? '' : 'no'}${on ? ' now' : ''}" style="--c:${CHARS[R.ch].c}"><button data-g="${i}"${open ? '' : ' disabled'} aria-expanded="${on}"><canvas></canvas><span><small>${i === RIVALS.length - 1 ? '챔피언' : i + 1 + '번째'}</small><b>${open ? R.name : '???'}</b></span><em role="img" aria-label="별 ${lgStars(i)}개">${['a', 'b', 'c'].map((k) => `<i class="${lgHas(i, k) ? 'on' : ''}">${STAR}</i>`).join('')}</em></button>${
      on
        ? `<div class="more"><p class="say"></p>${R.twist ? `<p class="tw"></p>` : ''}${lgLost(i) ? `<p class="tw soft">친구들이 응원해요! 줄을 ${LG_CHEER * lgLost(i)}점 당겨 놓고 시작해요</p>` : ''}<ul>${[['a', '이기기'], ['b', '2 대 0으로 이기기'], ['c', R.goal[0]]].map(([k, t]) => `<li class="${lgHas(i, k) ? 'on' : ''}">${STAR}<span>${t}</span></li>`).join('')}</ul><button class="go" data-go="${i}">${lgHas(i, 'a') ? '다시 겨루기' : '도전하기'}</button></div>`
        : ''
    }</div>`;
  }).join('');
  [...$('lgList').children].forEach((e, i) => {
    const R = RIVALS[i];
    drawChar(e.querySelector('canvas'), R.ch, i <= now ? (lgHas(i, 'a') ? 0 : 1) : 0);
    const s = e.querySelector('.say'),
      t = e.querySelector('.tw:not(.soft)');
    if (s) s.textContent = `“${R.hi}”`;
    if (t) t.textContent = R.twist;
  });
  // 지금 상대가 보이면 그대로 둔다. 위의 뒤로 단추가 괜히 밀려나지 않게
  $('lgList').querySelector('.now')?.scrollIntoView({ block: 'nearest' });
}
$('lgList').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.go) return withTutorial(() => pickRival(+b.dataset.go));
  sfx('click');
  openLeague(+b.dataset.g);
};
$('lgBack').onclick = () => openLevels();
/** 과일 친구를 고르고 시작한다 */
const pickRival = (i) =>
  pickChar('과일 친구를 골라요', `상대: ${RIVALS[i].name}`, (ch) => {
    myChar = ch;
    store.set('suika-ch', ch);
    startRival(i);
  }, 'league', false);
function startRival(i) {
  const R = RIVALS[i];
  wins = [0, 0];
  newSeries([myChar, R.ch]);
  startGame('ai', { names: ['나', R.name], lv: lgLevel(R), rule: R.rule || 'pang', sub: 'league', lg: i, event: R.event });
}
/** 라운드가 시작될 때 그 상대만의 규칙을 건다(game.js의 startGame이 부른다) */
function rivalTwist(me, op, i) {
  const R = RIVALS[i];
  me.score = LG_CHEER * lgLost(i);
  if (R.until) me.evEnd = op.evEnd = R.until;
  if (R.items) op.items = [...op.items, ...R.items].slice(0, 3);
  if (R.sp) op.spRate = op.spRate.map((v) => v * R.sp);
  if (R.fill) op.sp = R.fill;
  if (R.guard) op.guard = R.guard;
}
/** 경기가 끝났을 때: 별을 남기고 결과 화면의 글을 바꾼다. w 0이면 이김 */
function endRival(w) {
  const i = game.o.lg,
    R = RIVALS[i],
    had = ['a', 'b', 'c'].map((k) => lgHas(i, k)),
    got = [w === 0, w === 0 && !series.wins[1], w === 0 && R.goal[1](mark)],
    was = leagueWins();
  store.set('fp-lgtry', w ? { i, n: lgLost(i) + 1 } : null);
  ['a', 'b', 'c'].forEach((k, j) => got[j] && saveBest('lg' + i + k, 1));
  const now = had.map((v, j) => v || got[j]);
  $('eT').textContent = w ? '아쉽게 졌어요' : i === RIVALS.length - 1 ? '리그 챔피언이에요!' : `${R.name}에게 이겼어요!`;
  $('eS').textContent = `“${w ? R.lose : R.win}”`;
  $('eStars').hidden = false;
  $('eStars').innerHTML = now.map((v, j) => `<i class="${v ? 'on' : ''}${had[j] ? ' old' : ''}" style="--i:${j}">${STAR}</i>`).join('');
  $('eRec').hidden = false;
  if (w) $('eS').textContent += ' 다음에는 친구들이 응원해 줄게요.';
  $('eRec').textContent = [['이기기', 0], ['2 대 0', 1], [R.goal[0], 2]].map(([t, j]) => `${now[j] ? '★' : '☆'} ${t}`).join('\u00a0\u00a0 ');
  game.lgWon = leagueWins() > was; // 새 상대가 열렸다
  checkAch();
  saveProg();
}
/** 결과의 큰 단추: 이겼으면 다음 상대로 */
function rivalAgain() {
  const i = game.o.lg;
  if (!game.lost && i < RIVALS.length - 1) return openLeague(i + 1);
  startRival(i);
}
