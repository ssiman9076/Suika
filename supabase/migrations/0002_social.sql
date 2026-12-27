-- 후르츠팡팡 계정: 프로필, 검색, 친구, 차단, 단짝, 접속 상태, 방 초대
-- 모든 fp_ 함수는 jsonb {ok, code, data}를 돌려준다. 예상한 실패는 예외 대신 ok:false로 알린다
-- (예외를 던지면 횟수 기록까지 되돌려져 제한이 풀리기 때문).

/* ---------- 내부 도우미 (private: API에서 부를 수 없다) ---------- */
create function private.ok(p_data jsonb default null) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', true, 'code', 'ok', 'data', p_data) $$;
create function private.fail(p_code text) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'code', p_code, 'data', null) $$;

create function private.random_public_id() returns text language sql volatile set search_path = '' as $$
  select 'FP-' || (10000000 + ('x' || left(gen_random_uuid()::text, 8))::bit(32)::bigint % 90000000)::text $$;

-- 로그인한 사람의 uuid. 처음이면 프로필을 만든다(공개 ID가 겹치면 다시 뽑는다)
create function private.me() returns uuid language plpgsql volatile set search_path = '' as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  for i in 1..30 loop
    exit when exists (select 1 from public.profiles where id = v_me);
    -- 같은 사람의 동시 요청이나 공개 ID 충돌은 오류 없이 다시 돈다
    insert into public.profiles (id, public_id) values (v_me, private.random_public_id()) on conflict do nothing;
  end loop;
  if not exists (select 1 from public.profiles where id = v_me) then
    raise exception 'could not allocate public id';
  end if;
  insert into public.private_profiles (user_id) values (v_me) on conflict do nothing;
  return v_me;
end $$;

-- 정해진 시간 안에 p_max번까지만 true
create function private.allow(p_me uuid, p_action text, p_max integer, p_window interval) returns boolean
language plpgsql volatile set search_path = '' as $$
declare
  v_n integer;
begin
  insert into public.rate_counters as c (user_id, action) values (p_me, p_action)
  on conflict (user_id, action) do update set
    n = case when c.window_start <= now() - p_window then 1 else least(c.n + 1, 1000000) end,
    window_start = case when c.window_start <= now() - p_window then now() else c.window_start end
  returning n into v_n;
  return v_n <= p_max;
end $$;

create function private.find(p_public_id text) returns uuid language sql stable set search_path = '' as $$
  select id from public.profiles where public_id = p_public_id $$;
create function private.blocked(p_a uuid, p_b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a)) $$;
create function private.friends(p_a uuid, p_b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.friendships where a_id = least(p_a, p_b) and b_id = greatest(p_a, p_b)) $$;
create function private.coupled(p_user uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.couples where status = 'active' and p_user in (from_id, to_id)) $$;
-- 두 사람의 관계를 바꾸는 동안 잠근다(언제나 같은 순서라 서로 기다리다 멈추지 않는다)
create function private.lock_pair(p_a uuid, p_b uuid) returns void language plpgsql volatile set search_path = '' as $$
begin
  perform 1 from public.profiles where id in (p_a, p_b) order by id for update;
end $$;
-- 남에게 보여도 되는 네 가지
create function private.card(p_user uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('publicId', public_id, 'nickname', nickname, 'fruit', rep_fruit, 'level', level)
  from public.profiles where id = p_user $$;
create function private.befriend(p_a uuid, p_b uuid) returns void language plpgsql volatile set search_path = '' as $$
begin
  update public.friend_requests set status = 'accepted', responded_at = now()
    where status = 'pending' and ((from_id = p_a and to_id = p_b) or (from_id = p_b and to_id = p_a));
  insert into public.friendships (a_id, b_id) values (least(p_a, p_b), greatest(p_a, p_b)) on conflict do nothing;
end $$;
-- 친구, 단짝, 초대를 한꺼번에 끊는다
create function private.part(p_a uuid, p_b uuid) returns void language plpgsql volatile set search_path = '' as $$
begin
  delete from public.friendships where a_id = least(p_a, p_b) and b_id = greatest(p_a, p_b);
  update public.couples set status = case status when 'active' then 'released' else 'cancelled' end, ended_at = now()
    where status in ('pending', 'active') and ((from_id = p_a and to_id = p_b) or (from_id = p_b and to_id = p_a));
  delete from public.room_invites where (from_id = p_a and to_id = p_b) or (from_id = p_b and to_id = p_a);
end $$;
-- 단짝이 되면 두 사람의 다른 대기 신청은 거둔다
create function private.make_couple(p_id uuid) returns void language plpgsql volatile set search_path = '' as $$
declare
  c public.couples;
begin
  update public.couples set status = 'active', accepted_at = now() where id = p_id and status = 'pending' returning * into c;
  update public.couples set status = 'cancelled', ended_at = now()
    where status = 'pending' and (from_id in (c.from_id, c.to_id) or to_id in (c.from_id, c.to_id));
end $$;

/* ---------- 프로필과 검색 ---------- */
create function public.fp_me() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  return private.ok(private.card(v_me) || jsonb_build_object(
    'wins', (select wins from public.private_profiles where user_id = v_me),
    'rewards', (select rewards from public.private_profiles where user_id = v_me),
    'hasSave', exists (select 1 from public.saves where user_id = v_me),
    'pendingImports', (select count(*) from public.guest_imports where user_id = v_me and status = 'pending')));
end $$;

create function public.fp_update_profile(p_nickname text default null, p_fruit integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_nick text := btrim(p_nickname);
begin
  if not private.allow(v_me, 'profile', 20, interval '1 hour') then return private.fail('rate_limited'); end if;
  -- 제어 문자와 보이지 않는 글자, 글자 방향을 뒤집는 문자는 받지 않는다
  if v_nick is not null and (char_length(v_nick) not between 1 and 10
     or v_nick ~ '[\u0001-\u001f\u007f-\u009f\u00ad\u115f\u1160\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff\uffa0]') then
    return private.fail('bad_nickname');
  end if;
  if p_fruit is not null and p_fruit not between 0 and 10 then return private.fail('bad_input'); end if;
  update public.profiles set nickname = coalesce(v_nick, nickname), rep_fruit = coalesce(p_fruit, rep_fruit) where id = v_me;
  return private.ok(private.card(v_me));
end $$;

-- 공개 ID가 정확히 맞을 때만 한 명. 없거나 서로 차단한 사이면 똑같이 null
create function public.fp_search(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_id uuid;
begin
  if not private.allow(v_me, 'search', 30, interval '10 minutes') then return private.fail('rate_limited'); end if;
  v_id := private.find(p_public_id);
  if v_id is null or private.blocked(v_me, v_id) then return private.ok(); end if;
  return private.ok(private.card(v_id));
end $$;

/* ---------- 친구 ---------- */
create function public.fp_friend_request(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_to uuid;
begin
  if not private.allow(v_me, 'friend_request', 20, interval '1 hour') then return private.fail('rate_limited'); end if;
  v_to := private.find(p_public_id);
  if v_to is null then return private.fail('not_found'); end if;
  if v_to = v_me then return private.fail('self'); end if;
  perform private.lock_pair(v_me, v_to);
  if exists (select 1 from public.blocks where blocker_id = v_me and blocked_id = v_to) then return private.fail('you_blocked'); end if;
  if private.blocked(v_me, v_to) then return private.fail('not_found'); end if; -- 차단당한 사실은 알리지 않는다
  if private.friends(v_me, v_to) then return private.fail('already_friends'); end if;
  if exists (select 1 from public.friend_requests where from_id = v_me and to_id = v_to and status = 'pending') then
    return private.ok('{"status":"pending"}');
  end if;
  -- 상대가 이미 나에게 신청했다면 서로 원하는 것이므로 바로 친구가 된다
  if exists (select 1 from public.friend_requests where from_id = v_to and to_id = v_me and status = 'pending') then
    perform private.befriend(v_me, v_to);
    return private.ok('{"status":"friends"}');
  end if;
  -- 거절한 사람을 하루 안에 다시 조르지 못한다
  if exists (select 1 from public.friend_requests where from_id = v_me and to_id = v_to and status = 'declined' and responded_at > now() - interval '1 day') then
    return private.fail('try_later');
  end if;
  insert into public.friend_requests (from_id, to_id) values (v_me, v_to);
  return private.ok('{"status":"pending"}');
end $$;

-- 받은 사람만 할 수 있다: 상대가 "나에게" 보낸 대기 신청만 찾는다
create function public.fp_friend_accept(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_from uuid := private.find(p_public_id);
begin
  perform private.lock_pair(v_me, v_from);
  if private.blocked(v_me, v_from) or not exists (select 1 from public.friend_requests where from_id = v_from and to_id = v_me and status = 'pending') then
    return private.fail('no_request');
  end if;
  perform private.befriend(v_me, v_from);
  return private.ok('{"status":"friends"}');
end $$;

create function public.fp_friend_decline(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  perform private.lock_pair(v_me, private.find(p_public_id));
  update public.friend_requests set status = 'declined', responded_at = now()
    where from_id = private.find(p_public_id) and to_id = v_me and status = 'pending';
  if not found then return private.fail('no_request'); end if;
  return private.ok('{"status":"declined"}');
end $$;

create function public.fp_friend_cancel(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  perform private.lock_pair(v_me, private.find(p_public_id));
  update public.friend_requests set status = 'cancelled', responded_at = now()
    where from_id = v_me and to_id = private.find(p_public_id) and status = 'pending';
  if not found then return private.fail('no_request'); end if;
  return private.ok('{"status":"cancelled"}');
end $$;

create function public.fp_friend_remove(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_id uuid := private.find(p_public_id);
begin
  perform private.lock_pair(v_me, v_id);
  if v_id is null or not private.friends(v_me, v_id) then return private.fail('not_friends'); end if;
  perform private.part(v_me, v_id);
  return private.ok('{"status":"removed"}');
end $$;

create function public.fp_block(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_id uuid;
begin
  if not private.allow(v_me, 'block', 30, interval '1 hour') then return private.fail('rate_limited'); end if;
  v_id := private.find(p_public_id);
  if v_id is null then return private.fail('not_found'); end if;
  if v_id = v_me then return private.fail('self'); end if;
  perform private.lock_pair(v_me, v_id);
  insert into public.blocks (blocker_id, blocked_id) values (v_me, v_id) on conflict do nothing;
  update public.friend_requests set status = 'cancelled', responded_at = now()
    where status = 'pending' and ((from_id = v_me and to_id = v_id) or (from_id = v_id and to_id = v_me));
  perform private.part(v_me, v_id);
  return private.ok('{"status":"blocked"}');
end $$;

-- 차단을 풀어도 예전 친구 관계는 돌아오지 않는다
create function public.fp_unblock(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  delete from public.blocks where blocker_id = v_me and blocked_id = private.find(p_public_id);
  if not found then return private.fail('not_blocked'); end if;
  return private.ok('{"status":"unblocked"}');
end $$;

-- 내 친구, 받은 신청, 보낸 신청, 내가 차단한 사람, 단짝을 한 번에. 접속 상태는 친구에게만, 2분이 지나면 offline
create function public.fp_friends() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  return private.ok(jsonb_build_object(
    'friends', coalesce((
      select jsonb_agg(private.card(x.id) || jsonb_build_object('presence',
        case when p.updated_at > now() - interval '2 minutes' then p.status else 'offline' end) order by x.created_at)
      from (select case when a_id = v_me then b_id else a_id end as id, created_at from public.friendships where v_me in (a_id, b_id)) x
      left join public.presence p on p.user_id = x.id), '[]'),
    'incoming', coalesce((select jsonb_agg(private.card(from_id) order by created_at) from public.friend_requests where to_id = v_me and status = 'pending'), '[]'),
    'outgoing', coalesce((select jsonb_agg(private.card(to_id) order by created_at) from public.friend_requests where from_id = v_me and status = 'pending'), '[]'),
    'blocked', coalesce((select jsonb_agg(private.card(blocked_id) order by created_at) from public.blocks where blocker_id = v_me), '[]'),
    'couple', (select private.card(case when from_id = v_me then to_id else from_id end) || jsonb_build_object('since', accepted_at)
      from public.couples where status = 'active' and v_me in (from_id, to_id)),
    'coupleIncoming', coalesce((select jsonb_agg(private.card(from_id) order by created_at) from public.couples where to_id = v_me and status = 'pending'), '[]'),
    'coupleOutgoing', coalesce((select jsonb_agg(private.card(to_id) order by created_at) from public.couples where from_id = v_me and status = 'pending'), '[]')));
end $$;

/* ---------- 단짝 ---------- */
create function public.fp_couple_request(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_to uuid;
  v_mutual uuid;
begin
  if not private.allow(v_me, 'couple_request', 10, interval '1 hour') then return private.fail('rate_limited'); end if;
  v_to := private.find(p_public_id);
  perform private.lock_pair(v_me, v_to);
  if v_to is null or private.blocked(v_me, v_to) or not private.friends(v_me, v_to) then return private.fail('not_friends'); end if;
  if private.coupled(v_me) then return private.fail('already_coupled'); end if;
  if private.coupled(v_to) then return private.fail('other_coupled'); end if;
  select id into v_mutual from public.couples where from_id = v_to and to_id = v_me and status = 'pending';
  if v_mutual is not null then -- 서로 신청했으니 둘 다 동의한 것
    perform private.make_couple(v_mutual);
    return private.ok('{"status":"active"}');
  end if;
  if not exists (select 1 from public.couples where from_id = v_me and to_id = v_to and status = 'pending') then
    if exists (select 1 from public.couples where from_id = v_me and to_id = v_to and status = 'declined' and ended_at > now() - interval '1 day') then
      return private.fail('try_later');
    end if;
    insert into public.couples (from_id, to_id) values (v_me, v_to);
  end if;
  return private.ok('{"status":"pending"}');
end $$;

create function public.fp_couple_accept(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_from uuid := private.find(p_public_id);
  v_id uuid;
begin
  perform private.lock_pair(v_me, v_from);
  select id into v_id from public.couples where from_id = v_from and to_id = v_me and status = 'pending';
  if v_id is null then return private.fail('no_request'); end if;
  if not private.friends(v_me, v_from) then return private.fail('not_friends'); end if;
  if private.coupled(v_me) then return private.fail('already_coupled'); end if;
  if private.coupled(v_from) then return private.fail('other_coupled'); end if;
  perform private.make_couple(v_id);
  return private.ok('{"status":"active"}');
end $$;

create function public.fp_couple_decline(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  perform private.lock_pair(v_me, private.find(p_public_id));
  update public.couples set status = 'declined', ended_at = now()
    where from_id = private.find(p_public_id) and to_id = v_me and status = 'pending';
  if not found then return private.fail('no_request'); end if;
  return private.ok('{"status":"declined"}');
end $$;

-- 둘 중 누구든 혼자서 풀 수 있다. 아직 단짝이 아니면 내가 보낸 신청을 거둔다
create function public.fp_couple_release() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  perform private.lock_pair(v_me, v_me);
  update public.couples set status = 'released', ended_at = now() where status = 'active' and v_me in (from_id, to_id);
  if found then return private.ok('{"status":"released"}'); end if;
  update public.couples set status = 'cancelled', ended_at = now() where status = 'pending' and from_id = v_me;
  if found then return private.ok('{"status":"cancelled"}'); end if;
  return private.fail('no_couple');
end $$;

/* ---------- 접속 상태와 방 초대 ---------- */
create function public.fp_set_presence(p_status text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  if p_status is null or p_status not in ('online', 'playing', 'offline') then return private.fail('bad_input'); end if;
  if not private.allow(v_me, 'presence', 120, interval '10 minutes') then return private.fail('rate_limited'); end if;
  insert into public.presence (user_id, status) values (v_me, p_status)
    on conflict (user_id) do update set status = excluded.status, updated_at = now();
  return private.ok();
end $$;

create function public.fp_invite(p_public_id text, p_room_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_to uuid;
  v_expires timestamptz := now() + interval '10 minutes';
begin
  if not private.allow(v_me, 'invite', 30, interval '1 hour') then return private.fail('rate_limited'); end if;
  if p_room_code is null or p_room_code !~ '^[A-Z0-9]{4,8}$' then return private.fail('bad_input'); end if;
  v_to := private.find(p_public_id);
  perform private.lock_pair(v_me, v_to);
  if v_to is null or private.blocked(v_me, v_to) or not private.friends(v_me, v_to) then return private.fail('not_friends'); end if;
  delete from public.room_invites where from_id = v_me and expires_at <= now();
  insert into public.room_invites (from_id, to_id, room_code, expires_at) values (v_me, v_to, p_room_code, v_expires)
    on conflict (from_id, to_id) do update set room_code = excluded.room_code, created_at = now(), expires_at = excluded.expires_at;
  return private.ok(jsonb_build_object('expiresAt', v_expires));
end $$;

create function public.fp_invites() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  return private.ok(coalesce((
    select jsonb_agg(jsonb_build_object('from', private.card(from_id), 'roomCode', room_code, 'expiresAt', expires_at) order by created_at desc)
    from public.room_invites where to_id = v_me and expires_at > now() and not private.blocked(v_me, from_id)), '[]'));
end $$;
