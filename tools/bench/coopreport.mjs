// coopcal.mjs 결과(jsonl)를 지금 정한 시간으로 따져 성공률을 보여 준다. 실행: node tools/bench/coopreport.mjs 파일들...
import fs from 'node:fs'; import { loadFast } from './coopsim.mjs'; const G=loadFast();
const R=process.argv.slice(2).flatMap(f=>fs.readFileSync(f,'utf8').trim().split('\n').map(JSON.parse)),C={};
for(const r of R)(C[r.pair+' '+r.cell]??=[]).push(r);
for(const [c,q] of Object.entries(C)){const [pair,cell]=c.split(' '),[m,k,l]=cell.split('/'),S=G.coopSetup(m,k,l),n=q.length,w=q.filter(x=>x.win).map(x=>x.t).sort((a,b)=>a-b),tg={easy:[.8,.9],normal:[.6,.7],hard:[.35,.45],expert:[.1,.2]}[l],at=(p)=>{const i=Math.ceil(p*n)-1;return w[i]?Math.round(w[i]):'-'},p=w.filter(t=>t<=S.time).length/n;
console.log(pair,cell.padEnd(19),`n${n} time ${S.time} 성공 ${(p*100).toFixed(0)}% ${p>=tg[0]&&p<=tg[1]?'ok ':'-- '} 끝까지 ${w.length} 탈락 ${q.filter(x=>x.dead&&!x.win&&x.t<=S.time).length} | 시간범위 ${at(tg[0])}~${at(tg[1])} 가운데 ${at((tg[0]+tg[1])/2)}`)}
