-- 후르츠팡팡 계정: 계정 삭제. 게임 자료는 바로 지우고, 로그인 정보(auth.users)는 서버 함수나 대시보드에서 지운다

-- 삭제를 요청한 사람. 로그인 정보가 지워지면 이 줄도 함께 사라진다
create table public.account_deletions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  requested_at timestamptz not null default now()
);
alter table public.account_deletions enable row level security;
revoke all on public.account_deletions from public, anon, authenticated;
grant select on public.account_deletions to service_role;

-- 지운 뒤 다른 기기에 남은 로그인으로 프로필이 되살아나지 않게 막는다
create or replace function private.me() returns uuid language plpgsql volatile set search_path = '' as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if exists (select 1 from public.account_deletions where user_id = v_me) then
    raise exception 'account_deleted';
  end if;
  for i in 1..30 loop
    exit when exists (select 1 from public.profiles where id = v_me);
    insert into public.profiles (id, public_id) values (v_me, private.random_public_id()) on conflict do nothing;
  end loop;
  if not exists (select 1 from public.profiles where id = v_me) then
    raise exception 'could not allocate public id';
  end if;
  insert into public.private_profiles (user_id) values (v_me) on conflict do nothing;
  return v_me;
end $$;

-- 실수로 지우지 않게 자기 공개 ID를 그대로 적어야 한다. 되돌릴 수 없다.
-- 친구, 단짝, 경기 기록은 상대 쪽 목록에서도 사라진다
create function public.fp_delete_account(p_confirm text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is not null and exists (select 1 from public.account_deletions where user_id = v_me) then
    return private.ok('{"status":"deleted"}'); -- 응답을 못 받아 다시 부른 경우
  end if;
  v_me := private.me();
  perform private.lock_pair(v_me, v_me);
  if p_confirm is null or private.find(p_confirm) is distinct from v_me then return private.fail('bad_confirm'); end if;
  insert into public.account_deletions (user_id) values (v_me);
  delete from public.profiles where id = v_me; -- 나머지 표는 모두 profiles를 따라 지워진다
  return private.ok('{"status":"deleted"}');
end $$;

/* ---------- 실행 권한: 새 함수까지 다시 정리한다 ---------- */
revoke all on all functions in schema private from public, anon, authenticated;
do $$
declare
  f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname like 'fp\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
