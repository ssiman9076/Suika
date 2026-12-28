// 과일 오목 컴퓨터끼리 겨루기. 실행: node tools/bench/omok.mjs [판 수] [예전 omok-rules.js]
// 예: git show HEAD:js/omok-rules.js > /tmp/old.js && node tools/bench/omok.mjs 60 /tmp/old.js
import fs from 'node:fs';
import vm from 'node:vm';
const load = (p) => {
  const ctx = vm.createContext({ Math, performance });
  vm.runInContext(fs.readFileSync(p, 'utf8'), ctx);
  return vm.runInContext('({ OMOK_N, omokMove, omokWin })', ctx);
};
const NEW = load(new URL('../../js/omok-rules.js', import.meta.url)),
  games = +process.argv[2] || 60,
  N = NEW.OMOK_N;
// 판마다 같은 씨앗: 다시 돌려도 비슷한 결과가 나온다(어려움은 시간 제한 때문에 조금 다를 수 있다)
const random = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** A와 B가 번갈아 먼저 둔다. open개의 돌은 가운데 가까이에 아무렇게나 놓고 시작한다 */
function series(name, A, B, open) {
  const res = { first: [0, 0, 0], second: [0, 0, 0] },
    time = [[], []];
  let plies = 0;
  for (let g = 0; g < games; g++) {
    const rnd = random(1000 + (g >> 1)), // 두 판씩 같은 시작 모양으로 먼저 두는 쪽만 바꾼다
      b = new Array(N * N).fill(-1),
      a = g & 1; // A의 자리번호. 0이면 먼저 둔다
    let p = 0,
      w = 2;
    for (let k = 0; k < N * N; k++, p ^= 1) {
      let c;
      if (k < open)
        do c = (4 + ((rnd() * 5) | 0)) * N + 4 + ((rnd() * 5) | 0);
        while (b[c] !== -1);
      else {
        const [G, lv] = p === a ? A : B,
          t = performance.now();
        c = G.omokMove(b, p, [p ^ 1], lv, rnd);
        time[p === a ? 0 : 1].push(performance.now() - t);
        if (b[c] !== -1) throw Error('둘 수 없는 자리 ' + c);
      }
      b[c] = p;
      plies++;
      if (NEW.omokWin(b, c, p)) {
        w = p === a ? 0 : 1;
        break;
      }
    }
    res[a ? 'second' : 'first'][w]++;
  }
  const ms = (t) => (t.sort((x, y) => x - y), `평균 ${(t.reduce((x, y) => x + y, 0) / t.length).toFixed(1)} · 95% ${t[(t.length * 0.95) | 0].toFixed(1)} · 최대 ${t.at(-1).toFixed(1)}ms`),
    all = res.first.map((v, i) => v + res.second[i]);
  console.log(`${name} | 시작 돌 ${open} | ${all[0]}승 ${all[1]}패 ${all[2]}무 (먼저 ${res.first.join('-')}, 나중 ${res.second.join('-')}) | 평균 ${(plies / games).toFixed(0)}수 | ${ms(time[0])} | 상대 ${ms(time[1])}`);
}
const only = process.argv[4];
for (const open of [0, 3]) {
  if (!only || only.includes('1')) series('보통 대 쉬움', [NEW, 1], [NEW, 0], open);
  if (!only || only.includes('2')) series('어려움 대 보통', [NEW, 2], [NEW, 1], open);
  if (process.argv[3] && (!only || only.includes('3'))) series('어려움 대 예전 어려움', [NEW, 2], [load(process.argv[3]), 2], open);
  if (process.argv[3] && (!only || only.includes('4'))) series('보통 대 예전 보통', [NEW, 1], [load(process.argv[3]), 1], open);
}
