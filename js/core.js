/**
 * 공통: 짧은 도우미와 과일 목록(이름, 반지름, 색)
 */
// 게임이 다 뜨기 전에 오류가 나면(파일을 못 받은 경우 등) 빈 화면 대신 안내를 보여 준다
addEventListener('error', () => {
  if (!window.gameReady) document.getElementById('fatal').hidden = false;
});
const $ = (i) => document.getElementById(i),
  TAU = Math.PI * 2,
  SEED = 11,
  BOMB = 12,
  RAIN = 13,
  LIMIT = Infinity; // 한 라운드 시간(초). Infinity면 시간제한 없음(과일이 선을 넘어야 끝남). 3판 2선승
const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
/** 설정(이 기기에만 저장): shake 화면 흔들림, fx 강한 효과(번쩍임, 많은 파편), vib 진동, eco 절전(효과와 해상도 줄이기) */
const OPT = { shake: true, fx: true, vib: true, eco: false };
try {
  Object.assign(OPT, JSON.parse(localStorage.getItem('suika-opt') || '{}'));
} catch {}
/** 기기가 버거워하면 low가 켜져 해상도와 효과를 줄인다 */
const perf = { low: OPT.eco, avg: 16 };
const buzz = (ms) => {
  if (OPT.vib)
    try {
      navigator.vibrate?.(ms);
    } catch {}
};
const FRUITS = [
  ['블루베리', 14, '#7f93ff', '#3f51c9'],
  ['체리', 19, '#f04a5e', '#b5102c'],
  ['딸기', 26, '#ff8796', '#f53d58'],
  ['자두', 32, '#b56be0', '#7430a8'],
  ['귤', 40, '#ffc04a', '#ff8f12'],
  ['감', 48, '#ff9350', '#e8570f'],
  ['사과', 57, '#ff6b62', '#d81f2b'],
  ['복숭아', 66, '#ffd5c9', '#ff93a4'],
  ['배', 77, '#f6dd8b', '#d6a63c'],
  ['멜론', 90, '#d9efa0', '#94c456'],
  ['수박', 105, '#5fcf72', '#25a04a'],
  ['수박씨', 11, '#6b5648', '#2b1f19'],
  ['폭탄', 22, '#6d6a86', '#26243a'],
  ['무지개', 24, '#ffffff', '#ffffff'],
];
const RADIUS = FRUITS.map((f) => f[1]);


/** 과일 친구(필살기 캐릭터). f는 얼굴로 쓰는 과일 단계 */
const CHARS = [
  { f: 10, name: '수박대장', sp: '수박 쿵!', c: '#2fa65a', desc: '내 판의 수박씨를 모두 없애고, 2초 동안 같은 과일끼리 끌어당겨 연쇄 합체를 노려요' },
  { f: 4, name: '귤폭탄', sp: '귤 폭죽!', c: '#ff8f12', desc: '상대에게 수박씨 7개를 한꺼번에 날리고 상대 판을 크게 흔들어요' },
  { f: 3, name: '자두기사', sp: '자두 방패!', c: '#8a49c9', desc: '6초 동안 날아오는 수박씨(6개까지)와 방해 아이템을 그대로 되돌려 보내요' },
  { f: 7, name: '복숭아요정', sp: '복숭아 행운!', c: '#ff7d96', desc: '가장 작은 과일 하나를 치우고, 다음 과일 4개가 판에 가장 많은 과일로 나와요' },
  { f: 6, name: '사과마법사', sp: '뻥튀기 마법!', c: '#e5484d', desc: '상대 판에서 가장 큰 과일 2개를 8초 동안 크게 부풀려 자리를 뺏어요' },
  { f: 9, name: '멜론경비', sp: '멜론 철벽!', c: '#3fae6a', desc: '8초 동안 선을 넘어도 지지 않고, 날아오는 수박씨가 절반으로 줄어요' },
  { f: 0, name: '블루베리닌자', sp: '블루베리 연막!', c: '#4d5bd6', desc: '6초 동안 상대 조준이 흔들리고 다음 과일이 안 보여요. 수박씨 3개도 던져요' },
  { f: 1, name: '체리셰프', sp: '체리 짝꿍!', c: '#d8264a', desc: '내 판에서 같은 과일 한 쌍을 골라 그 자리에서 바로 합쳐 줘요' },
];

/** 아이템 번호 → 상대에게 보내는 방해 번호(안개 3, 얼음 4, 거대 사과 5, 거꾸로 10) */
const ITEM_HIT = { 3: 3, 4: 4, 5: 5, 8: 10 };
const HIT_ITEM = { 3: 3, 4: 4, 5: 5, 10: 8 };
