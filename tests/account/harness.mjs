// Supabase 흉내: PGlite(진짜 PostgreSQL)에 auth 스키마와 역할을 만들고 마이그레이션을 전부 적용한다.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));
const modules = process.env.DBTEST_MODULES || '/home/claude/dbtest/node_modules';
/** DBTEST_MODULES에서 패키지를 찾는다. 없으면 null */
export function find(name) {
  if (!fs.existsSync(path.join(modules, name))) return null;
  return createRequire(path.join(modules, 'x.js'))(name);
}
const lite = find('@electric-sql/pglite');
/** 설치되어 있으면 false, 아니면 건너뛰는 까닭 */
export const skip = lite ? false : `PGlite가 ${modules} 에 없어 데이터베이스 테스트를 건너뜁니다. 다른 폴더에서 npm i @electric-sql/pglite @supabase/supabase-js 후 DBTEST_MODULES를 지정하세요`;

// 실제 Supabase처럼 새 표와 함수의 권한을 anon과 authenticated에게 자동으로 준다.
// 그래야 마이그레이션이 권한을 빠뜨리지 않고 거두는지 시험할 수 있다.
const SHIM = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;
export const migrations = () => fs.readdirSync(root + 'supabase/migrations').filter((f) => f.endsWith('.sql')).sort();

export async function openDb() {
  const db = new lite.PGlite();
  await db.exec(SHIM);
  for (const f of migrations()) await db.exec(fs.readFileSync(root + 'supabase/migrations/' + f, 'utf8'));

  /** 역할을 바꿔 한 번 실행한다. uid가 null이면 로그인하지 않은 사람(anon) */
  const as = (uid, sql, params = [], role = uid ? 'authenticated' : 'anon') =>
    db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(uid ? { sub: uid, role } : { role })]);
      await tx.exec(`set local role ${role}`);
      return (await tx.query(sql, params)).rows;
    });
  /** PostgREST처럼 이름 붙은 인자로 함수를 부른다 */
  const rpc = async (uid, name, args = {}, role) => {
    if (!/^\w+$/.test(name) || Object.keys(args).some((k) => !/^\w+$/.test(k))) throw new Error('bad name');
    const keys = Object.keys(args);
    const vals = keys.map((k) => (k === 'p_save' && args[k] !== null ? JSON.stringify(args[k]) : args[k]));
    const list = keys.map((k, i) => `${k} := $${i + 1}${k === 'p_save' ? '::jsonb' : k === 'p_items' ? '::text[]' : ''}`).join(', ');
    return (await as(uid, `select public.${name}(${list}) as r`, vals, role))[0].r;
  };
  /** 새 사용자. rpc와 공개 ID가 붙은 손잡이를 돌려준다 */
  const user = async () => {
    const { id } = (await db.query('insert into auth.users default values returning id')).rows[0];
    const me = await rpc(id, 'fp_me');
    return { id, pub: me.data.publicId, rpc: (name, args) => rpc(id, name, args), sql: (q, p) => as(id, q, p) };
  };
  const befriend = async (a, b) => {
    await a.rpc('fp_friend_request', { p_public_id: b.pub });
    await b.rpc('fp_friend_accept', { p_public_id: a.pub });
  };
  const admin = async (sql, params) => (await db.query(sql, params)).rows;
  return { db, as, rpc, user, befriend, admin };
}
