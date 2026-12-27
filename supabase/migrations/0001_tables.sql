-- 후르츠팡팡 계정: 표와 접근 규칙
-- 원칙: 모든 표는 RLS를 켜고 기본은 거부. 로그인한 사람은 "자기 줄"을 읽을 수만 있다.
-- 쓰기는 전부 0002~0003의 함수로만 한다. 다른 사람의 내부 uuid는 밖으로 나가지 않는다.

create schema if not exists private; -- API로 노출되지 않는 내부용
revoke all on schema private from public, anon, authenticated;

-- 공개 프로필. 남에게 보이는 것은 public_id, nickname, rep_fruit, level 네 가지뿐이다
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  public_id text not null unique check (public_id ~ '^FP-[0-9]{8}$'),
  nickname text not null default '과일친구' check (char_length(nickname) between 1 and 10),
  rep_fruit smallint not null default 0 check (rep_fruit between 0 and 10),
  level integer not null default 1 check (level >= 1), -- 서버만 바꾼다. 아직 올리는 기능은 없다
  created_at timestamptz not null default now()
);

-- 비공개 프로필. 본인만 읽고, 본인도 고칠 수 없다. 확인된 승수와 보상은 서버(service_role)만 쓴다
create table public.private_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  wins integer not null default 0 check (wins >= 0),
  rewards jsonb not null default '{}'::jsonb check (jsonb_typeof(rewards) = 'object'),
  updated_at timestamptz not null default now()
);

create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (from_id <> to_id)
);
create unique index friend_requests_one_pending on public.friend_requests (least(from_id, to_id), greatest(from_id, to_id)) where status = 'pending';
create index friend_requests_from on public.friend_requests (from_id);
create index friend_requests_to on public.friend_requests (to_id);

-- 한 쌍에 한 줄: 항상 a_id < b_id
create table public.friendships (
  a_id uuid not null references public.profiles (id) on delete cascade,
  b_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a_id, b_id),
  check (a_id < b_id)
);
create index friendships_b on public.friendships (b_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);

-- 단짝: from_id가 신청하고 to_id가 받아들여야 active가 된다
create table public.couples (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active', 'declined', 'cancelled', 'released')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  ended_at timestamptz,
  check (from_id <> to_id),
  check (status <> 'active' or accepted_at is not null)
);
create unique index couples_one_open on public.couples (least(from_id, to_id), greatest(from_id, to_id)) where status in ('pending', 'active');
create unique index couples_one_active_from on public.couples (from_id) where status = 'active';
create unique index couples_one_active_to on public.couples (to_id) where status = 'active';
create index couples_from on public.couples (from_id);
create index couples_to on public.couples (to_id);

create table public.presence (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null check (status in ('online', 'playing', 'offline')),
  updated_at timestamptz not null default now()
);

-- 한 사람이 같은 친구에게 보낸 초대는 마지막 것 하나만 남는다
create table public.room_invites (
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  room_code text not null check (room_code ~ '^[A-Z0-9]{4,8}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (from_id, to_id),
  check (from_id <> to_id),
  check (expires_at > created_at and expires_at <= created_at + interval '1 hour')
);
create index room_invites_to on public.room_invites (to_id);

-- P2P 경기 결과. 서버가 확인한 것이 아니므로 verified는 언제나 false이고,
-- 공식 순위나 보상(private_profiles)에 절대 쓰지 않는다
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  match_key text not null check (match_key ~ '^[A-Za-z0-9_-]{8,64}$'),
  a_id uuid not null references public.profiles (id) on delete cascade,
  b_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'one_sided' check (status in ('one_sided', 'agreed', 'disputed')),
  verified boolean not null default false check (verified = false),
  created_at timestamptz not null default now(),
  unique (a_id, b_id, match_key),
  check (a_id < b_id)
);
create index matches_b on public.matches (b_id);
create table public.match_reports (
  match_id uuid not null references public.matches (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  mode text not null check (mode ~ '^[a-z0-9_-]{1,20}$'),
  result text not null check (result in ('win', 'loss', 'draw')),
  my_score integer not null check (my_score between 0 and 10000000),
  opponent_score integer not null check (opponent_score between 0 and 10000000),
  created_at timestamptz not null default now(),
  primary key (match_id, reporter_id)
);
create index match_reports_reporter on public.match_reports (reporter_id);

-- 도감에서 발견한 것. 본인 기기가 말한 값이라 보상 근거로 쓰지 않는다
create table public.discoveries (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item text not null check (item ~ '^[a-z0-9:_-]{1,40}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, item)
);

-- 손님 기록 가져오기. 기기마다 한 번. 받은 원본은 어떤 경우에도 지우거나 고치지 않는다
create table public.guest_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  device_id text not null check (device_id ~ '^[A-Za-z0-9_-]{8,64}$'),
  version integer not null check (version between 1 and 1000),
  save jsonb not null check (jsonb_typeof(save) = 'object'),
  status text not null check (status in ('imported', 'pending', 'kept_server')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (user_id, device_id)
);
-- 지금 쓰는 저장. 다른 저장으로 바뀌기 전 것은 save_backups에 남는다
create table public.saves (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  version integer not null check (version between 1 and 1000),
  save jsonb not null check (jsonb_typeof(save) = 'object'),
  updated_at timestamptz not null default now()
);
create table public.save_backups (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  version integer not null,
  save jsonb not null,
  created_at timestamptz not null default now()
);
create index save_backups_user on public.save_backups (user_id);

-- 너무 잦은 요청을 막는 횟수 기록
create table public.rate_counters (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  window_start timestamptz not null default now(),
  n integer not null default 1,
  primary key (user_id, action)
);

-- 내부 uuid와 공개 ID는 누구도(서버 관리 작업 포함) 바꾸지 못한다
create function private.keep_ids() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.id is distinct from old.id or new.public_id is distinct from old.public_id then
    raise exception 'public_id is immutable';
  end if;
  return new;
end $$;
create trigger profiles_keep_ids before update on public.profiles for each row execute function private.keep_ids();

-- RLS: 모두 켠다. 정책이 없는 표는 아무도 직접 읽지 못한다
alter table public.profiles enable row level security;
alter table public.private_profiles enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.couples enable row level security;
alter table public.presence enable row level security;
alter table public.room_invites enable row level security;
alter table public.matches enable row level security;
alter table public.match_reports enable row level security;
alter table public.discoveries enable row level security;
alter table public.guest_imports enable row level security;
alter table public.saves enable row level security;
alter table public.save_backups enable row level security;
alter table public.rate_counters enable row level security;

-- Supabase는 새 표의 모든 권한을 anon과 authenticated에게 자동으로 주므로 명시적으로 거둔다
revoke all on public.profiles, public.private_profiles, public.friend_requests, public.friendships, public.blocks,
  public.couples, public.presence, public.room_invites, public.matches, public.match_reports, public.discoveries,
  public.guest_imports, public.saves, public.save_backups, public.rate_counters
  from public, anon, authenticated;
revoke all on sequence public.save_backups_id_seq from public, anon, authenticated;

grant select on public.profiles, public.private_profiles, public.presence, public.match_reports,
  public.discoveries, public.guest_imports, public.saves, public.save_backups to authenticated;
create policy own_read on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_read on public.private_profiles for select to authenticated using (user_id = (select auth.uid()));
create policy own_read on public.presence for select to authenticated using (user_id = (select auth.uid()));
create policy own_read on public.match_reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy own_read on public.discoveries for select to authenticated using (user_id = (select auth.uid()));
create policy own_read on public.guest_imports for select to authenticated using (user_id = (select auth.uid()));
create policy own_read on public.saves for select to authenticated using (user_id = (select auth.uid()));
create policy own_read on public.save_backups for select to authenticated using (user_id = (select auth.uid()));
