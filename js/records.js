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
const BEST_NAMES = { solo: '혼자 하기', ai0: '느긋한 블루베리', ai1: '꾸준한 귤', ai2: '매서운 수박', ai3: '과일 도사', time: '타임어택', online: '온라인 대전', run: '과일 달리기', tower: '과일탑 쌓기' };
/** 모드별 최고 점수의 이름표. 한 폰으로 둘이는 기록하지 않는다 */
const bestKey = (mode, options) =>
  options?.sub === 'time' ? 'time' : options?.sub ? null : mode === 'ai' ? 'ai' + LEVELS.indexOf(options.lv) : mode === 'local' ? null : mode;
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
function saveFriendResult(nick, result) {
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
  [['c1', '<em>〰</em>', 'c0'], '줄다리기', '과일을 합치면 밧줄을 당겨요. 버리는 과일 없이 합쳐서 끝까지 끌어오면 이겨요'],
  [['11s', '⇄', '11s'], '반격', '씨가 떨어지기 직전에 막으면 되돌려 보내요'],
];
/** quick: 처음에는 꼭 필요한 네 가지만 보여 준다. 나머지는 첫 화면의 '이렇게 놀아요'에 있다 */
function drawSteps(el, quick) {
  el.innerHTML = (quick ? [1, 2, 3, 5].map((i) => STEPS[i]) : STEPS).map(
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

/** 첫 화면의 '내 기록' 칸 */
function drawRecords() {
  const best = store.get('suika-best', {}),
    rows = Object.keys(BEST_NAMES)
      .filter((k) => best[k])
      .map((k) => [BEST_NAMES[k], best[k] + ({ run: 'm', tower: '층' }[k] || '점')]),
    friends = Object.entries(store.get('suika-rec', {}))
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, 5)
      .map(([n, e]) => [n, recordText(e.r)]);
  $('records').hidden = !rows.length && !friends.length;
  const fill = (el, list) =>
    el.replaceChildren(
      ...list.map(([a, b]) => {
        const d = document.createElement('div'),
          s = document.createElement('span'),
          v = document.createElement('b');
        s.textContent = a;
        v.textContent = b;
        d.append(s, v);
        return d;
      }),
    );
  fill($('bestList'), rows);
  fill($('friendList'), friends);
  $('friendHead').hidden = !friends.length;
  $('bestHead').hidden = !rows.length;
  $('soloSub').textContent = best.solo ? `최고 ${best.solo}점` : '기록에 도전';
}
