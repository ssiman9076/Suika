import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { openDb, find, skip, root } from './harness.mjs';

const src = fs.readFileSync(root + 'js/account.js', 'utf8');
const jwt = (payload) => [{ alg: 'none' }, payload, 'x'].map((x) => Buffer.from(JSON.stringify(x)).toString('base64url')).join('.');
const CONFIG = { url: 'https://example.supabase.co', anonKey: jwt({ role: 'anon' }), lib: 'vendor/supabase.min.js' };

/** 가짜 브라우저에서 account.js를 연다. 밖으로 나가려는 시도는 모두 log에 남는다 */
function open({ config, supabase, onScript, storage = {}, trip = {}, search = '', fast } = {}) {
  const log = [];
  const w = {
    FP_SUPABASE: config,
    supabase,
    log,
    URL, URLSearchParams, atob, crypto,
    console: { warn: (m) => log.push(['warn', m]) },
    setTimeout: (f, ms) => setTimeout(f, fast ? 5 : ms),
    clearTimeout,
    location: { origin: 'https://game.example', pathname: '/Suika/', search },
    history: { replaceState: (...a) => log.push(['url', a[2]]) },
    sessionStorage: { getItem: (k) => trip[k] ?? null, setItem: (k, v) => (trip[k] = v), removeItem: (k) => delete trip[k] },
    localStorage: { getItem: (k) => storage[k] ?? null, setItem: (k, v) => (storage[k] = String(v)) },
    fetch: (...a) => log.push(['fetch', ...a]),
    document: {
      createElement: () => ({ remove() {} }),
      head: { append: (s) => (log.push(['script', s.src]), queueMicrotask(() => onScript?.(s, w))) },
    },
  };
  w.window = w;
  vm.runInNewContext(src, w);
  return { A: w.ACCOUNT, w, log, storage, trip };
}
/** answers: 함수 이름별 응답(값 또는 함수) */
const fake = (answers = {}, { session = { user: {} }, auth = {} } = {}) => {
  const calls = [];
  return {
    calls,
    createClient: (...a) => {
      calls.push(['create', ...a]);
      return {
        auth: {
          getSession: async () => ({ data: { session } }),
          signInWithOAuth: async (o) => (calls.push(['oauth', o]), { error: null }),
          linkIdentity: async (o) => (calls.push(['link', o]), { error: null }),
          signInAnonymously: async () => (calls.push(['guest']), { error: null }),
          signOut: async (o) => (calls.push(['signOut', o]), { error: null }),
          ...auth,
        },
        functions: { invoke: async (name) => (calls.push(['invoke', name]), { error: null }) },
        rpc: async (name, args) => {
          calls.push([name, args]);
          const r = answers[name] ?? { ok: true, code: 'ok', data: name };
          return typeof r === 'function' ? r() : { data: r, error: null, status: 200 };
        },
      };
    },
  };
};
const plain = (x) => JSON.parse(JSON.stringify(x));
const ID = 'FP-12345678';
const ALL = {
  signIn: ['google'], link: ['google'], signInGuest: [], session: [], redirectResult: [], signOut: [], publishStats: [{ level: 1, exp: 0, bestSolo: 0, wins: 0 }], deleteAccount: [ID],
  syncLoad: [], syncSave: [0, {}, 'device-001'], saveHistory: [], restoreSave: [1], friendBoard: [], friendStats: [ID], recentMatches: [], coupleStats: [],
  reportCoop: [{ matchKey: 'match-0002', partner: ID, mission: 'melon', success: true, score: 1, melons: 0 }],
  signOut: [], me: [], updateProfile: [{ nickname: '귤' }], importGuest: [{}, 'device-001'], resolveImport: ['id', 'server'], loadSave: [], saveDiscoveries: [['fruit:1']],
  search: [ID], request: [ID], accept: [ID], decline: [ID], cancel: [ID], remove: [ID], block: [ID], unblock: [ID], friends: [],
  coupleRequest: [ID], coupleAccept: [ID], coupleDecline: [ID], coupleRelease: [], setPresence: ['online'], invite: [ID, 'ABC123'], invites: [],
  reportMatch: [{ matchKey: 'match-0001', opponent: ID, mode: 'online', result: 'win', myScore: 1, opponentScore: 0 }],
};
const shape = (r, name) => {
  assert.deepEqual(Object.keys(r).sort(), ['data', 'error', 'ok'], name);
  assert.equal(r.ok ? r.error === null : /[가-힣]/.test(r.error), true, name);
};

test('설정이 없으면 꺼져 있고 외부 요청도 저장도 없다', async () => {
  const { A, log, storage } = open();
  assert.equal(A.ready, false);
  for (const [name, args] of Object.entries(ALL)) {
    const r = await A[name](...args);
    shape(r, name);
    assert.deepEqual([r.ok, r.data.code], [false, 'off'], name);
  }
  for (const name of Object.keys(ALL)) assert.equal((await A[name]()).data.code, 'off', name); // 인자가 없어도
  assert.deepEqual([log, storage], [[], {}]);
});
test('모든 기능이 시험 목록에 있다', () => {
  const { A } = open();
  assert.deepEqual(Object.keys(A).filter((k) => !['ready', 'guestSave', 'deviceId', 'hasSession'].includes(k)).sort(), Object.keys(ALL).sort());
});
test('비밀 키, 이상한 주소, 모자란 설정으로는 켜지지 않는다', () => {
  for (const c of [{ ...CONFIG, anonKey: jwt({ role: 'service' + '_role' }) }, { ...CONFIG, anonKey: 'sb_' + 'secret_abc' }, { ...CONFIG, anonKey: 'x' }, { ...CONFIG, anonKey: 5 }, { ...CONFIG, url: 'http://evil.example' }, { ...CONFIG, url: 'x' }, { url: CONFIG.url }, {}, 7])
    assert.equal(open({ config: c }).A.ready, false, JSON.stringify(c));
  assert.equal(open({ config: CONFIG }).A.ready, true);
  assert.equal(open({ config: { ...CONFIG, anonKey: 'sb_publishable_abc' } }).A.ready, true);
});
test('켜져 있어도 처음 쓸 때만, 한 번만 라이브러리를 불러온다', async () => {
  const f = fake();
  const { A, log } = open({ config: CONFIG, onScript: (s, w) => ((w.supabase = f), s.onload()) });
  assert.deepEqual(log, []);
  await Promise.all([A.me(), A.friends()]);
  assert.deepEqual(log, [['script', 'vendor/supabase.min.js']]);
  assert.equal(f.calls.filter((c) => c[0] === 'create').length, 1);
});
test('라이브러리를 못 불러오면 알려 주고, 다음에 다시 시도한다', async () => {
  let n = 0;
  const f = fake();
  const { A } = open({ config: CONFIG, onScript: (s, w) => (n++ ? ((w.supabase = f), s.onload()) : s.onerror()) });
  assert.equal((await A.me()).data.code, 'load');
  assert.equal((await A.me()).ok, true);
  assert.equal((await open({ config: { ...CONFIG, lib: undefined } }).A.me()).data.code, 'load');
  assert.equal((await open({ config: CONFIG, fast: true }).A.me()).data.code, 'load'); // 끝내 응답이 없을 때
});
test('어떤 실패에도 예외를 던지지 않는다', async () => {
  const boom = () => {
    throw new Error('boom');
  };
  const names = [...'fp_publish_stats fp_delete_account fp_sync_load fp_sync_save fp_save_history fp_restore_save fp_friend_board fp_friend_stats fp_recent_matches fp_couple_stats fp_report_coop'.split(' '), 'fp_me', 'fp_update_profile', 'fp_import_guest', 'fp_resolve_import', 'fp_load_save', 'fp_save_discoveries', 'fp_search', 'fp_friend_request', 'fp_friend_accept', 'fp_friend_decline', 'fp_friend_cancel', 'fp_friend_remove', 'fp_block', 'fp_unblock', 'fp_friends', 'fp_couple_request', 'fp_couple_accept', 'fp_couple_decline', 'fp_couple_release', 'fp_set_presence', 'fp_invite', 'fp_invites', 'fp_report_match'];
  const { A } = open({ config: CONFIG, supabase: fake(Object.fromEntries(names.map((n) => [n, boom])), { auth: { signInWithOAuth: boom, linkIdentity: boom, signOut: boom } }), fast: true });
  for (const [name, args] of Object.entries(ALL)) {
    const r = await A[name](...args);
    shape(r, name);
    if (!['signInGuest', 'session', 'redirectResult'].includes(name)) assert.equal(r.data.code, 'network', name);
    shape(await A[name](), name + ' 인자 없음');
  }
  for (const [answer, want] of [
    [() => ({ data: null, error: { code: '42501' }, status: 403 }), 'login'],
    [() => ({ data: null, error: { code: 'PGRST301' }, status: 401 }), 'login'],
    [() => ({ data: null, error: { code: 'XX000' }, status: 500 }), 'server'],
    [() => ({ data: null, error: { code: '', message: 'Failed to fetch' }, status: 0 }), 'network'],
    [() => ({ data: null, error: null, status: 200 }), 'server'],
    [() => new Promise(() => {}), 'network'],
  ]) assert.equal((await open({ config: CONFIG, fast: true, supabase: fake({ fp_me: answer }) }).A.me()).data.code, want);
});
test('로그인하지 않았으면 서버에 묻지 않는다', async () => {
  const f = fake({}, { session: null });
  const { A } = open({ config: CONFIG, supabase: f });
  assert.deepEqual(plain(await A.me()), { ok: false, data: { code: 'login' }, error: '로그인이 필요해요' });
  assert.deepEqual(f.calls.map((c) => c[0]), ['create']);
});
test('로그인은 구글과 애플만, 게임 주소로 돌아온다', async () => {
  const f = fake();
  const { A } = open({ config: CONFIG, supabase: f });
  assert.equal((await A.signIn('github')).data.code, 'provider');
  assert.equal((await A.signIn('apple')).ok, true);
  assert.deepEqual(plain(f.calls.at(-1)), ['oauth', { provider: 'apple', options: { redirectTo: 'https://game.example/Suika/' } }]);
  await A.signOut();
  assert.deepEqual(plain(f.calls.at(-1)), ['signOut', { scope: 'local' }]);
});
test('로그인하고 돌아왔을 때: 성공, 취소, 이미 다른 계정에 연결됨', async () => {
  const google = { user: { identities: [{ provider: 'google' }] } };
  const back = async (search, session, link) => {
    const o = open({ config: CONFIG, search, trip: { 'fp-auth': JSON.stringify({ provider: 'google', link }) }, supabase: fake({}, { session }) });
    return { ...o, r: plain(await o.A.redirectResult()) };
  };
  assert.deepEqual((await back('?code=abc', google, false)).r, { ok: true, data: { provider: 'google', link: false }, error: null });
  assert.equal((await back('?code=abc', null, false)).r.data.code, 'login_failed');
  assert.equal((await back('?code=abc', { user: { identities: [] } }, true)).r.data.code, 'login_failed'); // 로그인은 되어 있어도 연결은 안 됐다
  assert.equal((await back('', google, true)).r.data.code, 'cancelled');
  assert.equal((await back('?error=access_denied&error_code=x', null, false)).r.data.code, 'cancelled');
  const dup = await back('?error=server_error&error_code=identity_already_exists', google, true);
  assert.deepEqual(dup.r.data, { code: 'identity_exists', provider: 'google', link: true });
  assert.deepEqual(dup.log, [['url', '/Suika/']]);
  assert.equal(plain(await dup.A.redirectResult()).data, null); // 한 번만 알린다
  assert.equal(plain(await open({ config: CONFIG, supabase: fake() }).A.redirectResult()).data, null);
});
test('손님 계정, 연결, 남은 로그인', async () => {
  const f = fake({}, { session: null });
  const { A } = open({ config: CONFIG, supabase: f });
  assert.equal(A.hasSession(), false);
  assert.equal((await A.link('google')).data.code, 'login');
  assert.deepEqual(plain((await A.session()).data), { signedIn: false, guest: false, providers: [] });
  await A.signInGuest();
  assert.equal(f.calls.at(-1)[0], 'guest');
  const off = open({ config: CONFIG, supabase: fake({}, { session: null, auth: { signInAnonymously: async () => ({ error: { code: 'anonymous_provider_disabled', status: 422 } }) } }) });
  assert.equal((await off.A.signInGuest()).data.code, 'not_enabled');
  const g = fake({}, { session: { user: { is_anonymous: true } } });
  const h = open({ config: CONFIG, supabase: g }).A;
  assert.equal((await h.session()).data.guest, true);
  assert.equal((await h.link('apple')).ok, true);
  assert.equal(g.calls.at(-1)[0], 'link');
});
test('연결이 잠깐 끊기면 다시 하고, 삭제는 로그인 정보까지 지웠는지 알린다', async () => {
  let n = 0;
  const f = fake({ fp_me: () => (++n < 3 ? { data: null, error: { code: '', message: 'Failed to fetch' }, status: 0 } : { data: { ok: true, data: 'me' }, error: null, status: 200 }) });
  const { A } = open({ config: CONFIG, supabase: f, fast: true });
  assert.deepEqual([(await A.me()).data, n], ['me', 3]);
  assert.deepEqual(plain(await A.deleteAccount('12345678')), { ok: true, data: { loginRemoved: true }, error: null });
  assert.deepEqual(f.calls.slice(-3).map((c) => c[0]), ['fp_delete_account', 'invoke', 'signOut']);
  const gone = open({ config: CONFIG, supabase: fake({ fp_me: () => ({ data: null, error: { code: 'P0001', message: 'account_deleted' }, status: 400 }) }) });
  assert.equal((await gone.A.me()).data.code, 'deleted');
});
test('공개 ID는 느슨하게 받아 바르게 보내고, 틀리면 묻지 않는다', async () => {
  const f = fake();
  const { A } = open({ config: CONFIG, supabase: f });
  for (const id of [ID, 'fp-12345678', ' FP 1234 5678 ', '12345678', 12345678]) {
    await A.search(id);
    assert.equal(f.calls.at(-1)[1].p_public_id, ID, String(id));
  }
  const n = f.calls.length;
  for (const id of ['', null, undefined, 'FP-1234567', 'FP-%', {}]) assert.equal((await A.search(id)).data.code, 'bad_id');
  assert.equal(f.calls.length, n);
});
test('손님 기록과 기기 번호', async () => {
  const storage = { 'suika-best': '{"solo":10}', 'suika-prog': '{깨짐', 'suika-nick': '귤', 'suika-mute': 'true' };
  const f = fake();
  const { A } = open({ config: CONFIG, supabase: f, storage });
  assert.deepEqual(plain(A.guestSave()), { 'suika-best': { solo: 10 }, 'suika-nick': '귤' });
  await A.importGuest();
  await A.importGuest();
  const [x, y] = f.calls.slice(-2).map((c) => c[1]);
  assert.match(x.p_device_id, /^[0-9a-f]{32}$/);
  assert.equal(x.p_device_id, y.p_device_id);
  assert.deepEqual(plain(x.p_save), { 'suika-best': { solo: 10 }, 'suika-nick': '귤' });
  assert.equal(storage['suika-best'], '{"solo":10}'); // 기기의 원본은 그대로
});
test('SQL이 돌려주는 모든 실패 코드에 한국어 설명이 있다', () => {
  const sql = fs.readdirSync(root + 'supabase/migrations').map((f) => fs.readFileSync(root + 'supabase/migrations/' + f, 'utf8')).join('\n');
  const codes = [...new Set([...sql.matchAll(/private\.fail\('(\w+)'\)/g)].map((m) => m[1]))];
  assert.ok(codes.length > 10);
  for (const c of codes) assert.match(src, new RegExp(`\\b${c}: '`), c);
});

// 진짜 supabase-js → 가짜 HTTP → 진짜 SQL. 함수 이름과 인자 이름이 서로 맞는지 확인한다
const lib = find('@supabase/supabase-js');
test('진짜 supabase-js로 SQL 함수까지 이어진다', { skip: skip || (lib ? false : 'supabase-js가 설치되어 있지 않아 건너뜁니다') }, async () => {
  const D = await openDb();
  const phone = async () => {
    const u = await D.user();
    const token = jwt({ sub: u.id, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 });
    const bag = { 'sb-example-auth-token': JSON.stringify({ access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: u.id } }) };
    const storage = { getItem: (k) => bag[k] ?? null, setItem: (k, v) => void (bag[k] = v), removeItem: (k) => void delete bag[k] };
    const fetch = async (url, init) => {
      const name = new URL(url).pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1];
      assert.ok(name, String(url));
      const sub = JSON.parse(Buffer.from(new Headers(init.headers).get('authorization').split('.')[1], 'base64url')).sub;
      try {
        return Response.json(await D.rpc(sub, name, init.body ? JSON.parse(init.body) : {}));
      } catch (e) {
        return Response.json({ code: e.code, message: e.message }, { status: 400 });
      }
    };
    const supabase = { createClient: (url, key, o) => lib.createClient(url, key, { ...o, auth: { ...o.auth, storage, autoRefreshToken: false }, global: { fetch } }) };
    return { A: open({ config: CONFIG, supabase }).A, id: u.pub };
  };
  const [a, b] = [await phone(), await phone()];
  const good = async (promise) => {
    const r = await promise;
    assert.equal(r.ok, true, JSON.stringify(r));
    return plain(r.data);
  };
  assert.equal((await good(a.A.me())).publicId, a.id);
  await good(a.A.updateProfile({ nickname: '귤이', fruit: 4 }));
  assert.deepEqual(await good(b.A.search(a.id)), { publicId: a.id, nickname: '귤이', fruit: 4, level: 1 });
  await good(a.A.request(b.id));
  await good(a.A.cancel(b.id));
  await good(a.A.request(b.id));
  await good(b.A.accept(a.id));
  await good(a.A.setPresence('online'));
  assert.equal((await good(b.A.friends())).friends[0].presence, 'online');
  await good(a.A.coupleRequest(b.id));
  await good(b.A.coupleAccept(a.id));
  await good(b.A.coupleRelease());
  await good(b.A.coupleRequest(a.id));
  await good(a.A.coupleDecline(b.id));
  await good(a.A.invite(b.id, 'abc123'));
  assert.equal((await good(b.A.invites()))[0].roomCode, 'ABC123');
  const m = { matchKey: 'match-0001', mode: 'online' };
  await good(a.A.reportMatch({ ...m, opponent: b.id, result: 'win', myScore: 9, opponentScore: 3 }));
  assert.equal((await good(b.A.reportMatch({ ...m, opponent: a.id, result: 'loss', myScore: 3, opponentScore: 9 }))).status, 'agreed');
  assert.equal((await good(a.A.importGuest({ x: 1 }, 'device-001'))).status, 'imported');
  const c = await good(a.A.importGuest({ x: 2 }, 'device-002'));
  assert.equal(c.status, 'conflict');
  await good(a.A.resolveImport(c.importId, 'incoming'));
  assert.deepEqual((await good(a.A.loadSave())).save, { x: 2 });
  assert.equal((await good(a.A.saveDiscoveries(['fruit:9']))).total, 1);
  await good(a.A.publishStats({ level: 4, exp: 900, bestSolo: 700, wins: 2 }));
  assert.equal((await good(b.A.friendBoard())).rows[0].bestSolo, 700);
  await good(a.A.coupleRequest(b.id));
  await good(b.A.coupleAccept(a.id));
  const co = { matchKey: 'coop-0001', mission: 'melon', success: true, score: 100, melons: 1 };
  await good(a.A.reportCoop({ ...co, partner: b.id }));
  await good(b.A.reportCoop({ ...co, partner: a.id }));
  assert.equal((await good(b.A.coupleStats())).coop.melons, 1);
  assert.equal((await good(b.A.friendStats(a.id))).plays, 2);
  assert.equal((await good(b.A.recentMatches(5))).length, 2);
  await good(a.A.invite(b.id, 'ABC123', 'coop'));
  assert.equal((await good(b.A.invites()))[0].mode, 'coop');
  await good(a.A.remove(b.id));
  await good(a.A.block(b.id));
  await good(a.A.unblock(b.id));
  await good(a.A.request(b.id));
  await good(b.A.decline(a.id));
  assert.equal((await a.A.resolveImport('not-a-uuid', 'server')).data.code, 'server');
  await D.db.close();
});
