/**
 * 친구와 쌓는 이야기의 규칙(화면과 저장소를 모른다): 라이벌 기록과 단짝 단계. 시험은 tests/bond.test.mjs
 *
 * 한 사람의 기록(js/people.js)에 들어가는 것
 *   r [승, 패, 무]   st 지금 연승   co 함께 한 수(기기마다 따로 세어 더한다: js/cloud.js의 CO)
 *     co: m 합체, l 멜론, w 수박, p 판, t 초, h 하이파이브, s 구해 줌, g 구해 받음, c 협동 성공, f 함께 만든 특별한 과일
 *   x 그 밖의 이야기(두 기기의 것은 칸마다 합친다: js/cloud.js의 joinStory)
 *     d 처음 만난 때, h 최근 대전 열 판 [때, 결과(0 승 1 패 2 무), 내 캐릭터, 친구 캐릭터, 점수 차이],
 *     bs 내 최대 연승, cb 가장 크게 뒤집은 점수, fc {친구 캐릭터: [내 승, 내 패]}, wk [주 번호, 승, 패, 무], cc 최고 협동 콤보, ch 친구의 마지막 캐릭터
 */
const H_MAX = 10;
const cleanStory = (x) => {
  const o = x && typeof x === 'object' && !Array.isArray(x) ? x : {},
    n = (v, m = 1e9) => (Number.isFinite(v) && v > 0 ? Math.min(m, Math.trunc(v)) : 0),
    fc = {};
  for (const [k, v] of Object.entries(o.fc && typeof o.fc === 'object' ? o.fc : {})) if (/^\d{1,2}$/.test(k) && Array.isArray(v)) fc[k] = [n(v[0]), n(v[1])];
  return {
    d: n(o.d, 8e15),
    h: (Array.isArray(o.h) ? o.h : []).filter((v) => Array.isArray(v) && v.length >= 2 && v[0] > 0 && [0, 1, 2].includes(v[1])).slice(-H_MAX),
    bs: n(o.bs), cb: n(o.cb), fc,
    wk: Array.isArray(o.wk) && o.wk.length === 4 ? o.wk.map((v) => n(v)) : [0, 0, 0, 0],
    cc: n(o.cc, 99), ch: n(o.ch, 99),
  };
};
/** 대전 한 판을 이야기에 더한다. v: {at, w 결과, my, his 캐릭터, gap 점수 차이(내가 앞서면 +), low 가장 크게 뒤졌던 점수, streak 지금 내 연승, week} */
function addDuel(x, v) {
  const s = cleanStory(x),
    won = v.w === 0;
  s.d ||= v.at;
  s.h = [...s.h, [v.at, v.w, v.my | 0, v.his | 0, v.gap | 0]].slice(-H_MAX);
  s.ch = v.his | 0;
  if (won) (s.bs = Math.max(s.bs, v.streak | 0)), (s.cb = Math.max(s.cb, v.low | 0));
  if (v.w < 2) (s.fc[v.his | 0] ||= [0, 0])[v.w]++;
  if (s.wk[0] !== v.week) s.wk = [v.week, 0, 0, 0];
  s.wk[v.w + 1]++;
  return s;
}
/** 협동 한 판을 이야기에 더한다. v: {at, his, combo} */
function addTeam(x, v) {
  const s = cleanStory(x);
  s.d ||= v.at;
  s.ch = v.his | 0;
  s.cc = Math.max(s.cc, v.combo | 0);
  return s;
}
/** 친구가 가장 자주 쓰는 캐릭터와 내가 자주 지는 캐릭터. 모르면 -1. 지는 캐릭터는 세 판은 겨뤄 보고 진 쪽이 더 많을 때만 */
function foeFacts(x) {
  const all = Object.entries(cleanStory(x).fc).map(([c, [w, l]]) => ({ c: +c, n: w + l, l, r: l / Math.max(1, w + l) })),
    top = all.sort((a, b) => b.n - a.n || a.c - b.c)[0],
    bad = all.filter((q) => q.n >= 3 && q.l * 2 > q.n).sort((a, b) => b.r - a.r || b.l - a.l)[0];
  return { main: top?.c ?? -1, hard: bad?.c ?? -1 };
}
/** 이 친구와 나 사이의 별명. 재미로 붙이는 것이라 어느 쪽도 깎아내리지 않는다 */
function rivalTitle(r, x, co = {}) {
  const s = cleanStory(x),
    [w, l, d] = r,
    n = w + l + d,
    rate = w / Math.max(1, w + l);
  if (n < 3) return (co.c | 0) >= 3 || (co.s | 0) + (co.g | 0) >= 3 ? '든든한 한 팀' : '알아 가는 사이';
  if ((co.s | 0) + (co.g | 0) >= 40) return '서로의 구조대';
  if (s.cb >= 150 && n < 40) return '역전 드라마 콤비';
  if (n >= 50) return '백전노장 맞수';
  if (n >= 10 && Math.abs(rate - 0.5) <= 0.1) return '영원한 맞수';
  if (s.bs >= 5) return '연승을 부르는 친구';
  if (n >= 6 && rate <= 0.3) return '넘고 싶은 산';
  if (n >= 6 && rate >= 0.7) return '복수를 꿈꾸는 친구';
  return '자꾸 만나는 라이벌';
}

/* ---------- 단짝 단계 ---------- */
// id는 저장하지 않는다. 단계는 함께 한 수에서 바로 계산하므로 기준을 바꿔도 기록이 망가지지 않는다
const BOND = [
  { at: 0, name: '처음 만난 과일', gift: '기념 카드' },
  { at: 60, name: '새싹 친구', gift: '새싹 들판 기념 카드' },
  { at: 220, name: '달콤한 단짝', gift: '하트 승리 포즈' },
  { at: 600, name: '환상의 콤비', gift: '단짝 이모티콘 2개' },
  { at: 1300, name: '찰떡궁합', gift: '하트 합체 연출' },
  { at: 2600, name: '전설의 과일 듀오', gift: '커플 왕관과 별빛 기념 카드' },
];
/** 함께 쌓은 정. 이긴 수로는 오르지 않는다: 같이 논 시간, 협동, 서로 구한 수, 하이파이브, 함께 만든 특별한 과일(f) */
const bondXp = (r, co = {}) => {
  const n = (v) => Math.max(0, v | 0);
  return (n(r[0]) + n(r[1]) + n(r[2])) * 8 + n(co.p) * 4 + Math.floor(n(co.t) / 60) + n(co.c) * 25 + (n(co.s) + n(co.g)) * 6 + n(co.h) * 2 + n(co.f) * 15;
};
function bondOf(xp) {
  let i = 0;
  while (i < BOND.length - 1 && xp >= BOND[i + 1].at) i++;
  const next = BOND[i + 1];
  return { lv: i + 1, xp, name: BOND[i].name, from: BOND[i].at, to: next?.at ?? null, p: next ? (xp - BOND[i].at) / (next.at - BOND[i].at) : 1 };
}
