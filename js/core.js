/**
 * 공통: 짧은 도우미와 과일 목록(이름, 반지름, 색)
 */
const $ = (i) => document.getElementById(i),
  TAU = Math.PI * 2,
  SEED = 11,
  BOMB = 12,
  RAIN = 13,
  LIMIT = Infinity; // 한 라운드 시간(초). Infinity면 시간제한 없음(과일이 선을 넘어야 끝남). 3판 2선승
/** 앱 버전. BUILD는 sw.js의 VERSION, index.html의 fp-build와 늘 같아야 한다(tests/ui.test.mjs가 확인) */
const APP_VERSION = '2.10.0',
  BUILD = 'suika-v33';
const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
/**
 * 설정(이 기기에만 저장): shake 화면 흔들림, fx 강한 효과(번쩍임, 많은 파편), vib 진동 세기(0 끔, 1 약, 2 중, 3 강),
 * eco 절전(효과와 해상도 줄이기), omokConfirm 오목에서 '여기에 두기'로 한 번 더 확인, report 오류가 나면 무엇이 잘못됐는지만 알리기
 */
const OPT = { shake: true, fx: true, vib: 2, eco: false, omokConfirm: true, report: true };
/** 예전 저장값(진동이 켜짐/꺼짐뿐이던 때)도 그대로 읽는다. 모르는 값은 버리지 않고 둔다 */
function readOpt(raw) {
  let old = null;
  try {
    old = JSON.parse(raw || '{}');
  } catch {}
  if (!old || typeof old !== 'object' || Array.isArray(old)) return;
  for (const k in old) if (!(k in OPT) || k === 'vib' || typeof old[k] === typeof OPT[k]) OPT[k] = old[k];
  OPT.vib = OPT.vib === true ? 2 : OPT.vib === false ? 0 : [0, 1, 2, 3].includes(OPT.vib) ? OPT.vib : 2;
}
try {
  if (!globalThis.safeBoot) readOpt(localStorage.getItem('suika-opt')); // 지난번에 켜지다 멈췄으면 설정은 기본으로(index.html의 안전장치)
} catch {}
const saveOpt = () => store.set('suika-opt', OPT);
/** 기기가 버거워하면 low가 켜져 해상도와 효과를 줄인다 */
const perf = { low: OPT.eco, avg: 16 };
const VIB = [0, 0.6, 1, 1.6];
/** 진동. ms는 길이나 [울림, 쉼, 울림…]. 못 쓰는 기기에서는 아무 일도 없다 */
/*
 * 아이폰의 웹은 진동을 직접 못 쓴다. 대신 켜고 끄는 단추(switch)가 눌릴 때 톡 하는 느낌이 나는 버전이 있어, 보이지 않는 단추를 눌러 본다.
 * 세기와 길이는 고를 수 없고, 안 되는 버전에서는 아무 일도 없다(실물 아이폰에서 확인하지 못했다: docs/DEVICE_TEST.md)
 */
let knocker = null,
  knockAt = 0;
const canKnock = () => !navigator.vibrate && typeof HTMLInputElement === 'function' && 'switch' in HTMLInputElement.prototype;
const knock = () => {
  const now = Date.now();
  if (now - knockAt < 70) return;
  knockAt = now;
  if (!knocker) {
    knocker = document.createElement('label');
    knocker.setAttribute('aria-hidden', 'true');
    knocker.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
    knocker.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    document.body.append(knocker);
  }
  knocker.click();
};
const buzz = (ms) => {
  const k = VIB[OPT.vib] || 0;
  if (!k) return;
  try {
    if (canKnock()) {
      // 긴 진동은 두 번, 짧은 것은 한 번 톡. 아주 작은 것은 넘긴다
      const top = Array.isArray(ms) ? Math.max(...ms.filter((_, i) => i % 2 === 0)) : ms;
      if (top >= 10) setTimeout(knock, Array.isArray(ms) && !ms[0] ? ms[1] : 0);
      if (top >= 40) setTimeout(knock, 130 + (Array.isArray(ms) && !ms[0] ? ms[1] : 0));
      return;
    }
    navigator.vibrate?.(Array.isArray(ms) ? ms.map((v, i) => (i % 2 ? v : Math.round(v * k))) : Math.max(5, Math.round(ms * k)));
  } catch {}
};
const FRUITS = [
  ['블루베리', 14, '#7f93ff', '#3f51c9'],
  ['체리', 19, '#f04a5e', '#b5102c'],
  ['딸기', 26, '#ff8796', '#f53d58'],
  ['자두', 32, '#b56be0', '#7430a8'],
  ['귤', 40, '#ffc04a', '#ff8f12'],
  ['감', 48, '#ff8a40', '#ea5c18'],
  ['사과', 57, '#ff6b62', '#d81f2b'],
  ['복숭아', 66, '#ffd5c9', '#ff93a4'],
  ['배', 77, '#ffdc78', '#eeb03c'],
  ['멜론', 90, '#cdee8c', '#93d05a'],
  ['수박', 105, '#74de74', '#35bd5f'],
  ['수박씨', 11, '#6b5648', '#2b1f19'],
  ['폭탄', 22, '#6d6a86', '#26243a'],
  ['무지개', 24, '#ffffff', '#ffffff'],
];
const RADIUS = FRUITS.map((f) => f[1]);


/** 과일 친구(필살기 캐릭터). f는 얼굴로 쓰는 과일 단계 */
const CHARS = [
  { f: 10, name: '수박대장', sp: '수박 쿵!', c: '#2fa65a', desc: '내 판의 수박씨를 모두 없애고, 2초 동안 같은 과일끼리 끌어당겨 연쇄 합체를 노려요' },
  { f: 4, name: '귤폭탄', sp: '귤 폭죽!', c: '#ff8f12', desc: '상대에게 수박씨 7개를 한꺼번에 날리고 상대 판을 크게 흔들어요' },
  { f: 3, name: '자두기사', sp: '자두 방패!', c: '#8a49c9', desc: '6초 동안 날아오는 수박씨(6개까지)와 방해 아이템을 그대로 되돌려 보내요. 팡팡에서 마법과 연막은 막기만 해요' },
  { f: 7, name: '복숭아요정', sp: '복숭아 행운!', c: '#ff7d96', desc: '가장 작은 과일 하나를 치우고, 다음 과일 4개가 판에 가장 많은 과일로 나와요' },
  { f: 6, name: '사과마법사', sp: '뻥튀기 마법!', c: '#e5484d', desc: '상대 판에서 가장 큰 과일 2개를 8초 동안 크게 부풀려 자리를 뺏어요' },
  { f: 9, name: '멜론경비', sp: '멜론 철벽!', c: '#3fae6a', desc: '8초 동안 선을 넘어도 지지 않고, 날아오는 수박씨가 절반으로 줄어요' },
  { f: 0, name: '블루베리닌자', sp: '블루베리 연막!', c: '#4d5bd6', desc: '6초 동안 상대 조준이 흔들리고 다음 과일이 안 보여요. 수박씨 3개도 던져요' },
  { f: 1, name: '체리셰프', sp: '체리 짝꿍!', c: '#d8264a', desc: '내 판에서 같은 과일 한 쌍을 골라 그 자리에서 바로 합쳐 줘요' },
];

/** 아이템 번호 → 상대에게 보내는 방해 번호(안개 3, 얼음 4, 거대 사과 5, 거꾸로 10) */
const ITEM_HIT = { 3: 3, 4: 4, 5: 5, 8: 10 };
const HIT_ITEM = { 3: 3, 4: 4, 5: 5, 10: 8 };
