-- 후르츠팡팡 계정: 여러 기기 저장 맞추기, 지난 저장 되살리기, 재화 장부(예약)
-- 합치는 계산은 기기(js/cloud.js)가 하고, 서버는 "내가 본 것이 최신일 때만" 받아 준다(rev).

alter table public.saves add column rev integer not null default 1 check (rev >= 1);

-- 어떤 함수가 저장을 바꾸든 rev가 하나씩 오른다. 그래서 다른 기기가 모르고 덮어쓸 수 없다
create function private.bump_rev() returns trigger language plpgsql set search_path = '' as $$
begin
  new.rev := old.rev + case when new.save is distinct from old.save then 1 else 0 end;
  return new;
end $$;
create trigger saves_bump_rev before update on public.saves for each row execute function private.bump_rev();

-- 지난 저장. 사람마다 최근 10개. 첫 손님 기록의 원본(guest_imports, save_backups)과는 따로이고 그쪽은 지우지 않는다
create table public.save_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rev integer not null,
  version integer not null,
  save jsonb not null,
  created_at timestamptz not null default now()
);
create index save_history_user on public.save_history (user_id, id desc);

-- 재화 장부(아직 쓰는 곳 없음). 서버만 적는다. 같은 idem_key는 한 번만 들어가므로 두 번 받을 수 없다
create table public.wallet_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  idem_key text not null check (char_length(idem_key) between 8 and 100),
  currency text not null check (currency ~ '^[a-z]{1,20}$'),
  amount integer not null check (amount <> 0),
  reason text not null check (char_length(reason) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (user_id, idem_key)
);
create function private.no_update() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'ledger rows are append-only';
end $$;
create trigger wallet_ledger_append_only before update on public.wallet_ledger for each row execute function private.no_update();

alter table public.save_history enable row level security;
alter table public.wallet_ledger enable row level security;
revoke all on public.save_history, public.wallet_ledger from public, anon, authenticated;
revoke all on sequence public.save_history_id_seq, public.wallet_ledger_id_seq from public, anon, authenticated;
grant select on public.wallet_ledger to authenticated;
create policy own_read on public.wallet_ledger for select to authenticated using (user_id = (select auth.uid()));

-- 지금 저장을 지난 저장으로 남긴다. 자주 맞춰도 옛날 것이 금방 밀려나지 않게 10분에 하나만(p_force면 언제나)
create function private.archive_save(p_me uuid, p_force boolean) returns void language plpgsql volatile set search_path = '' as $$
begin
  if not p_force and exists (select 1 from public.save_history where user_id = p_me and created_at > now() - interval '10 minutes') then
    return;
  end if;
  insert into public.save_history (user_id, rev, version, save) select user_id, rev, version, save from public.saves where user_id = p_me;
  delete from public.save_history where user_id = p_me and id not in (select id from public.save_history where user_id = p_me order by id desc limit 10);
end $$;

-- device: 예전 방식(v1) 저장이 어느 기기 것이었는지. 같은 기기의 기록을 두 번 더하지 않는 데 쓴다
create function private.save_state(p_me uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('publicId', p.public_id, 'rev', coalesce(s.rev, 0), 'version', s.version, 'save', s.save,
    'device', (select g.device_id from public.guest_imports g where g.user_id = p.id and g.save = s.save order by g.created_at limit 1))
  from public.profiles p left join public.saves s on s.user_id = p.id where p.id = p_me $$;

create function public.fp_sync_load() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  return private.ok(private.save_state(v_me));
end $$;

-- p_rev: 내가 합칠 때 본 번호(처음이면 0). 그사이 바뀌었으면 저장하지 않고 status=conflict와 지금 내용을 돌려준다
create function public.fp_sync_save(p_rev integer, p_save jsonb, p_device text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_now public.saves;
  v_save jsonb;
begin
  if not private.allow(v_me, 'sync', 240, interval '1 hour') then return private.fail('rate_limited'); end if;
  if p_save is null or jsonb_typeof(p_save) <> 'object' or p_save -> 'v' is distinct from '2'::jsonb
     or p_device is null or p_device !~ '^[A-Za-z0-9_-]{8,64}$' then
    return private.fail('bad_input');
  end if;
  if octet_length(p_save::text) > 262144 then return private.fail('too_big'); end if;
  v_save := p_save - 'wallet'; -- 재화는 장부에만 있다. 기기가 보낸 값은 받지 않는다
  perform private.lock_pair(v_me, v_me);
  select * into v_now from public.saves where user_id = v_me;
  if not found then
    if coalesce(p_rev, 0) <> 0 then return private.ok(private.save_state(v_me) || '{"status":"conflict"}'); end if;
    insert into public.saves (user_id, version, save) values (v_me, 2, v_save);
    return private.ok('{"status":"saved","rev":1}');
  end if;
  if v_now.save = v_save then -- 응답을 못 받아 같은 것을 또 보낸 경우
    return private.ok(jsonb_build_object('status', 'saved', 'rev', v_now.rev));
  end if;
  if p_rev is distinct from v_now.rev then return private.ok(private.save_state(v_me) || '{"status":"conflict"}'); end if;
  perform private.archive_save(v_me, v_now.version <> 2);
  update public.saves set version = 2, save = v_save, updated_at = now() where user_id = v_me returning * into v_now;
  return private.ok(jsonb_build_object('status', 'saved', 'rev', v_now.rev));
end $$;

create function public.fp_save_history() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  return private.ok(coalesce((select jsonb_agg(jsonb_build_object('id', id, 'rev', rev, 'version', version, 'savedAt', created_at, 'bytes', octet_length(save::text)) order by id desc)
    from public.save_history where user_id = v_me), '[]'));
end $$;

-- 되살리기. 지금 저장도 지난 저장으로 남기므로 되돌리기를 또 되돌릴 수 있다.
-- epoch가 하나 오르면 다른 기기는 합치지 않고 되살린 저장을 그대로 따른다(js/cloud.js의 join)
create function public.fp_restore_save(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_old public.save_history;
  v_epoch numeric;
begin
  if not private.allow(v_me, 'restore', 10, interval '1 hour') then return private.fail('rate_limited'); end if;
  perform private.lock_pair(v_me, v_me);
  select * into v_old from public.save_history where id = p_id and user_id = v_me;
  if not found then return private.fail('no_history'); end if;
  select case when jsonb_typeof(save -> 'epoch') = 'number' then least(greatest(trunc((save ->> 'epoch')::numeric), 0), 1000000) else 0 end
    into v_epoch from public.saves where user_id = v_me;
  perform private.archive_save(v_me, true);
  update public.saves set version = v_old.version, save = v_old.save || jsonb_build_object('epoch', coalesce(v_epoch, 0) + 1), updated_at = now() where user_id = v_me;
  return private.ok(private.save_state(v_me));
end $$;
