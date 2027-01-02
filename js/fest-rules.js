/**
 * 이번 주 축제의 규칙(화면과 관계없는 계산만). 한 주에 하나씩, 여덟 가지가 차례로 돌아온다.
 * 한 판 3분 동안 점수를 내고, 점수에 따라 별을 1~3개 받는다. 별 점수는 자동 플레이로 정했다(docs/BALANCE_REPORT.md)
 * id는 저장에 쓰이므로 바꾸거나 다시 쓰지 않는다
 */
const FEST_TIME = 180;
const FESTS = [
  { id: 'moon', name: '달나라 축제', rule: '과일이 둥실둥실 천천히 떨어져요', tip: '천천히 떨어지니 다음 과일까지 미리 생각해요', f: 0, c: '#6a5be0', d: '#3f348f', star: [550, 1000, 1300] },
  { id: 'twin', name: '쌍둥이 축제', rule: '똑같은 과일이 꼭 두 개씩 나와요', tip: '둘을 나란히 놓으면 바로 합쳐져요', f: 1, c: '#f0567a', d: '#a82a4c', star: [550, 1000, 1550] },
  { id: 'giant', name: '큰손 축제', rule: '딸기부터 감까지 큰 과일만 나와요', tip: '금방 차오르니 바닥부터 큰 과일을 모아요', f: 5, c: '#f08a1d', d: '#a95606', star: [750, 1200, 1600] },
  { id: 'bounce', name: '통통 축제', rule: '과일이 공처럼 통통 튀어요', tip: '벽 쪽에 놓으면 튀는 방향을 알기 쉬워요', f: 4, c: '#22a45d', d: '#12693a', star: [500, 900, 1450] },
  { id: 'seed', name: '씨앗 소동', rule: '12초마다 수박씨가 쏟아져요. 옆에서 합치면 없어져요', tip: '수박씨는 시간이 지나면 블루베리로 익어요', f: 10, c: '#4b8f3a', d: '#2b5a20', star: [550, 1050, 1400] },
  { id: 'boat', name: '흔들배 축제', rule: '배를 탄 것처럼 판이 좌우로 기울어요', tip: '기우는 쪽을 보고 미끄러질 자리를 노려요', f: 3, c: '#2f8fd0', d: '#195a8a', star: [500, 900, 1400] },
  { id: 'combo', name: '콤보 축제', rule: '콤보가 두 배 오래 이어지고, 이을수록 점수가 커져요', tip: '합칠 짝을 여러 개 만들어 두고 한꺼번에 이어요', f: 2, c: '#e5484d', d: '#9a2529', star: [650, 1500, 2500] },
  { id: 'fever', name: '피버 축제', rule: '피버가 두 배 빨리 와요. 피버 동안 점수도 두 배!', tip: '피버가 오면 아껴 둔 짝을 합쳐요', f: 6, c: '#c44bd6', d: '#7c2489', star: [600, 1150, 1650] },
];
const festOf = (id) => FESTS.find((f) => f.id === id) || null;
/** 그 주의 축제. 주 번호는 협동과 같다(한국 시각 월요일 0시) */
const festNow = (w = weekNo()) => FESTS[((w % FESTS.length) + FESTS.length) % FESTS.length];
/** 다음 축제까지 남은 밀리초 */
const festLeft = (ms = Date.now()) => ((weekNo(ms) + 1) * 7 - 3) * 864e5 - 9 * 3600e3 - ms;
const festStars = (fest, score) => fest.star.filter((s) => score >= s).length;
/** 여덟 축제에서 모은 별의 합(0~24). 업적과 경험치가 이 값을 쓴다 */
const festTotal = () => FESTS.reduce((n, f) => n + festStars(f, getBest('fest-' + f.id)), 0);
/* ---------- 특별한 날 ---------- */
// 설날과 추석은 해마다 바뀐다. 음력 달력으로 계산해 적어 두었다(2027, 2028년은 공식 달력과 맞는지 확인함)
const LUNAR_DAYS = { 2027: ['02-07', '09-15'], 2028: ['01-27', '10-03'], 2029: ['02-13', '09-22'], 2030: ['02-03', '09-12'], 2031: ['01-23', '10-01'], 2032: ['02-11', '09-19'], 2033: ['01-31', '09-08'], 2034: ['02-19', '09-27'], 2035: ['02-08', '09-16'], 2036: ['01-28', '10-04'] };
const SPECIAL_DAYS = [
  { id: 'new', d: '01-01', name: '새해', hi: '새해 복 많이 받으세요!', f: 4, c: '#f0762e' },
  { id: 'seol', l: 0, name: '설날', hi: '떡국 한 그릇 드셨나요?', f: 7, c: '#d8455f' },
  { id: 'love', d: '02-14', name: '밸런타인데이', hi: '달콤한 하루 보내세요!', f: 2, c: '#f0567a' },
  { id: 'kid', d: '05-05', name: '어린이날', hi: '오늘은 마음껏 놀아요!', f: 0, c: '#4f7fe8' },
  { id: 'melon', d: '08-03', name: '수박의 날', hi: '오늘의 주인공은 수박이에요!', f: 10, c: '#22a45d' },
  { id: 'moon', l: 1, name: '추석', hi: '보름달을 보며 소원을 빌어요!', f: 8, c: '#4a4fa8' },
  { id: 'boo', d: '10-31', name: '핼러윈', hi: '사탕 안 주면 씨앗을 던질 거예요!', f: 5, c: '#7a3fb0' },
  { id: 'xmas', d: '12-25', name: '크리스마스', hi: '메리 크리스마스!', f: 1, c: '#1f8a4c' },
];
const DAY_GIFT = 50; // 특별한 날 선물로 받는 경험치
/** 지금 받을 수 있는 특별한 날 { ...날, year }. 그날부터 사흘 동안 받을 수 있다. 내 기기의 날짜를 쓴다 */
function specialDay(now = new Date()) {
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  for (const y of [now.getFullYear(), now.getFullYear() - 1])
    for (const q of SPECIAL_DAYS) {
      const k = q.d || LUNAR_DAYS[y]?.[q.l];
      if (!k) continue;
      const gap = Math.round((at - new Date(y, +k.slice(0, 2) - 1, +k.slice(3)).getTime()) / 864e5);
      if (gap >= 0 && gap < 3) return { ...q, year: y, gap };
    }
  return null;
}
/** 받은 표시. suika-best에 'd-seol-2027'처럼 1로 남아 기기를 바꿔도 두 번 받지 않는다 */
const dayMark = (q) => `d-${q.id}-${q.year}`;
const dayGifts = () => Object.keys(store.get('suika-best', {})).filter((k) => /^d-[a-z]+-\d{4}$/.test(k));
/** 과일 마을 리그(league.js)에서 이긴 상대 수와 별. 업적과 경험치가 켜질 때 바로 쓰므로 먼저 읽는 이 파일에 둔다 */
const LG_SIZE = 8,
  leagueWins = () => Array.from({ length: LG_SIZE }, (_, i) => +!!getBest(`lg${i}a`)).reduce((a, b) => a + b, 0),
  leagueStars = () => Array.from({ length: LG_SIZE * 3 }, (_, i) => +!!getBest(`lg${(i / 3) | 0}${'abc'[i % 3]}`)).reduce((a, b) => a + b, 0);
Object.assign(Board.prototype, {
  /** 판을 축제 규칙으로 바꾼다. 과일 순서는 난수를 그대로 쓰므로 같은 씨앗이면 같다 */
  setupFest(id) {
    this.fest = id;
    this.festT = 0;
    const g = this.engine.gravity,
      pool = (list) => {
        const mix = (l) => list[l] ?? l;
        this.pick = () => mix(Board.prototype.pick.call(this));
        this.cur = mix(this.cur);
        this.next = mix(this.next);
      };
    if (id === 'moon') g.y *= 0.36;
    if (id === 'twin') {
      this.pair = -1; // 한 번 더 나올 과일(-1이면 새로 고른다). 판과 함께 담긴다
      this.next = this.cur;
      this.pick = () => {
        const l = this.pair >= 0 ? this.pair : Board.prototype.pick.call(this);
        this.pair = this.pair >= 0 ? -1 : l;
        return l;
      };
    }
    if (id === 'giant') pool([2, 3, 3, 4, 5]);
    if (id === 'bounce') this.bounce = 0.72;
    if (id === 'combo') (this.comboLong = 2), (this.comboPay = 0.3);
    if (id === 'fever') this.feverFast = 2;
  },
  stepFest(dt) {
    this.festT += dt;
    if (this.fest === 'boat') this.engine.gravity.x = (this.sway = Math.sin(this.festT * 0.9)) * 0.42;
    if (this.fest === 'seed' && this.festT >= 12) {
      this.festT -= 12;
      this.recv(3);
      this.label(this.W / 2, this.line + 70, '수박씨가 와요!');
    }
  },
});
