// 협동 난이도 재기. 넉넉한 시간까지 굴려 목표를 이룬 시각을 모두 파일에 남긴다(제한 시간은 나중에 어떤 값으로든 따져 볼 수 있다).
// 실행: OUT=결과.jsonl PAIR=human SEEDS=1-60 [ONLY=melon/coop/easy,...] [STRETCH=1] node tools/bench/coopcal.mjs
import fs from 'node:fs';
import { loadFast, coopRun } from './coopsim.mjs';
const E = process.env, G = loadFast(), pair = E.PAIR || 'human', [s0, s1] = (E.SEEDS || '1-10').split('-').map(Number), out = E.OUT, done = new Set(), k = +(E.STRETCH || 1);
if (fs.existsSync(out)) for (const l of fs.readFileSync(out, 'utf8').split('\n')) if (l) { const r = JSON.parse(l); done.add([r.cell, r.pair, r.seed].join()); }
for (let s = s0; s <= s1; s++)
  for (const m of G.MISSIONS) for (const kind of ['coop', 'help']) for (const v of G.COOP_LEVELS) {
    const cell = `${m.id}/${kind}/${v.id}`;
    if ((E.ONLY && !E.ONLY.split(',').some((q) => cell.startsWith(q) || cell.endsWith(q))) || done.has([cell, pair, s].join())) continue;
    const S = G.coopSetup(m.id, kind, v.id);
    fs.appendFileSync(out, JSON.stringify({ cell, pair, seed: s, max: S.time * k, ...coopRun(G, S, pair, s, { maxT: S.time * k }) }) + '\n');
  }
