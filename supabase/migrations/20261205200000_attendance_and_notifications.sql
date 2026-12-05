-- হাজিরা (Attendance) + বার্তা (Notifications) মাইগ্রেশন।
-- Supabase Dashboard > SQL Editor-এ পুরোটা একসাথে পেস্ট করে Run করুন।
-- আগের "teacher_panel_and_admin_clear_data" মাইগ্রেশন আগে চালানো থাকতে হবে।
-- বারবার চালালেও সমস্যা নেই (idempotent)।
begin;

-- ─────────────────────────────────────────────
-- ১. বার্তা (in-app notifications) টেবিল
--    প্রতিটি বার্তা একজন নির্দিষ্ট ব্যবহারকারীর। dedupe_key দিয়ে একই বার্তা দুইবার তৈরি হয় না।
-- ─────────────────────────────────────────────
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  dedupe_key text,
  created_at timestamptz not null default now()
);

create unique index if not exists notifications_user_dedupe_idx
  on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "users read own notifications" on public.notifications;
create policy "users read own notifications" on public.notifications
  for select to authenticated
  using (user_id = auth.uid());

-- নিজের বার্তা মুছতে পারবে (লেখা/বদলানো শুধু ডাটাবেজ ফাংশন দিয়ে)
drop policy if exists "users delete own notifications" on public.notifications;
create policy "users delete own notifications" on public.notifications
  for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.notifications from anon;
grant select, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;

-- ─────────────────────────────────────────────
-- ২. হাজিরা টেবিল
-- ─────────────────────────────────────────────
-- প্রতি শিক্ষার্থীর প্রতিদিনের একটি রেকর্ড
create table if not exists public.attendance_records (
  id bigint generated always as identity primary key,
  student_id bigint not null references public.students(id) on delete cascade,
  class_name text not null,
  attendance_date date not null,
  status text not null check (status in ('present', 'absent', 'late', 'leave')),
  note text,
  marked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, attendance_date)
);
create index if not exists attendance_records_class_date_idx
  on public.attendance_records (class_name, attendance_date);

-- কোন শ্রেণির হাজিরা কোন দিন কে জমা দিয়েছে (শ্রেণিভিত্তিক সারাংশ)
create table if not exists public.attendance_sessions (
  id bigint generated always as identity primary key,
  class_name text not null,
  attendance_date date not null,
  taken_by uuid references public.profiles(id) on delete set null,
  taken_at timestamptz not null default now(),
  total_count int not null default 0,
  present_count int not null default 0,
  absent_count int not null default 0,
  late_count int not null default 0,
  leave_count int not null default 0,
  unique (class_name, attendance_date)
);

-- ছুটির দিন (হাজিরা লাগবে না, অনুপস্থিতির বার্তাও যাবে না)
create table if not exists public.attendance_holidays (
  holiday_date date primary key,
  reason text,
  created_at timestamptz not null default now()
);

alter table public.attendance_records enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_holidays enable row level security;

-- রেকর্ড: অ্যাডমিন সব দেখবে ও বদলাবে; হিসাবরক্ষক/ভিউয়ার শুধু দেখবে;
-- শিক্ষক শুধু নিজের শ্রেণির রেকর্ড দেখবে। শিক্ষকের লেখা শুধু নিচের সুরক্ষিত ফাংশন দিয়ে।
drop policy if exists "admin manage attendance_records" on public.attendance_records;
create policy "admin manage attendance_records" on public.attendance_records
  for all to authenticated
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

drop policy if exists "staff read attendance_records" on public.attendance_records;
create policy "staff read attendance_records" on public.attendance_records
  for select to authenticated
  using (public.get_my_role() in ('accountant', 'viewer'));

drop policy if exists "teacher read own class attendance_records" on public.attendance_records;
create policy "teacher read own class attendance_records" on public.attendance_records
  for select to authenticated
  using (public.get_my_role() = 'teacher' and public.teacher_can_access_class(class_name));

drop policy if exists "admin manage attendance_sessions" on public.attendance_sessions;
create policy "admin manage attendance_sessions" on public.attendance_sessions
  for all to authenticated
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

drop policy if exists "staff read attendance_sessions" on public.attendance_sessions;
create policy "staff read attendance_sessions" on public.attendance_sessions
  for select to authenticated
  using (public.get_my_role() in ('accountant', 'viewer'));

drop policy if exists "teacher read own class attendance_sessions" on public.attendance_sessions;
create policy "teacher read own class attendance_sessions" on public.attendance_sessions
  for select to authenticated
  using (public.get_my_role() = 'teacher' and public.teacher_can_access_class(class_name));

-- ছুটির তালিকা: সব লগইন ব্যবহারকারী দেখবে, শুধু অ্যাডমিন বদলাবে
drop policy if exists "read attendance_holidays" on public.attendance_holidays;
create policy "read attendance_holidays" on public.attendance_holidays
  for select to authenticated
  using (public.get_my_role() in ('admin', 'accountant', 'viewer', 'teacher'));

drop policy if exists "admin manage attendance_holidays" on public.attendance_holidays;
create policy "admin manage attendance_holidays" on public.attendance_holidays
  for all to authenticated
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

revoke all on public.attendance_records, public.attendance_sessions, public.attendance_holidays from anon;
grant select, insert, update, delete on public.attendance_records to authenticated;
grant select, insert, update, delete on public.attendance_sessions to authenticated;
grant select, insert, update, delete on public.attendance_holidays to authenticated;
grant all on public.attendance_records, public.attendance_sessions, public.attendance_holidays to service_role;

-- ─────────────────────────────────────────────
-- ৩. ডিফল্ট সেটিংস (অ্যাডমিন চাইলে app_settings-এ বদলাতে পারবে)
--    attendance_deadline        : এই সময়ের মধ্যে হাজিরা না তুললে "হাজিরা তোলা হয়নি" বার্তা যাবে (ঢাকার সময়)
--    attendance_weekly_holidays : সাপ্তাহিক ছুটি, কমা দিয়ে (0=রবি ... 5=শুক্র, 6=শনি)
--    attendance_edit_days       : শিক্ষক কত দিন আগের হাজিরা সংশোধন করতে পারবে
-- ─────────────────────────────────────────────
insert into public.app_settings (key, value)
select 'attendance_deadline', '10:00'
where not exists (select 1 from public.app_settings where key = 'attendance_deadline');

insert into public.app_settings (key, value)
select 'attendance_weekly_holidays', '5'
where not exists (select 1 from public.app_settings where key = 'attendance_weekly_holidays');

insert into public.app_settings (key, value)
select 'attendance_edit_days', '3'
where not exists (select 1 from public.app_settings where key = 'attendance_edit_days');

-- ─────────────────────────────────────────────
-- ৪. সাহায্যকারী ফাংশন
-- ─────────────────────────────────────────────
-- ঢাকার আজকের তারিখ
create or replace function public.dhaka_today()
returns date
language sql
stable
as $$
  select (now() at time zone 'Asia/Dhaka')::date;
$$;

-- এই দিনটি কি ছুটি? (সাপ্তাহিক ছুটি বা তালিকাভুক্ত ছুটি)
create or replace function public.is_attendance_holiday(p_date date)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_weekly text;
begin
  select value into v_weekly from public.app_settings where key = 'attendance_weekly_holidays';
  v_weekly := coalesce(v_weekly, '5');

  if extract(dow from p_date)::int::text = any (string_to_array(replace(v_weekly, ' ', ''), ',')) then
    return true;
  end if;

  return exists (select 1 from public.attendance_holidays where holiday_date = p_date);
end;
$$;

-- বার্তার জন্য: এই শ্রেণির দায়িত্বে থাকা সক্রিয় শিক্ষকদের আইডি
create or replace function public.class_teacher_ids(p_class text)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select tc.teacher_id
  from public.teacher_classes tc
  join public.profiles p on p.id = tc.teacher_id
  where tc.class_name = p_class
    and p.role = 'teacher'
    and coalesce(p.is_held, false) = false;
$$;

-- ─────────────────────────────────────────────
-- ৫. শিক্ষকের হাজিরা জমা (অ্যাডমিনও ব্যবহার করতে পারবে)
--    p_entries: [{"student_id": 12, "status": "present|absent|late|leave", "note": "..."}]
--    - শিক্ষক শুধু নিজের শ্রেণির, সর্বোচ্চ attendance_edit_days দিন আগে পর্যন্ত, ভবিষ্যতের তারিখ নয়
--    - জমা হলে: সেশন সারাংশ সংরক্ষণ, "হাজিরা তোলা হয়নি" বার্তা মুছে যায়,
--      অনুপস্থিত থাকলে অ্যাডমিন ও শ্রেণি শিক্ষকের কাছে বার্তা যায়
-- ─────────────────────────────────────────────
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('submit_attendance', 'run_attendance_checks', 'attendance_month_summary')
  loop
    execute 'drop function ' || r.sig;
  end loop;
end;
$$;

create or replace function public.submit_attendance(p_class text, p_date date, p_entries jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := public.get_my_role();
  v_uid uuid := auth.uid();
  v_today date := public.dhaka_today();
  v_edit_days int;
  v_total int := 0;
  v_present int := 0;
  v_absent int := 0;
  v_late int := 0;
  v_leave int := 0;
  v_expected int;
  v_class_ok boolean;
  v_names text;
  v_taker text;
  v_admin uuid;
  v_teacher uuid;
  v_date_bn text;
  v_title text;
  v_body text;
begin
  if v_uid is null or v_role not in ('admin', 'teacher') then
    raise exception 'হাজিরা তোলার অনুমতি নেই';
  end if;

  if p_class is null or trim(p_class) = '' then
    raise exception 'শ্রেণি দেওয়া হয়নি';
  end if;

  if v_role = 'teacher' and not public.teacher_can_access_class(p_class) then
    raise exception 'এই শ্রেণির হাজিরা তোলার অনুমতি আপনার নেই';
  end if;

  if p_date is null or p_date > v_today then
    raise exception 'ভবিষ্যতের তারিখে হাজিরা তোলা যাবে না';
  end if;

  if v_role = 'teacher' then
    select coalesce(nullif(value, '')::int, 3) into v_edit_days
    from public.app_settings where key = 'attendance_edit_days';
    v_edit_days := coalesce(v_edit_days, 3);
    if p_date < v_today - v_edit_days then
      raise exception 'এত আগের হাজিরা শিক্ষক বদলাতে পারবেন না, অ্যাডমিনের সাথে যোগাযোগ করুন';
    end if;
  end if;

  if public.is_attendance_holiday(p_date) then
    raise exception 'এই দিনটি ছুটির দিন, হাজিরা তোলা যাবে না';
  end if;

  if jsonb_typeof(p_entries) is distinct from 'array' or jsonb_array_length(p_entries) = 0 then
    raise exception 'কোনো শিক্ষার্থীর হাজিরা পাঠানো হয়নি';
  end if;

  -- শ্রেণির সব সক্রিয় শিক্ষার্থীর হাজিরাই একসাথে দিতে হবে (কেউ বাদ গেলে আটকাবে)
  select count(*) into v_expected
  from public.students
  where class_name = p_class
    and status = 'active'
    and coalesce(is_deleted, false) = false;

  -- আবদ্ধ ইনপুট: শুধু এই শ্রেণির সক্রিয় শিক্ষার্থী ও বৈধ status গ্রহণ
  drop table if exists _att_in;
  create temp table _att_in on commit drop as
  select distinct on (s.id)
         s.id as student_id,
         e->>'status' as status,
         nullif(trim(coalesce(e->>'note', '')), '') as note,
         s.name as student_name
  from jsonb_array_elements(p_entries) e
  join public.students s on s.id = nullif(e->>'student_id', '')::bigint
  where s.class_name = p_class
    and s.status = 'active'
    and coalesce(s.is_deleted, false) = false
    and e->>'status' in ('present', 'absent', 'late', 'leave')
  order by s.id;

  select count(*) into v_total from _att_in;
  if v_total = 0 then
    raise exception 'বৈধ কোনো শিক্ষার্থীর হাজিরা পাওয়া যায়নি';
  end if;
  if v_total <> v_expected then
    raise exception 'শ্রেণির সব শিক্ষার্থীর হাজিরা দিতে হবে (প্রয়োজন %, পাওয়া গেছে %)', v_expected, v_total;
  end if;

  insert into public.attendance_records
    (student_id, class_name, attendance_date, status, note, marked_by, updated_at)
  select student_id, p_class, p_date, status, note, v_uid, now()
  from _att_in
  on conflict (student_id, attendance_date) do update
    set status = excluded.status,
        note = excluded.note,
        class_name = excluded.class_name,
        marked_by = excluded.marked_by,
        updated_at = now();

  select
    count(*) filter (where status = 'present'),
    count(*) filter (where status = 'absent'),
    count(*) filter (where status = 'late'),
    count(*) filter (where status = 'leave')
  into v_present, v_absent, v_late, v_leave
  from _att_in;

  insert into public.attendance_sessions
    (class_name, attendance_date, taken_by, taken_at, total_count, present_count, absent_count, late_count, leave_count)
  values
    (p_class, p_date, v_uid, now(), v_total, v_present, v_absent, v_late, v_leave)
  on conflict (class_name, attendance_date) do update
    set taken_by = excluded.taken_by,
        taken_at = now(),
        total_count = excluded.total_count,
        present_count = excluded.present_count,
        absent_count = excluded.absent_count,
        late_count = excluded.late_count,
        leave_count = excluded.leave_count;

  -- হাজিরা তোলা হয়ে গেছে, তাই "হাজিরা তোলা হয়নি" বার্তা সরিয়ে ফেলা
  delete from public.notifications
  where dedupe_key = 'att-missing:' || p_class || ':' || p_date::text;

  -- অনুপস্থিত থাকলে বার্তা (আগের একই দিনের বার্তা নতুন করে বসানো, যেন সংশোধনেও ঠিক থাকে)
  delete from public.notifications
  where dedupe_key = 'att-absent:' || p_class || ':' || p_date::text;

  if v_absent > 0 then
    select string_agg(student_name, ', ' order by student_name)
    into v_names
    from (select student_name from _att_in where status = 'absent' order by student_name limit 15) x;
    if v_absent > 15 then
      v_names := v_names || ' ও আরো ' || (v_absent - 15) || ' জন';
    end if;

    select coalesce(full_name, email, 'শিক্ষক') into v_taker from public.profiles where id = v_uid;
    v_date_bn := to_char(p_date, 'DD/MM/YYYY');
    v_title := p_class || ' শ্রেণি: ' || v_absent || ' জন অনুপস্থিত (' || v_date_bn || ')';
    v_body := 'অনুপস্থিত: ' || v_names || ' · হাজিরা নিয়েছেন: ' || v_taker;

    for v_admin in select id from public.profiles where role = 'admin' and coalesce(is_held, false) = false loop
      insert into public.notifications (user_id, type, title, body, link, dedupe_key)
      values (v_admin, 'absent', v_title, v_body,
              '/admin/attendance?date=' || p_date::text || '&class=' || p_class,
              'att-absent:' || p_class || ':' || p_date::text)
      on conflict do nothing;
    end loop;

    for v_teacher in select * from public.class_teacher_ids(p_class) loop
      insert into public.notifications (user_id, type, title, body, link, dedupe_key)
      values (v_teacher, 'absent', v_title, v_body,
              '/teacher/attendance?date=' || p_date::text || '&class=' || p_class,
              'att-absent:' || p_class || ':' || p_date::text)
      on conflict do nothing;
    end loop;
  end if;

  return jsonb_build_object(
    'total', v_total, 'present', v_present, 'absent', v_absent, 'late', v_late, 'leave', v_leave
  );
end;
$$;

-- ─────────────────────────────────────────────
-- ৬. "হাজিরা তোলা হয়নি" যাচাই (বারবার ডাকলেও একই বার্তা একবারই তৈরি হয়)
--    - আজ: সময়সীমা (attendance_deadline) পার হলে
--    - গত ৭ দিন: ছুটি নয় এমন দিনে যেসব শ্রেণির হাজিরা জমা পড়েনি
--    অ্যাপ খুললেই এটি নিজে নিজে চলে। চাইলে নিচের pg_cron অংশ চালু করে নির্দিষ্ট সময়েও চালানো যায়।
-- ─────────────────────────────────────────────
create or replace function public.run_attendance_checks()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := public.dhaka_today();
  v_now_time time := (now() at time zone 'Asia/Dhaka')::time;
  v_deadline time;
  v_day date;
  v_class text;
  v_admin uuid;
  v_teacher uuid;
  v_created int := 0;
  v_rows int;
  v_title text;
  v_body text;
begin
  if auth.uid() is null then
    -- cron / SQL Editor থেকে চালালেও কাজ করবে
    null;
  elsif public.get_my_role() is null then
    return 0;
  end if;

  select coalesce(nullif(value, '')::time, '10:00'::time) into v_deadline
  from public.app_settings where key = 'attendance_deadline';
  v_deadline := coalesce(v_deadline, '10:00'::time);

  for v_day in select v_today - n from generate_series(0, 7) n order by 1 loop
    if public.is_attendance_holiday(v_day) then
      continue;
    end if;
    if v_day = v_today and v_now_time < v_deadline then
      continue;
    end if;

    -- যে শ্রেণিতে সক্রিয় শিক্ষক বরাদ্দ আছে, সক্রিয় শিক্ষার্থী আছে, কিন্তু হাজিরা জমা পড়েনি
    for v_class in
      select distinct tc.class_name
      from public.teacher_classes tc
      join public.profiles p on p.id = tc.teacher_id
      where p.role = 'teacher'
        and coalesce(p.is_held, false) = false
        and exists (
          select 1 from public.students s
          where s.class_name = tc.class_name
            and s.status = 'active'
            and coalesce(s.is_deleted, false) = false
            and (s.admission_date is null or s.admission_date <= v_day)
        )
        and not exists (
          select 1 from public.attendance_sessions a
          where a.class_name = tc.class_name and a.attendance_date = v_day
        )
    loop
      v_title := v_class || ' শ্রেণির হাজিরা তোলা হয়নি (' || to_char(v_day, 'DD/MM/YYYY') || ')';
      v_body := 'এই শ্রেণির শিক্ষক এখনো হাজিরা জমা দেননি।';

      for v_admin in select id from public.profiles where role = 'admin' and coalesce(is_held, false) = false loop
        insert into public.notifications (user_id, type, title, body, link, dedupe_key)
        values (v_admin, 'missing', v_title,
                v_body || ' শিক্ষক: ' || coalesce((
                  select string_agg(coalesce(p.full_name, p.email, ''), ', ')
                  from public.class_teacher_ids(v_class) t
                  join public.profiles p on p.id = t
                ), '—'),
                '/admin/attendance?date=' || v_day::text || '&class=' || v_class,
                'att-missing:' || v_class || ':' || v_day::text)
        on conflict do nothing;
        get diagnostics v_rows = row_count;
        v_created := v_created + v_rows;
      end loop;

      for v_teacher in select * from public.class_teacher_ids(v_class) loop
        insert into public.notifications (user_id, type, title, body, link, dedupe_key)
        values (v_teacher, 'missing', v_title,
                'আপনি এই শ্রেণির হাজিরা এখনো জমা দেননি। দয়া করে এখনই হাজিরা তুলুন।',
                '/teacher/attendance?date=' || v_day::text || '&class=' || v_class,
                'att-missing:' || v_class || ':' || v_day::text)
        on conflict do nothing;
        get diagnostics v_rows = row_count;
        v_created := v_created + v_rows;
      end loop;
    end loop;
  end loop;

  -- ৩০ দিনের বেশি পুরনো বার্তা পরিষ্কার
  delete from public.notifications where created_at < now() - interval '30 days';

  return v_created;
end;
$$;

-- ─────────────────────────────────────────────
-- ৭. মাসিক হাজিরা সারাংশ (শ্রেণি + মাস অনুযায়ী প্রতি শিক্ষার্থীর হিসাব)
-- ─────────────────────────────────────────────
create or replace function public.attendance_month_summary(p_class text, p_year int, p_month int)
returns table (
  student_id bigint,
  present_days int,
  absent_days int,
  late_days int,
  leave_days int
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := public.get_my_role();
  v_from date := make_date(p_year, p_month, 1);
  v_to date := (make_date(p_year, p_month, 1) + interval '1 month - 1 day')::date;
begin
  if v_role = 'teacher' then
    if not public.teacher_can_access_class(p_class) then
      raise exception 'এই শ্রেণির হাজিরা দেখার অনুমতি আপনার নেই';
    end if;
  elsif v_role is null or v_role not in ('admin', 'accountant', 'viewer') then
    raise exception 'অনুমতি নেই';
  end if;

  return query
  select r.student_id,
         count(*) filter (where r.status = 'present')::int,
         count(*) filter (where r.status = 'absent')::int,
         count(*) filter (where r.status = 'late')::int,
         count(*) filter (where r.status = 'leave')::int
  from public.attendance_records r
  where r.class_name = p_class
    and r.attendance_date between v_from and v_to
  group by r.student_id;
end;
$$;

revoke all on function public.submit_attendance(text, date, jsonb) from public, anon;
revoke all on function public.run_attendance_checks() from public, anon;
revoke all on function public.attendance_month_summary(text, int, int) from public, anon;
revoke all on function public.class_teacher_ids(text) from public, anon, authenticated;
grant execute on function public.submit_attendance(text, date, jsonb) to authenticated;
grant execute on function public.run_attendance_checks() to authenticated;
grant execute on function public.attendance_month_summary(text, int, int) to authenticated;
grant execute on function public.dhaka_today() to authenticated;
grant execute on function public.is_attendance_holiday(date) to authenticated;

-- ─────────────────────────────────────────────
-- ৮. (ঐচ্ছিক) নির্দিষ্ট সময়ে নিজে নিজে যাচাই চালানো — pg_cron চালু থাকলে
--    Dashboard > Database > Extensions থেকে pg_cron চালু করে নিচের লাইনের মন্তব্য (--) সরিয়ে Run করুন।
--    ঢাকা সময় সকাল ১০:৩০ = UTC ০৪:৩০ (রবি-শুক্র বাদে নিজে ছুটি ধরে নেবে)।
-- ─────────────────────────────────────────────
-- select cron.schedule('attendance-check', '30 4 * * *', $$ select public.run_attendance_checks(); $$);

-- ─────────────────────────────────────────────
-- ৯. "সব ডেটা মুছুন" ফাংশনে হাজিরার টেবিলও যুক্ত করা
--    (শিক্ষার্থী মুছলে তাদের হাজিরা রেকর্ড এমনিতেই মুছে যায়; সেশন সারাংশও এখন মুছবে)
-- ─────────────────────────────────────────────
create or replace function public.admin_clear_all_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_candidates text[] := array[
    'payment_receipt_items',
    'payment_receipts',
    'student_advance_ledger',
    'event_payments',
    'event_student_fees',
    'madrasah_events',
    'fee_payments',
    'monthly_fees',
    'incomes',
    'expenses',
    'attendance_records',
    'attendance_sessions',
    'students',
    'closed_months'
  ];
  v_existing text[] := '{}';
  v_name text;
begin
  if public.get_my_role() is distinct from 'admin' then
    raise exception 'শুধু অ্যাডমিন সব ডেটা মুছতে পারবেন';
  end if;

  foreach v_name in array v_candidates loop
    if to_regclass('public.' || quote_ident(v_name)) is not null then
      v_existing := v_existing || v_name;
    end if;
  end loop;

  execute 'truncate table '
    || (select string_agg('public.' || quote_ident(x), ', ') from unnest(v_existing) as x)
    || ' restart identity cascade';

  insert into public.audit_logs (user_id, user_email, user_role, action, table_name, record_id, description)
  values (
    auth.uid(),
    (select email from auth.users where id = auth.uid()),
    'admin',
    'delete',
    'ALL',
    '',
    'অ্যাডমিন সব ডেটা মুছে ফেলেছেন: ' || array_to_string(v_existing, ', ')
  );

  return jsonb_build_object('cleared', to_jsonb(v_existing));
end;
$$;

revoke all on function public.admin_clear_all_data() from public, anon;
grant execute on function public.admin_clear_all_data() to authenticated;

commit;
