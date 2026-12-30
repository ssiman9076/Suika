// 화면 틀의 약속: 버전이 세 곳에서 같은지, 필요한 단추 이름, 설정 옮기기, 새 효과음
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root = new URL('../', import.meta.url), read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const html = read('index.html'), sw = read('sw.js'), core = read('js/core.js');
const loadCore = (saved) => {
  const calls = [], ctx = vm.createContext({
    addEventListener() {}, document: { getElementById: () => ({}) }, matchMedia: () => ({ matches: false }), Math, JSON,
    navigator: { vibrate: (v) => calls.push(v) }, localStorage: { getItem: () => saved, setItem() {} },
  });
  return { ...vm.runInContext(core + ';({ OPT, buzz, BUILD, APP_VERSION })', ctx), calls };
};
test('버전: core.js, sw.js, index.html이 같다', () => {
  const v = sw.match(/const VERSION = '([^']+)'/)[1], { BUILD, APP_VERSION } = loadCore(null);
  assert.equal(BUILD, v);
  assert.equal(html.match(/name="fp-build" content="([^"]+)"/)[1], v);
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/);
});
test('화면: 이름(id)이 겹치지 않고, 다른 파일이 쓰는 이름이 모두 있다', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), []);
  for (const i of 'mOnline mSolo mLocal mAi mOmok newMenu qDay qTime qDex chip gear mHelp rejoin tabs frBody qr qrB cpy inv net opp mini fg peekT'.split(' ')) assert.ok(ids.includes(i), i);
  for (const f of fs.readdirSync(new URL('js/', root))) for (const [, i] of read('js/' + f).matchAll(/\$\('([A-Za-z_][\w]*)'\)\.(?!remove)/g)) assert.ok(ids.includes(i) || ['dxP', 'frInv'].includes(i) || read('js/' + f).includes(`id="${i}"`), `${f}: ${i}`);
});
test('설정: 예전 진동 켜짐/꺼짐과 모르는 값을 잃지 않고, 세기에 따라 떨린다', () => {
  assert.equal(loadCore('{"vib":true}').OPT.vib, 2);
  assert.equal(loadCore('{"vib":false,"x":1}').OPT.vib, 0);
  assert.equal(loadCore('{"vib":false,"x":1}').OPT.x, 1);
  for (const broken of ['nope', '[]', 'null', '{"shake":"yes","vib":9}']) assert.equal(JSON.stringify(loadCore(broken).OPT), JSON.stringify(loadCore(null).OPT));
  const weak = loadCore('{"vib":1}'), off = loadCore('{"vib":0}'), hard = loadCore('{"vib":3}');
  for (const q of [weak, off, hard]) q.buzz([40, 40, 90]);
  assert.deepEqual([JSON.stringify(weak.calls), off.calls.length, JSON.stringify(hard.calls)], ['[[24,40,54]]', 0, '[[64,40,144]]']);
});
test('소리: 새 효과음 파일이 있고 저장 목록과 출처에 적혀 있다', () => {
  for (const n of ['stone', 'big', 'deliver', 'combo', 'warn', 'coop', 'dna']) {
    assert.ok(fs.statSync(new URL(`audio/${n}.mp3`, root)).size > 1000, n);
    assert.ok(sw.includes(`'audio/${n}.mp3'`), n);
    assert.ok(read('audio/CREDITS.md').includes(n), n);
  }
});
