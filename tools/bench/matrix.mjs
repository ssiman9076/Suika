// 캐릭터 상성 재기: 모든 짝을 같은 씨앗으로 자리까지 바꿔 겨루고, 한 라운드를 한 줄로 파일에 덧붙인다(멈췄다 이어 하기 가능).
// 짝마다 다른 씨앗을 쓰고, 자리를 바꾼 두 판(a,b)(b,a)은 같은 씨앗이라 자리와 과일 순서의 운이 서로 지워진다.
// 실행: OUT=결과.jsonl RULE=classic,pang LV=2 SEEDS=1-25 PART=0/2 [PAIR=2-4] node tools/bench/matrix.mjs   (MIRROR=1이면 같은 캐릭터끼리)
import fs from 'node:fs';
import { loadFast, duel } from './sim.mjs';
const E = process.env, G = loadFast(), B = G.BALANCE;
if (E.BALANCE) Object.assign(B, JSON.parse(E.BALANCE));
if (E.POOL) G.PANG_POOL.splice(0, 99, ...JSON.parse(E.POOL)); // 팡팡 아이템 주머니 바꿔 보기
const ovr = E.RULEBAL ? JSON.parse(E.RULEBAL) : {}, base = { ...B };
const [s0, s1] = (E.SEEDS || '1-5').split('-').map(Number), lv = +(E.LV ?? 2), [part, parts] = (E.PART || '0/1').split('/').map(Number),
  out = E.OUT || '/dev/stdout', key = (r) => [r.rule, r.lv, r.a, r.b, r.seed].join(), done = new Set();
if (fs.existsSync(out) && out !== '/dev/stdout') for (const l of fs.readFileSync(out, 'utf8').split('\n')) if (l) done.add(key(JSON.parse(l)));
let k = 0;
const T0 = Date.now(), maxMs = +(E.MINUTES || 1e9) * 60000;
all: for (let s = s0; s <= s1; s++)
  for (const rule of (E.RULE || 'classic').split(','))
    for (let a = 0; a < 8; a++)
      for (let b = E.MIRROR ? a : a + 1; b < (E.MIRROR ? a + 1 : 8); b++) {
        if (E.PAIR ? E.PAIR !== `${a}-${b}` || s % parts !== part : k++ % parts !== part) continue;
        if (E.ONLY && !JSON.parse(E.ONLY).some((c) => c === a || c === b)) continue;
        for (const [x, y] of E.MIRROR ? [[a, b]] : [[a, b], [b, a]]) {
          if (Date.now() - T0 > maxMs) break all;
          const id = { rule, lv, a: x, b: y, seed: s };
          if (done.has(key(id))) continue;
          Object.assign(B, base, ovr[rule]);
          fs.appendFileSync(out, JSON.stringify({ ...id, ...duel(G, rule, { ch: x, lv }, { ch: y, lv }, s * 100 + a * 8 + b, { style: !!E.STYLE }) }) + '\n');
        }
      }
