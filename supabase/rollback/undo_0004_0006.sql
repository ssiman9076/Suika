-- 0004~0006을 되돌린다. 실행한 뒤 0002_social.sql과 0003_saves_matches.sql을 순서대로 다시 넣어야 완성된다.
-- 주의: 지난 저장(save_history), 협동 결과, 스스로 알린 레벨, 삭제 요청 목록이 지워진다. 프로필, 친구, 단짝, 지금 저장, 대전 결과는 남는다.
-- 먼저 백업하고, account_deletions에 남은 사람이 있으면 Authentication에서 그 사용자를 지운 뒤 실행한다.
do $$
declare
  f regprocedure;
begin
  if exists (select 1 from public.account_deletions) then
    raise exception '삭제를 기다리는 계정이 있습니다. Authentication에서 먼저 지워 주세요';
  end if;
  drop trigger saves_bump_rev on public.saves;
  drop table public.save_history, public.wallet_ledger, public.self_stats, public.couple_villages, public.coop_reports, public.account_deletions;
  delete from public.matches where kind = 'coop';
  alter table public.matches drop column kind;
  alter table public.room_invites drop column mode;
  alter table public.saves drop column rev;
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p
    where (p.pronamespace = 'public'::regnamespace and p.proname like 'fp\_%')
       or (p.pronamespace = 'private'::regnamespace and p.proname <> 'keep_ids') loop
    execute format('drop function %s', f);
  end loop;
end $$;
