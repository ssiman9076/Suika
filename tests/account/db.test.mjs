import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { openDb, skip, root } from './harness.mjs';

let D;
const it = (name, fn) => test(name, { skip }, fn);
before(async () => {
  if (!skip) D = await openDb();
});
after(() => D?.db.close());

const TABLES = ['profiles', 'private_profiles', 'friend_requests', 'friendships', 'blocks', 'couples', 'presence', 'room_invites', 'matches', 'match_reports', 'discoveries', 'guest_imports', 'saves', 'save_backups', 'rate_counters', 'save_history', 'wallet_ledger', 'self_stats', 'couple_villages', 'coop_reports', 'account_deletions', 'error_reports'];
const p = (u) => ({ p_public_id: u.pub });
const code = async (promise) => {
  const r = await promise;
  return r.ok ? r.data?.status ?? 'ok' : r.code;
};
const denied = (promise) => assert.rejects(promise, (e) => e.code === '42501');
const list = async (u) => (await u.rpc('fp_friends')).data;

/* ---------- 구조 점검 ---------- */
it('안전 점검 SQL의 결과가 비어 있다', async () => {
  const sql = fs.readFileSync(root + 'supabase/checks/security_check.sql', 'utf8');
  assert.deepEqual(await D.admin(sql), []);
});
it('안전 점검은 실제로 문제를 잡아낸다', async () => {
  const sql = fs.readFileSync(root + 'supabase/checks/security_check.sql', 'utf8').replace(/;\s*$/, '');
  await D.db.exec(`begin; create table public.bad_t (x int); create function public.bad_f() returns int language sql security definer as 'select 1';
    create function public.bad_g() returns int language sql security definer set search_path = public as 'select 1'; grant usage on schema private to anon;`);
  const rows = await D.admin(sql);
  await D.db.exec('rollback');
  const names = (k) => rows.filter((r) => r.problem.includes(k)).map((r) => r.name).sort();
  assert.deepEqual(names('RLS가'), ['bad_t']);
  assert.deepEqual(names('search_path'), ['bad_f()', 'bad_g()']);
  assert.deepEqual(names('실행할 수'), ['bad_f()', 'bad_g()']);
  assert.deepEqual(names('만질'), ['bad_t']);
  assert.deepEqual(names('직접 쓸'), ['bad_t']);
  assert.deepEqual(names('private 스키마'), ['anon']);
});
it('표 목록이 예상과 같고 모두 RLS가 켜져 있다', async () => {
  const rows = await D.admin(`select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1`);
  assert.deepEqual(rows.map((r) => r.relname), [...TABLES].sort());
  assert.ok(rows.every((r) => r.relrowsecurity));
});
/** 로그인하지 않아도 부를 수 있는 것은 오류 알림 하나뿐이다 */
const OPEN = ['fp_report_error'];
it('모든 fp_ 함수는 SECURITY DEFINER이고 authenticated만 실행할 수 있다(오류 알림만 예외)', async () => {
  const rows = await D.admin(`select proname, prosecdef, proconfig::text as cfg, has_function_privilege('authenticated', oid, 'execute') as a, has_function_privilege('anon', oid, 'execute') as n
    from pg_proc where pronamespace = 'public'::regnamespace`);
  assert.ok(rows.length >= 20);
  for (const r of rows) assert.ok(r.prosecdef && r.a && r.n === OPEN.includes(r.proname) && /search_path/.test(r.cfg), r.proname);
});

/* ---------- 로그인하지 않은 사람 ---------- */
it('anon은 어떤 표도 읽거나 쓰지 못하고 어떤 함수도 부르지 못한다', async () => {
  for (const t of TABLES) {
    await denied(D.as(null, `select * from public.${t}`));
    await denied(D.as(null, `delete from public.${t}`));
    await denied(D.as(null, `insert into public.${t} default values`));
  }
  const fns = await D.admin(`select proname, pronargs from pg_proc where pronamespace = 'public'::regnamespace`);
  for (const f of fns) if (!OPEN.includes(f.proname)) await denied(D.as(null, `select public.${f.proname}(${Array(f.pronargs).fill('null').join(',')})`));
});
it('오류 알림: 로그인 없이 적을 수만 있고, 같은 오류는 묶고, 하루 200가지까지만 받고, 60일이 지나면 지운다', async () => {
  const send = (o, uid = null) => D.rpc(uid, 'fp_report_error', { p_ver: 29, p_msg: 'x is not defined', p_place: '/js/game.js:10', p_screen: 'game', p_device: '아이폰', ...o });
  const all = () => D.admin('select * from public.error_reports order by sig');
  for (let i = 0; i < 3; i++) await send({});
  await send({ p_screen: 'home' }, (await D.user()).id);
  let r = await all();
  assert.deepEqual([r.length, r[0].n, r[0].screen, r[0].device], [1, 4, 'game', '아이폰']);
  // 아무도 읽지 못하고, 누구인지도 적히지 않는다
  await denied(D.as(null, 'select * from public.error_reports'));
  await denied((await D.user()).sql('select * from public.error_reports'));
  assert.deepEqual(Object.keys(r[0]).sort(), ['day', 'device', 'last_at', 'msg', 'n', 'place', 'screen', 'sig', 'ver']);
  // 이상한 값은 버리거나 자른다
  for (const o of [{ p_ver: null }, { p_ver: 0 }, { p_ver: -1 }, { p_ver: 1e6 }, { p_msg: null }, { p_msg: '  ' }]) await send(o);
  assert.equal((await all()).length, 1);
  await send({ p_msg: 'm'.repeat(5000), p_place: 'p'.repeat(5000), p_screen: 's'.repeat(99), p_device: null });
  r = (await all()).find((x) => x.msg[0] === 'm');
  assert.deepEqual([r.msg.length, r.place.length, r.screen.length, r.device], [200, 300, 20, '']);
  await D.admin(`insert into public.error_reports (day, ver, sig, msg) values ((now() at time zone 'Asia/Seoul')::date - 61, 20, 'old', '옛 오류')`);
  for (let i = 0; i < 210; i++) await send({ p_msg: 'e' + i });
  const n = (await D.admin(`select count(*)::int as n, count(*) filter (where sig = 'old')::int as old from public.error_reports`))[0];
  assert.deepEqual(n, { n: 200, old: 0 });
  await send({}); // 꽉 찬 날에도 이미 있는 것은 센다
  assert.equal((await all()).find((x) => x.msg === 'x is not defined').n, 5);
  await D.admin('delete from public.error_reports');
});
it('사용자 번호가 없는 authenticated 토큰도 거절한다', async () => {
  await denied(D.rpc(null, 'fp_me', {}, 'authenticated'));
});

/* ---------- 공개 ID ---------- */
it('공개 ID는 형식이 맞고, 다시 불러도 같고, 누구도 바꿀 수 없다', async () => {
  const a = await D.user();
  assert.match(a.pub, /^FP-\d{8}$/);
  assert.equal((await a.rpc('fp_me')).data.publicId, a.pub);
  await denied(a.sql(`update public.profiles set public_id = 'FP-00000001'`));
  await assert.rejects(D.admin(`update public.profiles set public_id = 'FP-00000001' where id = $1`, [a.id]), /immutable/);
  await a.rpc('fp_update_profile', { p_nickname: '새 이름', p_fruit: 10 });
  const me = (await a.rpc('fp_me')).data;
  assert.deepEqual([me.publicId, me.nickname, me.fruit], [a.pub, '새 이름', 10]);
});
it('공개 ID가 겹치면 다시 뽑고, 끝내 못 뽑으면 프로필을 만들지 않는다', async () => {
  const taken = (await D.user()).pub;
  const src = (await D.admin(`select pg_get_functiondef('private.random_public_id()'::regprocedure) as d`))[0].d;
  await D.db.exec(`create sequence private.t; create or replace function private.random_public_id() returns text language sql volatile set search_path = '' as
    $$ select case when nextval('private.t') < 4 then '${taken}' else 'FP-00000042' end $$`);
  try {
    assert.equal((await D.user()).pub, 'FP-00000042');
    assert.equal((await D.admin(`select last_value::int as n from private.t`))[0].n, 4);
    await assert.rejects(D.user(), /could not allocate/); // 이제는 늘 겹친다
  } finally {
    await D.db.exec(src + '; drop sequence private.t');
  }
});
it('닉네임은 1~10글자이고 보이지 않는 글자는 거절한다', async () => {
  const a = await D.user();
  for (const n of ['', '   ', '12345678901', 'a\u200bb', '\u202eabc', 'a\nb']) assert.equal(await code(a.rpc('fp_update_profile', { p_nickname: n })), 'bad_nickname', JSON.stringify(n));
  assert.equal((await a.rpc('fp_update_profile', { p_nickname: ' 수박왕🍉 ' })).data.nickname, '수박왕🍉');
  assert.equal(await code(a.rpc('fp_update_profile', { p_fruit: 11 })), 'bad_input');
});

/* ---------- 직접 접근 ---------- */
it('다른 사람의 개인 자료는 보이지 않는다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  await D.befriend(a, b); // 친구 사이여도 마찬가지
  await b.rpc('fp_import_guest', { p_device_id: 'device-bbb', p_version: 1, p_save: { secret: 1 } });
  await b.rpc('fp_save_discoveries', { p_items: ['fruit:1'] });
  await b.rpc('fp_set_presence', { p_status: 'online' });
  await b.rpc('fp_report_match', { p_match_key: 'privkey-1', p_opponent: a.pub, p_mode: 'online', p_result: 'win', p_my_score: 1, p_opponent_score: 0 });
  for (const [t, col] of [['profiles', 'id'], ['private_profiles', 'user_id'], ['saves', 'user_id'], ['guest_imports', 'user_id'], ['discoveries', 'user_id'], ['presence', 'user_id'], ['match_reports', 'reporter_id']]) {
    assert.equal((await b.sql(`select * from public.${t}`)).length, 1, t + ' 본인');
    assert.equal((await a.sql(`select * from public.${t} where ${col} = $1`, [b.id])).length, 0, t + ' 남');
  }
  assert.equal((await a.rpc('fp_load_save')).data, null);
  for (const t of ['friend_requests', 'friendships', 'blocks', 'couples', 'room_invites', 'matches', 'rate_counters']) await denied(a.sql(`select * from public.${t}`));
});
it('로그인한 사람도 표에 직접 쓰지 못한다', async () => {
  const a = await D.user();
  for (const t of TABLES) {
    await denied(a.sql(`insert into public.${t} default values`));
    await denied(a.sql(`delete from public.${t}`));
    await denied(a.sql(`truncate public.${t}`));
  }
});
it('승수, 보상, 레벨, 동의 상태를 스스로 바꾸지 못한다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  await D.befriend(a, b);
  await a.rpc('fp_couple_request', p(b));
  await denied(a.sql(`update public.private_profiles set wins = 999`));
  await denied(a.sql(`update public.private_profiles set rewards = '{"skin":1}'`));
  await denied(a.sql(`update public.profiles set level = 99`));
  await denied(a.sql(`update public.couples set status = 'active', accepted_at = now()`));
  await denied(a.sql(`update public.friend_requests set status = 'accepted'`));
  await denied(a.sql(`update public.matches set status = 'agreed'`));
  await denied(a.sql(`update public.match_reports set result = 'win'`));
  await denied(a.sql(`select private.make_couple(gen_random_uuid())`));
  await denied(a.sql(`select private.befriend($1, $2)`, [a.id, b.id]));
  const me = (await a.rpc('fp_me')).data;
  assert.deepEqual([me.wins, me.rewards, me.level], [0, {}, 1]);
  assert.equal((await list(a)).couple, null);
});

/* ---------- 검색 ---------- */
it('검색은 정확한 ID에만 네 가지 항목만 돌려준다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  assert.deepEqual(Object.keys((await a.rpc('fp_search', p(b))).data).sort(), ['fruit', 'level', 'nickname', 'publicId']);
  for (const q of ['FP-%', '%', b.pub.slice(0, -1), b.pub + ' ', b.id, '', null, "' or 1=1 --"]) assert.equal((await a.rpc('fp_search', { p_public_id: q })).data, null, String(q));
});
it('검색과 신청은 횟수가 제한되고, 시간이 지나면 풀린다', async () => {
  const [a, b, c] = [await D.user(), await D.user(), await D.user()];
  for (let i = 0; i < 30; i++) assert.equal((await a.rpc('fp_search', { p_public_id: 'FP-00000000' })).ok, true);
  assert.equal(await code(a.rpc('fp_search', p(b))), 'rate_limited');
  assert.equal(await code(a.rpc('fp_search', p(b))), 'rate_limited');
  assert.equal((await b.rpc('fp_search', p(a))).ok, true); // 다른 사람은 그대로
  await D.admin(`update public.rate_counters set window_start = now() - interval '11 minutes' where user_id = $1`, [a.id]);
  assert.equal((await a.rpc('fp_search', p(b))).data.publicId, b.pub);
  for (let i = 0; i < 20; i++) await a.rpc('fp_friend_request', { p_public_id: 'FP-00000000' });
  assert.equal(await code(a.rpc('fp_friend_request', p(c))), 'rate_limited');
  assert.equal((await list(c)).incoming.length, 0);
});

/* ---------- 친구 ---------- */
it('신청은 받은 사람만 받아들일 수 있다', async () => {
  const [a, b, c] = [await D.user(), await D.user(), await D.user()];
  assert.equal(await code(a.rpc('fp_friend_request', p(a))), 'self');
  assert.equal(await code(a.rpc('fp_friend_request', p(b))), 'pending');
  assert.equal(await code(a.rpc('fp_friend_request', p(b))), 'pending');
  assert.equal((await list(b)).incoming.length, 1); // 두 번 눌러도 하나
  assert.equal(await code(a.rpc('fp_friend_accept', p(b))), 'no_request'); // 보낸 사람
  assert.equal(await code(a.rpc('fp_friend_accept', p(a))), 'no_request');
  assert.equal(await code(c.rpc('fp_friend_accept', p(a))), 'no_request'); // 제삼자
  assert.equal(await code(c.rpc('fp_friend_accept', p(b))), 'no_request');
  assert.equal(await code(b.rpc('fp_friend_cancel', p(a))), 'no_request'); // 취소는 보낸 사람만
  assert.equal(await code(b.rpc('fp_friend_accept', p(a))), 'friends');
  const [la, lb] = [await list(a), await list(b)];
  assert.deepEqual([la.friends[0].publicId, lb.friends[0].publicId], [b.pub, a.pub]);
  assert.deepEqual(Object.keys(la.friends[0]).sort(), ['fruit', 'level', 'nickname', 'presence', 'publicId']);
  assert.ok(!JSON.stringify(la).includes(b.id)); // 내부 uuid는 나가지 않는다
  assert.equal(await code(a.rpc('fp_friend_request', p(b))), 'already_friends');
  assert.equal(await code(a.rpc('fp_friend_remove', p(b))), 'removed');
  assert.equal((await list(b)).friends.length, 0);
});
it('거절과 취소, 거절 뒤 하루 동안은 다시 신청할 수 없다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  await a.rpc('fp_friend_request', p(b));
  assert.equal(await code(a.rpc('fp_friend_cancel', p(b))), 'cancelled');
  assert.equal(await code(b.rpc('fp_friend_accept', p(a))), 'no_request');
  await a.rpc('fp_friend_request', p(b));
  assert.equal(await code(a.rpc('fp_friend_decline', p(b))), 'no_request'); // 거절은 받은 사람만
  assert.equal(await code(b.rpc('fp_friend_decline', p(a))), 'declined');
  assert.equal(await code(b.rpc('fp_friend_accept', p(a))), 'no_request');
  assert.equal(await code(a.rpc('fp_friend_request', p(b))), 'try_later');
  assert.equal((await list(a)).friends.length, 0);
  assert.equal(await code(b.rpc('fp_friend_request', p(a))), 'pending'); // 거절한 쪽에서는 신청할 수 있다
});
it('서로 신청하면 바로 친구가 된다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  await a.rpc('fp_friend_request', p(b));
  assert.equal(await code(b.rpc('fp_friend_request', p(a))), 'friends');
  assert.equal((await list(a)).friends.length, 1);
  assert.deepEqual([(await list(a)).outgoing, (await list(b)).incoming], [[], []]);
});
it('차단하면 관계가 끊기고 검색, 신청, 초대가 막힌다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  await D.befriend(a, b);
  await a.rpc('fp_couple_request', p(b));
  await b.rpc('fp_couple_accept', p(a));
  await a.rpc('fp_invite', { ...p(b), p_room_code: 'ABC123' });
  assert.equal(await code(b.rpc('fp_block', p(a))), 'blocked');
  assert.deepEqual([(await list(a)).friends, (await list(a)).couple, (await list(a)).blocked], [[], null, []]);
  assert.equal((await list(b)).blocked[0].publicId, a.pub);
  assert.deepEqual((await b.rpc('fp_invites')).data, []);
  assert.equal((await a.rpc('fp_search', p(b))).data, null);
  assert.equal((await b.rpc('fp_search', p(a))).data, null);
  assert.equal(await code(a.rpc('fp_friend_request', p(b))), 'not_found'); // 차단당했다고 알려 주지 않는다
  assert.equal(await code(b.rpc('fp_friend_request', p(a))), 'you_blocked');
  assert.equal(await code(a.rpc('fp_invite', { ...p(b), p_room_code: 'ABC123' })), 'not_friends');
  assert.equal(await code(a.rpc('fp_couple_request', p(b))), 'not_friends');
  assert.equal(await code(a.rpc('fp_unblock', p(b))), 'not_blocked'); // 남의 차단은 풀 수 없다
  assert.equal(await code(b.rpc('fp_unblock', p(a))), 'unblocked');
  assert.equal((await list(b)).friends.length, 0);
  assert.equal(await code(a.rpc('fp_friend_request', p(b))), 'pending');
  assert.equal(await code(b.rpc('fp_block', p(a))), 'blocked'); // 대기 중인 신청도 사라진다
  assert.equal((await list(b)).incoming.length, 0);
});

/* ---------- 단짝 ---------- */
it('단짝은 친구끼리, 상대가 동의해야 맺어지고 누구든 풀 수 있다', async () => {
  const [a, b, c] = [await D.user(), await D.user(), await D.user()];
  assert.equal(await code(a.rpc('fp_couple_request', p(b))), 'not_friends');
  await D.befriend(a, b);
  await D.befriend(a, c);
  await D.befriend(b, c);
  assert.equal(await code(a.rpc('fp_couple_request', p(b))), 'pending');
  assert.equal(await code(a.rpc('fp_couple_accept', p(b))), 'no_request'); // 신청한 사람 혼자서는 안 된다
  assert.equal(await code(c.rpc('fp_couple_accept', p(a))), 'no_request');
  assert.equal((await list(a)).couple, null);
  await c.rpc('fp_couple_request', p(b));
  assert.equal((await list(b)).coupleIncoming.length, 2);
  assert.equal(await code(b.rpc('fp_couple_accept', p(a))), 'active');
  assert.deepEqual([(await list(a)).couple.publicId, (await list(b)).couple.publicId], [b.pub, a.pub]);
  assert.deepEqual([(await list(b)).coupleIncoming, (await list(c)).coupleOutgoing], [[], []]); // 다른 신청은 거둬진다
  assert.equal(await code(c.rpc('fp_couple_request', p(a))), 'other_coupled');
  assert.equal(await code(a.rpc('fp_couple_request', p(c))), 'already_coupled');
  assert.equal(await code(c.rpc('fp_couple_release')), 'no_couple');
  assert.equal(await code(b.rpc('fp_couple_release')), 'released'); // 받은 쪽도 풀 수 있다
  assert.equal((await list(a)).couple, null);
  assert.equal((await list(a)).friends.length, 2); // 친구는 그대로
});
it('단짝 거절, 서로 신청, 신청 거두기, 친구 끊기', async () => {
  const [a, b] = [await D.user(), await D.user()];
  await D.befriend(a, b);
  await a.rpc('fp_couple_request', p(b));
  assert.equal(await code(b.rpc('fp_couple_decline', p(a))), 'declined');
  assert.equal(await code(b.rpc('fp_couple_accept', p(a))), 'no_request');
  assert.equal(await code(a.rpc('fp_couple_request', p(b))), 'try_later');
  assert.equal(await code(b.rpc('fp_couple_request', p(a))), 'pending');
  assert.equal(await code(b.rpc('fp_couple_release')), 'cancelled');
  assert.equal(await code(a.rpc('fp_couple_accept', p(b))), 'no_request');
  await b.rpc('fp_couple_request', p(a));
  assert.equal(await code(a.rpc('fp_couple_request', p(b))), 'active');
  await a.rpc('fp_friend_remove', p(b));
  assert.equal((await list(b)).couple, null);
});

/* ---------- 접속 상태와 초대 ---------- */
it('접속 상태는 친구에게만 보이고 2분이 지나면 꺼진 것으로 보인다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  await D.befriend(a, b);
  assert.equal((await list(a)).friends[0].presence, 'offline');
  assert.equal(await code(b.rpc('fp_set_presence', { p_status: 'hacked' })), 'bad_input');
  await b.rpc('fp_set_presence', { p_status: 'playing' });
  assert.equal((await list(a)).friends[0].presence, 'playing');
  await D.admin(`update public.presence set updated_at = now() - interval '3 minutes' where user_id = $1`, [b.id]);
  assert.equal((await list(a)).friends[0].presence, 'offline');
});
it('초대는 친구에게만, 마지막 것 하나만, 시간이 지나면 사라진다', async () => {
  const [a, b, c] = [await D.user(), await D.user(), await D.user()];
  await D.befriend(a, b);
  assert.equal(await code(a.rpc('fp_invite', { ...p(c), p_room_code: 'ABC123' })), 'not_friends');
  assert.equal(await code(a.rpc('fp_invite', { ...p(b), p_room_code: '<b>x</b>' })), 'bad_input');
  await a.rpc('fp_invite', { ...p(b), p_room_code: 'ABC123' });
  await a.rpc('fp_invite', { ...p(b), p_room_code: 'XYZ789' });
  const inv = (await b.rpc('fp_invites')).data;
  assert.equal(inv.length, 1);
  assert.deepEqual([inv[0].roomCode, inv[0].from.publicId], ['XYZ789', a.pub]);
  assert.deepEqual((await c.rpc('fp_invites')).data, []);
  await D.admin(`update public.room_invites set created_at = now() - interval '11 minutes', expires_at = now() - interval '1 minute' where to_id = $1`, [b.id]);
  assert.deepEqual((await b.rpc('fp_invites')).data, []);
});

/* ---------- 손님 기록 ---------- */
const imp = (u, device, save, version = 1) => u.rpc('fp_import_guest', { p_device_id: device, p_version: version, p_save: save });
it('빈 계정에는 그대로 들어가고, 같은 기기는 두 번 들어가지 않는다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  const save = { 'suika-best': { solo: 1200 }, 'suika-nick': '귤', 'suika-prog': { made: [1, 2] } };
  assert.equal(await code(imp(a, 'device-001', save)), 'imported');
  assert.equal(await code(imp(a, 'device-001', save)), 'duplicate');
  assert.equal(await code(imp(a, 'device-001', { 'suika-best': { solo: 9999 } })), 'duplicate');
  assert.deepEqual((await a.rpc('fp_load_save')).data.save, save);
  assert.equal((await a.sql('select * from public.guest_imports')).length, 1);
  assert.equal(await code(imp(a, 'device-002', save)), 'duplicate'); // 내용이 같으면 물어볼 것이 없다
  assert.equal(await code(imp(b, 'device-001', { x: 1 })), 'imported'); // 같은 폰에서 다른 계정으로 로그인
  const me = (await a.rpc('fp_me')).data;
  assert.deepEqual([me.hasSave, me.pendingImports, me.wins, me.rewards], [true, 0, 0, {}]);
});
it('서버 기록이 있으면 섞지 않고 따로 보관하며 conflict를 돌려준다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  const [one, two, three] = [{ best: 1 }, { best: 2 }, { best: 3 }];
  await imp(a, 'device-001', one);
  const c = await imp(a, 'device-002', two, 2);
  assert.equal(c.data.status, 'conflict');
  assert.deepEqual((await a.rpc('fp_load_save')).data.save, one);
  assert.deepEqual((await imp(a, 'device-002', two)).data, c.data); // 고르기 전에 다시 하면 같은 질문
  assert.equal((await a.rpc('fp_me')).data.pendingImports, 1);
  assert.equal(await code(b.rpc('fp_resolve_import', { p_import_id: c.data.importId, p_use_incoming: true })), 'no_import'); // 남의 것
  assert.equal(await code(a.rpc('fp_resolve_import', { p_import_id: c.data.importId, p_use_incoming: null })), 'bad_input');
  assert.equal(await code(a.rpc('fp_resolve_import', { p_import_id: c.data.importId, p_use_incoming: true })), 'incoming');
  assert.equal(await code(a.rpc('fp_resolve_import', { p_import_id: c.data.importId, p_use_incoming: false })), 'no_import');
  const now = (await a.rpc('fp_load_save')).data;
  assert.deepEqual([now.save, now.version], [two, 2]);
  assert.deepEqual((await a.sql('select save from public.save_backups')).map((r) => r.save), [one]);
  const d = await imp(a, 'device-003', three);
  assert.equal(await code(a.rpc('fp_resolve_import', { p_import_id: d.data.importId, p_use_incoming: false })), 'server');
  assert.deepEqual((await a.rpc('fp_load_save')).data.save, two);
  assert.deepEqual((await a.sql('select save from public.guest_imports order by device_id')).map((r) => r.save), [one, two, three]); // 원본 셋 모두 남음
});
it('잘못되었거나 너무 큰 기록은 받지 않는다', async () => {
  const a = await D.user();
  assert.equal(await code(imp(a, 'short', {})), 'bad_input');
  assert.equal(await code(imp(a, 'device-001', [1])), 'bad_input');
  assert.equal(await code(imp(a, 'device-001', null)), 'bad_input');
  assert.equal(await code(imp(a, 'device-001', { x: 'a'.repeat(300000) })), 'too_big');
  assert.equal((await a.rpc('fp_load_save')).data, null);
});
it('도감은 중복 없이 쌓인다', async () => {
  const a = await D.user();
  assert.equal((await a.rpc('fp_save_discoveries', { p_items: ['fruit:9', 'fruit:9', 'ach:melon'] })).data.total, 2);
  assert.equal((await a.rpc('fp_save_discoveries', { p_items: ['fruit:9', 'fruit:10'] })).data.total, 3);
  assert.equal(await code(a.rpc('fp_save_discoveries', { p_items: ['<script>'] })), 'bad_input');
  assert.equal(await code(a.rpc('fp_save_discoveries', { p_items: Array(201).fill('x') })), 'bad_input');
  assert.deepEqual((await a.rpc('fp_me')).data.rewards, {});
});

/* ---------- 경기 결과 ---------- */
const report = (u, opp, key, result, my, their, mode = 'online') => u.rpc('fp_report_match', { p_match_key: key, p_opponent: opp.pub, p_mode: mode, p_result: result, p_my_score: my, p_opponent_score: their });
it('경기 결과: 한쪽만, 일치, 불일치, 중복 보고', async () => {
  const [a, b, c] = [await D.user(), await D.user(), await D.user()];
  await D.befriend(a, b);
  assert.deepEqual((await report(a, b, 'match-0001', 'win', 500, 300)).data, { status: 'one_sided', verified: false, duplicate: false });
  assert.deepEqual((await report(a, b, 'match-0001', 'win', 900, 0)).data, { status: 'one_sided', verified: false, duplicate: true });
  assert.equal(await code(report(b, a, 'match-0001', 'loss', 300, 500)), 'agreed'); // 처음 보고(500)와 비교한다
  assert.deepEqual((await report(b, a, 'match-0001', 'win', 999, 1)).data, { status: 'agreed', verified: false, duplicate: true });
  await report(a, b, 'match-0002', 'win', 5, 3);
  assert.equal(await code(report(b, a, 'match-0002', 'win', 5, 3)), 'disputed'); // 둘 다 이겼다고 함
  await report(a, b, 'match-0003', 'win', 5, 3);
  assert.equal(await code(report(b, a, 'match-0003', 'loss', 4, 5)), 'disputed'); // 점수가 다름
  await report(a, b, 'match-0004', 'draw', 5, 5);
  assert.equal(await code(report(b, a, 'match-0004', 'draw', 5, 5)), 'agreed');
  await report(a, b, 'match-0005', 'win', 5, 3, 'omok');
  assert.equal(await code(report(b, a, 'match-0005', 'loss', 3, 5)), 'disputed'); // 종목이 다름
  assert.equal(await code(report(c, a, 'match-0001', 'win', 1, 0)), 'not_friends'); // 끼어들기
  assert.equal(await code(report(a, a, 'match-0006', 'win', 1, 0)), 'not_friends');
  assert.equal(await code(report(a, b, 'match-0007', 'win', -1, 0)), 'bad_input');
  assert.equal(await code(report(a, b, 'x', 'win', 1, 0)), 'bad_input');
  for (const u of [a, b]) {
    const me = (await u.rpc('fp_me')).data;
    assert.deepEqual([me.wins, me.rewards, me.level], [0, {}, 1]); // 일치해도 공식 기록은 그대로
  }
  await assert.rejects(D.admin('update public.matches set verified = true'), /check/);
});
it('계정을 지우면 그 사람의 자료가 모두 지워진다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  await D.befriend(a, b);
  await imp(a, 'device-001', { x: 1 });
  await report(a, b, 'match-0001', 'win', 1, 0);
  await D.admin('delete from auth.users where id = $1', [a.id]);
  assert.equal((await list(b)).friends.length, 0);
  for (const t of ['saves', 'guest_imports', 'private_profiles', 'rate_counters']) assert.equal((await D.admin(`select 1 from public.${t} where user_id = $1`, [a.id])).length, 0, t);
});
