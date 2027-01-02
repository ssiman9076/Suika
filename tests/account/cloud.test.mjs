// js/cloud.js: 합치기의 성질, 여러 기기 흉내, 실패와 되돌리기, 그리고 진짜 SQL까지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { openDb, skip, root } from './harness.mjs';

const read = (f) => fs.readFileSync(root + 'js/' + f, 'utf8');
const SRC = [read('account.js'), read('cloud.js')];
const plain = (x) => JSON.parse(JSON.stringify(x));
const KEY = ['e30', Buffer.from('{"role":"anon"}').toString('base64url'), 'x'].join('.');

/** localStorage 흉내. quota를 넘으면 진짜처럼 예외를 던진다 */
function makeStorage(init = {}) {
  const bag = new Map(Object.entries(init));
  const s = {
    quota: Infinity,
    getItem: (k) => bag.get(k) ?? null,
    setItem(k, v) {
      if (s.block?.(k, String(v)) || String(v).length > s.quota) throw new Error('QuotaExceededError');
      bag.set(k, String(v));
    },
    removeItem: (k) => void bag.delete(k),
  };
  return new Proxy(s, { ownKeys: () => [...bag.keys()], getOwnPropertyDescriptor: (_, k) => (bag.has(k) ? { enumerable: true, configurable: true, value: bag.get(k) } : undefined) });
}
/** 휴대폰 한 대. server(name, args)가 서버 함수를 대신한다 */
function phone(server, { init = {}, on = true, signedIn = true, now } = {}) {
  const ls = makeStorage({ ...(signedIn ? { 'sb-x-auth-token': '{}' } : {}), ...init });
  const timers = [];
  const clock = { t: now ?? Date.now() };
  class FakeDate extends Date {
    constructor(...a) {
      super(...(a.length ? a : [clock.t]));
    }
    static now() {
      return clock.t;
    }
  }
  const w = {
    FP_SUPABASE: on ? { url: 'https://x.supabase.co', anonKey: KEY } : undefined,
    supabase: {
      createClient: () => ({
        auth: { getSession: async () => ({ data: { session: ls.getItem('sb-x-auth-token') ? { user: {} } : null } }), signOut: async () => ({}) },
        rpc: async (n, a) => {
          try {
            return { data: await server(n, plain(a ?? {})), error: null };
          } catch (e) {
            return { data: null, error: { code: e.code || '', message: e.message } };
          }
        },
      }),
    },
    URL, URLSearchParams, atob, crypto, console, Date: FakeDate,
    location: { search: '', hash: '', origin: 'https://g', pathname: '/' },
    localStorage: ls,
    setTimeout: (f, ms) => (ms === 15000 ? 0 : ms > 2000 ? (timers.push([f, ms]), timers.length) : setTimeout(f, 0)),
    clearTimeout: () => {},
  };
  w.window = w;
  vm.createContext(w);
  for (const s of SRC) vm.runInContext(s, w);
  const get = (k, d = null) => JSON.parse(ls.getItem(k) ?? 'null') ?? d,
    set = (k, v) => ls.setItem(k, JSON.stringify(v));
  return { C: w.CLOUD, A: w.ACCOUNT, w, ls, get, set, timers, clock, dev: () => ls.getItem('suika-device') };
}
/** 게임이 하는 저장을 흉내 낸다 */
const play = {
  game(ph, { win = null, ch = 0, merges = 10, melon = 0, suika = 0, ai } = {}) {
    const p = { games: 0, wins: 0, losses: 0, streak: 0, bestStreak: 0, merges: 0, melons: 0, combo: 0, sent: 0, made: Array(11).fill(0), ch: {}, ach: {}, daily: {}, days: 0, lastDay: '', skin: 0, theme: 'auto', ...ph.get('suika-prog', {}) };
    p.games++;
    p.merges += merges;
    p.made[9] += melon;
    p.made[10] += suika;
    if (win) p.wins++, (p.bestStreak = Math.max(p.bestStreak, ++p.streak));
    else if (win === false) p.losses++, (p.streak = 0);
    if (ai !== undefined) p['ai' + ai] = (p['ai' + ai] || 0) + 1;
    const c = (p.ch[ch] ||= { x: 0, w: 0, g: 0 });
    c.g++;
    c.x += win ? 3 : 1;
    ph.set('suika-prog', p);
  },
  friend(ph, nick, res, m = 5) {
    const a = ph.get('suika-rec', {}),
      e = (a[nick] ||= { r: [0, 0, 0] });
    e.r[res]++;
    e.at = ph.clock.t;
    (e.co ||= { m: 0, l: 0, w: 0 }).m += m;
    ph.set('suika-rec', Object.fromEntries(Object.entries(a).sort((x, y) => y[1].at - x[1].at).slice(0, 30)));
  },
  omok(ph, key, res) {
    const o = ph.get('fp-omok', { v: 1, r: {} }),
      r = [...(o.r[key]?.r || [0, 0, 0])];
    r[res]++;
    o.r[key] = { r, at: ph.clock.t };
    ph.set('fp-omok', o);
  },
  star(ph, id) {
    const g = ph.get('fp-coop', { v: 1, stars: 0, claimed: [], at: {} });
    if (g.claimed.includes(id)) return;
    g.claimed = [...g.claimed, id].slice(-200);
    g.stars++;
    if (g.stars === 1) g.at.gold = ph.clock.t;
    ph.set('fp-coop', g);
  },
  best(ph, k, v) {
    const b = ph.get('suika-best', {});
    ph.set('suika-best', { ...b, [k]: Math.max(b[k] || 0, v) });
  },
};
/** 기억 속 서버: fp_sync_save와 같은 규칙 */
function memory(id = 'FP-11111111') {
  const s = { rev: 0, save: null, version: null, online: true, saves: 0, device: null };
  const state = () => ({ publicId: id, rev: s.rev, version: s.version, save: s.save, device: s.device });
  s.call = async (n, a) => {
    if (!s.online) throw new Error('Failed to fetch');
    if (n === 'fp_sync_load') return plain({ ok: true, data: state() });
    if (n === 'fp_sync_save') {
      s.before?.();
      if (a.p_rev !== s.rev) return plain({ ok: true, data: { ...state(), status: 'conflict' } });
      Object.assign(s, { rev: s.rev + 1, save: a.p_save, version: 2 });
      s.saves++;
      if (s.lose) throw ((s.lose = false), new Error('Failed to fetch')); // 저장은 됐는데 응답이 사라짐
      return { ok: true, data: { status: 'saved', rev: s.rev } };
    }
    throw new Error('unknown ' + n);
  };
  return s;
}
const ok = async (promise) => {
  const r = await promise;
  assert.equal(r.ok, true, JSON.stringify(r));
  return r.data;
};

/* ---------- 합치기의 성질 ---------- */
let seed = 7;
const rnd = (n) => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8) % n;
const pick = (...a) => a[rnd(a.length)];
const some = (f, n = 4) => Object.fromEntries(Array.from({ length: rnd(n) }, f));
const junk = () => pick(-5, 1.7, NaN, Infinity, null, 'x', [], {}, [1, [2]], { a: { b: 3 } }, true, 1e300, '<img onerror=1>', undefined);
const J = (v) => (rnd(12) ? v : junk());
const day = () => `2026-12-${10 + rnd(20)}`;
const key = () => pick('귤', '수박', 'a/b', 'a|b', '__proto__', 'constructor', '🍉\ud83c', 'toString');
const save2 = () => ({
  v: 2,
  epoch: J(rnd(8) ? 0 : rnd(3)),
  best: J(some(() => [pick('solo', 'time', key()), J(rnd(99))])),
  top: J({ combo: J(rnd(9)), bestStreak: rnd(9) }),
  ach: J(some(() => [pick('first', 'melon', 'c5'), J(1 + rnd(99))])),
  day: J(some(() => [J(day()), J(rnd(99))], 9)),
  run: J([day(), rnd(5)]),
  dex: J(some(() => [pick('r1', 'r2', 'r3'), J({ at: 1 + rnd(99), n: J(rnd(5)) })])),
  coop: J({ claimed: J(some(() => ['m' + rnd(6), J(1 + rnd(3))], 6)), at: J(some(() => [pick('gold', 'king'), 1 + rnd(99)])) }),
  lww: J(some(() => [pick('suika-ch', 'suika-nick', 'suika-opt/shake', 'suika-opt/vib', 'fp-set-x/y', 'prog/theme', 'prog/skin', 'prog/streak', 'sb-x-auth-token', 'fp-play'), J([1 + rnd(5), J(pick('1', '귤', 2, true))])], 8)),
  rec: J(some(() => [key(), J({ at: 1 + rnd(9), st: J([1 + rnd(9), J({ w: rnd(2), n: rnd(4) })]) })])),
  omok: J(some(() => ['nick:' + key(), { at: 1 + rnd(9) }])),
  dev: J(some(() => [pick('device-001', 'device-002', 'a~1', '../x'), J(some(() => [pick('p|games', 'made|3', 'ch|x|2', 'rec|0|귤', 'rec|m|a|b', 'coop|x'), J(rnd(99))], 6))])),
  etc: J(some(() => [pick('suika-prog', 'fp-coop', 'other'), J({ tiers: J({ melon: rnd(4) }), list: J([rnd(3), rnd(3)]), x: J(pick(1, '가', true)) })])),
  wallet: { gold: 1e9 },
});
const LIB = phone(async () => {}).C;
const M = (...a) => plain(LIB.merge(null, ...a));
test('합치기는 순서, 묶는 방법, 횟수에 상관없이 같다(이상한 값이 섞인 무작위 저장 1,000번)', () => {
  for (let i = 0; i < 1000; i++) {
    const [a, b, c] = [save2(), save2(), save2()];
    const ab = M(a, b);
    assert.deepEqual(ab, M(b, a), 'a·b = b·a');
    assert.deepEqual(M(ab, c), M(a, M(b, c)), '(a·b)·c = a·(b·c)');
    assert.deepEqual(M(ab, ab), ab);
    assert.deepEqual(M(ab, a), ab, '이미 합친 것을 또 합치기');
    assert.deepEqual(plain(LIB.merge(a, ab, b)), ab, 'base');
    assert.equal('wallet' in ab, false);
    assert.ok(Object.keys(ab.lww).every((k) => !/^sb-|fp-play/.test(k)));
  }
});

/* ---------- 여러 기기 ---------- */
test('두 기기가 따로 놀다 맞추면 합계가 맞고, 여러 번 맞춰도 늘지 않는다', async () => {
  const s = memory();
  const a = phone(s.call, { init: { 'suika-nick': '귤' } });
  play.game(a, { win: true, ch: 2, suika: 1, ai: 1 });
  play.friend(a, '토마토', 0);
  play.star(a, 'm1');
  play.best(a, 'solo', 500);
  await ok(a.C.sync());
  const b = phone(s.call, { init: { 'suika-nick': '지어낸 이름' } });
  await ok(b.C.sync());
  assert.equal(b.get('suika-prog').games, 1);
  assert.equal(b.ls.getItem('suika-nick'), '귤'); // 새 기기의 임시 이름이 원래 이름을 밀어내지 않는다
  for (let i = 0; i < 3; i++) play.game(a, { win: false, ch: 2 }), play.friend(a, '토마토', 1), play.omok(a, 'ai0', 0);
  for (let i = 0; i < 4; i++) play.game(b, { win: true, ch: 2, melon: 1 }), play.friend(b, '토마토', 0), play.omok(b, 'ai0', 0);
  play.star(a, 'm2');
  play.star(b, 'm2'); // 같은 경기를 두 기기에서 받음
  play.star(b, 'm3');
  play.best(b, 'solo', 900);
  play.best(a, 'time', 50);
  for (const x of [a, b, a, b, b, a]) await ok(x.C.sync());
  for (const x of [a, b]) {
    const p = x.get('suika-prog');
    assert.deepEqual([p.games, p.wins, p.losses, p.merges, p.made[9], p.made[10], p.ch[2], p.ai1], [8, 5, 3, 80, 4, 1, { x: 18, w: 0, g: 8 }, 1]);
    assert.deepEqual([x.get('suika-rec')['토마토'].r, x.get('suika-rec')['토마토'].co.m], [[5, 3, 0], 40]);
    assert.deepEqual(x.get('fp-omok').r.ai0.r, [7, 0, 0]);
    assert.deepEqual([x.get('fp-coop').stars, [...x.get('fp-coop').claimed].sort()], [3, ['m1', 'm2', 'm3']]);
    assert.deepEqual(x.get('suika-best'), { solo: 900, time: 50 });
    assert.equal(x.C.status().state, 'ok');
  }
  const n = s.saves;
  await ok(a.C.sync());
  assert.equal(s.saves, n); // 달라진 것이 없으면 보내지 않는다
});
test('무작위로 놀고, 끊기고, 응답을 잃어도 네 기기의 합계가 실제로 한 만큼이다(20회)', async () => {
  for (let round = 0; round < 20; round++) {
    const s = memory();
    const ph = Array.from({ length: 4 }, () => phone(s.call));
    const T = { games: 0, wins: 0, merges: 0, r: {}, stars: new Set() };
    for (let i = 0; i < 40; i++) {
      const x = ph[rnd(4)];
      const act = rnd(6);
      if (act < 2) {
        const [win, merges] = [!!rnd(2), rnd(50)];
        play.game(x, { win, merges, ch: rnd(8) });
        T.games++;
        T.wins += win;
        T.merges += merges;
      } else if (act === 2) {
        const [n, r] = [pick('귤', 'a|b', '🍉x', '감'), rnd(3)];
        play.friend(x, n, r);
        (T.r[n] ||= [0, 0, 0])[r]++;
      } else if (act === 3) {
        const id = 'm' + rnd(12);
        play.star(x, id);
        T.stars.add(id);
      } else {
        s.online = !!rnd(4);
        s.lose = !rnd(5);
        if (rnd(2)) x.C.touch();
        await x.C.sync();
        s.online = true;
        s.lose = false;
      }
    }
    for (const x of [...ph, ...ph]) await ok(x.C.sync());
    for (const x of ph) {
      const p = x.get('suika-prog');
      assert.deepEqual([p.games, p.wins, p.merges], [T.games, T.wins, T.merges]);
      assert.equal(Object.values(p.ch).reduce((a, c) => a + c.g, 0), T.games);
      for (const n in T.r) assert.deepEqual(x.get('suika-rec')[n].r, T.r[n]);
      assert.equal(x.get('fp-coop')?.stars ?? 0, T.stars.size);
    }
  }
});
test('옛 저장(v1)은 만든 기기의 몫이 되어 두 번 세지 않는다', async () => {
  const s = memory();
  const a = phone(s.call);
  play.game(a, { win: true });
  play.star(a, 'm1');
  a.set('fp-coop', { ...a.get('fp-coop'), stars: 5 }); // 번호가 남지 않은 옛 별 4개
  Object.assign(s, { rev: 1, version: 1, save: plain(a.A.guestSave()), device: a.A.deviceId() });
  play.game(a);
  await ok(a.C.sync());
  assert.deepEqual([a.get('suika-prog').games, a.get('fp-coop').stars], [2, 5]);
  // 이미 진행한 다른 기기에 옛 저장이 합쳐지는 경우
  const t = memory();
  Object.assign(t, { rev: 1, version: 1, save: { 'suika-prog': { games: 10 }, 'suika-nick': '원래', 'suika-ch': 3 }, device: 'device-old' });
  const b = phone(t.call, { init: { 'suika-nick': '새로', 'suika-ch': '1' } });
  play.game(b);
  await ok(b.C.sync());
  await ok(b.C.sync());
  assert.deepEqual([b.get('suika-prog').games, b.ls.getItem('suika-nick'), b.get('suika-ch')], [11, '원래', 3]);
});
test('설정과 닉네임은 나중에 바꾼 것이 이기고, 설정은 항목마다 따로 본다', async () => {
  const s = memory();
  const a = phone(s.call, { init: { 'suika-opt': '{"shake":true,"vib":2}', 'suika-nick': '처음', 'suika-bgm': '1' }, now: 1000 });
  const b = phone(s.call, { now: 1000 });
  await ok(a.C.sync());
  await ok(b.C.sync());
  a.clock.t = 5000;
  b.clock.t = 9000;
  a.set('suika-opt', { shake: false, vib: 2 });
  a.ls.setItem('suika-nick', 'A가 바꿈');
  a.set('fp-set-audio', { ui: 30 });
  b.set('suika-opt', { shake: true, vib: 0 });
  b.ls.setItem('suika-nick', 'B가 바꿈');
  for (const x of [b, a, b]) await ok(x.C.sync());
  for (const x of [a, b]) {
    assert.deepEqual(x.get('suika-opt'), { shake: false, vib: 0 });
    assert.equal(x.ls.getItem('suika-nick'), 'B가 바꿈');
    assert.deepEqual(x.get('fp-set-audio'), { ui: 30 });
    assert.equal(x.ls.getItem('suika-bgm'), '1');
  }
  b.clock.t = 10; // 시계가 거꾸로 가도 내가 방금 바꾼 것이 남는다
  b.ls.setItem('suika-nick', '마지막');
  for (const x of [b, a]) await ok(x.C.sync());
  assert.equal(a.ls.getItem('suika-nick'), '마지막');
});
test('업적과 발견은 가장 이른 날짜, 이어서 한 날은 두 기기를 합쳐 센다', async () => {
  const s = memory();
  const mk = (ach, at, n, daily, days, lastDay) => phone(s.call, { init: { 'suika-prog': JSON.stringify({ ach, daily, days, lastDay }), 'fp-dex': JSON.stringify({ v: 1, lab: { r1: { at, n } } }) } });
  const a = mk({ first: 50, c5: 9 }, 70, 2, { '2026-12-01': 5, '2026-12-03': 5 }, 1, '2026-12-03');
  const b = mk({ first: 40 }, 90, 6, { '2026-12-02': 7, '2026-12-03': 1 }, 2, '2026-12-03');
  for (const x of [a, b, a]) await ok(x.C.sync());
  const p = a.get('suika-prog');
  assert.deepEqual([p.ach, a.get('fp-dex').lab.r1, p.days, p.daily['2026-12-03']], [{ first: 40, c5: 9 }, { at: 70, n: 6 }, 3, 5]);
});

/* ---------- 충돌, 실패, 되돌리기 ---------- */
test('번호가 어긋나면 다시 합쳐 보내고, 세 번 모두 어긋나면 나중에 한다', async () => {
  const s = memory();
  const [a, b] = [phone(s.call), phone(s.call)];
  play.game(a);
  play.game(b);
  await ok(a.C.sync());
  let n = 0;
  const bump = () => (s.rev++, (s.save = plain(LIB.merge(null, s.save, { v: 2, dev: { ['device-x' + n]: { 'p|games': 1 } } }))), n++);
  s.before = () => n < 2 && bump();
  await ok(b.C.sync());
  assert.deepEqual([n, b.get('suika-prog').games], [2, 4]);
  s.before = bump;
  play.game(b);
  const r = await b.C.sync();
  assert.deepEqual([r.ok, r.data.code, b.C.status().state, b.timers.length], [false, 'busy', 'pending', 1]);
  s.before = null;
  await ok(b.C.sync());
  assert.equal(b.get('suika-prog').games, 5 + n - 2);
});
test('인터넷이 없으면 pending으로 남고 다시 하면 된다. 맞추는 사이에 끝난 경기도 잃지 않는다', async () => {
  const s = memory();
  const a = phone(s.call);
  play.game(a);
  s.online = false;
  assert.equal((await a.C.sync()).data.code, 'network');
  assert.deepEqual([a.C.status().state, a.get('suika-prog').games], ['pending', 1]);
  assert.equal(a.timers[0][1], 30000);
  s.online = true;
  s.before = () => ((s.before = null), play.game(a), a.C.touch());
  await ok(a.C.sync());
  assert.equal(a.C.status().state, 'pending');
  await ok(a.C.sync());
  assert.deepEqual([a.C.status().state, plain(s.save).dev[a.dev()]['p|games']], ['ok', 2]);
});
test('적용하다 실패하거나 꺼져도 기록이 그대로이고 두 번 세지 않는다', async () => {
  const s = memory();
  const [a, b] = [phone(s.call), phone(s.call)];
  for (let i = 0; i < 5; i++) play.game(a), play.star(a, 'm' + i);
  await ok(a.C.sync());
  play.game(b);
  const before = b.ls.getItem('suika-prog');
  b.ls.block = (k, v) => k === 'fp-coop' && v.includes('m4'); // 저장 공간이 모자람
  assert.equal((await b.C.sync()).data.code, 'storage');
  assert.deepEqual([b.ls.getItem('suika-prog'), b.C.status().state], [before, 'error']);
  b.ls.block = null;
  await ok(b.C.sync());
  assert.deepEqual([b.get('suika-prog').games, b.get('fp-coop').stars], [6, 5]);
  // 쓰는 도중에 앱이 꺼진 상태를 만든다: 기록은 합계로 바뀌었는데 기준점은 옛것
  const c = phone(s.call);
  play.game(c);
  c.C.collect();
  c.ls.setItem('fp-backup', JSON.stringify({ at: 1, raw: { 'suika-prog': c.ls.getItem('suika-prog') } }));
  c.set('fp-cloud', { ...c.get('fp-cloud'), applying: true });
  c.set('suika-prog', { ...c.get('suika-prog'), games: 7 });
  await ok(c.C.sync());
  assert.equal(c.get('suika-prog').games, 7);
});
test('restore: 적용 직전으로 돌아가고, 다시 맞춰도 합계가 맞다', async () => {
  const s = memory();
  const [a, b] = [phone(s.call), phone(s.call)];
  for (let i = 0; i < 5; i++) play.game(a);
  await ok(a.C.sync());
  play.game(b);
  assert.equal(phone(s.call).C.restore().data.code, 'no_backup');
  await ok(b.C.sync());
  play.game(b);
  assert.equal(b.get('suika-prog').games, 7);
  assert.equal(b.C.restore().ok, true);
  assert.equal(b.get('suika-prog').games, 1);
  play.game(b);
  await ok(b.C.sync());
  assert.equal(b.get('suika-prog').games, 8);
});
test('게임이 들고 있던 옛 값도 새로 고치고, 오래된 창이 덮어써도 불어나지 않는다', async () => {
  const s = memory();
  const [a, b] = [phone(s.call), phone(s.call)];
  for (let i = 0; i < 5; i++) play.game(a);
  await ok(a.C.sync());
  play.game(b);
  const stale = b.ls.getItem('suika-prog');
  vm.runInContext('const prog = JSON.parse(localStorage.getItem("suika-prog"))', b.w);
  const changed = [];
  b.C.onapply = (k) => changed.push(...k);
  await ok(b.C.sync());
  assert.equal(vm.runInContext('prog.games', b.w), 6);
  assert.deepEqual(changed, ['suika-prog']);
  b.ls.setItem('suika-prog', stale); // 다른 탭이 옛 값을 저장
  await ok(b.C.sync());
  play.game(b);
  await ok(b.C.sync());
  assert.equal(b.get('suika-prog').games, 7);
});
test('이 기기의 맞추기 상태만 지워져도 다른 기기의 몫을 내 것으로 세지 않는다', async () => {
  const s = memory();
  const [a, b] = [phone(s.call), phone(s.call)];
  for (let i = 0; i < 5; i++) play.game(a);
  await ok(a.C.sync());
  play.game(b);
  await ok(b.C.sync());
  b.ls.removeItem('fp-cloud');
  play.game(b);
  await ok(b.C.sync());
  await ok(a.C.sync());
  assert.deepEqual([b.get('suika-prog').games, a.get('suika-prog').games], [7, 7]);
});
test('다른 계정으로 로그인하면 묻고, 합치기는 여러 번 해도 한 번, 바꾸기는 그 계정 것만', async () => {
  const [s, t] = [memory(), memory('FP-22222222')];
  let on = s;
  const a = phone((n, x) => on.call(n, x)),
    other = phone(t.call);
  for (let i = 0; i < 3; i++) play.game(a);
  await ok(a.C.sync());
  for (let i = 0; i < 10; i++) play.game(other);
  await ok(other.C.sync());
  on = t;
  const before = a.ls.getItem('suika-prog');
  assert.equal((await a.C.sync()).data.code, 'other_account');
  assert.deepEqual([a.ls.getItem('suika-prog'), t.saves], [before, 1]); // 고르기 전에는 아무것도 섞지 않는다
  await ok(a.C.resolveAccount('merge'));
  assert.equal(a.get('suika-prog').games, 13);
  on = s;
  await ok(a.C.resolveAccount('replace'));
  assert.equal(a.get('suika-prog').games, 3);
  play.game(a);
  await ok(a.C.sync());
  on = t;
  await ok(a.C.resolveAccount('merge'));
  assert.equal(a.get('suika-prog').games, 14);
  play.game(a);
  await ok(a.C.sync());
  await ok(other.C.sync());
  assert.equal(other.get('suika-prog').games, 15);
});
test('더 새로운 형식의 저장은 건드리지 않는다', async () => {
  const s = memory();
  Object.assign(s, { rev: 4, version: 3, save: { v: 3, future: 1 } });
  const a = phone(s.call);
  play.game(a);
  assert.equal((await a.C.sync()).data.code, 'newer');
  assert.deepEqual([s.save, a.get('suika-prog').games], [{ v: 3, future: 1 }, 1]);
});
test('악의적이거나 깨진 저장을 적용해도 게임이 읽을 수 있는 모양이고 엉뚱한 열쇠를 쓰지 않는다', () => {
  for (let i = 0; i < 150; i++) {
    const a = phone(async () => {});
    play.game(a);
    const r = a.C.apply(rnd(5) ? save2() : junk());
    assert.equal(r.ok, true);
    const p = a.get('suika-prog');
    for (const k of ['games', 'wins', 'merges', 'combo', 'streak', 'days', 'skin']) assert.ok(Number.isInteger(p[k]) && p[k] >= 0, k);
    assert.ok(p.made.length >= 11 && p.made.every(Number.isInteger) && typeof p.theme === 'string');
    for (const e of Object.values(a.get('suika-rec', {}))) assert.ok(e.r.length === 3 && e.r.every(Number.isInteger) && e.at > 0);
    for (const v of Object.values(a.get('suika-best', {}))) assert.ok(Number.isInteger(v));
    assert.equal(a.ls.getItem('sb-x-auth-token'), '{}');
    assert.equal(a.ls.getItem('fp-play'), null);
    assert.equal({}.polluted, undefined);
  }
});

/* ---------- 꺼져 있을 때, 자동 맞추기 ---------- */
test('계정 설정이 없으면 touch와 sync는 아무것도 하지 않는다', async () => {
  const a = phone(async () => assert.fail('요청이 나가면 안 된다'), { on: false, signedIn: false });
  play.game(a);
  a.C.touch();
  assert.equal((await a.C.sync()).data.code, 'off');
  assert.deepEqual([a.C.status().state, Object.keys(a.ls), a.timers.length], ['off', ['suika-prog'], 0]);
});
test('로그인하지 않았으면 서버에 묻지 않고, touch는 모아서 한 번만 보낸다', async () => {
  const s = memory();
  let calls = 0;
  const a = phone((...x) => (calls++, s.call(...x)), { signedIn: false });
  play.game(a);
  a.C.touch();
  await a.C.sync();
  assert.deepEqual([a.C.status().state, calls, a.timers.length], ['signedOut', 0, 0]);
  a.ls.setItem('sb-x-auth-token', '{}');
  a.C.touch();
  a.C.touch();
  assert.deepEqual([a.C.status().state, calls, a.timers.at(-1)[1]], ['pending', 0, 5000]);
  await Promise.all([a.C.sync(), a.C.sync()]);
  assert.deepEqual([a.C.status().state, calls], ['ok', 2]);
});

/* ---------- 진짜 SQL ---------- */
test('진짜 SQL: 두 기기 맞추기, 되살리기, 계정 삭제', { skip }, async () => {
  const D = await openDb();
  const u = await D.user();
  const [a, b] = [phone(u.rpc), phone(u.rpc)];
  a.ls.setItem('suika-nick', '잘린🍉'.slice(0, 3)); // 반쪽 이모지는 PostgreSQL이 거절하는 글자
  play.friend(a, '반쪽\ud83c', 0);
  play.game(a, { win: true });
  await ok(a.C.sync());
  play.game(b);
  await ok(b.C.sync());
  play.game(a);
  await Promise.all([a.C.sync(), b.C.sync()]); // 동시에
  await ok(a.C.sync());
  await ok(b.C.sync());
  for (const x of [a, b]) assert.deepEqual([x.get('suika-prog').games, Object.keys(x.get('suika-rec'))], [3, ['반쪽']]);
  const h = await ok(a.A.saveHistory());
  assert.equal(h[0].rev, 1);
  await ok(a.C.restoreServer(h[0].id));
  assert.equal(a.get('suika-prog').games, 1);
  await ok(b.C.sync()); // 다른 기기도 되살린 저장을 따른다
  assert.equal(b.get('suika-prog').games, 1);
  play.game(b);
  for (const x of [b, a]) await ok(x.C.sync());
  assert.equal(a.get('suika-prog').games, 2);
  // 너무 큰 저장은 서버가 거절하고 기기 기록은 그대로다
  a.set('fp-set-big', Object.fromEntries(Array.from({ length: 200 }, (_, i) => ['k' + i, 'a'.repeat(1900)])));
  assert.equal((await a.C.sync()).data.code, 'too_big');
  assert.equal(a.get('suika-prog').games, 2);
  await ok(b.A.deleteAccount(u.pub));
  b.C.forget();
  assert.deepEqual([b.get('suika-prog').games, b.ls.getItem('fp-cloud')], [2, null]);
  assert.equal((await a.C.sync()).data.code, 'deleted');
  await D.db.close();
});

/* ---------- 기록 옮기기와 사본(js/keep.js) ---------- */
const MOVE_SRC = (() => {
  const s = read('keep.js');
  return s.slice(s.indexOf('const MOVE = '), s.indexOf('/* ---------- 화면(기록 탭)'));
})();
const mover = (ph) => {
  Object.assign(ph.w, { TextEncoder, TextDecoder, btoa, Blob, Response, CompressionStream, DecompressionStream, Uint8Array, myNick: () => '율떵이' });
  return (ph.mover ||= vm.runInContext(MOVE_SRC + ';MOVE', ph.w));
};
test('기록 옮기기: 글자로 만들어 다른 기기에서 합치고, 여러 번 해도 두 번 세지 않는다', async () => {
  const a = phone(null, { on: false, signedIn: false }),
    b = phone(null, { on: false, signedIn: false });
  play.game(a, { win: true, merges: 120, melon: 2, suika: 1 });
  play.game(a, { win: false, merges: 30 });
  play.game(b, { win: true, merges: 50 });
  const code = await mover(a).pack(),
    got = await mover(b).open('여기 있어요\n' + code.replace(/(.{70})/g, '$1\n') + '\n고마워');
  assert.equal(got.error, undefined);
  assert.equal(got.nick, '율떵이');
  assert.deepEqual(plain(got.look), { games: 2, wins: 1, merges: 150, melons: 1 });
  for (let i = 0; i < 3; i++) {
    assert.equal(b.C.apply(got.save).ok, true);
    const p = b.get('suika-prog');
    assert.deepEqual([p.games, p.wins, p.merges, p.made[10]], [3, 2, 200, 1]);
  }
  // 옮긴 뒤 원래 기기에서 더 한 것도 다시 옮기면 늘어난 만큼만 더해진다
  play.game(a, { win: true, merges: 10 });
  const again = await mover(b).open(await mover(a).pack());
  b.C.apply(again.save);
  assert.equal(b.get('suika-prog').games, 4);
  assert.ok(code.length < 4000, '글자 길이 ' + code.length);
});
test('기록 옮기기: 아직 한 판도 안 한 곳에서는 닉네임과 설정도 가져오고, 하던 곳에서는 그대로 둔다', async () => {
  const a = phone(null, { on: false, signedIn: false });
  a.w.localStorage.setItem('suika-nick', '율떵이');
  a.w.localStorage.setItem('suika-ch', '3');
  play.game(a, { win: true, merges: 20 });
  const code = await mover(a).pack();
  for (const fresh of [true, false]) {
    const b = phone(null, { on: false, signedIn: false });
    b.w.localStorage.setItem('suika-nick', '졸린 자두');
    b.w.localStorage.setItem('suika-ch', '5');
    b.C.collect();
    if (!fresh) b.w.localStorage.setItem('suika-nick', '우리집'), b.w.localStorage.setItem('suika-ch', '0'), b.C.collect(); // 스스로 고른 것
    const got = await mover(b).open(code);
    assert.equal(b.C.apply(got.save, fresh).ok, true);
    assert.deepEqual([b.w.localStorage.getItem('suika-nick'), b.get('suika-ch'), b.get('suika-prog').games], fresh ? ['율떵이', 3, 1] : ['우리집', 0, 1]);
    // 다시 모아도 그대로다
    b.C.collect();
    assert.equal(b.w.localStorage.getItem('suika-nick'), fresh ? '율떵이' : '우리집');
  }
});
test('사람마다 센 전적: 두 기기의 몫을 더하고, 누구인지와 이어진 것이 함께 간다', async () => {
  const k = '@' + 'a'.repeat(16),
    a = phone(null, { on: false, signedIn: false }),
    b = phone(null, { on: false, signedIn: false });
  a.w.localStorage.setItem('suika-rec', JSON.stringify({ [k]: { r: [2, 1, 0], at: 5000, n: '율떵이', ids: [k, 'FP-11112222'], co: { m: 9, l: 0, w: 0, h: 4 } }, 민수: { r: [3, 0, 0], at: 10, to: k } }));
  b.w.localStorage.setItem('suika-rec', JSON.stringify({ [k]: { r: [1, 0, 0], at: 9000, n: '새이름', ids: [k], co: { m: 1, l: 0, w: 0, h: 2 } } }));
  a.C.collect();
  const save = plain(b.C.collect());
  for (let i = 0; i < 2; i++) a.C.apply(save);
  const r = a.get('suika-rec');
  assert.deepEqual([r[k].r, r[k].n, r[k].ids, r[k].co.h, r[k].co.m], [[3, 1, 0], '새이름', [k, 'FP-11112222'], 6, 10]);
  assert.deepEqual([r.민수.r, r.민수.to], [[3, 0, 0], k]);
});
test('기록 옮기기: 잘리거나 다른 글자는 까닭을 알려 주고 아무것도 바꾸지 않는다', async () => {
  const a = phone(null, { on: false, signedIn: false }),
    m = mover(a);
  play.game(a, { win: true, merges: 120 });
  const code = await m.pack();
  for (const bad of ['', '안녕', 'https://a.b', code.slice(0, 60), code.slice(0, -3), code.slice(0, 40) + (code[40] === 'A' ? 'B' : 'A') + code.slice(41), 'FPSAVE1.r.e30.abc']) assert.ok((await m.open(bad)).error, bad.slice(0, 20));
  assert.ok(!code.includes('율떵이') && !/auth-token|eyJ/.test(code));
});
test('사본으로 되돌리기: 로그인하지 않았을 때와 로그인했을 때', async () => {
  const a = phone(null, { on: false, signedIn: false });
  play.game(a, { win: true, merges: 100 });
  a.C.collect();
  const old = plain(a.C.raw());
  for (let i = 0; i < 4; i++) play.game(a, { win: false, merges: 10 });
  assert.equal(a.get('suika-prog').games, 5);
  assert.equal(a.C.rewind(old).ok, true);
  assert.deepEqual([a.get('suika-prog').games, a.get('suika-prog').merges, a.get('suika-prog').losses], [1, 100, 0]);
  a.C.collect();
  play.game(a, { win: true, merges: 5 });
  const s = a.C.collect();
  assert.equal(a.C.peek(s).games, 2);
  assert.equal(s.epoch, 0);
});
/* ---------- 서버가 기록을 잃었을 때 ---------- */
test('서버의 저장이 통째로 사라져도 각 기기가 다시 올려 합계가 그대로다', async () => {
  const s = memory(),
    a = phone(s.call, { init: { 'suika-nick': '귤' } }),
    b = phone(s.call);
  for (let i = 0; i < 5; i++) play.game(a, { win: true, ch: 1, suika: 1 });
  play.friend(a, '토마토', 0);
  play.star(a, 'm1');
  play.best(a, 'solo', 800);
  await ok(a.C.sync());
  await ok(b.C.sync());
  for (let i = 0; i < 3; i++) play.game(b, { win: false, ch: 2 });
  for (const x of [b, a]) await ok(x.C.sync());
  // 서버를 새로 시작해 저장이 없다(계정은 그대로)
  Object.assign(s, { rev: 0, save: null, version: null });
  play.game(b, { win: true, ch: 2 }); // 그 사이에도 논다
  for (const x of [a, b, a]) await ok(x.C.sync());
  for (const x of [a, b]) {
    const p = x.get('suika-prog');
    assert.deepEqual([p.games, p.wins, p.losses, p.made[10]], [9, 6, 3, 5]);
    assert.deepEqual(x.get('suika-rec')['토마토'].r, [1, 0, 0]);
    assert.equal(x.get('suika-best').solo, 800);
    assert.equal(x.get('fp-coop').stars, 1);
    assert.equal(x.ls.getItem('suika-nick'), '귤');
  }
  // 새 기기도 전부 받는다
  const c = phone(s.call);
  await ok(c.C.sync());
  assert.deepEqual([c.get('suika-prog').games, c.ls.getItem('suika-nick')], [9, '귤']);
});
test('서버가 며칠 전 사본으로 되돌아가도 기기에 있는 새 기록이 지지 않는다', async () => {
  const s = memory(),
    a = phone(s.call),
    b = phone(s.call);
  play.game(a, { win: true });
  await ok(a.C.sync());
  await ok(b.C.sync());
  const old = plain({ rev: s.rev, save: s.save, version: s.version });
  for (let i = 0; i < 6; i++) play.game(a, { win: true, merges: 7 });
  play.best(a, 'solo', 1234);
  play.game(b, { win: false });
  for (const x of [a, b, a]) await ok(x.C.sync());
  Object.assign(s, old);
  await ok(b.C.sync()); // 기록이 적은 기기가 먼저 맞춰도
  await ok(a.C.sync());
  await ok(b.C.sync());
  for (const x of [a, b]) {
    const p = x.get('suika-prog');
    assert.deepEqual([p.games, p.wins, p.losses, p.merges], [8, 7, 1, 62]);
    assert.equal(x.get('suika-best').solo, 1234);
  }
});
test('서버를 아예 새로 만들어 계정 번호가 바뀌어도, 합치기를 고르면 그대로 옮겨 간다', async () => {
  const s = memory(),
    a = phone(s.call);
  for (let i = 0; i < 4; i++) play.game(a, { win: true });
  play.star(a, 'm1');
  await ok(a.C.sync());
  const s2 = memory('FP-22222222');
  Object.assign(s, { rev: 0, save: null, version: null, call: s.call });
  const b = phone(s2.call, { init: Object.fromEntries(Object.keys(a.ls).map((k) => [k, a.ls.getItem(k)])) });
  const first = await b.C.sync();
  assert.equal(first.data.code, 'other_account'); // 멋대로 합치지 않고 묻는다
  await ok(b.C.resolveAccount('merge'));
  assert.deepEqual([b.get('suika-prog').games, b.get('fp-coop').stars], [4, 1]);
  assert.ok(s2.save);
});
