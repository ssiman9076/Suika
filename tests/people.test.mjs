// 전적은 닉네임이 아니라 사람마다: 같은 이름의 두 사람, 이름을 바꾼 사람, 나중에 로그인한 사람, 이름으로만 세던 옛 기록
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
function phone(init = {}) {
  const o = Object.create({ getItem(k) { return Object.hasOwn(o, k) ? o[k] : null; }, setItem(k, v) { o[k] = String(v); }, removeItem(k) { delete o[k]; } });
  Object.assign(o, init);
  const c = vm.createContext({ localStorage: o, crypto: webcrypto, Uint8Array, setTimeout: () => 1, clearTimeout: () => {}, addEventListener: () => {}, match: {}, game: null });
  vm.runInContext(read('js/store.js') + 'const nickOf=(p)=>(typeof p?.presence?.nick==="string"&&p.presence.nick.trim()?p.presence.nick.trim().slice(0,10):"친구");const findPeer=()=>null;' + read('js/people.js') + ';globalThis.X={PID,whoOf,friendOf,friendsList,editRec,oldTwin,answerTwin,recAll,placeOf,rootsOf,store}', c);
  return { ...c.X, o };
}
const pid = (c) => c.repeat(16);
const play = (P, p, i) => P.editRec(P.whoOf(p), (e) => { e.r[i]++; e.at = Date.now(); });
const plain = (v) => JSON.parse(JSON.stringify(v));

test('이름이 같은 두 사람의 전적이 섞이지 않는다', () => {
  const P = phone(), a = { nick: '민수', pid: pid('a') }, b = { nick: '민수', pid: pid('b') };
  play(P, a, 0); play(P, a, 0); play(P, b, 1);
  assert.deepEqual([plain(P.friendOf(P.whoOf(a)).r), plain(P.friendOf(P.whoOf(b)).r)], [[2, 0, 0], [0, 1, 0]]);
  assert.equal(P.friendsList().length, 2);
});
test('닉네임을 바꿔도 같은 사람이고, 새 이름으로 보인다', () => {
  const P = phone();
  play(P, { nick: '민수', pid: pid('a') }, 0);
  play(P, { nick: '율떵이', pid: pid('a') }, 2);
  const f = P.friendsList();
  assert.deepEqual([f.length, f[0].n, plain(f[0].r)], [1, '율떵이', [1, 0, 1]]);
});
test('손님이 나중에 로그인하거나 휴대폰을 바꿔도 한 사람으로 이어진다', () => {
  const P = phone();
  play(P, { nick: '민수', pid: pid('a') }, 0); // 손님일 때
  play(P, { nick: '민수', pid: pid('a'), fp: 'FP-11112222' }, 0); // 로그인한 뒤
  play(P, { nick: '민수', pid: pid('c') }, 1); // 새 휴대폰, 아직 손님
  assert.equal(P.friendsList().length, 2); // 아직은 같은 사람인지 모른다
  play(P, { nick: '민수', pid: pid('c'), fp: 'FP-11112222' }, 1); // 새 휴대폰에서 로그인
  const f = P.friendsList();
  assert.deepEqual([f.length, plain(f[0].r)], [1, [2, 2, 0]]);
});
test('이름으로만 세던 옛 기록은 멋대로 합치지 않고 물어본다', () => {
  const old = JSON.stringify({ 민수: { r: [7, 3, 0], at: 1000, co: { m: 50, l: 1, w: 0 } } });
  const P = phone({ 'suika-rec': old }), a = P.whoOf({ nick: '민수', pid: pid('a') }), b = P.whoOf({ nick: '민수', pid: pid('b') });
  assert.equal(P.friendOf(a), null);
  assert.deepEqual(plain(P.oldTwin(a).r), [7, 3, 0]);
  play(P, { nick: '민수', pid: pid('a') }, 0);
  assert.deepEqual(plain(P.friendOf(a).r), [1, 0, 0]); // 답하기 전에는 따로
  P.answerTwin(b, false); // b는 다른 사람
  assert.equal(P.oldTwin(b), null);
  P.answerTwin(a, true); // a는 같은 친구
  assert.deepEqual([plain(P.friendOf(a).r), P.friendOf(a).co.m, P.oldTwin(a), P.friendOf(b)], [[8, 3, 0], 50, null, null]);
  assert.equal(P.friendsList().length, 1);
});
test('옛 버전을 쓰는 상대는 번호가 없어 예전처럼 이름으로 센다', () => {
  const P = phone({ 'suika-rec': JSON.stringify({ 민수: { r: [1, 0, 0], at: 1000 } }) });
  play(P, { nick: '민수' }, 0);
  assert.deepEqual([plain(P.friendOf(P.whoOf({ nick: '민수' })).r), Object.keys(P.recAll())], [[2, 0, 0], ['민수']]);
});
test('서른 명까지 남기고, 이어진 기록은 함께 남는다', () => {
  const P = phone({ 'suika-rec': JSON.stringify({ 민수: { r: [5, 0, 0], at: 1 } }) }), w = P.whoOf({ nick: '민수', pid: pid('z') });
  P.answerTwin(w, true);
  for (let i = 0; i < 40; i++) P.editRec(P.whoOf({ nick: 'n' + i, pid: ('abcdefgh'[i >> 3] + 'abcdefgh'[i & 7]).repeat(8) }), (e) => { e.r[0]++; e.at = Date.now() + 1000 + i; });
  assert.equal(P.friendsList().length, 30);
  assert.equal(P.friendOf(w), null);
  assert.ok(!('민수' in P.recAll()));
  const Q = phone({ 'suika-rec': JSON.stringify({ 민수: { r: [5, 0, 0], at: 1 } }) });
  Q.answerTwin(w, true);
  for (let i = 0; i < 40; i++) { Q.editRec(Q.whoOf({ nick: 'n' + i, pid: ('abcdefgh'[i >> 3] + 'abcdefgh'[i & 7]).repeat(8) }), (e) => { e.r[0]++; e.at = Date.now() + 1000 + i; }); Q.editRec(w, (e) => (e.at = Date.now() + 1e6)); }
  assert.deepEqual(plain(Q.friendOf(w).r), [5, 0, 0]);
});
test('내 번호는 한 번 지으면 그대로다', () => {
  const P = phone();
  assert.match(P.PID, /^[a-z0-9]{16}$/);
  assert.equal(phone({ 'fp-pid': P.PID }).PID, P.PID);
});
