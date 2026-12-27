-- 후르츠팡팡 계정: 손님 기록 가져오기, 도감, P2P 경기 결과, 그리고 함수 실행 권한

/* ---------- 손님 기록 가져오기 ---------- */
-- 돌려주는 status: imported(저장함) / duplicate(이미 가져온 기기이거나 같은 내용) / conflict(서버 기록이 따로 있어 물어봐야 함)
create function public.fp_import_guest(p_device_id text, p_version integer, p_save jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_old public.guest_imports;
  v_server jsonb;
  v_id uuid;
  v_status text;
begin
  if not private.allow(v_me, 'import', 20, interval '1 hour') then return private.fail('rate_limited'); end if;
  if p_device_id is null or p_device_id !~ '^[A-Za-z0-9_-]{8,64}$' or p_version is null or p_version not between 1 and 1000
     or p_save is null or jsonb_typeof(p_save) <> 'object' then
    return private.fail('bad_input');
  end if;
  if octet_length(p_save::text) > 262144 then return private.fail('too_big'); end if;
  perform private.lock_pair(v_me, v_me);

  select * into v_old from public.guest_imports where user_id = v_me and device_id = p_device_id;
  if found then -- 같은 기기는 한 번만. 아직 고르지 않은 충돌이면 다시 물어보게 한다
    return private.ok(jsonb_build_object('status', case v_old.status when 'pending' then 'conflict' else 'duplicate' end, 'importId', v_old.id));
  end if;
  if (select count(*) from public.guest_imports where user_id = v_me) >= 20 then return private.fail('too_many_devices'); end if;

  select save into v_server from public.saves where user_id = v_me;
  v_status := case when v_server is null or v_server = p_save then 'imported' else 'pending' end;
  insert into public.guest_imports (user_id, device_id, version, save, status) values (v_me, p_device_id, p_version, p_save, v_status) returning id into v_id;
  if v_server is null then
    insert into public.saves (user_id, version, save) values (v_me, p_version, p_save);
  end if;
  return private.ok(jsonb_build_object('importId', v_id,
    'status', case when v_status = 'pending' then 'conflict' when v_server is null then 'imported' else 'duplicate' end));
end $$;

-- 충돌에서 사용자가 고른 결과. 어느 쪽을 골라도 두 원본은 남는다
create function public.fp_resolve_import(p_import_id uuid, p_use_incoming boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_in public.guest_imports;
begin
  if p_use_incoming is null then return private.fail('bad_input'); end if;
  perform private.lock_pair(v_me, v_me);
  select * into v_in from public.guest_imports where id = p_import_id and user_id = v_me and status = 'pending';
  if not found then return private.fail('no_import'); end if;
  if p_use_incoming then
    insert into public.save_backups (user_id, version, save) select user_id, version, save from public.saves where user_id = v_me;
    update public.saves set version = v_in.version, save = v_in.save, updated_at = now() where user_id = v_me;
  end if;
  update public.guest_imports set status = case when p_use_incoming then 'imported' else 'kept_server' end, resolved_at = now() where id = v_in.id;
  return private.ok(jsonb_build_object('status', case when p_use_incoming then 'incoming' else 'server' end));
end $$;

create function public.fp_load_save() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  return private.ok((select jsonb_build_object('version', version, 'save', save, 'updatedAt', updated_at) from public.saves where user_id = v_me));
end $$;

/* ---------- 도감 ---------- */
create function public.fp_save_discoveries(p_items text[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  if not private.allow(v_me, 'discoveries', 60, interval '10 minutes') then return private.fail('rate_limited'); end if;
  if p_items is null or cardinality(p_items) > 200
     or exists (select 1 from unnest(p_items) x where x is null or x !~ '^[a-z0-9:_-]{1,40}$') then
    return private.fail('bad_input');
  end if;
  perform private.lock_pair(v_me, v_me);
  if (select count(*) from (select item from public.discoveries where user_id = v_me union select unnest(p_items)) t) > 1000 then
    return private.fail('too_big');
  end if;
  insert into public.discoveries (user_id, item) select v_me, x from unnest(p_items) x on conflict do nothing;
  return private.ok(jsonb_build_object('total', (select count(*) from public.discoveries where user_id = v_me)));
end $$;

/* ---------- P2P 경기 결과 (미확인) ---------- */
-- 두 사람이 각자 보고한다. 내용이 맞아떨어지면 agreed, 어긋나면 disputed, 한쪽뿐이면 one_sided.
-- agreed여도 둘이 짜면 만들 수 있는 값이라 승수나 보상은 건드리지 않는다
create function public.fp_report_match(p_match_key text, p_opponent text, p_mode text, p_result text, p_my_score integer, p_opponent_score integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_opp uuid;
  v_match public.matches;
  v_other public.match_reports;
begin
  if not private.allow(v_me, 'match', 60, interval '1 hour') then return private.fail('rate_limited'); end if;
  if coalesce(p_match_key !~ '^[A-Za-z0-9_-]{8,64}$', true) or coalesce(p_mode !~ '^[a-z0-9_-]{1,20}$', true)
     or coalesce(p_result not in ('win', 'loss', 'draw'), true)
     or coalesce(p_my_score not between 0 and 10000000, true) or coalesce(p_opponent_score not between 0 and 10000000, true) then
    return private.fail('bad_input');
  end if;
  v_opp := private.find(p_opponent);
  perform private.lock_pair(v_me, v_opp);
  if v_opp is null or private.blocked(v_me, v_opp) or not private.friends(v_me, v_opp) then return private.fail('not_friends'); end if;

  insert into public.matches (match_key, a_id, b_id) values (p_match_key, least(v_me, v_opp), greatest(v_me, v_opp)) on conflict do nothing;
  select * into v_match from public.matches where match_key = p_match_key and a_id = least(v_me, v_opp) and b_id = greatest(v_me, v_opp);
  insert into public.match_reports (match_id, reporter_id, mode, result, my_score, opponent_score)
    values (v_match.id, v_me, p_mode, p_result, p_my_score, p_opponent_score) on conflict do nothing;
  if not found then -- 두 번째 보고는 내용이 달라도 무시한다
    return private.ok(jsonb_build_object('status', v_match.status, 'verified', false, 'duplicate', true));
  end if;
  select * into v_other from public.match_reports where match_id = v_match.id and reporter_id = v_opp;
  if found then
    update public.matches set status = case
      when v_other.mode = p_mode and v_other.my_score = p_opponent_score and v_other.opponent_score = p_my_score
        and (v_other.result, p_result) in (('win', 'loss'), ('loss', 'win'), ('draw', 'draw')) then 'agreed' else 'disputed' end
      where id = v_match.id returning * into v_match;
  end if;
  return private.ok(jsonb_build_object('status', v_match.status, 'verified', false, 'duplicate', false));
end $$;

/* ---------- 실행 권한 ---------- */
-- Supabase는 새 함수의 실행 권한을 anon에게도 자동으로 주므로 전부 거두고, 로그인한 사람에게만 다시 준다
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
