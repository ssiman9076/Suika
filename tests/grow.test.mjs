import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
import { loadGame } from './load.mjs';
const root = new URL('../', import.meta.url), read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const nacl = createRequire(import.meta.url)('../vendor/nacl.min.js');
nacl.setPRNG?.((x, n) => webcrypto.getRandomValues(x.subarray(0, n)));
const seal = (() => {
  const c = vm.createContext({ window: { nacl }, TextEncoder, TextDecoder, Uint8Array, JSON });
  vm.runInContext(read('js/seal.js'), c);
  return (code) => vm.runInContext('sealCache.clear();roomSeal', c)(code);
})();
/** 미션과 보상만 따로 불러온다(화면 없이) */
function grow(day = '2027-01-01') {
  const el = () => ({ querySelector: el, querySelectorAll: () => [], classList: { toggle() {} } }), news = [];
  const c = vm.createContext({ $: el, document: {}, SEED: 11, Math, prog: {}, masterOf: () => ({ l: 1 }), saveProg() {}, toast: (...a) => news.push(a), day, daySeed: (s) => [...s].reduce((h, x) => (h * 31 + x.charCodeAt(0)) | 0, 7) });
  vm.runInContext('let game=null,mini=null,mark=null;const dayKey=()=>day;' + read('js/grow.js'), c);
  return { c, news, run: (s) => vm.runInContext(s, c) };
}

test('중계 잠금: 같은 방 코드만 열고, 주소와 내용에 방 코드·닉네임이 보이지 않는다', () => {
  const a = seal('ABC234'), b = seal('ABC234'), x = seal('ABC235'), m = { nick: '상큼한 자두', who: 'ticket' }, box = a.lock(m);
  assert.deepEqual(JSON.parse(JSON.stringify(b.open(box))), m);
  assert.equal(x.open(box), null);
  assert.notEqual(a.room, x.room);
  assert.ok(!a.room.includes('ABC234') && !Buffer.from(box).toString().includes('ticket'));
  assert.notDeepEqual([...a.lock(m)], [...a.lock(m)], '같은 말도 매번 다르게 보인다');
  for (const i of [0, 30, box.length - 1]) {
    const bad = box.slice();
    bad[i] ^= 1;
    assert.equal(b.open(bad), null, '고친 내용은 버린다');
  }
  for (const bad of [new Uint8Array(0), new Uint8Array(60), 'x', null]) assert.equal(b.open(bad), null);
});
test('오늘의 미션: 모두에게 같은 셋이 나오고, 목표를 넘겨도 한 번만 받는다', () => {
  const g = grow(), h = grow();
  assert.equal(g.run('JSON.stringify(questsOf())'), h.run('JSON.stringify(questsOf())'));
  assert.equal(g.run('questsOf().length'), 3);
  g.run('for(const q of questsOf())for(let i=0;i<5;i++)questAdd(q[0],q[2])');
  assert.equal(g.run('prog.qd'), 4, '셋과 모두 한 덤');
  assert.equal(g.news.length, 3);
  g.run("questAdd('없는것',5);questAdd(questsOf()[0][0],-3)");
  assert.equal(g.run('prog.qd'), 4);
  g.run("day='2027-01-02'");
  assert.equal(g.run('questLeft()'), 3, '날이 바뀌면 새로');
  assert.equal(g.run('prog.qd'), 4, '받은 것은 그대로');
  for (const bad of ['5', '"x"', '[]', 'null', '{"2027-01-02":3}']) assert.equal(g.run(`prog.q=${bad};questLeft()`), 3);
});
test('레벨 보상: 스킨과 배경마다 여는 레벨이 있고, 오른 만큼만 새로 열린다', () => {
  const g = grow(), extra = read('js/extra.js');
  assert.equal(g.run('roadGot(1,4).map(r=>r[2]).join()'), '리본 스킨,노을 배경,고양이 귀 스킨');
  assert.equal(g.run('roadGot(4,4).length'), 0);
  assert.equal(g.run('titleOf(0)+titleOf(7)+titleOf(99)'), '새싹 농부과일 수집가전설의 농부');
  for (const k of g.run("ROAD.filter(r=>r[1]==='theme').map(r=>r[3])")) assert.ok(extra.includes(k), k);
});
test('협동 미션: 난이도가 오를수록 시간이 줄고, 설명의 시간은 보통 난이도와 같다', () => {
  const G = loadGame();
  for (const m of G.MISSIONS)
    ['coop', 'help'].forEach((k, i) => {
      const t = ['easy', 'normal', 'hard', 'expert'].map((l) => G.coopSetup(m.id, k, l).time);
      assert.ok(t[0] >= t[1] && t[1] >= t[2] && t[2] >= t[3], m.id + k + t);
      assert.equal(t[1], m.time[i]);
    });
});
