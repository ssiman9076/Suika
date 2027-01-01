// 0004~0006: 저장 맞추기, 되살리기, 순위, 초대 모드, 협동, 단짝 기록, 계정 삭제, 되돌리기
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
const p = (u) => ({ p_public_id: u.pub });
const code = async (promise) => {
  const r = await promise;
  return r.ok ? r.data?.status ?? 'ok' : r.code;
};
const denied = (promise) => assert.rejects(promise, (e) => e.code === '42501');
const DEV = 'device-001';
const save = (u, rev, x, device = DEV) => u.rpc('fp_sync_save', { p_rev: rev, p_save: x, p_device: device });
const friends = async (n = 2) => {
  const u = [];
  for (let i = 0; i < n; i++) u.push(await D.user());
  for (let i = 1; i < n; i++) await D.befriend(u[0], u[i]);
  return u;
};
const couple = async () => {
  const [a, b] = await friends();
  await a.rpc('fp_couple_request', p(b));
  await b.rpc('fp_couple_accept', p(a));
  return [a, b];
};

it('저장 맞추기: 첫 저장, 번호가 맞을 때, 어긋날 때, 같은 것 다시', async () => {
  const [a, b] = [await D.user(), await D.user()];
  assert.deepEqual((await a.rpc('fp_sync_load')).data, { publicId: a.pub, rev: 0, version: null, save: null, device: null });
  assert.equal(await code(save(a, 3, { v: 2 })), 'conflict');
  assert.deepEqual((await save(a, 0, { v: 2, n: 1 })).data, { status: 'saved', rev: 1 });
  assert.deepEqual((await save(a, 0, { v: 2, n: 1 })).data, { status: 'saved', rev: 1 }); // 응답을 못 받아 다시 보냄
  assert.deepEqual((await save(a, 1, { v: 2, n: 2 })).data, { status: 'saved', rev: 2 });
  const c = (await save(a, 1, { v: 2, n: 9 }, 'device-002')).data;
  assert.deepEqual([c.status, c.rev, c.save], ['conflict', 2, { v: 2, n: 2 }]);
  assert.equal((await a.rpc('fp_sync_load')).data.save.n, 2);
  assert.equal((await b.rpc('fp_sync_load')).data.save, null); // 남의 저장은 보이지 않는다
  assert.equal(await code(save(a, null, { v: 2, n: 3 })), 'conflict');
});
it('이상한 저장은 받지 않고 재화 값은 버린다', async () => {
  const a = await D.user();
  for (const x of [null, [], 'x', 5, {}, { v: 1 }, { v: '2' }, { v: [2] }, { v: 3 }]) assert.equal(await code(save(a, 0, x)), 'bad_input', JSON.stringify(x));
  assert.equal(await code(save(a, 0, { v: 2 }, '../x')), 'bad_input');
  assert.equal(await code(save(a, 0, { v: 2, x: 'a'.repeat(270000) })), 'too_big');
  await save(a, 0, { v: 2, wallet: { gold: 999 } });
  assert.deepEqual((await a.rpc('fp_sync_load')).data.save, { v: 2 });
  assert.deepEqual(await a.sql('select * from public.wallet_ledger'), []);
});
it('손님 기록(v1)을 가져온 계정은 어느 기기 것인지 알려 주고, 충돌을 고르면 번호가 오른다', async () => {
  const a = await D.user();
  await a.rpc('fp_import_guest', { p_device_id: DEV, p_version: 1, p_save: { x: 1 } });
  const l = (await a.rpc('fp_sync_load')).data;
  assert.deepEqual([l.rev, l.version, l.device], [1, 1, DEV]);
  const c = (await a.rpc('fp_import_guest', { p_device_id: 'device-002', p_version: 1, p_save: { x: 2 } })).data;
  await a.rpc('fp_resolve_import', { p_import_id: c.importId, p_use_incoming: true });
  assert.equal((await a.rpc('fp_sync_load')).data.rev, 2);
  assert.equal(await code(save(a, 1, { v: 2 })), 'conflict');
  await save(a, 2, { v: 2 });
  assert.equal((await a.rpc('fp_save_history')).data[0].version, 1); // v1 원본은 늘 남긴다
});
it('지난 저장은 10분에 하나씩 최근 10개만 남고, 되살리기는 또 되돌릴 수 있다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  for (let i = 1; i <= 14; i++) {
    await save(a, i - 1, { v: 2, n: i });
    if (i !== 14) await D.admin(`update public.save_history set created_at = created_at - interval '11 minutes' where user_id = $1`, [a.id]);
  }
  let h = (await a.rpc('fp_save_history')).data;
  assert.equal(h.length, 10);
  assert.deepEqual([h[0].rev, h[9].rev], [13, 4]);
  await save(a, 14, { v: 2, n: 15 }); // 10분이 안 지났으므로 늘지 않는다
  assert.equal((await a.rpc('fp_save_history')).data[0].rev, 13);
  assert.equal(await code(b.rpc('fp_restore_save', { p_id: h[9].id })), 'no_history'); // 남의 것
  const r = (await a.rpc('fp_restore_save', { p_id: h[9].id })).data;
  assert.deepEqual([r.rev, r.save], [16, { v: 2, n: 4, epoch: 1 }]);
  h = (await a.rpc('fp_save_history')).data;
  assert.equal(h[0].rev, 15);
  assert.deepEqual((await a.rpc('fp_restore_save', { p_id: h[0].id })).data.save, { v: 2, n: 15, epoch: 2 });
  assert.deepEqual((await b.rpc('fp_save_history')).data, []);
  await denied(b.sql('select * from public.save_history'));
});
it('재화 장부는 서버만 적고, 같은 번호는 한 번만 들어가고, 고칠 수 없다', async () => {
  const [a, b] = [await D.user(), await D.user()];
  const add = (u, key) => D.admin(`insert into public.wallet_ledger (user_id, idem_key, currency, amount, reason) values ($1, $2, 'seed', 5, 'test')`, [u.id, key]);
  await add(a, 'reward-0001');
  await assert.rejects(add(a, 'reward-0001'), /unique|duplicate/);
  assert.equal((await a.sql('select * from public.wallet_ledger')).length, 1);
  assert.equal((await b.sql('select * from public.wallet_ledger')).length, 0);
  await denied(a.sql(`insert into public.wallet_ledger (user_id, idem_key, currency, amount, reason) values ($1, 'reward-0002', 'seed', 5, 'x')`, [a.id]));
  await assert.rejects(D.admin('update public.wallet_ledger set amount = 100'), /append-only/);
});

it('친구 순위: 나와 친구만, 스스로 알린 값으로 표시되고 공식 값은 그대로', async () => {
  const [a, b, c] = await friends(3);
  const x = await D.user();
  const pub = (u, best, level = 3) => u.rpc('fp_publish_stats', { p_level: level, p_exp: 500, p_best_solo: best, p_wins: 2 });
  await pub(a, 100);
  await pub(b, 900, 7);
  await pub(x, 9999);
  for (const bad of [-1, 10000001, null]) assert.equal(await code(pub(a, bad)), 'bad_input');
  assert.equal(await code(pub(a, 100, 1000)), 'bad_input');
  const r = (await a.rpc('fp_friend_board')).data;
  assert.equal(r.selfReported, true);
  assert.deepEqual(r.rows.map((q) => [q.publicId, q.bestSolo, q.me]), [[b.pub, 900, false], [a.pub, 100, true], [c.pub, 0, false]]);
  assert.ok(!JSON.stringify(r).includes(b.id));
  assert.equal((await b.rpc('fp_friend_board')).data.rows.length, 2); // 친구의 친구는 없다
  assert.deepEqual((await a.rpc('fp_search', p(b))).data, { publicId: b.pub, nickname: '과일친구', fruit: 0, level: 7 });
  const me = (await b.rpc('fp_me')).data;
  assert.deepEqual([me.level, me.officialLevel, me.wins, me.rewards], [7, 1, 0, {}]);
  await denied(a.sql('select * from public.self_stats'));
});
it('초대에 모드가 붙고, 예전처럼 두 값만 보내도 된다', async () => {
  const [a, b] = await friends();
  const mode = async () => (await b.rpc('fp_invites')).data[0].mode;
  await a.rpc('fp_invite', { ...p(b), p_room_code: 'ABC123' });
  assert.equal(await mode(), 'pang');
  await a.rpc('fp_invite', { ...p(b), p_room_code: 'ABC123', p_mode: 'omok' });
  assert.equal(await mode(), 'omok');
  assert.equal(await code(a.rpc('fp_invite', { ...p(b), p_room_code: 'ABC123', p_mode: '<x>' })), 'bad_input');
});

const vs = (u, o, key, result, my, their) => u.rpc('fp_report_match', { p_match_key: key, p_opponent: o.pub, p_mode: 'pang', p_result: result, p_my_score: my, p_opponent_score: their });
const co = (u, o, key, success, score, melons, mission = 'melon') => u.rpc('fp_report_coop', { p_match_key: key, p_partner: o.pub, p_mission: mission, p_success: success, p_score: score, p_melons: melons });
it('협동 결과: 한쪽만, 일치(작은 값만 믿음), 불일치, 중복, 끼어들기', async () => {
  const [a, b] = await couple();
  const c = await D.user();
  assert.equal(await code(co(a, b, 'coop-0001', true, 5000, 2)), 'one_sided');
  assert.equal((await a.rpc('fp_couple_stats')).data.coop.melons, 0); // 혼자 말한 것은 세지 않는다
  assert.equal(await code(co(b, a, 'coop-0001', true, 4900, 1)), 'agreed');
  assert.equal((await co(b, a, 'coop-0001', true, 99999, 99)).data.duplicate, true);
  await co(a, b, 'coop-0002', true, 9999, 9);
  assert.equal(await code(co(b, a, 'coop-0002', false, 9999, 9)), 'disputed');
  assert.equal(await code(co(c, a, 'coop-0001', true, 1, 1)), 'not_friends');
  assert.equal(await code(vs(a, b, 'coop-0001', 'win', 1, 0)), 'bad_input'); // 협동 번호에 대전 결과
  await vs(a, b, 'vers-0001', 'win', 5, 3);
  assert.equal(await code(co(b, a, 'vers-0001', true, 1, 1)), 'bad_input');
  for (const bad of [[true, -1, 0], [true, 1, 100], [null, 1, 1]]) assert.equal(await code(co(a, b, 'coop-0003', ...bad)), 'bad_input');
  const s = (await a.rpc('fp_couple_stats')).data;
  assert.deepEqual([s.plays, s.coop.plays, s.coop.success, s.coop.melons, s.coop.best.score], [1, 1, 1, 1, 4900]);
  assert.deepEqual((await b.rpc('fp_couple_stats')).data.coop, s.coop);
});
it('단짝 기록: 상대 전적, 함께한 날, 업적과 칭호. 단짝이 아니면 볼 수 없다', async () => {
  const [a, b] = await couple();
  const c = await D.user();
  assert.equal((await a.rpc('fp_couple_stats')).data.title, '새싹 단짝');
  await vs(a, b, 'vers-0001', 'win', 5, 3);
  await vs(b, a, 'vers-0001', 'loss', 3, 5);
  await vs(a, b, 'vers-0002', 'win', 5, 3); // 상대가 아직 말하지 않음
  await co(a, b, 'coop-0001', true, 10, 1);
  await co(b, a, 'coop-0001', true, 10, 1);
  const [x, y] = [(await a.rpc('fp_couple_stats')).data, (await b.rpc('fp_couple_stats')).data];
  assert.deepEqual([x.versus, y.versus], [{ wins: 1, losses: 0, draws: 0 }, { wins: 0, losses: 1, draws: 0 }]);
  assert.deepEqual([x.plays, x.playDays, x.days, x.partner.publicId], [2, 1, 1, b.pub]);
  assert.deepEqual(x.achievements.filter((q) => q.done).map((q) => q.id), ['play1', 'coop1', 'melon1']);
  assert.equal(x.title, '열매 단짝');
  await D.admin(`update public.couples set accepted_at = now() - interval '99 days' where status = 'active' and $1 in (from_id, to_id)`, [a.id]);
  assert.equal((await a.rpc('fp_couple_stats')).data.days, 100);
  assert.equal(await code(c.rpc('fp_couple_stats')), 'no_couple');
  assert.equal(await code(c.rpc('fp_friend_stats', p(a))), 'not_friends');
  assert.equal((await a.rpc('fp_friend_stats', p(b))).data.plays, 2);
  await b.rpc('fp_couple_release');
  assert.equal(await code(a.rpc('fp_couple_stats')), 'no_couple');
});
it('최근 경기: 내가 보고한 것만, 차단하면 사라진다', async () => {
  const [a, b, c] = await friends(3);
  await vs(a, b, 'vers-0001', 'win', 5, 3);
  await co(a, c, 'coop-0001', true, 10, 1);
  await vs(b, a, 'vers-0009', 'win', 5, 3); // 나는 보고하지 않은 경기
  const r = (await a.rpc('fp_recent_matches')).data;
  assert.deepEqual(r.map((q) => [q.kind, q.opponent.publicId]), [['coop', c.pub], ['versus', b.pub]]);
  assert.deepEqual([r[1].result, r[1].myScore, r[1].status], ['win', 5, 'one_sided']);
  assert.equal((await a.rpc('fp_recent_matches', { p_limit: 1 })).data.length, 1);
  await b.rpc('fp_block', p(a));
  assert.equal((await a.rpc('fp_recent_matches')).data.length, 1);
});

it('계정 삭제: ID를 확인하고, 모든 표에서 지우고, 남은 로그인으로 되살아나지 않는다', async () => {
  const [a, b] = await couple();
  await save(a, 0, { v: 2, n: 1 });
  await save(a, 1, { v: 2, n: 2 });
  await a.rpc('fp_publish_stats', { p_level: 2, p_exp: 1, p_best_solo: 1, p_wins: 1 });
  await a.rpc('fp_import_guest', { p_device_id: DEV, p_version: 1, p_save: { x: 1 } });
  await a.rpc('fp_save_discoveries', { p_items: ['fruit:1'] });
  await a.rpc('fp_set_presence', { p_status: 'online' });
  await a.rpc('fp_invite', { ...p(b), p_room_code: 'ABC123' });
  await co(a, b, 'coop-0001', true, 1, 1);
  await vs(a, b, 'vers-0001', 'win', 1, 0);
  for (const x of [null, '', b.pub, 'FP-00000000']) assert.equal(await code(a.rpc('fp_delete_account', { p_confirm: x })), 'bad_confirm');
  assert.equal(await code(a.rpc('fp_delete_account', { p_confirm: a.pub })), 'deleted');
  assert.equal(await code(a.rpc('fp_delete_account', { p_confirm: a.pub })), 'deleted'); // 다시 불러도 같다
  // 삭제 요청 표를 뺀 모든 표의 모든 uuid 칸에 이 사람이 없다
  const cols = await D.admin(`select c.relname as t, a.attname as c from pg_attribute a join pg_class c on c.oid = a.attrelid
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.atttypid = 'uuid'::regtype and a.attnum > 0 and c.relname <> 'account_deletions'`);
  assert.ok(cols.length > 20);
  for (const { t, c } of cols) assert.equal((await D.admin(`select 1 from public.${t} where ${c} = $1`, [a.id])).length, 0, t + '.' + c);
  await assert.rejects(a.rpc('fp_me'), /account_deleted/);
  await assert.rejects(save(a, 0, { v: 2 }), /account_deleted/);
  const l = (await b.rpc('fp_friends')).data;
  assert.deepEqual([l.friends, l.couple], [[], null]);
  await D.admin('delete from auth.users where id = $1', [a.id]);
  assert.equal((await D.admin('select 1 from public.account_deletions where user_id = $1', [a.id])).length, 0);
});

test('되돌리기 파일을 실행하고 0002, 0003을 다시 넣으면 예전 상태로 작동하고, 다시 올릴 수도 있다', { skip }, async () => {
  const E = await openDb();
  const run = (f) => E.db.exec(fs.readFileSync(root + 'supabase/' + f, 'utf8'));
  const [a, b] = [await E.user(), await E.user()];
  await E.befriend(a, b);
  await a.rpc('fp_sync_save', { p_rev: 0, p_save: { v: 2, n: 1 }, p_device: DEV });
  await run('rollback/undo_0004_0006.sql');
  await run('migrations/0002_social.sql');
  await run('migrations/0003_saves_matches.sql');
  const check = fs.readFileSync(root + 'supabase/checks/security_check.sql', 'utf8');
  assert.deepEqual(await E.admin(check), []);
  assert.equal((await a.rpc('fp_friends')).data.friends[0].publicId, b.pub);
  assert.deepEqual((await a.rpc('fp_load_save')).data.save, { v: 2, n: 1 });
  assert.equal((await a.rpc('fp_invite', { ...p(b), p_room_code: 'ABC123' })).ok, true);
  await assert.rejects(a.rpc('fp_sync_load'), /does not exist/);
  for (const f of ['0004_cloud_save', '0005_social_plus', '0006_delete_account']) await run(`migrations/${f}.sql`);
  await run('rollback/undo_0007.sql');
  await run('migrations/0007_error_reports.sql');
  assert.deepEqual(await E.admin(check), []);
  assert.deepEqual((await a.rpc('fp_sync_load')).data.save, { v: 2, n: 1 });
  await E.db.close();
});
