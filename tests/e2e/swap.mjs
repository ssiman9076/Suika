// 새 버전으로 바뀌는 순간: 서비스 워커에 개발자 도구를 붙이지 않고(Playwright는 늘 붙인다. 붙이면 움직임이 달라진다) 페이지만 보며 확인한다
// 브라우저는 옛 서비스 워커를 30초까지 붙들고 있기도 한다. 그래도 몇 초 안에 바뀌고, 그사이 시작한 경기를 끊지 않아야 한다
// 실행: CHROME=... python3 tests/e2e/swap.py
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), NM = ROOT + '/node_modules/', WebSocket = createRequire(ROOT + '/')('ws');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), PORT = 9337;
let bad = 0;
const ck = (name, ok, d = '') => ((bad += !ok), console.log(ok ? '통과' : '실패', '|', name, '|', d));
/** 글꼴 서버 흉내. 글꼴까지 받아야 진짜와 같은 때에 바뀐다 */
function fontServer(dir) {
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', dir + '/k.pem', '-out', dir + '/c.pem', '-days', '2', '-subj', '/CN=cdn'], { stdio: 'ignore' });
  return https.createServer({ key: fs.readFileSync(dir + '/k.pem'), cert: fs.readFileSync(dir + '/c.pem') }, (q, s) => {
    const h = q.headers.host || '', p = q.url.split('?')[0];
    let b = null, t = 'font/woff2';
    try {
      if (h.includes('jsdelivr')) (b = fs.readFileSync(NM + 'pretendard/dist/web/static/' + p.split('/dist/web/static/')[1].replace('.min.css', '.css'))), p.endsWith('css') && (t = 'text/css');
      else if (h.includes('googleapis')) (b = Buffer.from(fs.readFileSync(NM + '@fontsource/jua/index.css', 'utf8').replaceAll('./files/', 'https://fonts.gstatic.com/jua/'))), (t = 'text/css');
      else b = fs.readFileSync(NM + '@fontsource/jua/files/' + p.split('/jua/')[1]);
    } catch {}
    s.writeHead(b ? 200 : 404, { 'content-type': t, 'access-control-allow-origin': '*', 'cache-control': 'max-age=3600' });
    s.end(b);
  }).listen(8443, '127.0.0.1');
}
async function phone(run) {
  const dir = fs.mkdtempSync(os.tmpdir() + '/swap-'), app = dir + '/app', kids = [];
  fs.mkdirSync(app);
  for (const f of fs.readdirSync(ROOT)) if (!['node_modules', '.git', 'docs', 'tests', 'tools'].includes(f)) fs.cpSync(ROOT + '/' + f, app + '/' + f, { recursive: true });
  const fonts = fontServer(dir), mode = (m) => fs.writeFileSync(app + '/.mode', m);
  const bump = (a, b) => {
    for (const f of ['sw.js', 'js/core.js', 'index.html']) fs.writeFileSync(`${app}/${f}`, fs.readFileSync(`${app}/${f}`, 'utf8').replaceAll(a, b));
    execFileSync('node', [ROOT + '/tools/stamp.mjs', app]);
  };
  let ws;
  try {
    kids.push(spawn('python3', [HERE + '/flaky.py', '8129', app], { stdio: 'ignore' }));
    const map = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'].map((h) => `MAP ${h} 127.0.0.1:8443`).join(','),
      env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/proxy/i.test(k)));
    kids.push(spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}/user`, `--host-resolver-rules=${map}`, '--ignore-certificate-errors', '--no-proxy-server', '--window-size=390,844', '--mute-audio', 'about:blank'], { stdio: 'ignore', env }));
    let list;
    for (let i = 0; i < 80 && !list; i++) await sleep(250), (list = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).catch(() => null));
    ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl, { perMessageDeflate: false });
    await new Promise((r) => ws.on('open', r));
    let n = 0;
    const wait = new Map();
    ws.on('message', (m) => { const o = JSON.parse(m); wait.get(o.id)?.(o); wait.delete(o.id); });
    const send = (method, params = {}) => new Promise((r) => { const id = ++n; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); setTimeout(r, 2500, {}); });
    const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, userGesture: true })).result?.result?.value;
    const until = async (e, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(`!!(${e})`)) return (Date.now() - t) / 1000; await sleep(150); } return null; };
    const click = (id) => ev(`document.getElementById('${id}').click()`);
    await send('Page.enable');
    await send('Page.navigate', { url: 'http://localhost:8129/' });
    await until('window.gameReady', 20000);
    const cur = await ev('BUILD');
    await ev("localStorage.setItem('suika-tut','true');localStorage.setItem('suika-best','{\"solo\":4321}');window.__a=0;navigator.serviceWorker.ready.then(r=>{const f=()=>r.active?.state==='activated'?__a=1:setTimeout(f,100);f()});0");
    await until('window.__a', 30000);
    await ev('location.reload()');
    await sleep(800);
    await until('window.gameReady&&navigator.serviceWorker.controller', 20000);
    await ev('window.offerDay=()=>{};0');
    await sleep(1000);
    const newVersion = async (a, b) => { bump(a, b); await ev("caches.open('suika-v90').then(()=>swReg.update());0"); return until('swNew', 90000); };
    /** 옛 서비스 워커에 20초 걸리는 일을 맡긴다 */
    const busy = async () => { mode('hang'); await ev("fetch('icons/none-'+Math.random()+'.png').catch(()=>0);0"); await sleep(300); mode(''); };
    const leave = async () => { await click('quit'); await sleep(150); await click('askY'); };
    await run({ ev, until, click, newVersion, busy, leave, cur });
  } finally {
    ws?.close();
    for (const k of kids) k.kill('SIGKILL');
    fonts.close();
    fonts.closeAllConnections?.();
    await sleep(300);
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8 });
  }
}
const is = (v) => `typeof BUILD==='string'&&BUILD==='${v}'&&window.gameReady`;
for (let k = 0; k < 2; k++)
  await phone(async (P) => {
    await P.click('mSolo');
    await P.until('game&&game.live', 15000);
    await P.newVersion(P.cur, 'suika-v991');
    await sleep(4000);
    ck('경기 중에는 바뀌지 않음', (await P.ev('BUILD')) === P.cur && (await P.ev('game.live')));
    await P.leave();
    const t = await P.until(is('suika-v991'), 45000);
    ck('첫 화면에 오면 10초 안에 새 버전, 기록은 그대로', t !== null && t < 10 && (await P.ev("getBest('solo')")) === 4321, t + '초');
  });
await phone(async (P) => {
  await P.newVersion(P.cur, 'suika-v991');
  await P.busy();
  ck('옛 서비스 워커가 바쁘면 기다림', (await P.until('swGo', 9000)) !== null);
  await P.ev('window.__born=1;0');
  await P.click('mSolo');
  await P.until('game&&game.live', 15000);
  await sleep(36000); // 붙들고 있던 일(20초)과 쉬는 시간(30초)이 끝나 늦게 바뀐다
  ck('바꾸는 중에 시작한 경기를 끊지 않음', (await P.ev('window.__born')) === 1 && (await P.ev('BUILD')) === P.cur && !!(await P.ev('!!game')));
  await P.leave();
  const t = await P.until(is('suika-v991'), 45000);
  ck('그 경기가 끝나면 바뀜', t !== null && t < 10, t + '초');
  await P.ev('window.__born=2;0');
  await sleep(6000);
  ck('새로고침이 되풀이되지 않음', (await P.ev('window.__born')) === 2);
});
console.log('실패', bad);
process.exit(bad ? 1 : 0);
