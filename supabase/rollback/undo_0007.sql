-- 0007을 되돌린다: 오류 알림을 그만 받고 모은 것을 지운다. 게임 기록과 계정에는 영향이 없다
drop function if exists public.fp_report_error(integer, text, text, text, text);
drop table if exists public.error_reports;
