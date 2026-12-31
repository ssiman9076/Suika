// matrix.mjs 결과(jsonl)를 표로 정리한다. 실행: node tools/bench/report.mjs 파일들... (JSON=1이면 숫자만)
import fs from 'node:fs';
const N = ['수박대장', '귤폭탄', '자두기사', '복숭아요정', '사과마법사', '멜론경비', '블루베리닌자', '체리셰프'],
  ITEM = ['폭탄', '무지개', '흔들기', '안개', '얼음', '거대 사과', '자석', '마법봉', '거꾸로', '씨앗 대포', '배달', '낚시', '맞바꾸기', '분열', '자리 바꾸기'],
  rows = process.argv.slice(2).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN), med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1],
  wil = (p, n) => { const z = 1.96, c = (p + (z * z) / 2 / n) / (1 + (z * z) / n), h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / 4 / n / n)) / (1 + (z * z) / n); return [c - h, c + h]; },
  pc = (x) => (Number.isNaN(x) ? '-' : (x * 100).toFixed(1));
for (const rule of [...new Set(rows.map((r) => r.rule))])
  for (const lv of [...new Set(rows.map((r) => r.lv))].sort()) {
    const all = rows.filter((r) => r.rule === rule && r.lv === lv), R = all.filter((r) => r.a !== r.b), mir = all.filter((r) => r.a === r.b);
    if (!all.length) continue;
    const len = all.map((r) => r.t), tug = all.filter((r) => r.end === 'tug').length, fa = all.filter((r) => r.first >= 0 && r.w !== 0.5);
    console.log(`\n## ${rule} · 난이도 ${lv} · 서로 다른 짝 ${R.length}판 + 같은 캐릭터 ${mir.length}판`);
    const s = [...len].sort((a, b) => a - b);
    console.log(`길이 평균 ${avg(len).toFixed(0)}초, 중앙값 ${med(len).toFixed(0)}초, 하위10% ${s[(s.length * 0.1) | 0].toFixed(0)}, 상위10% ${s[(s.length * 0.9) | 0].toFixed(0)}, 가장 긴 판 ${s.at(-1).toFixed(0)}, 시간초과 ${all.filter((r) => r.end === 'time').length} · 끝난 까닭: 위험선 ${all.length - tug} (${pc(1 - tug / all.length)}%), 줄다리기 ${tug} (${pc(tug / all.length)}%)`);
    console.log(`먼저 공격한 쪽 승률 ${pc(avg(fa.map((r) => (r.first === 0 ? r.w : 1 - r.w))))}% (${fa.length}판) · 왼쪽 자리 승률 ${pc(avg(all.map((r) => r.w)))}%`);
    const side = all.flatMap((r) => r.p.map((p, i) => ({ ...p, w: i ? 1 - r.w : r.w, t: r.t, op: r.p[1 - i] }))), x60 = side.filter((p) => p.low <= -60);
    console.log(`60점 넘게 뒤졌다가 이긴 비율 ${pc(avg(x60.map((p) => p.w)))}% (${x60.length}번)`);
    if (R.length) {
      const M = N.map((_, a) => N.map((_, b) => { const q = R.filter((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a)); return a === b || !q.length ? null : avg(q.map((r) => (r.a === a ? r.w : 1 - r.w))); }));
      const C = R.flatMap((r) => r.p.map((p, i) => ({ ...p, w: i ? 1 - r.w : r.w, t: r.t })));
      console.log('| 캐릭터 | 판 | 승률 | 95% 구간 | 평균 길이 | 중앙값 | 점수 | 최대 콤보 | 필살기 | 보낸 씨앗 | 막은 씨앗 | 반격 | 역전율(60점) |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|');
      const rate = [];
      N.forEach((n, c) => {
        const q = C.filter((p) => p.ch === c);
        if (!q.length) return;
        const w = avg(q.map((p) => p.w)), [lo, hi] = wil(w, q.length), l = q.filter((p) => p.low <= -60), m = (k) => avg(q.map((p) => p[k] ?? NaN));
        rate[c] = w;
        console.log(`| ${n} | ${q.length} | ${pc(w)}% | ${pc(lo)}–${pc(hi)} | ${m('t').toFixed(0)}초 | ${med(q.map((p) => p.t)).toFixed(0)}초 | ${m('score').toFixed(0)} | ${m('combo').toFixed(1)} | ${m('sp').toFixed(1)} | ${m('sent').toFixed(0)} | ${m('block').toFixed(1)} | ${m('counter').toFixed(1)} | ${pc(avg(l.map((p) => p.w)))}% (${l.length}) |`);
      });
      console.log('\n왼쪽 캐릭터가 위쪽 캐릭터를 이긴 비율(%)\n| | ' + N.join(' | ') + ' |\n|---' + '|---'.repeat(8) + '|');
      M.forEach((r, a) => console.log(`| ${N[a]} | ${r.map((v) => (v == null ? '·' : Math.round(v * 100))).join(' | ')} |`));
      const pairs = []; M.forEach((r, a) => r.forEach((v, b) => b > a && v != null && pairs.push([v, a, b])));
      const per = R.length / pairs.length; pairs.sort((p, q) => Math.abs(q[0] - 0.5) - Math.abs(p[0] - 0.5));
      console.log(`짝마다 약 ${per.toFixed(0)}판. 가장 기운 짝: ` + pairs.slice(0, 5).map(([v, a, b]) => `${N[v > 0.5 ? a : b]}→${N[v > 0.5 ? b : a]} ${pc(Math.max(v, 1 - v))}%`).join(', '));
    }
    if (mir.length) console.log('같은 캐릭터끼리 길이 중앙값: ' + N.map((n, c) => { const q = mir.filter((r) => r.a === c); return q.length ? `${n} ${med(q.map((r) => r.t)).toFixed(0)}초(${q.length}판)` : ''; }).filter(Boolean).join(', '));
    // 아이템 효과: 그 아이템을 상대보다 많이 쓴 쪽이 이긴 비율(오래 버틴 쪽이 많이 쓰는 영향이 섞여 있다)
    const it = ITEM.map((n, k) => { const q = all.filter((r) => (r.p[0].itemKinds[k] || 0) !== (r.p[1].itemKinds[k] || 0)), used = side.reduce((s, p) => s + (p.itemKinds[k] || 0), 0); return used ? `| ${n} | ${(used / side.length).toFixed(2)} | ${pc(avg(q.map((r) => ((r.p[0].itemKinds[k] || 0) > (r.p[1].itemKinds[k] || 0) ? r.w : 1 - r.w))))}% | ${q.length} |` : ''; }).filter(Boolean);
    const q = all.filter((r) => r.p[0].item !== r.p[1].item);
    console.log(`\n| 아이템 | 한 사람 한 판 평균 | 더 많이 쓴 쪽 승률 | 견준 판 |\n|---|---|---|---|\n${it.join('\n')}\n| 모두 합쳐 | ${avg(side.map((p) => p.item)).toFixed(2)} | ${pc(avg(q.map((r) => (r.p[0].item > r.p[1].item ? r.w : 1 - r.w))))}% | ${q.length} |`);
  }
