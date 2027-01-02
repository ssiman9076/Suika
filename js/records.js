/* ---------- 기록: 내 기기(localStorage)에만 저장 ---------- */
const store = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  },
};
/** 읽을 수 없게 깨진 저장값. 아래에서 고쳐 쓰기 전에 적어 두었다가 사본에서 되살린다(js/keep.js) */
const HURT = ['suika-best', 'suika-rec', 'suika-prog', 'fp-dex', 'fp-coop', 'fp-omok'].filter((k) => {
  try {
    const v = localStorage.getItem(k);
    if (v !== null) JSON.parse(v);
    return false;
  } catch {
    return true;
  }
});
const KEPT = store.get('fp-keep', 0); // 사본을 남긴 적이 있다는 표시
/** 저장값이 망가져 있어도 게임이 열리도록, 쓸 수 있는 것만 남긴다. 멀쩡한 기록은 건드리지 않는다 */
(() => {
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}),
    fix = (key, ok) => {
      const raw = store.get(key, {}),
        good = Object.fromEntries(Object.entries(obj(raw)).filter(([, v]) => ok(v)));
      if (JSON.stringify(raw) !== JSON.stringify(good)) store.set(key, good);
    };
  fix('suika-best', (v) => Number.isFinite(v) && v >= 0);
  fix('suika-rec', (v) => Array.isArray(v?.r) && v.r.length === 3 && v.r.every(Number.isFinite));
  const ch = store.get('suika-ch', 0);
  if (!(Number.isInteger(ch) && ch >= 0 && ch < CHARS.length)) store.set('suika-ch', 0);
})();
/** 모드별 최고 점수의 이름표. 한 폰으로 둘이는 기록하지 않는다. 'run', 'tower'는 없앤 게임이 쓰던 이름이라 다시 쓰지 않는다 */
const bestKey = (mode, options) =>
  options?.dare ? options.dare.m : options?.sub === 'fest' ? 'fest-' + options.fest : ['time', 'chaos', 'lab'].includes(options?.sub) ? options.sub : options?.sub ? null : mode === 'ai' ? 'ai' + LEVELS.indexOf(options.lv) : mode === 'local' ? null : mode;
const getBest = (key) => store.get('suika-best', {})[key] || 0;
/** 점수를 기록하고 예전 최고 점수를 돌려준다 */
function saveBest(key, score) {
  if (!key) return 0;
  const all = store.get('suika-best', {}),
    old = all[key] || 0;
  if (score > old) {
    all[key] = score;
    store.set('suika-best', all);
  }
  return old;
}
/** 온라인 상대 닉네임별 전적 [승, 패, 무] */
const friendRecord = (nick) => store.get('suika-rec', {})[nick]?.r || [0, 0, 0];
/** left: 누가 나가서 끝난 경기. 두 사람의 보고가 맞아야 하는 서버 기록에는 보내지 않는다 */
function saveFriendResult(nick, result, left = false) {
  if (match.quick) return [0, 0, 0]; // 모르는 사람의 별명은 전적에 남기지 않는다
  const fp = findPeer(match.host ? match.guest : match.to)?.presence.fp;
  if (fp && !left && typeof afterMatch === 'function')
    afterMatch({ opponent: fp, key: `B-${peerLink.code || match.code || match.to?.slice(6)}-${game.o.seed}-${match.round}`, mode: match.gm, result: ['win', 'loss', 'draw'][result], my: game.me.score, his: game.rs });
  const all = store.get('suika-rec', {}),
    e = all[nick] || { r: [0, 0, 0] };
  e.r[result]++;
  e.at = Date.now();
  all[nick] = e;
  const keep = Object.entries(all)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, 30);
  store.set('suika-rec', Object.fromEntries(keep));
  return e.r;
}
const recordText = (r) => `${r[0]}승 ${r[1]}패` + (r[2] ? ` ${r[2]}무` : '');
/* ---------- 놀이 방법 카드와 첫 튜토리얼 ---------- */
// [그림, 제목, 설명]. 그림의 숫자는 과일 번호, s는 작게
const STEPS = [
  [[2, '<em>↔</em>'], '끌어서 조준', '판을 누른 채 좌우로 움직여요'],
  [[3, '↓'], '떼면 쏙', '손을 떼면 떨어져요. 대전에서는 5초가 지나면 저절로 떨어져요'],
  [['2s', '+', '2s', '→', 3], '같은 과일끼리', '닿으면 한 단계 큰 과일이 돼요'],
  [[4, '→', '11s', '11s'], '귤부터 공격', '수박씨를 보내면 내 판의 작은 과일도 같이 날아가요'],
  [['c2', '✦'], '필살기', '게이지가 차면 과일 친구마다 다른 필살기!'],
  [['c1', '<em>〰</em>', 'c0'], '줄다리기', '점수가 앞서면 밧줄이 내 쪽으로 와요. 400점 앞서면 바로 이겨요'],
  [[3, '↗', 'c4'], '과일 배달', '팡팡 대전에서는 아이템으로 내 과일을 상대 판에 보내요'],
  [['11s', '⇄', '11s'], '반격', '씨가 떨어지기 직전에 막으면 되돌려 보내요'],
];
/** quick: 처음에는 꼭 필요한 여섯 가지만 보여 준다. 나머지는 첫 화면의 '이렇게 놀아요'에 있다 */
function drawSteps(el, quick) {
  el.innerHTML = (quick ? [1, 2, 3, 5, 4, 6].map((i) => STEPS[i]) : STEPS).map(
    ([pic, t, d]) =>
      `<div><p class="pic">${pic.map((x) => (/^c\d$/.test(x) ? `<canvas data-c="${x[1]}"></canvas>` : typeof x === 'number' || /^\d+s$/.test(x) ? `<canvas data-f="${parseInt(x)}"${String(x).endsWith('s') ? ' class="s"' : ''}></canvas>` : x)).join('')}</p><b>${t}</b><span>${d}</span></div>`,
  ).join('');
  for (const c of el.querySelectorAll('canvas[data-f]')) drawIcon(c, +c.dataset.f, { m: 1 });
  for (const c of el.querySelectorAll('canvas[data-c]')) drawChar(c, +c.dataset.c, 1);
}
/** 처음 한 번은 게임 전에 놀이 방법을 보여 준다 */
function withTutorial(then) {
  if (store.get('suika-tut', false)) return then?.();
  $('tut').hidden = false;
  drawSteps($('tutSteps'), true);
  $('tutOk').focus();
  $('tutOk').onclick = () => {
    store.set('suika-tut', true);
    $('tut').hidden = true;
    then?.();
  };
}

/** 첫 화면의 '혼자 하기' 아래 글자 */
function drawRecords() {
  $('mAi').querySelector('small').textContent = leagueWins() ? `리그 ${leagueWins()}/${LG_SIZE}` : '리그와 연습';
  $('soloSub').textContent = getBest('solo') ? `최고 ${getBest('solo').toLocaleString()}점` : '기록에 도전';
}
