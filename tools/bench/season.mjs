// 시즌 랭크 설계를 위한 계산: 사람이 적을 때 등급끼리만 만나게 하면 얼마나 기다리는지. 실행: node tools/bench/season.mjs
// 사람이 시간당 몇 명 '상대 찾기'를 누르는지(rate)를 바꿔 가며, 만나는 규칙 세 가지를 견준다. 실력은 표준편차 300점의 정규분포(엘로 점수)
let s = 7;
const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
  N = () => Math.sqrt(-2 * Math.log(R())) * Math.cos(2 * Math.PI * R());
const CUT = [-370, -160, 30, 220, 430, 700], // 브론즈~그랜드마스터의 경계(대략 11, 19, 24, 23, 15, 7, 1%)
  tier = (v) => CUT.filter((c) => v >= c).length,
  GIVE = 90; // 이만큼 기다리면 그만둔다(초)
const RULES = {
  '등급끼리만': (a, b) => tier(a.v) === tier(b.v),
  '등급 한 칸까지': (a, b) => Math.abs(tier(a.v) - tier(b.v)) <= 1,
  '한 줄로 서고 점점 넓힘': (a, b, t) => Math.abs(a.v - b.v) <= 120 + 12 * Math.max(t - a.t, t - b.t), // 0초 120점, 30초 480점, 75초면 누구와도
};
for (const rate of [6, 20, 60, 200, 600])
  for (const [name, ok] of Object.entries(RULES)) {
    const wait = [], gap = [];
    let q = [], lost = 0, n = 0;
    s = 7;
    for (let t = 0; t < 3600 * (rate < 60 ? 400 : 60); t++) {
      q = q.filter((p) => t - p.t <= GIVE || (lost++, false));
      if (R() < rate / 3600) (q.push({ v: 300 * N(), t }), n++);
      for (let i = 0; i < q.length; i++) {
        const a = q[i];
        let best = null;
        for (let j = i + 1; j < q.length; j++) if (ok(a, q[j], t) && (!best || Math.abs(q[j].v - a.v) < Math.abs(best.v - a.v))) best = q[j];
        if (!best) continue;
        wait.push(t - a.t, t - best.t);
        gap.push(Math.abs(a.v - best.v));
        q = q.filter((p) => p !== a && p !== best);
        i--;
      }
    }
    wait.sort((a, b) => a - b);
    gap.sort((a, b) => a - b);
    const mid = gap[gap.length >> 1] || 0, win = 1 / (1 + 10 ** (-mid / 400));
    console.log(`시간당 ${String(rate).padStart(3)}명 | ${name.padEnd(12)} | 만남 ${((wait.length / n) * 100).toFixed(0).padStart(3)}% | 기다림 가운데 ${wait[wait.length >> 1] ?? '-'}초, 95% ${wait[Math.floor(wait.length * 0.95)] ?? '-'}초 | 점수 차이 가운데 ${mid.toFixed(0)}점(강한 쪽 승률 ${(win * 100).toFixed(0)}%)`);
  }
