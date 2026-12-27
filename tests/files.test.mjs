import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root = new URL('../', import.meta.url), read = (p) => fs.readFileSync(new URL(p, root), 'utf8'), has = (p) => fs.existsSync(new URL(p, root));
const html = read('index.html'), scripts = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]);
const app = [...read('sw.js').match(/const APP = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

test('오프라인 저장 목록: 화면이 쓰는 파일이 모두 있고, 없는 파일은 적혀 있지 않다', () => {
  for (const s of scripts) assert.ok(app.includes(s), s);
  for (const a of app) if (a !== './') assert.ok(has(a), a);
});
test('없앤 게임(달리기·탑)의 코드와 음악이 남아 있지 않다', () => {
  for (const f of ['js/runview.js', 'js/minisim.js', 'music/run1.mp3', 'music/tower1.mp3']) assert.ok(!has(f), f);
  const all = scripts.filter((s) => s.startsWith('js/')).map(read).join('\n') + html + read('css/style.css');
  for (const w of ['RunSim', 'TowerSim', 'runPad', 'RUN_PERK', 'drawTower', 'data-k="run"', 'data-k="tower"', 'run1', 'tower1']) assert.ok(!all.includes(w), w);
});
test('업적 번호가 겹치지 않고, 없앤 게임이 있어야 깰 수 있는 업적이 없다', () => {
  const block = read('js/extra.js').match(/const ACH = \[([\s\S]*?)\n\];/)[1], ids = [...block.matchAll(/^ {2}\['([^']+)'/gm)].map((m) => m[1]);
  assert.equal(ids.length, 20);
  assert.equal(new Set(ids).size, 20);
  assert.ok(!/run|tower|달리기|탑/.test(block));
});
test('이름: 화면, 설치 이름, 공유 글이 모두 후르츠팡팡', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.deepEqual([m.name, m.short_name, m.start_url], ['후르츠팡팡', '후르츠팡팡', './']);
  assert.match(html, /<title>후르츠팡팡<\/title>/);
  for (const s of scripts.filter((s) => s.startsWith('js/'))) assert.ok(!/수박 만들기 대전|수박 대전/.test(read(s)), s);
});
