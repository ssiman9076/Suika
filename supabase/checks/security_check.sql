-- 안전 점검: 결과가 한 줄도 없어야 정상이다. (Supabase의 SQL Editor에 그대로 붙여 넣어도 된다. 읽기만 한다)
select 'RLS가 꺼진 표' as problem, c.oid::regclass::text as name
from pg_catalog.pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
union all
select '로그인 없이 만질 수 있는 표', c.oid::regclass::text
from pg_catalog.pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
  and has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger')
union all
select '직접 쓸 수 있는 표', c.oid::regclass::text
from pg_catalog.pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
  and has_table_privilege('authenticated', c.oid, 'insert, update, delete, truncate, references, trigger')
union all
select 'search_path가 고정되지 않은 SECURITY DEFINER 함수', p.oid::regprocedure::text
from pg_catalog.pg_proc p
where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.prosecdef
  and not coalesce(p.proconfig, '{}') && array['search_path=""', 'search_path=']
union all
select '로그인 없이 실행할 수 있는 함수', p.oid::regprocedure::text
from pg_catalog.pg_proc p
where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and has_function_privilege('anon', p.oid, 'execute')
  and (p.prosecdef or p.pronamespace = 'private'::regnamespace)
  and p.proname <> 'fp_report_error' -- 오류 알림만은 로그인 없이 받는다(쓰기만 하고 아무것도 돌려주지 않는다)
union all
select '내부용 private 스키마가 열려 있음', r
from unnest(array['anon', 'authenticated']) r
where has_schema_privilege(r, 'private', 'usage');
