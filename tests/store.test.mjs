// 저장: 실패를 알려 주고, 다시 해 보고, 여러 값은 모두 바뀌거나 하나도 안 바뀐다. 저장할 때마다 일부러 실패하거나 꺼지게 해 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const SRC = fs.readFileSync(new URL('../js/store.js', import.meta.url), 'utf8');
const quota = () => Object.assign(new Error('full'), { name: 'QuotaExceededError', code: 22 });
/** 가짜 저장소. cap 글자 수까지만 들어간다. hook(무엇을, 열쇠)에서 예외를 던져 실패나 꺼짐을 흉내 낸다 */
function disk(init = {}, cap = Infinity) {
  const o = Object.create({
    getItem(k) { return Object.hasOwn(o, k) ? o[k] : null; },
    setItem(k, v) {
      D.hook?.('set', k);
      const used = Object.entries(o).reduce((a, [q, s]) => a + (q === k ? 0 : q.length + s.length), 0);
      if (used + k.length + String(v).length > cap) throw quota();
      o[k] = String(v);
      D.hook?.('wrote', k);
    },
    removeItem(k) { D.hook?.('del', k); delete o[k]; D.hook?.('wrote', k); },
  });
  Object.assign(o, init);
  const D = { o, hook: null, set cap(v) { cap = v; } };
  return D;
}
function open(D) {
  const timers = [], c = vm.createContext({ localStorage: D.o, Date, Object, JSON, Map, Set, Error, String, Math, setTimeout: (f, ms) => (timers.push([f, ms]), timers.length), clearTimeout: () => {}, addEventListener: () => {} });
  vm.runInContext(SRC + ';globalThis.S=store;globalThis.done=txDone', c);
  return { S: c.S, done: c.done, timers };
}
const plain = (o) => JSON.parse(JSON.stringify(o));

test('저장하면 true와 저장한 때를, 못 하면 false와 까닭을 알려 준다', () => {
  const D = disk(), { S } = open(D);
  assert.equal(S.set('a', { n: 1 }), true);
  assert.equal(S.status().bad, null);
  assert.ok(Date.now() - S.status().okAt < 1000);
  D.hook = (w) => { if (w === 'set') throw quota(); };
  assert.equal(S.set('a', { n: 2 }), false);
  assert.equal(S.status().bad.why, 'full');
  D.hook = (w) => { if (w === 'set') throw Object.assign(new Error(), { name: 'SecurityError' }); };
  S.set('b', 1);
  assert.equal(S.status().bad.why, 'blocked');
});
test('못 남긴 값도 켜 있는 동안은 새 값으로 이어지고, 다시 되면 저절로 남는다', () => {
  const D = disk({ a: '1' }), { S, timers } = open(D), heard = [], kept = {};
  S.watch((b) => heard.push(b ? b.why : 'ok'));
  S.late = (k, s) => (s === undefined ? delete kept[k] : (kept[k] = s));
  D.hook = (w) => { if (w === 'set') throw quota(); };
  S.set('a', 2); S.set('a', 3); S.set('b', 4);
  assert.deepEqual([S.get('a'), S.get('b'), D.o.a, S.status().left], [3, 4, '1', 2]);
  assert.deepEqual(kept, { a: '3', b: '4' }); // 다른 저장소에도 둔다
  D.hook = null;
  timers.at(-1)[0](); // 기다렸다가 다시 해 본다
  assert.deepEqual([D.o.a, D.o.b, S.status().left, S.status().bad], ['3', '4', 0, null]);
  assert.deepEqual([heard, kept], [['full', 'ok'], {}]); // 한 번씩만 알린다
  const waits = timers.map((t) => t[1]);
  assert.ok(Math.max(...waits) <= 60000 && Math.min(...waits) >= 2000);
});
test('자리가 모자라면 없어도 되는 것부터 비우고, 기록은 건드리지 않는다', () => {
  const D = disk({ 'fp-err': 'x'.repeat(50), 'fp-backup': 'y'.repeat(200), 'fp-solo': 'z'.repeat(100), 'suika-best': '{"solo":9}' }, 430), { S } = open(D);
  assert.equal(S.text('suika-prog', 'p'.repeat(60)), true);
  assert.deepEqual([D.o['fp-err'], D.o['fp-backup']?.length, D.o['fp-solo']?.length, D.o['suika-best']], [undefined, 200, 100, '{"solo":9}']);
  // 적용하던 중이면 되돌릴 사본은 남긴다
  const E = disk({ 'fp-cloud': '{"applying":true}', 'fp-backup': 'y'.repeat(100), 'fp-solo': 'z'.repeat(100) }, 290), T = open(E).S;
  assert.equal(T.text('suika-prog', 'p'.repeat(60)), true);
  assert.deepEqual([E.o['fp-backup']?.length, E.o['fp-solo']], [100, undefined]);
});
const OLD = { 'suika-prog': '{"games":5}', 'suika-best': '{"solo":10}', 'suika-rec': '{"가":1}', 'fp-dex': '{"v":1}' },
  NEW = { 'suika-prog': '{"games":90}', 'suika-best': '{"solo":990}', 'suika-rec': '{"나":2}', 'fp-dex': null, 'fp-omok': '{"v":1}' };
const look = (o) => plain(Object.fromEntries([...Object.keys(OLD), ...Object.keys(NEW)].map((k) => [k, Object.hasOwn(o, k) ? o[k] : null])));
const was = look(OLD), will = look(NEW);
test('여러 값을 한꺼번에: 어느 저장이 실패해도 모두 바뀌거나 하나도 안 바뀐다', () => {
  let ok = 0, no = 0;
  for (let n = 1; n < 30; n++) {
    const D = disk(OLD), { S } = open(D);
    let i = 0;
    D.hook = (w) => { if (w === 'set' && ++i === n) throw quota(); };
    const r = S.many(NEW), now = look(D.o);
    assert.deepEqual(now, r ? will : was, n + '번째 저장이 실패');
    assert.equal(D.o['fp-tx'], undefined);
    r ? ok++ : no++;
  }
  assert.ok(ok > 5 && no >= 4, `${ok} ${no}`);
});
test('여러 값을 한꺼번에: 어느 순간에 꺼져도 다음에 켜면 섞이지 않는다', () => {
  let all = 0, none = 0, n = 1;
  for (; n < 60; n++) {
    const D = disk(OLD), { S } = open(D);
    let i = 0, dead = false;
    // n번째로 저장소를 건드린 순간 꺼진다: 그 뒤로는 아무 일도 일어나지 않는다
    D.hook = () => { if (dead || ++i === n) { dead = true; throw new Error('꺼짐'); } };
    try { S.many(NEW); } catch {}
    if (!dead) break;
    D.hook = null;
    const E = open(D); // 다시 켬
    const now = look(D.o);
    const isNew = JSON.stringify(now) === JSON.stringify(will);
    assert.ok(isNew || JSON.stringify(now) === JSON.stringify(was), n + '번째에서 섞임 ' + JSON.stringify(now));
    assert.equal(D.o['fp-tx'], undefined);
    isNew ? all++ : none++;
    void E;
  }
  assert.ok(all >= 3 && none >= 1 && n > 8, `${all} ${none} ${n}`);
});
test('되돌리는 도중에 꺼져도 섞이지 않는다', () => {
  for (let n = 1; n < 20; n++) {
    const D = disk(OLD), { S } = open(D);
    let i = 0, after = 0, dead = false;
    D.hook = (w, k) => {
      if (dead) throw new Error('꺼짐');
      if (w === 'set' && k === 'suika-rec' && !after) { after = 1; throw quota(); } // 세 번째 값에서 실패해서 되돌리기 시작
      if (after && ++i === n) { dead = true; throw new Error('꺼짐'); }
    };
    S.many(NEW);
    D.hook = null;
    open(D);
    const now = JSON.stringify(look(D.o));
    assert.ok(now === JSON.stringify(was) || now === JSON.stringify(will), n + ' ' + now);
  }
});
test('저장소를 아예 쓸 수 없어도 멈추지 않는다', () => {
  const no = () => { throw Object.assign(new Error(), { name: 'SecurityError' }); };
  const c = vm.createContext({ localStorage: { getItem: no, setItem: no, removeItem: no }, Date, Object, JSON, Map, Set, Error, String, Math, setTimeout: () => 1, clearTimeout: () => {}, addEventListener: () => {} });
  vm.runInContext(SRC + ';globalThis.S=store', c);
  assert.equal(c.S.set('a', 5), false);
  assert.equal(c.S.get('a', 0), 5);
  assert.equal(c.S.many({ a: '1' }), false);
  assert.equal(c.S.status().bad.why, 'blocked');
});
