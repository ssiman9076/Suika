-- 후르츠팡팡: 오류 알림. 게임에서 오류가 나면 무엇이 잘못됐는지만 적는다.
-- 누구인지는 적지 않는다: 계정, 닉네임, 방 코드, 인터넷 주소 없음. 같은 오류는 하루에 한 줄로 묶어 횟수만 센다

create table public.error_reports (
  day date not null,
  ver integer not null check (ver between 1 and 100000), -- 게임 버전(28 = suika-v28)
  sig text not null, -- 같은 오류를 묶는 이름
  msg text not null check (char_length(msg) <= 200),
  place text not null default '' check (char_length(place) <= 300), -- 파일과 줄
  screen text not null default '' check (char_length(screen) <= 20), -- 어느 화면에서
  device text not null default '' check (char_length(device) <= 60), -- '아이폰 18_5 · Safari 18' 정도
  n integer not null default 1,
  last_at timestamptz not null default now(),
  primary key (day, ver, sig)
);
alter table public.error_reports enable row level security;
revoke all on public.error_reports from public, anon, authenticated;
grant select on public.error_reports to service_role;

-- 로그인하지 않아도 부를 수 있는 단 하나의 함수. 쓰기만 하고 아무것도 돌려주지 않는다.
-- 하루에 서로 다른 오류 200가지까지만 받고, 60일이 지난 것은 지운다
create function public.fp_report_error(p_ver integer, p_msg text, p_place text default '', p_screen text default '', p_device text default '')
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'Asia/Seoul')::date;
  v_msg text := left(btrim(coalesce(p_msg, '')), 200);
  v_place text := left(btrim(coalesce(p_place, '')), 300);
  v_sig text := md5(v_msg || '|' || v_place);
begin
  if p_ver is null or p_ver not between 1 and 100000 or v_msg = '' then return; end if;
  update public.error_reports set n = least(n + 1, 1000000), last_at = now() where day = v_day and ver = p_ver and sig = v_sig;
  if found then return; end if;
  if (select count(*) from public.error_reports where day = v_day) >= 200 then return; end if;
  delete from public.error_reports where day < v_day - 60;
  insert into public.error_reports (day, ver, sig, msg, place, screen, device)
  values (v_day, p_ver, v_sig, v_msg, v_place, left(coalesce(p_screen, ''), 20), left(coalesce(p_device, ''), 60))
  on conflict (day, ver, sig) do update set n = least(public.error_reports.n + 1, 1000000), last_at = now();
end $$;
revoke all on function public.fp_report_error(integer, text, text, text, text) from public;
grant execute on function public.fp_report_error(integer, text, text, text, text) to anon, authenticated;
