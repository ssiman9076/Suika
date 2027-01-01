// 도전장 링크: 담고 푸는 것, 잘리거나 고친 링크, 점수 흐름, 같은 과일 순서
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadGame } from './load.mjs';
const src = fs.readFileSync(new URL('../js/dare.js', import.meta.url), 'utf8');
const ctx = vm.createContext({ CHARS: Array(8).fill(0), TextEncoder, TextDecoder, btoa, atob, Uint8Array });
const D = vm.runInContext(src.slice(0, src.indexOf('const DARE_KIND')) + ';DARE', ctx);
const plain = (v) => JSON.parse(JSON.stringify(v));
const make = (o = {}) => {
  const line = Array.from({ length: 137 }, (_, i) => i * 17);
  return { s: 123456789, m: 'solo', p: 2380, c: 3, n: '율떵이', ...plain(D.thin(line)), ...o };
};

test('도전장: 담았다가 풀면 그대로', () => {
  for (const d of [make(), make({ m: 'time', s: -5, n: '가나다라마바사아자차' }), make({ n: '🍉수박🍉', c: 7 }), make({ s: 0, line: [], step: 1, p: 1 }), make({ p: 999999, s: -2147483648 })]) assert.deepEqual(plain(D.parse(D.pack(d))), d);
});
test('도전장: 주소에 바로 넣을 수 있는 글자만 쓰고 길지 않다', () => {
  const k = D.pack(make({ ...plain(D.thin(Array.from({ length: 900 }, (_, i) => i * 40))), p: 36000, n: '가나다라마바사아자차' }));
  assert.match(k, /^[\w.-]+$/);
  assert.equal(encodeURIComponent(k), k);
  assert.ok(k.length < 330, String(k.length));
});
test('도전장: 잘리거나 고친 링크는 열리지 않는다', () => {
  const k = D.pack(make());
  for (let i = 1; i < k.length; i++) assert.equal(D.parse(k.slice(0, i)), null);
  assert.equal(D.parse(k.replace('.s.', '.t.')), null);
  for (const bad of ['', null, undefined, '1', 'x'.repeat(5000), k + 'a', '<img src=x>', '2' + k.slice(1)]) assert.equal(D.parse(bad), null);
});
test('도전장: 이름의 줄 바꿈과 숨은 글자를 뺀다. 이름이 없으면 친구', () => {
  assert.equal(D.parse(D.pack(make({ n: 'a\u202eb\nc' }))).n, 'abc');
  assert.equal(D.parse(D.pack(make({ n: '   ' }))).n, '친구');
  assert.equal(D.parse(D.pack(make({ n: '<b>x</b>' }))).n, '<b>x</b>'); // 화면에는 글자로만 넣는다
});
test('도전장: 점수 흐름은 줄지 않고 끝나면 마지막 점수', () => {
  const d = D.parse(D.pack(make()));
  let was = 0;
  for (let x = 0; x < 200; x += 0.25) {
    const v = D.at(d, x);
    assert.ok(v >= was && v <= d.p, `${x}: ${v}`);
    was = v;
  }
  assert.equal(D.at(d, 0), 0);
  assert.equal(D.at(d, -3), 0);
  assert.equal(D.at(d, 9999), 2380);
  assert.ok(Math.abs(D.at(d, 60) - 59 * 17) < 40, '60개째의 점수가 실제와 비슷하다');
});
test('도전장: 받은 사람에게 과일 순서와 아이템 운이 똑같다', () => {
  const { Board } = loadGame(), d = D.parse(D.pack(make({ s: -77 }))), deal = (seed, play) => {
    const b = new Board(360, 520, seed, { solo: true, fair: true, ch: -1 }), out = [];
    for (let i = 0; i < 120; i++) {
      out.push(b.cur);
      b.fs.forEach((f) => b.remove(f));
      b.fs = [];
      b.cool = 0;
      b.x = play(i);
      assert.ok(b.drop());
    }
    return [out.join(''), Array.from({ length: 20 }, () => b.luckOf()).join()];
  };
  assert.deepEqual(deal(-77, (i) => 60 + (i * 37) % 240), deal(d.s, (i) => 300 - (i * 53) % 240));
});
