-- ─────────────────────────────────────────────────────────────
-- 사주 사이트용 설정
-- MBTI 사이트와 같은 Supabase 프로젝트의 SQL Editor 에서 한 번 실행하세요.
-- 관리자 명단(admins)과 관리자 확인 함수(is_admin)는 MBTI 사이트에서 만든 것을
-- 그대로 씁니다. 이미 있으면 건드리지 않고, 없을 때만 새로 만듭니다.
-- 여러 번 실행해도 기존 기록은 지워지지 않습니다.
-- ─────────────────────────────────────────────────────────────

-- 1) 관리자 명단 (MBTI 사이트에서 이미 만들었다면 그대로 둠)
create table if not exists public.admins (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- 2) 관리자 확인 함수 (없을 때만 만듦)
do $outer$
begin
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'is_admin'
  ) then
    execute $f$
      create function public.is_admin() returns boolean
      language sql stable security definer set search_path = public as $b$
        select exists (
          select 1 from public.admins
          where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        );
      $b$;
    $f$;
  end if;
end
$outer$;
-- 관리자 화면이 로그인 직후 관리자 여부를 묻는 데 쓴다(기존 권한은 건드리지 않고 더하기만 함).
grant execute on function public.is_admin() to authenticated;

-- 3) 사주 기록 표
create table if not exists public.saju_results (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 20),
  gender text not null check (gender in ('M', 'F')),
  calendar text not null check (calendar in ('solar', 'lunar')),
  is_leap boolean not null default false,
  birth_date text not null check (birth_date ~ '^\d{4}-\d{2}-\d{2}$'),
  solar_date date not null,
  birth_time text check (birth_time is null or birth_time ~ '^\d{2}:\d{2}$'),
  region text not null default 'seoul' check (char_length(region) <= 20),
  yajasi boolean not null default false,
  pillars text not null check (char_length(pillars) <= 20),
  day_master text check (char_length(day_master) <= 10)
);
create index if not exists saju_results_created_at_idx on public.saju_results (created_at desc);

-- 한자 이름(선택 입력) — 기존에 표가 이미 있던 경우를 위해 나중에 추가
alter table public.saju_results add column if not exists hanja_name text check (char_length(hanja_name) <= 20);

alter table public.saju_results enable row level security;
revoke all on public.saju_results from anon, authenticated;
grant insert on public.saju_results to anon, authenticated;
grant select, delete on public.saju_results to authenticated;

-- 누구나 등록할 수 있다(읽기는 불가).
drop policy if exists "누구나 등록" on public.saju_results;
create policy "누구나 등록"
  on public.saju_results for insert
  to anon, authenticated
  with check (true);

-- 조회·삭제는 관리자만.
drop policy if exists "관리자 조회" on public.saju_results;
create policy "관리자 조회"
  on public.saju_results for select
  to authenticated
  using (public.is_admin());

drop policy if exists "관리자 삭제" on public.saju_results;
create policy "관리자 삭제"
  on public.saju_results for delete
  to authenticated
  using (public.is_admin());

-- 4) 오늘(한국 시간) 등록 인원 — 이름 등 내용은 내주지 않고 숫자만 돌려준다.
create or replace function public.saju_today_count() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.saju_results
  where created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul');
$$;
revoke all on function public.saju_today_count() from public;
grant execute on function public.saju_today_count() to anon, authenticated;

-- 5) 궁합 기록 표(두 사람 몫을 a_·b_ 접두사로 한 줄에 저장)
create table if not exists public.gunghap_results (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  a_name text not null check (char_length(a_name) between 1 and 20),
  a_gender text not null check (a_gender in ('M', 'F')),
  a_calendar text not null check (a_calendar in ('solar', 'lunar')),
  a_is_leap boolean not null default false,
  a_birth_date text not null check (a_birth_date ~ '^\d{4}-\d{2}-\d{2}$'),
  a_solar_date date not null,
  a_birth_time text check (a_birth_time is null or a_birth_time ~ '^\d{2}:\d{2}$'),
  a_region text not null default 'seoul' check (char_length(a_region) <= 20),
  a_yajasi boolean not null default false,
  a_pillars text not null check (char_length(a_pillars) <= 20),
  a_day_master text check (char_length(a_day_master) <= 10),
  b_name text not null check (char_length(b_name) between 1 and 20),
  b_gender text not null check (b_gender in ('M', 'F')),
  b_calendar text not null check (b_calendar in ('solar', 'lunar')),
  b_is_leap boolean not null default false,
  b_birth_date text not null check (b_birth_date ~ '^\d{4}-\d{2}-\d{2}$'),
  b_solar_date date not null,
  b_birth_time text check (b_birth_time is null or b_birth_time ~ '^\d{2}:\d{2}$'),
  b_region text not null default 'seoul' check (char_length(b_region) <= 20),
  b_yajasi boolean not null default false,
  b_pillars text not null check (char_length(b_pillars) <= 20),
  b_day_master text check (char_length(b_day_master) <= 10)
);
create index if not exists gunghap_results_created_at_idx on public.gunghap_results (created_at desc);

-- 관계 종류(연인·부부/친구·동료/가족) — 기존에 표가 이미 있던 경우를 위해 나중에 추가
alter table public.gunghap_results add column if not exists rel_type text not null default 'romantic'
  check (rel_type in ('romantic', 'friend', 'family'));

alter table public.gunghap_results enable row level security;
revoke all on public.gunghap_results from anon, authenticated;
grant insert on public.gunghap_results to anon, authenticated;
grant select, delete on public.gunghap_results to authenticated;

-- 누구나 등록할 수 있다(읽기는 불가) — 사주 기록 표와 같은 방식.
drop policy if exists "누구나 등록" on public.gunghap_results;
create policy "누구나 등록"
  on public.gunghap_results for insert
  to anon, authenticated
  with check (true);

drop policy if exists "관리자 조회" on public.gunghap_results;
create policy "관리자 조회"
  on public.gunghap_results for select
  to authenticated
  using (public.is_admin());

drop policy if exists "관리자 삭제" on public.gunghap_results;
create policy "관리자 삭제"
  on public.gunghap_results for delete
  to authenticated
  using (public.is_admin());

-- 6) 오늘(한국 시간) 궁합 등록 인원
create or replace function public.gunghap_today_count() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.gunghap_results
  where created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul');
$$;
revoke all on function public.gunghap_today_count() from public;
grant execute on function public.gunghap_today_count() to anon, authenticated;

-- 7) 손금 기록 표 — 사진은 절대 담지 않는다. AI가 사진을 보고 낸 풀이 '글'만 저장한다.
create table if not exists public.sonkeum_results (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 20),
  handedness text not null check (handedness in ('right', 'left')),
  hand_count smallint not null check (hand_count in (1, 2)),
  birth_date text check (birth_date is null or birth_date ~ '^\d{4}-\d{2}-\d{2}$'),
  saju_note text check (saju_note is null or char_length(saju_note) <= 200),
  reading_text text not null check (char_length(reading_text) <= 8000)
);
create index if not exists sonkeum_results_created_at_idx on public.sonkeum_results (created_at desc);

alter table public.sonkeum_results enable row level security;
revoke all on public.sonkeum_results from anon, authenticated;
grant insert on public.sonkeum_results to anon, authenticated;
grant select, delete on public.sonkeum_results to authenticated;

drop policy if exists "누구나 등록" on public.sonkeum_results;
create policy "누구나 등록"
  on public.sonkeum_results for insert
  to anon, authenticated
  with check (true);

drop policy if exists "관리자 조회" on public.sonkeum_results;
create policy "관리자 조회"
  on public.sonkeum_results for select
  to authenticated
  using (public.is_admin());

drop policy if exists "관리자 삭제" on public.sonkeum_results;
create policy "관리자 삭제"
  on public.sonkeum_results for delete
  to authenticated
  using (public.is_admin());

-- 8) 오늘(한국 시간) 손금 등록 인원 — sonkeum-read 함수가 하루 이용 한도를 확인할 때도 이 함수를 씁니다.
create or replace function public.sonkeum_today_count() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.sonkeum_results
  where created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul');
$$;
revoke all on function public.sonkeum_today_count() from public;
grant execute on function public.sonkeum_today_count() to anon, authenticated;

-- 9) 자미두수 기록 표
create table if not exists public.jami_results (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 20),
  gender text not null check (gender in ('M', 'F')),
  calendar text not null check (calendar in ('solar', 'lunar')),
  is_leap boolean not null default false,
  birth_date text not null check (birth_date ~ '^\d{4}-\d{2}-\d{2}$'),
  birth_time text not null check (birth_time ~ '^\d{2}:\d{2}$'),
  five_elements_class text,
  soul_palace text
);
create index if not exists jami_results_created_at_idx on public.jami_results (created_at desc);

alter table public.jami_results enable row level security;
revoke all on public.jami_results from anon, authenticated;
grant insert on public.jami_results to anon, authenticated;
grant select, delete on public.jami_results to authenticated;

drop policy if exists "누구나 등록" on public.jami_results;
create policy "누구나 등록"
  on public.jami_results for insert
  to anon, authenticated
  with check (true);

drop policy if exists "관리자 조회" on public.jami_results;
create policy "관리자 조회"
  on public.jami_results for select
  to authenticated
  using (public.is_admin());

drop policy if exists "관리자 삭제" on public.jami_results;
create policy "관리자 삭제"
  on public.jami_results for delete
  to authenticated
  using (public.is_admin());

-- 10) 오늘(한국 시간) 자미두수 등록 인원
create or replace function public.jami_today_count() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.jami_results
  where created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul');
$$;
revoke all on function public.jami_today_count() from public;
grant execute on function public.jami_today_count() to anon, authenticated;

-- 11) 토정비결 기록 표: 누구나 등록만 가능, 조회·삭제는 관리자만
create table if not exists public.tojeong_results (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 20),
  calendar text not null check (calendar in ('solar', 'lunar')),
  is_leap boolean not null default false,
  birth_date text not null check (birth_date ~ '^\d{4}-\d{2}-\d{2}$'),
  target_year integer not null check (target_year between 1900 and 2100),
  gwae text not null check (gwae ~ '^[1-8][1-6][1-3]$')
);
create index if not exists tojeong_results_created_at_idx on public.tojeong_results (created_at desc);

alter table public.tojeong_results enable row level security;
revoke all on public.tojeong_results from anon, authenticated;
grant insert on public.tojeong_results to anon, authenticated;
grant select, delete on public.tojeong_results to authenticated;

drop policy if exists "누구나 등록" on public.tojeong_results;
create policy "누구나 등록"
  on public.tojeong_results for insert
  to anon, authenticated
  with check (true);

drop policy if exists "관리자 조회" on public.tojeong_results;
create policy "관리자 조회"
  on public.tojeong_results for select
  to authenticated
  using (public.is_admin());

drop policy if exists "관리자 삭제" on public.tojeong_results;
create policy "관리자 삭제"
  on public.tojeong_results for delete
  to authenticated
  using (public.is_admin());

-- 12) 오늘(한국 시간) 토정비결 등록 인원
create or replace function public.tojeong_today_count() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.tojeong_results
  where created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul');
$$;
revoke all on function public.tojeong_today_count() from public;
grant execute on function public.tojeong_today_count() to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 관리자 주소는 MBTI 사이트 때 이미 등록했다면 다시 넣을 필요가 없습니다.
-- 확인:  select email from public.admins;
-- 새로 등록할 때만 아래 한 줄을 따로 실행하세요(저장소에는 올리지 마세요).
--   insert into public.admins (email) values ('여기에-관리자-주소') on conflict (email) do nothing;
-- ─────────────────────────────────────────────────────────────
