/**
 * 소리: CC0 음원(효과음, 배경음악) 재생. 음원을 못 받으면 Web Audio 합성음으로 대신한다
 */
/* ---------- 소리 ---------- */
// muted: 효과음 끄기, musicOff: 배경음악 끄기. 따로 켜고 끌 수 있다
let audioCtx,
  muted = false,
  musicOff = false;
try {
  const old = localStorage.getItem('suika-mute') === '1';
  muted = (localStorage.getItem('suika-sfx') ?? (old ? '0' : '1')) === '0';
  musicOff = (localStorage.getItem('suika-bgm') ?? (old ? '0' : '1')) === '0';
} catch {}
/*
 * 음량(0~100). all 전체, bgm 배경음악, sfx 효과음, sp 필살기 효과음.
 * 기본값(80/30/70/65)에서 각 통로의 배율이 1이 되도록 맞춰서, 예전 버전에서 듣던 음악과 효과음의 비율이 그대로다.
 * 잰 값: 음악만 -22.1, 효과음만 -16.6 LUFS로 예전과 같다(tools/music/mix.py). 100까지 올리면 VOL_MAX배
 */
const VOL0 = { all: 80, bgm: 30, sfx: 70, sp: 65 },
  VOL_MAX = { all: 1.15, bgm: 2, sfx: 1.5, sp: 1.6 };
const VOL = { ...VOL0 };
try {
  const v = JSON.parse(localStorage.getItem('fp-vol') || '{}');
  for (const k in VOL0) if (Number.isFinite(v?.[k])) VOL[k] = Math.max(0, Math.min(100, Math.round(v[k])));
} catch {}
/** 막대 자리(0~100)를 실제 배율로. 작은 쪽은 귀에 고르게 들리도록 굽은 선으로 줄인다 */
const gainOf = (k, v = VOL[k]) => (v <= VOL0[k] ? (v / VOL0[k]) ** 1.6 : 1 + ((v - VOL0[k]) / (100 - VOL0[k])) * (VOL_MAX[k] - 1));
/*
 * 목소리 수 제한: 합체가 한꺼번에 몰려도 0.06초 안에 8개, 울리는 것은 모두 합쳐 18개까지.
 * 같은 소리는 0.09초 안에 3개까지만 낸다
 */
let voices = [];
function voiceOk(name, now, dur) {
  voices = voices.filter((v) => v.end > now || now - v.at < 0.1);
  let burst = 0,
    same = 0,
    live = 0;
  for (const v of voices) {
    if (now - v.at < 0.06) burst++;
    if (v.name === name && now - v.at < 0.09) same++;
    if (v.end > now) live++;
  }
  if (burst >= 8 || live >= 18 || (same >= 3 && name !== 'tone')) return false;
  voices.push({ name, at: now, end: now + dur });
  return true;
}
const tone = (f, d = 0.12, v = 0.12, to = f * 1.6, type = 'sine') => {
  if (muted || !audioCtx || !mix) return;
  // 같은 소리가 겹쳐 시끄럽지 않게 0.06초에 10개까지만 내고, 음높이를 살짝씩 바꿔 덜 질리게 한다
  const now = audioCtx.currentTime;
  if (!voiceOk('tone', now, d)) return;
  const k = 1 + (Math.random() - 0.5) * 0.03;
  f *= k;
  to *= k;
  const o = audioCtx.createOscillator(),
    g = audioCtx.createGain(),
    t = audioCtx.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(mix.sfx);
  o.start();
  o.stop(t + d);
};
const SCALE = [0, 2, 4, 7, 9],
  note = (n) => 262 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
const popSound = (n, v = 0.13) => {
  const f = note(n);
  tone(f * 0.6, 0.09, v, f * 1.05);
  setTimeout(() => {
    tone(f, 0.24, v * 0.8, f);
    tone(f * 2, 0.16, v * 0.3, f * 2);
  }, 45);
};
const midiToHz = (m) => 440 * 2 ** ((m - 69) / 12);
/** 결과 음악: win 승리, lose 패배, draw 무승부, record 새 기록, turn 역전 */
const JINGLES = {
  win: [[60, 0], [64, 0.1], [67, 0.2], [72, 0.3], [76, 0.42], [79, 0.42], [84, 0.42]],
  record: [[67, 0], [72, 0.1], [76, 0.2], [79, 0.3], [84, 0.45], [88, 0.45]],
  lose: [[67, 0], [63, 0.18], [60, 0.36], [55, 0.56]],
  draw: [[64, 0], [67, 0.15], [64, 0.3]],
  turn: [[72, 0], [76, 0.07], [79, 0.14], [84, 0.21]],
  round: [[67, 0], [72, 0.1], [79, 0.2]],
};
const jingle = (kind) =>
  (kind === 'win' || kind === 'record') && game?.co && buffers.coop && !muted
    ? sfx('coop', { vary: false })
    : buffers[kind] && !muted
    ? sfx(kind, { vary: false })
    : JINGLES[kind].forEach(([m, at], i, all) =>
    setTimeout(() => {
      const f = midiToHz(m),
        last = at === all.at(-1)[1];
      tone(f, last ? 0.6 : 0.18, kind === 'lose' ? 0.1 : 0.12, kind === 'lose' && last ? f * 0.94 : f, 'triangle');
      tone(f * 2, last ? 0.4 : 0.12, 0.03, f * 2);
    }, at * 1000),
  );
/** 공격을 보낼 때 휙 소리 */
const whoosh = () => sfx('attack', { vol: 0.8 });
/** 버튼을 누를 때 짧은 딸깍 */
addEventListener('click', (e) => {
  if (e.target.closest?.('button:not([data-quiet])')) sfx('click');
});
let alarmed = false;
// 위험할 때(선을 넘었을 때) 심장 박동
setInterval(() => {
  const m = game?.me;
  if (!game?.live || game.done || !m || m.over < 0.3) return void (alarmed = false);
  if (!alarmed) sfx('warn', { vary: false }); // 위험해진 순간 한 번 알리고, 그 뒤로는 심장 박동
  alarmed = true;
  sfx('beat', { vary: false });
  setTimeout(() => sfx('beat', { rate: 0.85, vol: 0.7, vary: false }), 150);
}, 620);
/* ---------- 음원(CC0): Kenney 효과음. 배경음악은 이 게임을 위해 만든 곡(music/). audio/CREDITS.md 참고 ---------- */
const SFX_NAMES = ['drop', 'pop', 'sparkle', 'thud', 'seed', 'item', 'use', 'attack', 'fever', 'bomb', 'click', 'tick', 'go', 'beat', 'special', 'shield', 'counter', 'hit', 'win', 'lose', 'draw', 'record', 'turn', 'round', 'mallet', 'bell', 'stone', 'big', 'deliver', 'combo', 'warn', 'coop', 'dna', 'clap', ...CHARS.map((_, i) => 'theme' + i)];
const SFX_GAIN = { click: 0.5, tick: 0.6, thud: 0.8, pop: 0.9, drop: 0.8, beat: 0.9, seed: 0.7, stone: 0.9, big: 0.62, deliver: 0.9, combo: 0.34, warn: 0.6, coop: 1, dna: 0.75, clap: 0.9 };
const SPECIAL = new Set(['special', 'shield', ...CHARS.map((_, i) => 'theme' + i)]); // 필살기 음량을 따르는 소리
// 과일 친구 주제음은 악기마다 크기가 달라서, 잰 값(LUFS)으로 -16에 맞춘다
[0.74, 0.95, 0.67, 0.59, 0.6, 0.44, 0.79, 0.32].forEach((v, i) => (SFX_GAIN['theme' + i] = v));
const buffers = {};
let mix = null,
  musicBus,
  soundsAsked = false;
/**
 * 소리 길: 음악·효과음·필살기 통로 → 눌러 주는 압축기 → 전체 음량 → 찢어짐 막이 → 스피커.
 * 오프라인 측정(tools/music/mix.py)도 이 함수를 그대로 쓴다
 */
function buildMixer(ctx) {
  const node = (v) => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    },
    comp = ctx.createDynamicsCompressor(),
    out = node(0.86), // 압축기가 저절로 키우는 만큼 되돌린다
    all = node(gainOf('all')),
    guard = ctx.createWaveShaper(),
    music = node(0),
    bgm = node(gainOf('bgm')),
    sfx = node(gainOf('sfx')),
    sp = node(gainOf('sp'));
  comp.threshold.value = -10;
  comp.knee.value = 8;
  comp.ratio.value = 6;
  comp.attack.value = 0.004;
  comp.release.value = 0.16;
  // 0.8까지는 그대로, 그 위는 둥글게 눌러 0.98을 넘지 않는다
  const n = 2049,
    curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1,
      a = Math.abs(x);
    curve[i] = a < 0.8 ? x : Math.sign(x) * (0.8 + 0.18 * Math.tanh((a - 0.8) / 0.18));
  }
  guard.curve = curve;
  music.connect(bgm).connect(comp); // music은 상황에 따라 낮추는 곳, bgm은 설정한 음량
  sfx.connect(comp);
  sp.connect(comp);
  comp.connect(out).connect(all).connect(guard).connect(ctx.destination);
  return { music, bgm, sfx, sp, all };
}
/** 설정 막대를 움직이면 바로 들리게 한다 */
function applyVolume() {
  if (!mix) return;
  const t = audioCtx.currentTime;
  for (const k of ['all', 'bgm', 'sfx', 'sp']) mix[k].gain.setTargetAtTime(gainOf(k), t, 0.02);
}
function setVolume(k, v) {
  VOL[k] = Math.max(0, Math.min(100, Math.round(v)));
  applyVolume();
  store.set('fp-vol', VOL);
}
const decode = (ab) => new Promise((ok, no) => audioCtx.decodeAudioData(ab, ok, no)); // 옛 사파리도 되게 콜백 방식
async function loadSound(name) {
  try {
    const r = await fetch(TRACKS[name] ? `music/${TRACKS[name].file}.mp3` : `audio/${name}.mp3`);
    if (r.ok) buffers[name] = await decode(await r.arrayBuffer());
  } catch {}
}
/** 첫 터치 뒤(브라우저가 소리를 허락한 뒤)에 효과음을 받고, 배경음악은 필요할 때 받는다 */
function loadSounds() {
  if (soundsAsked || !mix) return;
  soundsAsked = true;
  SFX_NAMES.forEach(loadSound);
}
// 음원을 못 받았을 때 대신 내는 합성음
const FALLBACK = {
  drop: () => tone(520, 0.13, 0.07, 230),
  thud: () => tone(110, 0.09, 0.08, 60),
  seed: () => tone(150, 0.25, 0.14, 60, 'triangle'),
  item: () => (popSound(9, 0.08), popSound(12, 0.08)),
  use: () => (popSound(4), popSound(8)),
  attack: () => tone(260, 0.22, 0.07, 1500, 'sawtooth'),
  fever: () => [0, 2, 4, 5, 7].forEach((q, i) => setTimeout(() => popSound(q + 7, 0.1), i * 70)),
  bomb: () => tone(190, 0.45, 0.25, 35, 'sawtooth'),
  click: () => tone(900, 0.05, 0.035, 1300, 'triangle'),
  tick: () => popSound(5),
  go: () => popSound(10),
  beat: () => tone(78, 0.12, 0.2, 48),
  hit: () => tone(420, 0.3, 0.1, 110, 'sawtooth'),
  shield: () => tone(1200, 0.3, 0.06, 1800, 'triangle'),
  counter: () => (popSound(10), popSound(14)),
  stone: () => tone(1100, 0.07, 0.16, 500, 'triangle'),
  big: () => tone(150, 0.28, 0.2, 48),
  deliver: () => (tone(380, 0.28, 0.05, 1250), setTimeout(() => popSound(12, 0.09), 240)),
  warn: () => (tone(233, 0.16, 0.12, 233, 'triangle'), setTimeout(() => tone(196, 0.2, 0.12, 196, 'triangle'), 170)),
  coop: () => [0, 2, 4, 5, 7].forEach((q, i) => setTimeout(() => (popSound(q + 5, 0.09), popSound(q + 7, 0.06)), i * 120)),
  clap: () => (tone(1500, 0.05, 0.16, 700, 'square'), setTimeout(() => popSound(12, 0.1), 90)),
  dna: () => [0, 2, 4, 6, 8, 10].forEach((q, i) => setTimeout(() => popSound(q + 4, 0.08), i * 60)),
  special: () => [0, 4, 7, 12].forEach((q, i) => setTimeout(() => popSound(q, 0.1), i * 60)),
};
/** 효과음 하나. rate로 음높이, vol로 크기. 같은 소리가 겹쳐도 시끄럽지 않게 제한한다 */
function sfx(name, { rate = 1, vol = 1, vary = true, soft = 0 } = {}) {
  if (muted || !audioCtx || !mix) return;
  const b = buffers[name];
  if (!b) return void FALLBACK[name]?.();
  if (!voiceOk(name, audioCtx.currentTime, b.duration / rate)) return;
  const src = audioCtx.createBufferSource(),
    g = audioCtx.createGain();
  src.buffer = b;
  src.playbackRate.value = rate * (vary ? 1 + (Math.random() - 0.5) * 0.05 : 1);
  g.gain.value = vol * (SFX_GAIN[name] ?? 1);
  const out = SPECIAL.has(name) ? mix.sp : mix.sfx;
  if (soft) {
    // 높은 소리를 깎아 폭신하게
    const f = audioCtx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = soft;
    src.connect(f).connect(g).connect(out);
  } else src.connect(g).connect(out);
  src.start();
}
/*
 * 과일마다 다른 부딪히는 소리. 크기에 따른 높이(rate)는 그대로 두고, 재질에 맞게 얹거나 깎는다
 * k 높이 배율, soft 이보다 높은 소리를 깎음(Hz), add 함께 얹는 소리 [이름, 높이, 크기]
 */
const TIMBRE = [
  { k: 1.1, add: ['pop', 1.5, 0.28] }, // 블루베리: 통통
  { k: 1.15, add: ['stone', 1.9, 0.22] }, // 체리: 유리알처럼 또각
  { k: 1, soft: 1500 }, // 딸기: 사각
  { k: 1, soft: 2600 }, // 자두: 탱글
  { k: 1.06, add: ['pop', 1, 0.22] }, // 귤: 통
  { k: 0.94, soft: 900 }, // 감: 물컹
  { k: 1, add: ['stone', 1.05, 0.26] }, // 사과: 단단
  { k: 0.92, soft: 620 }, // 복숭아: 폭신
  { k: 0.96, soft: 2200, add: ['stone', 0.8, 0.14] }, // 배: 묵직
  { k: 0.9, soft: 1600, add: ['big', 1.5, 0.14] }, // 멜론: 텅
  { k: 0.86, add: ['big', 1.1, 0.26] }, // 수박: 쿵
];
function hitSound(l, vol, rate) {
  const t = TIMBRE[l] || { k: 1 };
  sfx('thud', { vol, rate: rate * t.k, soft: t.soft });
  if (t.add && vol > 0.42) sfx(t.add[0], { rate: t.add[1], vol: t.add[2] * vol });
}
/** 콤보 단계 소리: 3콤보부터 한 단계마다 음이 올라간다. 음악이 나오면 그 화음을 밟는다 */
function comboSound(combo) {
  if (combo < 3) return;
  const k = Math.min(9, combo - 3),
    chord = nowChord(),
    m = chord ? ladder(chord, 4 + k) : 72 + SCALE[k % 5] + 12 * Math.floor(k / 5);
  setTimeout(() => sfx('combo', { rate: 2 ** ((m - 84) / 12) * (music.rate || 1), vol: 0.8 + k * 0.05, vary: false }), 55);
}
/** 합체 소리: 큰 과일일수록, 콤보가 이어질수록 음이 올라간다(5음계) */
function mergeSound(L, combo) {
  comboSound(combo);
  if (L > 5) sfx('big', { rate: 1.25 - (L - 6) * 0.09, vol: 0.7 + (L - 6) * 0.08 }); // 사과부터는 묵직한 쿵이 깔린다
  const step = Math.min(14, Math.round(L * 0.6 + combo));
  const chord = nowChord();
  if (!chord || !buffers.mallet) {
    sfx('pop', { rate: 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12) * 0.7, vary: false });
    if (L > 5) setTimeout(() => sfx('sparkle', { rate: 0.8 + L * 0.04, vol: 0.7 }), 60);
    return;
  }
  // 음악이 나올 때는 지금 화음의 음으로 마림바를 친다. 그래서 잘 합칠수록 곡에 멜로디가 얹힌다
  const n = ladder(chord, Math.min(7, Math.round(L * 0.4 + combo * 0.7))),
    bend = music.rate || 1; // 피버 때 빨라진 음악과 음높이를 맞춘다
  sfx('pop', { rate: 0.8, vol: 0.5 });
  sfx('mallet', { rate: 2 ** ((n - 72) / 12) * bend, vol: 0.36 + Math.min(0.14, combo * 0.02), vary: false });
  if (L > 5) {
    // 큰 과일은 화음 전체가 종소리로 따라온다
    const t = Math.min(4, L - 4);
    for (let i = 0; i < t; i++)
      setTimeout(() => sfx('bell', { rate: 2 ** ((ladder(chord, 4 + i) - 84) / 12) * bend, vol: 0.2, vary: false }), 70 + i * 75);
  }
}
const ROOTS = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };
/** 지금 나오는 음악의 화음(음 이름 0~11 세 개). 음악이 꺼져 있으면 null */
function nowChord() {
  const T = TRACKS[music.name];
  if (!T || !music.src || musicOff) return null;
  const pos = ((((music.pos || 0) + (audioCtx.currentTime - music.at) * (music.rate || 1)) % T.len) / T.len) * 32,
    bars = T.ch.split('|'),
    cs = bars[Math.min(31, Math.floor(pos))].split(' '),
    c = cs[Math.min(cs.length - 1, Math.floor((pos % 1) * cs.length))],
    root = T.key + ROOTS[c[0]];
  return [root, root + (c[1] === 'm' ? 3 : 4), root + 7].map((n) => n % 12).sort((a, b) => a - b);
}
/** 화음의 음만 밟고 올라가는 계단. 0은 가온다 근처 */
const ladder = (chord, i) => 60 + chord[i % 3] + 12 * Math.floor(i / 3);
/** 큰 일이 일어나는 동안 음악을 잠깐 낮춘다 */
function duck(sec, to = 0.45) {
  if (!musicBus || musicOff) return;
  music.duck = audioCtx.currentTime + sec;
  music.duckTo = to;
  musicBus.gain.setTargetAtTime(to, audioCtx.currentTime, 0.03);
}
/** 과일 친구의 주제음. 지금 곡의 조에 맞춰 낸다 */
function themeSound(ch, vol = 1) {
  const k = music.src ? TRACKS[music.name].key : 0;
  duck(1.5);
  sfx('theme' + ch, { rate: 2 ** ((k > 6 ? k - 12 : k) / 12) * (music.rate || 1), vol, vary: false });
}
/** 대전이 얼마나 팽팽한지 0~1. 이만큼 타악기 층이 커진다 */
function heatNow() {
  const m = game.me,
    top = m.fs.reduce((y, f) => (!f.gone && f.age > 1 && f.y - f.r < y ? f.y - f.r : y), m.H),
    full = 1 - Math.max(0, top - m.line) / (m.H - m.line);
  return Math.min(1, Math.max(Math.abs(tugNow()) * 1.1, (full - 0.45) * 1.7, m.combo * 0.15, m.fever > 0 ? 1 : 0));
}
/* 배경음악: 첫 화면 title, 대전 battle, 긴박할 때 final, 미니게임은 게임 이름과 같은 곡. 상황이 바뀌면 부드럽게 넘어간다 */
// file을 바꾸면 곡이 바뀐다. len은 한 바퀴 길이(초): 파일 앞뒤 0.25초는 이음매 없이 반복하려고 겹쳐 둔 부분이다
const TRACKS = {
  title: { file: 'title1', key: 0, ch: '1|6m|4|5|1|6m|4 5|1|1|6m|4|5|1|6m|4 5|1|4|5|3m|6m|4|5|1|5|1|6m|4|5|1|6m|4 5|1', len: 68.57143, vol: 0.38 }, // 과일 소풍
  battle: { file: 'battle1', key: 7, ch: '1|1|4|5|1|1|4 5|1|1|1|4|5|1|1|4 5|1|6m|3m|4|1|6m|3m|2m|5|1|1|4|5|1|1|4 5|1', len: 56.47059, vol: 0.52 }, // 통통 대결
  heat: { file: 'heat1', len: 56.47059, vol: 0 }, // battle과 똑같은 길이의 타악기 층. 팽팽해질수록 커진다
  final: { file: 'final1', key: 0, ch: '1|1|4|1|1|6m|57|5|1|1|4|1|1|6m|5|1|6m|6m|3m|3m|4|1|5|5|1|1|4|1|1|6m|5|1', len: 46.82927, vol: 0.56 }, // 빨리빨리
  omok: { file: 'omok1', key: 10, ch: '1|3m|4|5|1|6m|2m|5|1|3m|4|5|1|6m|57|1|4|3m|2m|1|4|3m|2m|5|1|3m|4|5|1|6m|57|1', len: 87.27272, vol: 0.4 }, // 조용한 한 수
};
const music = { name: null, src: null, gain: null, loading: {} };
async function trackBuffer(name) {
  if (buffers[name]) return buffers[name];
  music.loading[name] ??= loadSound(name);
  await music.loading[name];
  return buffers[name];
}
async function playTrack(name) {
  if (music.name === name) return;
  music.name = name;
  const old = music;
  if (old.src) {
    const s = old.src,
      g = old.gain;
    g.gain.setTargetAtTime(0, audioCtx.currentTime, 0.25);
    const h = old.heat;
    h?.g.gain.setTargetAtTime(0, audioCtx.currentTime, 0.25);
    setTimeout(() => {
      try {
        s.stop();
        h?.s.stop();
      } catch {}
    }, 1500);
    music.src = music.gain = music.heat = null;
  }
  if (!name) return;
  const b = await trackBuffer(name);
  if (!b || music.name !== name || music.src) return;
  const src = audioCtx.createBufferSource(),
    g = audioCtx.createGain();
  src.buffer = b;
  src.loop = true;
  src.loopStart = 0.1;
  src.loopEnd = 0.1 + TRACKS[name].len;
  g.gain.value = 0;
  g.gain.setTargetAtTime(TRACKS[name].vol, audioCtx.currentTime, 0.3);
  src.connect(g).connect(musicBus);
  src.start(0, 0.25);
  music.src = src;
  music.gain = g;
  music.at = audioCtx.currentTime;
  music.pos = 0;
  music.rate = 1;
  if (name !== 'battle') return;
  const hb = await trackBuffer('heat');
  if (!hb || music.src !== src) return;
  const s = audioCtx.createBufferSource(),
    hg = audioCtx.createGain(),
    t = audioCtx.currentTime + 0.06;
  s.buffer = hb;
  s.loop = true;
  s.loopStart = 0.1;
  s.loopEnd = 0.1 + TRACKS.heat.len;
  s.playbackRate.value = music.rate;
  hg.gain.value = 0;
  s.connect(hg).connect(musicBus);
  // 늦게 받아져도 곡의 지금 자리에서 시작한다
  s.start(t, 0.25 + ((music.pos + (t - music.at) * music.rate) % (TRACKS.heat.len - 0.2)));
  music.heat = { s, g: hg };
}
/** 시간제한이 없을 때 마지막 곡: 매치 포인트이거나 누군가 선 가까이 위험할 때 */
function finalMoment() {
  const s = typeof series !== 'undefined' && series?.wins;
  if (game.party && game.party.length + 1 - game.out.length <= 2) return true; // 마지막 두 명
  if (Math.abs(tugNow()) > 0.7) return true; // 줄다리기가 끝나 갈 때
  return !!((s && Math.max(...s) >= 1) || game.me?.over > 0 || game.op?.over > 0);
}
setInterval(() => {
  if (!audioCtx || audioCtx.state !== 'running' || !musicBus) return;
  const playing = !!game?.live && !game.done,
    small = mini?.live && !mini.done ? mini : null,
    want = document.hidden
      ? null
      : playing
        ? isFinite(game.limit)
          ? game.limit - game.t <= 25
            ? 'final'
            : 'battle'
          : game.mode !== 'solo' && finalMoment()
          ? 'final'
          : 'battle'
        : small
          ? small.kind
          : !game && !mini
            ? 'title'
          : null;
  musicBus.gain.setTargetAtTime(musicOff ? 0 : audioCtx.currentTime < (music.duck || 0) ? music.duckTo : 1, audioCtx.currentTime, 0.1);
  playTrack(want);
  // 피버 중에는 음악이 살짝 빨라지고 밝아진다
  if (music.src) {
    const now = audioCtx.currentTime,
      rate = playing && game.me.fever > 0 ? 1.06 : 1;
    if (rate !== music.rate) {
      music.pos += (now - music.at) * music.rate;
      music.at = now;
      music.rate = rate;
      music.src.playbackRate.setValueAtTime(rate, now);
      music.heat?.s.playbackRate.setValueAtTime(rate, now);
    }
    music.heat?.g.gain.setTargetAtTime(playing ? heatNow() * 0.6 : 0, now, 0.5);
  }
}, 250);
/* ---------- 켜기와 되살리기 ---------- */
const SoundCtx = window.AudioContext || window.webkitAudioContext; // 없는 기기에서는 소리 없이 그대로 논다
function wakeSound() {
  if (!SoundCtx) return;
  try {
    if (!audioCtx || audioCtx.state === 'closed') {
      audioCtx = new SoundCtx({ latencyHint: 'interactive' });
      mix = buildMixer(audioCtx);
      musicBus = mix.music;
      Object.assign(music, { name: null, src: null, gain: null, heat: null }); // 옛 소리판에서 나던 곡은 잊는다
      // 전화가 끝나거나 블루투스가 바뀌면 상태가 바뀐다. 화면을 보고 있으면 바로 다시 켠다
      audioCtx.addEventListener?.('statechange', reviveSound);
    }
    reviveSound();
    loadSounds();
  } catch {}
}
/** 멈춰 있으면(앱 전환, 전화, iOS의 'interrupted') 다시 켠다. 브라우저가 막으면 다음 터치 때 켜진다 */
function reviveSound() {
  if (!audioCtx || document.hidden || audioCtx.state === 'running' || audioCtx.state === 'closed') return;
  audioCtx.resume().catch(() => {});
}
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wakeSound, true);
for (const e of ['visibilitychange', 'pageshow', 'focus']) addEventListener(e, () => setTimeout(reviveSound, 60), true);
/* 켜져 있다고 하는데 시계가 멈춘 경우(전화 뒤 iOS에서 가끔): 껐다 켠다 */
let clockSeen = -1,
  stuck = 0;
setInterval(() => {
  if (!audioCtx || document.hidden) return void (clockSeen = -1);
  if (audioCtx.state !== 'running') return reviveSound();
  stuck = audioCtx.currentTime === clockSeen ? stuck + 1 : 0;
  clockSeen = audioCtx.currentTime;
  if (stuck < 2) return;
  stuck = 0;
  audioCtx.suspend().then(reviveSound, () => {});
}, 1000);
/** 켜고 끄기. 다음에 열어도 그대로다 */
function setMute(kind, off) {
  if (kind === 'bgm') musicOff = off;
  else muted = off;
  store.text('suika-bgm', musicOff ? '0' : '1');
  store.text('suika-sfx', muted ? '0' : '1');
  $('snd').classList.toggle('off', muted && musicOff);
}
$('snd').classList.toggle('off', muted && musicOff);
