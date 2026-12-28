-- 후르츠팡팡 계정: 스스로 알린 레벨, 친구 순위, 모드가 있는 초대, 협동 결과, 최근 경기, 단짝 기록

-- 기기가 스스로 알린 값. 공식 값(profiles.level, private_profiles)과 따로 두고 보상에 쓰지 않는다
create table public.self_stats (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  level integer not null default 1 check (level between 1 and 999),
  exp bigint not null default 0 check (exp between 0 and 1000000000),
  best_solo integer not null default 0 check (best_solo between 0 and 10000000),
  wins integer not null default 0 check (wins between 0 and 10000000),
  updated_at timestamptz not null default now()
);
-- 앞으로 만들 "함께 키우는 과일 마을"의 자리. 아직 읽거나 쓰는 기능이 없다
create table public.couple_villages (
  couple_id uuid primary key references public.couples (id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);
alter table public.matches add column kind text not null default 'versus' check (kind in ('versus', 'coop'));
create table public.coop_reports (
  match_id uuid not null references public.matches (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  mission text not null check (mission ~ '^[a-z0-9_-]{1,20}$'),
  success boolean not null,
  score integer not null check (score between 0 and 1000000),
  melons integer not null check (melons between 0 and 99),
  created_at timestamptz not null default now(),
  primary key (match_id, reporter_id)
);
create index coop_reports_reporter on public.coop_reports (reporter_id);
alter table public.room_invites add column mode text not null default 'pang' check (mode ~ '^[a-z0-9_-]{1,20}$');

alter table public.self_stats enable row level security;
alter table public.couple_villages enable row level security;
alter table public.coop_reports enable row level security;
revoke all on public.self_stats, public.couple_villages, public.coop_reports from public, anon, authenticated;

/* ---------- 레벨과 친구 순위 (스스로 알린 값) ---------- */
-- 남에게 보이는 level은 이제 본인 기기가 알린 값이다. 항목은 여전히 네 가지뿐
create or replace function private.card(p_user uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('publicId', p.public_id, 'nickname', p.nickname, 'fruit', p.rep_fruit, 'level', coalesce(s.level, 1))
  from public.profiles p left join public.self_stats s on s.user_id = p.id where p.id = p_user $$;

create or replace function public.fp_me() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  return private.ok(private.card(v_me) || jsonb_build_object(
    'exp', coalesce((select exp from public.self_stats where user_id = v_me), 0),
    'officialLevel', (select level from public.profiles where id = v_me),
    'wins', (select wins from public.private_profiles where user_id = v_me),
    'rewards', (select rewards from public.private_profiles where user_id = v_me),
    'hasSave', exists (select 1 from public.saves where user_id = v_me),
    'pendingImports', (select count(*) from public.guest_imports where user_id = v_me and status = 'pending')));
end $$;

create function public.fp_publish_stats(p_level integer, p_exp bigint, p_best_solo integer, p_wins integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  if not private.allow(v_me, 'stats', 120, interval '1 hour') then return private.fail('rate_limited'); end if;
  if coalesce(p_level not between 1 and 999, true) or coalesce(p_exp not between 0 and 1000000000, true)
     or coalesce(p_best_solo not between 0 and 10000000, true) or coalesce(p_wins not between 0 and 10000000, true) then
    return private.fail('bad_input');
  end if;
  insert into public.self_stats (user_id, level, exp, best_solo, wins) values (v_me, p_level, p_exp, p_best_solo, p_wins)
    on conflict (user_id) do update set level = excluded.level, exp = excluded.exp, best_solo = excluded.best_solo, wins = excluded.wins, updated_at = now();
  return private.ok('{"selfReported":true}');
end $$;

create function public.fp_friend_board() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  return private.ok(jsonb_build_object('selfReported', true, 'rows', (
    select jsonb_agg(private.card(x.id) || jsonb_build_object('me', x.id = v_me, 'exp', coalesce(s.exp, 0), 'bestSolo', coalesce(s.best_solo, 0), 'wins', coalesce(s.wins, 0))
      order by coalesce(s.best_solo, 0) desc, coalesce(s.exp, 0) desc, p.public_id)
    from (select v_me as id union select case when a_id = v_me then b_id else a_id end from public.friendships where v_me in (a_id, b_id)) x
    join public.profiles p on p.id = x.id left join public.self_stats s on s.user_id = x.id)));
end $$;

/* ---------- 초대: 모드가 붙는다. 예전처럼 두 값만 보내면 'pang' ---------- */
drop function public.fp_invite(text, text);
create function public.fp_invite(p_public_id text, p_room_code text, p_mode text default 'pang') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_to uuid;
  v_expires timestamptz := now() + interval '10 minutes';
begin
  if not private.allow(v_me, 'invite', 30, interval '1 hour') then return private.fail('rate_limited'); end if;
  if coalesce(p_room_code !~ '^[A-Z0-9]{4,8}$', true) or coalesce(p_mode !~ '^[a-z0-9_-]{1,20}$', true) then return private.fail('bad_input'); end if;
  v_to := private.find(p_public_id);
  perform private.lock_pair(v_me, v_to);
  if v_to is null or private.blocked(v_me, v_to) or not private.friends(v_me, v_to) then return private.fail('not_friends'); end if;
  delete from public.room_invites where from_id = v_me and expires_at <= now();
  insert into public.room_invites (from_id, to_id, room_code, mode, expires_at) values (v_me, v_to, p_room_code, p_mode, v_expires)
    on conflict (from_id, to_id) do update set room_code = excluded.room_code, mode = excluded.mode, created_at = now(), expires_at = excluded.expires_at;
  return private.ok(jsonb_build_object('expiresAt', v_expires));
end $$;
create or replace function public.fp_invites() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  return private.ok(coalesce((
    select jsonb_agg(jsonb_build_object('from', private.card(from_id), 'roomCode', room_code, 'mode', mode, 'expiresAt', expires_at) order by created_at desc)
    from public.room_invites where to_id = v_me and expires_at > now() and not private.blocked(v_me, from_id)), '[]'));
end $$;

/* ---------- 경기와 협동 결과 (미확인) ---------- */
-- 0003과 같고, 협동 경기 번호에 대전 결과를 적지 못하게 막는 줄만 더했다
create or replace function public.fp_report_match(p_match_key text, p_opponent text, p_mode text, p_result text, p_my_score integer, p_opponent_score integer)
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
  if v_match.kind <> 'versus' then return private.fail('bad_input'); end if;
  insert into public.match_reports (match_id, reporter_id, mode, result, my_score, opponent_score)
    values (v_match.id, v_me, p_mode, p_result, p_my_score, p_opponent_score) on conflict do nothing;
  if not found then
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

-- 협동: 미션과 성공 여부가 같으면 agreed. 점수와 수박 수는 통신이 늦어 조금 다를 수 있어 둘 중 작은 값만 믿는다
create function public.fp_report_coop(p_match_key text, p_partner text, p_mission text, p_success boolean, p_score integer, p_melons integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_opp uuid;
  v_match public.matches;
  v_other public.coop_reports;
begin
  if not private.allow(v_me, 'match', 60, interval '1 hour') then return private.fail('rate_limited'); end if;
  if coalesce(p_match_key !~ '^[A-Za-z0-9_-]{8,64}$', true) or coalesce(p_mission !~ '^[a-z0-9_-]{1,20}$', true) or p_success is null
     or coalesce(p_score not between 0 and 1000000, true) or coalesce(p_melons not between 0 and 99, true) then
    return private.fail('bad_input');
  end if;
  v_opp := private.find(p_partner);
  perform private.lock_pair(v_me, v_opp);
  if v_opp is null or private.blocked(v_me, v_opp) or not private.friends(v_me, v_opp) then return private.fail('not_friends'); end if;
  insert into public.matches (match_key, a_id, b_id, kind) values (p_match_key, least(v_me, v_opp), greatest(v_me, v_opp), 'coop') on conflict do nothing;
  select * into v_match from public.matches where match_key = p_match_key and a_id = least(v_me, v_opp) and b_id = greatest(v_me, v_opp);
  if v_match.kind <> 'coop' then return private.fail('bad_input'); end if;
  insert into public.coop_reports (match_id, reporter_id, mission, success, score, melons)
    values (v_match.id, v_me, p_mission, p_success, p_score, p_melons) on conflict do nothing;
  if not found then
    return private.ok(jsonb_build_object('status', v_match.status, 'verified', false, 'duplicate', true));
  end if;
  select * into v_other from public.coop_reports where match_id = v_match.id and reporter_id = v_opp;
  if found then
    update public.matches set status = case when v_other.mission = p_mission and v_other.success = p_success then 'agreed' else 'disputed' end
      where id = v_match.id returning * into v_match;
  end if;
  return private.ok(jsonb_build_object('status', v_match.status, 'verified', false, 'duplicate', false));
end $$;

-- 내가 보고한 최근 경기. 차단한 사이의 경기는 보이지 않는다
create function public.fp_recent_matches(p_limit integer default 20) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
begin
  return private.ok(coalesce((select jsonb_agg(row_ order by at_ desc) from (
    select m.created_at as at_, jsonb_build_object('kind', m.kind, 'status', m.status, 'at', m.created_at,
      'opponent', private.card(case when m.a_id = v_me then m.b_id else m.a_id end))
      || case when m.kind = 'versus' then jsonb_build_object('mode', r.mode, 'result', r.result, 'myScore', r.my_score, 'opponentScore', r.opponent_score)
         else jsonb_build_object('mode', 'coop', 'mission', c.mission, 'success', c.success, 'score', c.score, 'melons', c.melons) end as row_
    from public.matches m
    left join public.match_reports r on r.match_id = m.id and r.reporter_id = v_me
    left join public.coop_reports c on c.match_id = m.id and c.reporter_id = v_me
    where v_me in (m.a_id, m.b_id) and (r.match_id is not null or c.match_id is not null) and not private.blocked(m.a_id, m.b_id)
    order by m.created_at desc limit least(greatest(coalesce(p_limit, 20), 1), 50)) t), '[]'));
end $$;

/* ---------- 둘의 기록: 두 사람의 보고가 일치한(agreed) 경기만 센다 ---------- */
create function private.pair_stats(p_me uuid, p_other uuid) returns jsonb language sql stable set search_path = '' as $$
  with m as (select * from public.matches where a_id = least(p_me, p_other) and b_id = greatest(p_me, p_other) and status = 'agreed'),
  v as (select r.result from m join public.match_reports r on r.match_id = m.id and r.reporter_id = p_me),
  c as (select x.mission, x.success, least(x.score, y.score) as score, least(x.melons, y.melons) as melons, m.created_at
    from m join public.coop_reports x on x.match_id = m.id and x.reporter_id = p_me join public.coop_reports y on y.match_id = m.id and y.reporter_id = p_other)
  select jsonb_build_object(
    'plays', (select count(*) from m),
    'playDays', (select count(distinct (created_at at time zone 'Asia/Seoul')::date) from m),
    'versus', jsonb_build_object('wins', (select count(*) from v where result = 'win'), 'losses', (select count(*) from v where result = 'loss'), 'draws', (select count(*) from v where result = 'draw')),
    'coop', jsonb_build_object('plays', (select count(*) from c), 'success', (select count(*) from c where success), 'melons', (select coalesce(sum(melons), 0) from c),
      'best', (select jsonb_build_object('mission', mission, 'score', score, 'at', created_at) from c where success order by score desc, created_at limit 1))) $$;

create function public.fp_friend_stats(p_public_id text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  v_id uuid := private.find(p_public_id);
begin
  if v_id is null or private.blocked(v_me, v_id) or not private.friends(v_me, v_id) then return private.fail('not_friends'); end if;
  return private.ok(private.pair_stats(v_me, v_id));
end $$;

-- 단짝은 가족, 친구, 연인 누구나일 수 있으므로 이름은 모두 중립적으로 짓는다
create function public.fp_couple_stats() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.me();
  c public.couples;
  v_other uuid;
  s jsonb;
  a jsonb;
  v_days integer;
  v_done integer;
begin
  select * into c from public.couples where status = 'active' and v_me in (from_id, to_id);
  if not found then return private.fail('no_couple'); end if;
  v_other := case when c.from_id = v_me then c.to_id else c.from_id end;
  s := private.pair_stats(v_me, v_other);
  v_days := (now() at time zone 'Asia/Seoul')::date - (c.accepted_at at time zone 'Asia/Seoul')::date + 1; -- 맺은 날이 1일째
  select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'goal', t.goal, 'now', least(t.have, t.goal), 'done', t.have >= t.goal) order by t.ord), count(*) filter (where t.have >= t.goal)
    into a, v_done
  from (values
    (1, 'play1', '첫 놀이', 1, (s ->> 'plays')::int), (2, 'play10', '열 번의 놀이', 10, (s ->> 'plays')::int), (3, 'play50', '쉰 번의 놀이', 50, (s ->> 'plays')::int),
    (4, 'coop1', '첫 협동 성공', 1, (s #>> '{coop,success}')::int), (5, 'coop10', '손발이 척척', 10, (s #>> '{coop,success}')::int),
    (6, 'melon1', '함께 만든 첫 수박', 1, (s #>> '{coop,melons}')::int), (7, 'melon10', '수박밭 주인', 10, (s #>> '{coop,melons}')::int),
    (8, 'days7', '이레 동안 함께', 7, (s ->> 'playDays')::int), (9, 'since100', '단짝 100일', 100, v_days)
  ) as t (ord, id, name, goal, have);
  return private.ok(s || jsonb_build_object('partner', private.card(v_other), 'since', c.accepted_at, 'days', v_days, 'achievements', a,
    'title', case when v_done >= 8 then '황금 단짝' when v_done >= 5 then '수박 단짝' when v_done >= 2 then '열매 단짝' else '새싹 단짝' end));
end $$;
