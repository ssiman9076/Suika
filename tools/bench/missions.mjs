// 협동 미션이 제한 시간 안에 될 만한지: 컴퓨터(보통 LV1, 어려움 LV2) 둘에게 시켜 본다. node tools/bench/missions.mjs [판 수]
import { loadGame } from '../../tests/load.mjs';
const G = loadGame(), { Board, LEVELS, aiAim } = G, N = +process.argv[2] || 12;
const med = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
for (const lv of process.argv[4] ? [+process.argv[4]] : [1, 2])
  for (const kind of ['coop', 'help']) {
    const hit = { melon: [], peach: [], score: [], combo: [] };
    let died = [];
    for (let g = 0; g < N; g++) {
      const bs = (kind === 'coop' ? [0] : [0, 1]).map((s) => new Board(360, 520, 100 + g * 7 + s, { solo: true, rule: 'coop', side: s ? 'b' : 'a', noItems: kind === 'coop' })), got = {};
      const mi = process.argv[3] || 'melon';
      bs.forEach((b) => b.setupCoop({ id: mi }, kind === 'coop'));
      const every = kind === 'coop' ? 2.6 : 2.2; // 사람이 번갈아, 또는 각자 놓는 간격(초)
      let T = 0, next = 0;
      for (; T < 600 && !bs.some((b) => b.dead) && !(got.melon && got.peach && got.score && got.combo); T += 1 / 60) {
        if (T >= next) {
          next = T + every;
          for (const b of bs) (b.items.length && b.use(0)), b.aim(aiAim(b, LEVELS[lv])), b.drop();
          if (kind === 'help') // 하나씩 남은 큰 과일은 넘겨준다
            for (const [p, q] of [bs, [...bs].reverse()]) {
              const f = p.fs.find((x) => x.l >= 5 && x.l <= 9 && p.fs.filter((y) => y.l === x.l).length === 1 && q.fs.filter((y) => y.l === x.l).length === 1 && p.canPick(x, { key: 'help', min: 0, max: 9 }));
              if (f && q.fs.length < 24) { p.takeOut(f); q.incoming.push({ l: f.l, x: f.x, left: 2, from: 'help' }); break; }
            }
        }
        for (const b of bs) b.step(1 / 60);
        const s = bs.reduce((o, b) => ({ s: o.s + b.score, p: o.p + b.made[7], w: o.w + b.made[10], c: o.c + (b.ct > 0 ? b.combo : 0) }), { s: 0, p: 0, w: 0, c: 0 });
        if (s.w >= 1) got.melon ??= T;
        if (s.p >= 5) got.peach ??= T;
        if (s.s >= 1000) got.score ??= T;
        if (s.c >= 5) got.combo ??= T;
      }
      if (bs.some((b) => b.dead)) died.push(T);
      for (const k in got) hit[k].push(got[k]);
    }
    console.log(`난이도${lv} ${kind}: ` + Object.entries(hit).map(([k, v]) => `${k} ${v.length}/${N} 중앙값 ${v.length ? Math.round(med(v)) : '-'}초`).join(', ') + ` · 탈락 ${died.length} (${died.length ? Math.round(med(died)) : '-'}초)`);
  }
