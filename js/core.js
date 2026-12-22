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

