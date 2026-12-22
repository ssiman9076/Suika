/**
 * 소리: 효과음과 상황에 따라 바뀌는 대전 음악(Web Audio로 직접 합성)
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
let voices = [];
const tone = (f, d = 0.12, v = 0.12, to = f * 1.6, type = 'sine') => {
  if (muted || !audioCtx) return;
  // 같은 소리가 겹쳐 시끄럽지 않게 0.06초에 10개까지만 내고, 음높이를 살짝씩 바꿔 덜 질리게 한다
  const now = audioCtx.currentTime;
  voices = voices.filter((x) => now - x < 0.06);
  if (voices.length >= 10) return;
  voices.push(now);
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
  o.connect(g).connect(audioCtx.destination);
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
/** 결과 음악: win 승리, lose 패배, draw 무승부, record 새 기록, turn 역전 */
const JINGLES = {
  win: [[60, 0], [64, 0.1], [67, 0.2], [72, 0.3], [76, 0.42], [79, 0.42], [84, 0.42]],
  record: [[67, 0], [72, 0.1], [76, 0.2], [79, 0.3], [84, 0.45], [88, 0.45]],
  lose: [[67, 0], [63, 0.18], [60, 0.36], [55, 0.56]],
  draw: [[64, 0], [67, 0.15], [64, 0.3]],
  turn: [[72, 0], [76, 0.07], [79, 0.14], [84, 0.21]],
};
const jingle = (kind) =>
  JINGLES[kind].forEach(([m, at], i, all) =>
    setTimeout(() => {
      const f = midiToHz(m),
        last = at === all.at(-1)[1];
      tone(f, last ? 0.6 : 0.18, kind === 'lose' ? 0.1 : 0.12, kind === 'lose' && last ? f * 0.94 : f, 'triangle');
      tone(f * 2, last ? 0.4 : 0.12, 0.03, f * 2);
    }, at * 1000),
  );
/** 공격을 보낼 때 휙 소리 */
const whoosh = () => tone(260, 0.22, 0.07, 1500, 'sawtooth');
/** 버튼을 누를 때 짧은 딸깍 */
addEventListener('click', (e) => {
  if (e.target.closest?.('button')) tone(900, 0.05, 0.035, 1300, 'triangle');
});
// 위험할 때(선을 넘었을 때) 심장 박동
setInterval(() => {
  const m = game?.me;
  if (!game?.live || game.done || !m || m.over < 0.3) return;
  tone(78, 0.12, 0.2, 48);
  setTimeout(() => tone(70, 0.1, 0.14, 44), 140);
}, 620);
/* 대전 음악: 직접 만든 16마디 반복곡. 피버, 위험, 막판 30초에 악기와 빠르기가 달라진다 */
const midiToHz = (m) => 440 * 2 ** ((m - 69) / 12);
const CHORDS = [
  [45, 0],
  [41, 1],
  [43, 1],
  [40, 0],
  [45, 0],
  [41, 1],
  [43, 1],
  [40, 1],
  [50, 0],
  [45, 0],
  [43, 1],
  [48, 1],
  [50, 0],
  [45, 0],
  [41, 1],
  [40, 1],
]; // [근음, 장조]
const LEAD = [
  [69, 0, 72, 76, 0, 74, 72, 74],
  [72, 0, 69, 65, 0, 69, 72, 0],
  [71, 0, 74, 79, 0, 77, 74, 71],
  [76, 0, 74, 71, 0, 67, 71, 0],
  [69, 72, 76, 81, 0, 79, 76, 0],
  [77, 0, 76, 72, 0, 69, 72, 74],
  [74, 0, 71, 67, 71, 74, 77, 0],
  [76, 0, 68, 71, 76, 0, 80, 0],
  [77, 77, 0, 74, 0, 69, 74, 77],
  [76, 76, 0, 72, 0, 69, 72, 76],
  [74, 74, 0, 71, 0, 67, 71, 74],
  [76, 0, 79, 84, 0, 79, 76, 72],
  [77, 77, 0, 81, 0, 77, 74, 77],
  [76, 76, 0, 81, 0, 76, 72, 69],
  [72, 74, 77, 81, 0, 77, 74, 72],
  [71, 74, 76, 80, 83, 80, 76, 71],
];
class Band {
  constructor(ctx, out) {
    this.c = ctx;
    const k = (this.o = ctx.createDynamicsCompressor()),
      g = (this.g = ctx.createGain());
    g.gain.value = 0.5;
    k.threshold.value = -16;
    k.ratio.value = 5;
    k.connect(g).connect(out);
    const n = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate),
      d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.n = n;
  }
  tone(t, m, d, v, type, cut, to) {
    const c = this.c,
      o = c.createOscillator(),
      g = c.createGain(),
      f = c.createBiquadFilter();
    o.type = type;
    o.frequency.setValueAtTime(midiToHz(m), t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    f.type = 'lowpass';
    f.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(f).connect(g).connect(this.o);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  hiss(t, d, v, type, hz) {
    const c = this.c,
      b = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    b.buffer = this.n;
    f.type = type;
    f.frequency.value = hz;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    b.connect(f).connect(g).connect(this.o);
    b.start(t);
    b.stop(t + d);
  }
  step(n, t, q, m) {
    // n: 16분음표 번호, q: 길이(초), m: 상황
    const bar = (n >> 4) % 16,
      p = n % 16,
      [root, maj] = CHORDS[bar],
      tri = [0, maj ? 4 : 3, 7, 12],
      fill = bar % 8 === 7 && p >= 8;
    if (m.hot ? p % 4 === 0 : p === 0 || p === 6 || p === 8 || (p === 14 && bar % 2))
      this.tone(t, 57, 0.16, 0.75, 'sine', 900, 42);
    if (p === 4 || p === 12 || (fill && p % 2 === 0) || (m.hot && bar % 4 === 3 && p > 13)) {
      this.hiss(t, 0.16, 0.32, 'bandpass', 1900);
      this.tone(t, 57, 0.09, 0.22, 'triangle', 2500, 110);
    }
    if (p % 2 === 0 || m.fever || m.hot)
      this.hiss(t, p % 4 === 2 ? 0.09 : 0.035, p % 4 === 2 ? 0.13 : 0.07, 'highpass', 7500);
    if (n % 128 === 0) this.hiss(t, 0.39, 0.28, 'highpass', 4500);
    if (p % 2 === 0)
      this.tone(
        t,
        root - 12 + (p % 8 === 6 ? 12 : p === 10 ? 7 : 0),
        q * 1.7,
        0.34,
        'sawtooth',
        520,
      );
    this.tone(
      t,
      root + 24 + tri[[0, 2, 1, 2, 3, 2, 1, 2][p % 8]],
      q * 0.9,
      m.fever ? 0.085 : 0.045,
      'square',
      m.fever ? 3800 : 1700,
    );
    if (p === 0 || p === 6 || p === 12)
      for (const i of tri.slice(0, 3)) this.tone(t, root + 12 + i, q * 2.2, 0.07, 'sawtooth', 1300);
    if (p % 2 === 0) {
      const l = LEAD[bar][p / 2];
      if (l) {
        const long = LEAD[bar][p / 2 + 1] === 0;
        this.tone(t, l, q * (long ? 3.6 : 1.9), 0.15, 'square', 2300);
        this.tone(t + 0.012, l + 0.09, q * (long ? 3.6 : 1.9), 0.08, 'sawtooth', 2600);
        if (m.fever) this.tone(t, l + 12, q * 1.8, 0.07, 'square', 4200);
      }
    }
    if (m.danger && p % 8 === 0) this.tone(t, 81, q * 3, 0.09, 'triangle', 2500, midiToHz(80));
  }
}
let music,
  musicStep = 0,
  musicTime = 0;
setInterval(() => {
  if (!audioCtx || audioCtx.state !== 'running') return;
  const on = game?.live && !game.done && !musicOff && !document.hidden;
  music ??= new Band(audioCtx, audioCtx.destination);
  music.g.gain.setTargetAtTime(on ? 0.62 : 0, audioCtx.currentTime, 0.05);
  if (!on) {
    musicTime = 0;
    return;
  }
  if (musicTime < audioCtx.currentTime) musicTime = audioCtx.currentTime + 0.05;
  const hot = game.mode !== 'solo' && LIMIT - game.t <= 30,
    m = {
      hot,
      fever: game.me.fever > 0,
      danger: game.me.over > 0.3,
    };
  while (musicTime < audioCtx.currentTime + 0.18) {
    const q = 60 / (hot ? 176 : 152) / 4;
    music.step(musicStep++, musicTime, q, m);
    musicTime += q;
  }
}, 45);
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'])
  addEventListener(
    e,
    () => {
      try {
        audioCtx ??= new (window.AudioContext || webkitAudioContext)();
        if (audioCtx.state !== 'running') audioCtx.resume();
      } catch {}
    },
    true,
  );
// 소리 버튼을 누르면 배경음악과 효과음을 따로 켜고 끄는 작은 창이 열린다
const sndText = () => {
  $('snd').classList.toggle('off', muted && musicOff);
  $('bgmT').textContent = musicOff ? '꺼짐' : '켜짐';
  $('sfxT').textContent = muted ? '꺼짐' : '켜짐';
  $('bgm').setAttribute('aria-pressed', !musicOff);
  $('sfx').setAttribute('aria-pressed', !muted);
};
sndText();
const saveSound = () => {
  sndText();
  try {
    localStorage.setItem('suika-bgm', musicOff ? '0' : '1');
    localStorage.setItem('suika-sfx', muted ? '0' : '1');
  } catch {}
};
$('snd').onclick = (e) => {
  e.stopPropagation();
  $('sndBox').hidden = !$('sndBox').hidden;
};
$('bgm').onclick = () => {
  musicOff = !musicOff;
  saveSound();
};
$('sfx').onclick = () => {
  muted = !muted;
  saveSound();
  if (!muted) popSound(7);
};
addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#sndBox, #snd')) $('sndBox').hidden = true;
});

