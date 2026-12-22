/**
 * 소리: 효과음과 상황에 따라 바뀌는 대전 음악(Web Audio로 직접 합성)
 */
/* ---------- 소리 ---------- */
let audioCtx,
  muted = false;
try {
  muted = localStorage.getItem('suika-mute') === '1';
} catch {}
const tone = (f, d = 0.12, v = 0.12, to = f * 1.6, type = 'sine') => {
  if (muted || !audioCtx) return;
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
  const on = game?.live && !game.done && !muted && !document.hidden;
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
const sndText = () => {
  $('snd').classList.toggle('off', muted);
  $('snd').setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
};
sndText();
$('snd').onclick = () => {
  muted = !muted;
  sndText();
  try {
    localStorage.setItem('suika-mute', muted ? '1' : '0');
  } catch {}
};

