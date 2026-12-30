// 빨리 셈하는 Matter(fastmatter.mjs)가 원래 Matter와 똑같은 판을 만드는지 확인한다. 실행: node tools/bench/check.mjs [판 수]
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadFast, duel } from './sim.mjs';
const [n, one] = [+process.argv[2] || 4, process.argv[3]];
if (one) {
  const G = loadFast({ fast: one === 'fast' }), s = process.cpuUsage().user;
  let h = '';
  for (const rule of ['classic', 'pang']) for (let g = 0; g < n; g++) h += JSON.stringify(duel(G, rule, { ch: g % 8, lv: 2 }, { ch: (g * 3 + 1) % 8, lv: 2 }, g + 1));
  console.log(JSON.stringify({ h, cpu: (process.cpuUsage().user - s) / 1e6 }));
} else {
  const [a, b] = ['slow', 'fast'].map((k) => JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url), n, k], { maxBuffer: 1e8 })));
  console.log(a.h === b.h ? `같음: ${n * 2}판의 길이·점수·공격이 모두 같다` : '다름!', `CPU ${a.cpu.toFixed(1)}초 → ${b.cpu.toFixed(1)}초`);
  process.exit(a.h === b.h ? 0 : 1);
}
