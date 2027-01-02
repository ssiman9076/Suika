/**
 * 자라는 재미: 오늘의 미션, 레벨 보상, 칭호, 숙련도 테두리. 광고나 결제는 없고 모두 놀면서 얻는다.
 * 레벨은 기록에서 바로 계산하므로(levelNow) 보상도 따로 저장하지 않는다: 레벨이 되면 열려 있다
 */
/* ---------- 레벨 보상 ---------- */
// [레벨, 종류, 이름, 값] 스킨과 배경의 값은 SKINS 번호, THEMES 열쇠
const ROAD = [
  [1, 'title', '새싹 농부'],
  [2, 'skin', '리본 스킨', 5],
  [3, 'theme', '노을 배경', 'sunset'],
  [4, 'skin', '고양이 귀 스킨', 6],
  [5, 'title', '과일 수집가'],
  [6, 'skin', '헤드폰 스킨', 7],
  [7, 'theme', '구름 정원 배경', 'cloud'],
  [8, 'theme', '과자 나라 배경', 'candy'],
  [10, 'title', '과수원 주인'],
  [11, 'theme', '과일 연구소 배경', 'labo'],
  [12, 'skin', '하트 안경 스킨', 8],
  [14, 'theme', '우주 정거장 배경', 'space'],
  [15, 'title', '팡팡 고수'],
  [18, 'skin', '유니콘 스킨', 9],
  [20, 'title', '과일 박사'],
  [30, 'title', '전설의 농부'],
];
const titleOf = (l) => [...ROAD].reverse().find((r) => r[1] === 'title' && r[0] <= Math.max(1, l | 0))[2];
const roadLevel = (kind, v) => ROAD.find((r) => r[1] === kind && r[3] === v)?.[0] ?? 0;
/** 레벨이 오르는 사이에 열린 것들 */
const roadGot = (from, to) => ROAD.filter((r) => r[0] > from && r[0] <= to);

/* ---------- 숙련도 보상 ---------- */
/*
 * 캐릭터마다 따로 오르고, 그 캐릭터로 많이 놀면 열린다. 모두 눈으로 보는 것뿐이라 대전의 세기는 달라지지 않는다.
 * [숙련도, 종류, 이름]
 */
const MASTER_GIFT = [
  [3, 'rank', '은빛 테두리'],
  [5, 'face', '고유 표정과 금빛 테두리'],
  [8, 'rank', '무지개 테두리'],
  [10, 'title', '캐릭터 칭호'],
  [15, 'pose', '전용 승리 포즈'],
  [20, 'tint', '특별한 색'],
  [30, 'fx', '황금 필살기'],
  [40, 'rank', '마스터 테두리'],
  [50, 'rank', '마스터 왕관과 빛무리'],
];
/** 캐릭터마다의 고유 표정(js/mind.js의 MOOD)과 칭호. 순서는 CHARS와 같다 */
const OWN_FACE = [17, 22, 16, 15, 7, 18, 19, 14],
  OWN_TITLE = ['수박 대장군', '폭죽 장인', '철벽 기사', '행운의 요정', '마법 박사', '든든한 경비대장', '그림자 닌자', '합체의 달인'];
const giftAt = (kind) => MASTER_GIFT.find((g) => g[1] === kind)[0];
const masterHas = (ch, kind) => ch >= 0 && masterOf(ch).l >= giftAt(kind);
/** 내 캐릭터에 특별한 색을 입혔는지. 마음에 안 들 수 있으니 끌 수 있다 */
const tintOn = (ch) => masterHas(ch, 'tint') && !prog.noTint?.[ch];
const TINT = ['hue-rotate(38deg) saturate(1.2)', 'hue-rotate(-24deg) saturate(1.3)', 'hue-rotate(-52deg) saturate(1.15)', 'hue-rotate(34deg) brightness(1.04)', 'hue-rotate(-42deg) saturate(1.2)', 'hue-rotate(68deg) saturate(1.1)', 'hue-rotate(54deg) saturate(1.15)', 'hue-rotate(-34deg) saturate(1.2)'];
const wearTint = (el, ch) => {
  const v = tintOn(ch) ? TINT[ch] : '';
  if (el.style.filter !== v) el.style.filter = v;
};
/** 숙련도가 올랐다 */
function masterNews(ch, was) {
  const l = masterOf(ch).l,
    got = MASTER_GIFT.filter((g) => g[0] > was && g[0] <= l).map((g) => (g[1] === 'title' ? `칭호 '${OWN_TITLE[ch]}'` : g[2]));
  tellNews(got.length ? `${CHARS[ch].name} 숙련도 선물!` : '더 친해졌어요', got.length ? got.join(', ') : `${CHARS[ch].name} 숙련도 ${l}`, CHARS[ch].f);
}

/* ---------- 숙련도 테두리 ---------- */
// 대기실과 경기에서 친구에게도 보인다. 4와 5는 옛 버전에서 무지개로 보인다
const RANKS = ['', '은빛 테두리', '금빛 테두리', '무지개 테두리', '마스터 테두리', '마스터 왕관'],
  RANK_AT = [1, 3, 5, 8, 40, 50];
const rankOf = (ch) => RANK_AT.filter((n) => masterOf(ch).l >= n).length - 1;
function setRank(el, n) {
  const k = Math.max(0, Math.min(RANKS.length - 1, n | 0));
  for (let i = 1; i < RANKS.length; i++) el.classList.toggle('mk' + i, i === k);
}

/* ---------- 오늘의 미션 ---------- */
// [열쇠, 이름, 목표, 그림]. 날마다 묶음에서 하나씩 모두 셋. 모두에게 같은 날 같은 미션이 나온다
const QUESTS = [
  [['merge', '과일 100번 합치기', 100, 2], ['game', '아무 놀이나 3판 하기', 3, 4], ['peach', '복숭아 4개 만들기', 4, 7]],
  [['daily', '오늘의 도전 한 번 하기', 1, 6], ['time', '타임어택 한 번 하기', 1, 1], ['omok', '과일 오목 한 판 두기', 1, 0], ['coop', '협동 한 판 하기', 1, 21]],
  [['win', '대전이나 오목에서 한 번 이기기', 1, 10], ['seed', '수박씨 15개 보내기', 15, SEED], ['combo', '4콤보 이어 보기', 1, 3], ['melon', '멜론 1개 만들기', 1, 9], ['sp', '필살기 3번 쓰기', 3, 5]],
];
const QUEST_XP = 20;
function questsOf(day = dayKey()) {
  let h = Math.abs(daySeed('미션' + day));
  return QUESTS.map((set) => {
    const q = set[h % set.length];
    h = Math.floor(h / set.length) + 7919;
    return q;
  });
}
/** 오늘의 진행. 날이 바뀌면 새로 시작한다. 셋을 모두 하면 하나를 더 한 것으로 쳐 준다 */
function questNow() {
  const day = dayKey();
  let q = prog.q;
  if (!q || typeof q !== 'object' || Array.isArray(q) || !q[day] || typeof q[day] !== 'object') q = prog.q = { [day]: {} };
  return q[day];
}
const questLeft = () => questsOf().filter(([k, , goal]) => (questNow()[k] | 0) < goal).length;
function questAdd(key, n = 1) {
  const q = questsOf().find((x) => x[0] === key);
  if (!q || !(n > 0)) return;
  const now = questNow(),
    was = now[key] | 0;
  if (was >= q[2]) return;
  now[key] = Math.min(q[2], was + n);
  if (now[key] >= q[2]) {
    const all = questLeft() === 0;
    prog.qd = (prog.qd | 0) + 1 + (all ? 1 : 0);
    tellNews(all ? '오늘의 미션을 모두 했어요!' : '오늘의 미션', `${q[1]} +${QUEST_XP * (all ? 2 : 1)} EXP`, q[3]);
  }
  saveProg();
}
/** 결과 화면이 곧 나오면 거기에, 아니면 위쪽 알림으로 */
function tellNews(kind, name, l) {
  if (typeof mark !== 'undefined' && mark && !mark.shown && (game || mini)) mark.up.push([kind, name, l]);
  else toast(kind, name, l);
}

/* ---------- 미션과 보상 화면 ---------- */
function drawQuestBtn() {
  const n = questLeft();
  drawIcon($('qQuest').querySelector('canvas'), questsOf()[0][3], { m: 1 });
  $('qQuest').querySelector('small').textContent = n ? `${3 - n}/3 했어요` : '모두 했어요!';
  $('qQuest').classList.toggle('new', n > 0);
}
function openQuest() {
  showScreen('quest');
  const now = questNow(),
    L = levelNow(),
    nextI = ROAD.findIndex((r) => r[0] > L.l);
  $('quBody').innerHTML =
    `<div class="qlist">${questsOf()
      .map(([k, name, goal]) => {
        const v = Math.min(goal, now[k] | 0),
          ok = v >= goal;
        return `<div class="${ok ? 'ok' : ''}"><canvas></canvas><div><b>${name}</b><u><s style="width:${(v / goal) * 100}%"></s></u></div><em>${ok ? '완료' : `${v}/${goal}`}</em></div>`;
      })
      .join('')}</div><p class="sub">하나에 ${QUEST_XP} EXP, 셋을 모두 하면 ${QUEST_XP} EXP를 더 받아요. 밤 12시에 새 미션이 나와요.</p>` +
    `<h2>레벨 보상 <small>지금 Lv ${L.l} · ${titleOf(L.l)}</small></h2><div class="road">${ROAD.map(([lv, kind, name], i) => `<div class="${lv <= L.l ? 'on' : i === nextI ? 'next' : 'no'}"><i>Lv ${lv}</i><canvas data-i="${i}"></canvas><b>${name}</b><span>${lv <= L.l ? (kind === 'title' ? '칭호' : '열렸어요') : i === nextI ? `${Math.max(1, levelAt(lv) - L.xp)} EXP 남음` : kind === 'title' ? '칭호' : ''}</span></div>`).join('')}</div>` +
    '<button class="alt" id="quDeco">꾸미기 하러 가기</button>';
  $('quBody').querySelectorAll('.qlist canvas').forEach((c, i) => drawIcon(c, questsOf()[i][3], { m: 1 }));
  for (const c of $('quBody').querySelectorAll('.road canvas')) {
    const r = ROAD[+c.dataset.i];
    if (r[1] === 'skin') drawSkinPic(c, r[3]);
    else if (r[1] === 'theme') drawThemePic(c, r[3]);
    else drawIcon(c, Math.min(10, 1 + Math.round(r[0] / 3)), { m: 1 });
  }
  $('quDeco').onclick = () => openDex('deco');
}
$('qQuest').onclick = $('pfR2').onclick = openQuest;
$('quBack').onclick = () => showScreen('home');
