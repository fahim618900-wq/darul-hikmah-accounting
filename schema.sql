


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."admin_approve_teacher"("p_user" "uuid", "p_classes" "text"[]) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_role text;
begin
  if public.get_my_role() is distinct from 'admin' then
    raise exception 'শুধু অ্যাডমিন এই কাজ করতে পারবেন';
  end if;

  select role into v_role from public.profiles where id = p_user;
  if v_role is null then
    raise exception 'ব্যবহারকারী পাওয়া যায়নি';
  end if;
  if v_role not in ('pending', 'teacher') then
    raise exception 'এই ব্যবহারকারীর role আগে থেকেই আলাদা, তাকে শিক্ষক করা যাবে না';
  end if;

  update public.profiles
  set role = 'teacher',
      requested_role = 'teacher',
      approved_at = now(),
      is_held = false,
      held_at = null,
      held_reason = null
  where id = p_user;

  delete from public.teacher_classes where teacher_id = p_user;
  insert into public.teacher_classes (teacher_id, class_name)
  select p_user, c
  from (
    select distinct nullif(trim(x), '') as c
    from unnest(coalesce(p_classes, '{}'::text[])) as x
  ) s
  where c is not null;
end;
$$;


ALTER FUNCTION "public"."admin_approve_teacher"("p_user" "uuid", "p_classes" "text"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_clear_all_data"() RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_candidates text[] := array[
    'student_attendance',
    'app_notifications',
    'attendance_records',
    'attendance_sessions',
    'notifications',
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


ALTER FUNCTION "public"."admin_clear_all_data"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_revoke_teacher"("p_user" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if public.get_my_role() is distinct from 'admin' then
    raise exception 'শুধু অ্যাডমিন এই কাজ করতে পারবেন';
  end if;
  if not exists (select 1 from public.profiles where id = p_user and role = 'teacher') then
    raise exception 'এই ব্যবহারকারী অনুমোদিত শিক্ষক নন';
  end if;

  update public.profiles
  set role = 'pending',
      requested_role = 'teacher',
      approved_at = null,
      is_held = false,
      held_at = null,
      held_reason = null
  where id = p_user;

  delete from public.teacher_classes where teacher_id = p_user;
end;
$$;


ALTER FUNCTION "public"."admin_revoke_teacher"("p_user" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_set_teacher_active"("p_user" "uuid", "p_active" boolean, "p_reason" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if public.get_my_role() is distinct from 'admin' then
    raise exception 'শুধু অ্যাডমিন এই কাজ করতে পারবেন';
  end if;
  if not exists (select 1 from public.profiles where id = p_user and role = 'teacher') then
    raise exception 'এই ব্যবহারকারী অনুমোদিত শিক্ষক নন';
  end if;

  update public.profiles
  set is_held = not p_active,
      held_at = case when p_active then null else now() end,
      held_reason = case when p_active then null else nullif(trim(coalesce(p_reason, '')), '') end
  where id = p_user;
end;
$$;


ALTER FUNCTION "public"."admin_set_teacher_active"("p_user" "uuid", "p_active" boolean, "p_reason" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."admin_set_teacher_classes"("p_user" "uuid", "p_classes" "text"[]) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if public.get_my_role() is distinct from 'admin' then
    raise exception 'শুধু অ্যাডমিন এই কাজ করতে পারবেন';
  end if;
  if not exists (select 1 from public.profiles where id = p_user and role = 'teacher') then
    raise exception 'এই ব্যবহারকারী অনুমোদিত শিক্ষক নন';
  end if;

  delete from public.teacher_classes where teacher_id = p_user;
  insert into public.teacher_classes (teacher_id, class_name)
  select p_user, c
  from (
    select distinct nullif(trim(x), '') as c
    from unnest(coalesce(p_classes, '{}'::text[])) as x
  ) s
  where c is not null;
end;
$$;


ALTER FUNCTION "public"."admin_set_teacher_classes"("p_user" "uuid", "p_classes" "text"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."assign_student_numbers"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $_$
declare
  v_year integer;
  v_next_id bigint;
  v_next_roll numeric;
begin
  v_year := extract(year from coalesce(new.admission_date, current_date))::integer;

  -- Separate transaction locks protect the yearly ID sequence and each class roll sequence.
  perform pg_advisory_xact_lock(hashtextextended('student-id:' || v_year::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('student-roll:' || new.class_name, 0));

  select coalesce(max(substring(s.student_id from 5)::bigint), 0) + 1
    into v_next_id
  from public.students s
  where s.student_id ~ ('^' || v_year::text || '[0-9]{3,}$');

  select coalesce(max(s.roll::numeric), 0) + 1
    into v_next_roll
  from public.students s
  where s.class_name = new.class_name
    and s.roll ~ '^[0-9]+$';

  new.student_id := v_year::text || lpad(v_next_id::text, 3, '0');
  new.roll := v_next_roll::text;

  return new;
end;
$_$;


ALTER FUNCTION "public"."assign_student_numbers"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."attendance_month_summary"("p_class" "text", "p_year" integer, "p_month" integer) RETURNS TABLE("student_id" bigint, "present_days" integer, "absent_days" integer, "late_days" integer, "leave_days" integer)
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."attendance_month_summary"("p_class" "text", "p_year" integer, "p_month" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."class_teacher_ids"("p_class" "text") RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select tc.teacher_id
  from public.teacher_classes tc
  join public.profiles p on p.id = tc.teacher_id
  where tc.class_name = p_class
    and p.role = 'teacher'
    and coalesce(p.is_held, false) = false;
$$;


ALTER FUNCTION "public"."class_teacher_ids"("p_class" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."cleanup_teacher_classes"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if old.role = 'teacher' and new.role <> 'teacher' then
    delete from public.teacher_classes where teacher_id = new.id;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."cleanup_teacher_classes"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_monthly_fee_for_student"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
declare
  current_month integer := extract(month from current_date);
  current_year integer := extract(year from current_date);
begin
  insert into public.monthly_fees (student_id, month, year, payable_amount)
  values (new.id, current_month, current_year, coalesce(new.monthly_fee, 0) - coalesce(new.discount, 0))
  on conflict do nothing;
  return new;
end;
$$;


ALTER FUNCTION "public"."create_monthly_fee_for_student"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."dhaka_today"() RETURNS "date"
    LANGUAGE "sql" STABLE
    AS $$
  select (now() at time zone 'Asia/Dhaka')::date;
$$;


ALTER FUNCTION "public"."dhaka_today"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_attendance_alerts"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
declare
  v_role text := public.get_my_role();
  v_now timestamp := now() at time zone 'Asia/Dhaka';
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_hour int := extract(hour from (now() at time zone 'Asia/Dhaka'))::int;
  v_deadline int := 10;
  v_off int[] := array[5];
  v_start date := (now() at time zone 'Asia/Dhaka')::date;
  v_s text;
  d date;
  r record;
  v_teachers text;
  v_date_bn text;
  v_rows int;
  v_count int := 0;
  v_digits text := '0123456789';
  v_bn text := '০১২৩৪৫৬৭৮৯';
begin
  if v_role is null or v_role not in ('admin', 'teacher') then
    return 0;
  end if;

  select value into v_s from public.app_settings where key = 'attendance_deadline_hour';
  if v_s ~ '^\d{1,2}$' then v_deadline := v_s::int; end if;

  v_s := null;
  select value into v_s from public.app_settings where key = 'attendance_off_days';
  if v_s is not null then
    if trim(v_s) = '' then
      v_off := '{}'::int[];
    elsif trim(v_s) ~ '^[0-6](,[0-6])*$' then
      v_off := string_to_array(trim(v_s), ',')::int[];
    end if;
  end if;

  v_s := null;
  select value into v_s from public.app_settings where key = 'attendance_start_date';
  if v_s ~ '^\d{4}-\d{2}-\d{2}$' then v_start := v_s::date; end if;

  for d in
    select g::date
    from generate_series(greatest(v_today - 6, v_start)::timestamp, v_today::timestamp, interval '1 day') as g
  loop
    if extract(dow from d)::int = any (v_off) then
      continue;
    end if;
    if d = v_today and v_hour < v_deadline then
      continue;
    end if;

    v_date_bn := translate(to_char(d, 'DD/MM/YYYY'), v_digits, v_bn);

    for r in
      select tc.class_name as cn
      from (
        select distinct t.class_name
        from public.teacher_classes t
        join public.profiles p on p.id = t.teacher_id
        where p.role = 'teacher'
          and coalesce(p.is_held, false) = false
          and coalesce((p.approved_at at time zone 'Asia/Dhaka')::date, v_start) <= d
      ) tc
      where exists (
              select 1 from public.students s
              where s.class_name = tc.class_name
                and s.status = 'active'
                and coalesce(s.is_deleted, false) = false
                and (s.admission_date is null or s.admission_date <= d)
            )
        and not exists (
              select 1 from public.student_attendance a
              where a.class_name = tc.class_name and a.attendance_date = d
            )
    loop
      select string_agg(p.full_name, ', ' order by p.full_name) into v_teachers
      from public.teacher_classes t
      join public.profiles p on p.id = t.teacher_id
      where t.class_name = r.cn and p.role = 'teacher' and coalesce(p.is_held, false) = false;

      insert into public.app_notifications (user_id, kind, title, body, link, dedupe_key)
      select u.id,
             'attendance_missing',
             r.cn || ' শ্রেণির ' || v_date_bn || ' তারিখের হাজিরা তোলা হয়নি',
             case when u.role = 'admin'
                  then 'দায়িত্বপ্রাপ্ত শিক্ষক: ' || coalesce(v_teachers, '—')
                  else 'আপনি এই শ্রেণির হাজিরা এখনো তোলেননি। অনুগ্রহ করে হাজিরা তুলুন।' end,
             case when u.role = 'admin'
                  then '/admin/attendance?date=' || d
                  else '/teacher/attendance?class=' || r.cn || '&date=' || d end,
             'missing:' || r.cn || ':' || d
      from public.profiles u
      where coalesce(u.is_held, false) = false
        and (
          u.role = 'admin'
          or (u.role = 'teacher' and exists (
                select 1 from public.teacher_classes t
                where t.teacher_id = u.id and t.class_name = r.cn))
        )
      on conflict (user_id, dedupe_key) do nothing;

      get diagnostics v_rows = row_count;
      v_count := v_count + v_rows;
    end loop;
  end loop;

  return v_count;
end;
$_$;


ALTER FUNCTION "public"."generate_attendance_alerts"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_role"() RETURNS "text"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select role from public.profiles where id = auth.uid();
$$;


ALTER FUNCTION "public"."get_my_role"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_event_payment_over_payable"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_payable numeric(12,2);
  v_already_paid numeric(12,2);
begin
  -- শিক্ষার্থীর প্রাপ্য ফি
  select coalesce(payable_amount, 0) - coalesce(discount, 0)
  into v_payable
  from event_student_fees
  where event_id = new.event_id and student_id = new.student_id;

  if v_payable is null then
    raise exception 'এই শিক্ষার্থীর জন্য এই ইভেন্টে কোনো ফি নির্ধারিত নেই';
  end if;

  -- আগে যত টাকা জমা হয়েছে
  select coalesce(sum(amount), 0)
  into v_already_paid
  from event_payments
  where event_id = new.event_id 
    and student_id = new.student_id
    and (TG_OP = 'INSERT' or id != new.id);

  -- নতুন পেমেন্ট যোগ করলে প্রাপ্যের বেশি হলে ব্লক
  if v_already_paid + new.amount > v_payable then
    raise exception 'প্রাপ্যের (৳%) বেশি টাকা নেওয়া যাবে না। আগে জমা: ৳%, এখন দিতে চাইছেন: ৳%',
      v_payable, v_already_paid, new.amount;
  end if;

  return new;
end;
$$;


ALTER FUNCTION "public"."guard_event_payment_over_payable"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_teacher_student_write"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if public.get_my_role() = 'teacher' then
    if tg_op = 'INSERT' then
      new.monthly_fee := 0;
      new.discount := 0;
      new.discount_reason := null;
      new.status := 'active';
      new.is_deleted := false;
      new.deleted_at := null;
    else
      new.monthly_fee := old.monthly_fee;
      new.discount := old.discount;
      new.discount_reason := old.discount_reason;
      new.status := old.status;
      new.is_deleted := old.is_deleted;
      new.deleted_at := old.deleted_at;
      new.photo_url := old.photo_url;
    end if;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."guard_teacher_student_write"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  insert into public.profiles (id, full_name, email, role, requested_role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), new.email),
    new.email,
    'pending',
    case when new.raw_user_meta_data->>'requested_role' = 'teacher' then 'teacher' else null end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_attendance_holiday"("p_date" "date") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."is_attendance_holiday"("p_date" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_finance_writer"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select coalesce(
    (select role in ('admin','accountant') from public.profiles where id = auth.uid()),
    false);
$$;


ALTER FUNCTION "public"."is_finance_writer"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_month_closed"("p_month" integer, "p_year" integer) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists(
    select 1 from closed_months
    where month = p_month and year = p_year
  );
$$;


ALTER FUNCTION "public"."is_month_closed"("p_month" integer, "p_year" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_staff_role"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select coalesce(
    (select role in ('admin','accountant','viewer') from public.profiles where id = auth.uid()),
    false);
$$;


ALTER FUNCTION "public"."is_staff_role"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_audit"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_user_id uuid;
  v_user_email text;
  v_user_role text;
  v_action text;
  v_record_id text;
  v_desc text;
  v_new jsonb;
  v_old jsonb;
begin
  v_user_id := auth.uid();
  v_user_email := coalesce(
    (select email from auth.users where id = v_user_id),
    'system'
  );
  v_user_role := coalesce(public.get_my_role(), 'anon');

  if (TG_OP = 'INSERT') then
    v_action := 'insert';
    v_new := to_jsonb(new);
    v_old := null;
    -- id থাকলে সেটা নাও, নাহলে key নাও, নাহলে খালি
    v_record_id := coalesce(
      v_new->>'id',
      v_new->>'key',
      ''
    );
    v_desc := 'নতুন রেকর্ড যোগ করা হয়েছে';
  elsif (TG_OP = 'UPDATE') then
    v_action := 'update';
    v_new := to_jsonb(new);
    v_old := to_jsonb(old);
    v_record_id := coalesce(
      v_new->>'id',
      v_new->>'key',
      ''
    );
    v_desc := 'রেকর্ড পরিবর্তন করা হয়েছে';
  elsif (TG_OP = 'DELETE') then
    v_action := 'delete';
    v_new := null;
    v_old := to_jsonb(old);
    v_record_id := coalesce(
      v_old->>'id',
      v_old->>'key',
      ''
    );
    v_desc := 'রেকর্ড ডিলিট করা হয়েছে';
  end if;

  insert into audit_logs (
    user_id, user_email, user_role, action,
    table_name, record_id, old_data, new_data, description
  ) values (
    v_user_id, v_user_email, v_user_role, v_action,
    TG_TABLE_NAME, v_record_id, v_old, v_new, v_desc
  );

  if (TG_OP = 'DELETE') then
    return old;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."log_audit"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_closed_month_expense"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_date date;
  v_month integer;
  v_year integer;
begin
  if (TG_OP = 'DELETE') then
    v_date := OLD.entry_date;
  else
    v_date := NEW.entry_date;
  end if;

  v_month := extract(month from v_date);
  v_year := extract(year from v_date);

  if public.is_month_closed(v_month, v_year) then
    raise exception 'এই মাস বন্ধ করা হয়েছে। পরিবর্তন করা যাবে না।';
  end if;

  if (TG_OP = 'DELETE') then
    return OLD;
  end if;
  return NEW;
end;
$$;


ALTER FUNCTION "public"."prevent_closed_month_expense"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_closed_month_income"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_date date;
  v_month integer;
  v_year integer;
begin
  if (TG_OP = 'DELETE') then
    v_date := OLD.entry_date;
  else
    v_date := NEW.entry_date;
  end if;

  v_month := extract(month from v_date);
  v_year := extract(year from v_date);

  if public.is_month_closed(v_month, v_year) then
    raise exception 'এই মাস বন্ধ করা হয়েছে। পরিবর্তন করা যাবে না।';
  end if;

  if (TG_OP = 'DELETE') then
    return OLD;
  end if;
  return NEW;
end;
$$;


ALTER FUNCTION "public"."prevent_closed_month_income"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_closed_month_payment"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_month integer;
  v_year integer;
begin
  if (TG_OP = 'DELETE') then
    v_month := OLD.month;
    v_year := OLD.year;
  else
    v_month := NEW.month;
    v_year := NEW.year;
  end if;

  if public.is_month_closed(v_month, v_year) then
    raise exception 'এই মাস বন্ধ করা হয়েছে। পরিবর্তন করা যাবে না।';
  end if;

  if (TG_OP = 'DELETE') then
    return OLD;
  end if;
  return NEW;
end;
$$;


ALTER FUNCTION "public"."prevent_closed_month_payment"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."preview_student_numbers"("p_class_name" "text", "p_admission_date" "date" DEFAULT CURRENT_DATE) RETURNS TABLE("student_id" "text", "roll" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $_$
declare
  v_role text := public.get_my_role();
  v_year integer;
  v_next_id bigint;
  v_next_roll numeric;
begin
  if auth.uid() is null or v_role not in ('admin', 'accountant', 'teacher') then
    raise exception 'শিক্ষার্থী নম্বর দেখার অনুমতি নেই';
  end if;

  if p_class_name is null or btrim(p_class_name) = '' then
    raise exception 'শ্রেণি নির্বাচন করুন';
  end if;

  if v_role = 'teacher' and not public.teacher_can_access_class(p_class_name) then
    raise exception 'এই শ্রেণিতে শিক্ষার্থী যোগ করার অনুমতি নেই';
  end if;

  v_year := extract(year from coalesce(p_admission_date, current_date))::integer;

  select coalesce(max(substring(s.student_id from 5)::bigint), 0) + 1
    into v_next_id
  from public.students s
  where s.student_id ~ ('^' || v_year::text || '[0-9]{3,}$');

  select coalesce(max(s.roll::numeric), 0) + 1
    into v_next_roll
  from public.students s
  where s.class_name = p_class_name
    and s.roll ~ '^[0-9]+$';

  return query
    select v_year::text || case when length(v_next_id::text) < 3 then lpad(v_next_id::text, 3, '0') else v_next_id::text end,
           v_next_roll::text;
end;
$_$;


ALTER FUNCTION "public"."preview_student_numbers"("p_class_name" "text", "p_admission_date" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."protect_profile_columns"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if auth.uid() is null then            -- SQL Editor / service role
    return new;
  end if;
  if public.get_my_role() = 'admin' then
    return new;
  end if;
  if new.role           is distinct from old.role
  or new.is_held        is distinct from old.is_held
  or new.held_at        is distinct from old.held_at
  or new.held_reason    is distinct from old.held_reason
  or new.requested_role is distinct from old.requested_role
  or new.approved_at    is distinct from old.approved_at
  or new.approved_by    is distinct from old.approved_by
  or new.email          is distinct from old.email
  then
    raise exception 'এই পরিবর্তনের অনুমতি নেই';
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."protect_profile_columns"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."protect_profile_privileged_columns"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  -- auth.uid() null মানে SQL Editor/সার্ভিস রোল — সেখানে বাধা নেই
  if auth.uid() is not null and coalesce(public.get_my_role(), '') <> 'admin' then
    new.role := old.role;
    new.is_held := old.is_held;
    new.held_at := old.held_at;
    new.held_reason := old.held_reason;
    new.requested_role := old.requested_role;
    new.approved_at := old.approved_at;
    new.email := old.email;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."protect_profile_privileged_columns"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."rls_auto_enable"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."run_attendance_checks"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."run_attendance_checks"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."save_class_attendance"("p_class" "text", "p_date" "date", "p_rows" "jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_role text := public.get_my_role();
  v_uid uuid := auth.uid();
  v_today date := public.dhaka_today();
  v_saved int := 0;
  v_absent_count int := 0;
  v_names text;
  v_date_bn text;
  v_title text;
  v_digits text := '0123456789';
  v_bn text := '০১২৩৪৫৬৭৮৯';
begin
  if v_uid is null or v_role is null then
    raise exception 'লগইন প্রয়োজন';
  end if;

  if v_role = 'teacher' then
    if not public.teacher_can_access_class(p_class) then
      raise exception 'এই শ্রেণির হাজিরা তোলার অনুমতি আপনার নেই';
    end if;
    if p_date < v_today - 7 then
      raise exception 'শুধু গত ৭ দিনের হাজিরা পরিবর্তন করা যায়';
    end if;
  elsif v_role <> 'admin' then
    raise exception 'হাজিরা তোলার অনুমতি নেই';
  end if;

  if p_date > v_today then
    raise exception 'ভবিষ্যতের তারিখে হাজিরা তোলা যাবে না';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'হাজিরার তথ্য সঠিক নয়';
  end if;

  insert into public.student_attendance (student_id, class_name, attendance_date, status, note, marked_by)
  select s.id, s.class_name, p_date, r.status, nullif(trim(coalesce(r.note, '')), ''), v_uid
  from jsonb_to_recordset(p_rows) as r(student_id bigint, status text, note text)
  join public.students s
    on s.id = r.student_id
   and s.class_name = p_class
   and s.status = 'active'
   and coalesce(s.is_deleted, false) = false
  where r.status in ('present', 'absent', 'late', 'leave')
  on conflict (student_id, attendance_date) do update
    set status = excluded.status,
        note = excluded.note,
        marked_by = excluded.marked_by,
        class_name = excluded.class_name,
        updated_at = now();

  get diagnostics v_saved = row_count;

  v_date_bn := translate(to_char(p_date, 'DD/MM/YYYY'), v_digits, v_bn);

  -- অনুপস্থিত শিক্ষার্থীদের তালিকা
  select count(*),
         array_to_string(
           (array_agg(s.name order by nullif(regexp_replace(coalesce(s.roll, ''), '\D', '', 'g'), '')::int nulls last, s.name))[1:10],
           ', '
         )
  into v_absent_count, v_names
  from public.student_attendance a
  join public.students s on s.id = a.student_id
  where a.class_name = p_class
    and a.attendance_date = p_date
    and a.status = 'absent';

  if v_absent_count > 10 then
    v_names := v_names || ' ও আরও ' || translate((v_absent_count - 10)::text, v_digits, v_bn) || ' জন';
  end if;

  if v_absent_count > 0 then
    v_title := p_class || ' শ্রেণি: ' || translate(v_absent_count::text, v_digits, v_bn)
               || ' জন শিক্ষার্থী অনুপস্থিত (' || v_date_bn || ')';

    insert into public.app_notifications (user_id, kind, title, body, link, dedupe_key)
    select u.id,
           'student_absent',
           v_title,
           v_names,
           case when u.role = 'admin'
                then '/admin/attendance?date=' || p_date
                else '/teacher/attendance?class=' || p_class || '&date=' || p_date end,
           'absent:' || p_class || ':' || p_date
    from public.profiles u
    where coalesce(u.is_held, false) = false
      and (
        u.role = 'admin'
        or (u.role = 'teacher' and exists (
              select 1 from public.teacher_classes t
              where t.teacher_id = u.id and t.class_name = p_class))
      )
    on conflict (user_id, dedupe_key) do update
      set title = excluded.title,
          body = excluded.body,
          link = excluded.link,
          updated_at = now();
  else
    -- সবাই উপস্থিত হলে আগের "অনুপস্থিত" বার্তা সরে যাবে
    delete from public.app_notifications
    where dedupe_key = 'absent:' || p_class || ':' || p_date;
  end if;

  -- হাজিরা তোলা হয়ে গেছে, তাই "তোলা হয়নি" বার্তা আর দরকার নেই
  delete from public.app_notifications
  where dedupe_key = 'missing:' || p_class || ':' || p_date;

  return jsonb_build_object('saved', v_saved, 'absent', v_absent_count);
end;
$$;


ALTER FUNCTION "public"."save_class_attendance"("p_class" "text", "p_date" "date", "p_rows" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."students_teacher_guard"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if auth.uid() is null or public.get_my_role() is distinct from 'teacher' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.monthly_fee     := 0;
    new.discount        := 0;
    new.discount_reason := null;
    new.status          := 'active';
    new.is_deleted      := false;
    new.deleted_at      := null;
  else
    if new.monthly_fee     is distinct from old.monthly_fee
    or new.discount        is distinct from old.discount
    or new.discount_reason is distinct from old.discount_reason
    or new.status          is distinct from old.status
    or new.is_deleted      is distinct from old.is_deleted
    or new.deleted_at      is distinct from old.deleted_at
    then
      raise exception 'বেতন, ছাড়, স্ট্যাটাস বা মুছে ফেলার তথ্য শিক্ষক পরিবর্তন করতে পারবেন না';
    end if;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."students_teacher_guard"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."submit_attendance"("p_class" "text", "p_date" "date", "p_entries" "jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."submit_attendance"("p_class" "text", "p_date" "date", "p_entries" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."teacher_can_access_class"("p_class" "text") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.teacher_classes tc
    join public.profiles p on p.id = tc.teacher_id
    where tc.teacher_id = auth.uid()
      and tc.class_name = p_class
      and p.role = 'teacher'
      and coalesce(p.is_held, false) = false
  );
$$;


ALTER FUNCTION "public"."teacher_can_access_class"("p_class" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."teacher_has_class"("p_class" "text") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.profiles p
    join public.teacher_classes tc on tc.teacher_id = p.id
    where p.id = auth.uid()
      and p.role = 'teacher'
      and coalesce(p.is_held, false) = false
      and tc.class_name = p_class
  );
$$;


ALTER FUNCTION "public"."teacher_has_class"("p_class" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."app_notifications" (
    "id" bigint NOT NULL,
    "user_id" "uuid" NOT NULL,
    "kind" "text" NOT NULL,
    "title" "text" NOT NULL,
    "body" "text",
    "link" "text",
    "dedupe_key" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "app_notifications_kind_check" CHECK (("kind" = ANY (ARRAY['attendance_missing'::"text", 'student_absent'::"text"])))
);


ALTER TABLE "public"."app_notifications" OWNER TO "postgres";


ALTER TABLE "public"."app_notifications" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."app_notifications_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."app_settings" (
    "key" "text" NOT NULL,
    "value" "text",
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"())
);


ALTER TABLE "public"."app_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."attendance_holidays" (
    "holiday_date" "date" NOT NULL,
    "reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."attendance_holidays" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."attendance_records" (
    "id" bigint NOT NULL,
    "student_id" bigint NOT NULL,
    "class_name" "text" NOT NULL,
    "attendance_date" "date" NOT NULL,
    "status" "text" NOT NULL,
    "note" "text",
    "marked_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "attendance_records_status_check" CHECK (("status" = ANY (ARRAY['present'::"text", 'absent'::"text", 'late'::"text", 'leave'::"text"])))
);


ALTER TABLE "public"."attendance_records" OWNER TO "postgres";


ALTER TABLE "public"."attendance_records" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."attendance_records_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."attendance_sessions" (
    "id" bigint NOT NULL,
    "class_name" "text" NOT NULL,
    "attendance_date" "date" NOT NULL,
    "taken_by" "uuid",
    "taken_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "total_count" integer DEFAULT 0 NOT NULL,
    "present_count" integer DEFAULT 0 NOT NULL,
    "absent_count" integer DEFAULT 0 NOT NULL,
    "late_count" integer DEFAULT 0 NOT NULL,
    "leave_count" integer DEFAULT 0 NOT NULL
);


ALTER TABLE "public"."attendance_sessions" OWNER TO "postgres";


ALTER TABLE "public"."attendance_sessions" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."attendance_sessions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."audit_logs" (
    "id" bigint NOT NULL,
    "user_id" "uuid",
    "user_email" "text",
    "user_role" "text",
    "action" "text" NOT NULL,
    "table_name" "text" NOT NULL,
    "record_id" "text",
    "old_data" "jsonb",
    "new_data" "jsonb",
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL
);


ALTER TABLE "public"."audit_logs" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."audit_logs_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."audit_logs_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."audit_logs_id_seq" OWNED BY "public"."audit_logs"."id";



CREATE TABLE IF NOT EXISTS "public"."closed_months" (
    "id" bigint NOT NULL,
    "month" integer NOT NULL,
    "year" integer NOT NULL,
    "closed_by" "uuid",
    "closed_by_name" "text",
    "closed_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "note" "text",
    CONSTRAINT "closed_months_month_check" CHECK ((("month" >= 1) AND ("month" <= 12)))
);


ALTER TABLE "public"."closed_months" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."closed_months_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."closed_months_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."closed_months_id_seq" OWNED BY "public"."closed_months"."id";



CREATE TABLE IF NOT EXISTS "public"."event_payments" (
    "id" bigint NOT NULL,
    "event_id" bigint,
    "student_id" bigint,
    "amount" numeric(12,2) NOT NULL,
    "payment_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "payment_method" "text" DEFAULT 'cash'::"text",
    "receipt_no" "text",
    "note" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    CONSTRAINT "event_payments_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['cash'::"text", 'bkash'::"text", 'nagad'::"text", 'bank'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."event_payments" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."event_payments_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."event_payments_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."event_payments_id_seq" OWNED BY "public"."event_payments"."id";



CREATE TABLE IF NOT EXISTS "public"."event_student_fees" (
    "id" bigint NOT NULL,
    "event_id" bigint,
    "student_id" bigint,
    "payable_amount" numeric(12,2) DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "discount" numeric(12,2) DEFAULT 0,
    "discount_reason" "text"
);


ALTER TABLE "public"."event_student_fees" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."event_student_fees_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."event_student_fees_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."event_student_fees_id_seq" OWNED BY "public"."event_student_fees"."id";



CREATE TABLE IF NOT EXISTS "public"."excel_column_templates" (
    "id" bigint NOT NULL,
    "page_type" "text" NOT NULL,
    "column_key" "text" NOT NULL,
    "column_label" "text" NOT NULL,
    "column_type" "text" DEFAULT 'text'::"text",
    "column_order" integer DEFAULT 0,
    "is_default" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    CONSTRAINT "excel_column_templates_column_type_check" CHECK (("column_type" = ANY (ARRAY['text'::"text", 'number'::"text", 'date'::"text"]))),
    CONSTRAINT "excel_column_templates_page_type_check" CHECK (("page_type" = ANY (ARRAY['income'::"text", 'expense'::"text", 'fee'::"text"])))
);


ALTER TABLE "public"."excel_column_templates" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."excel_column_templates_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."excel_column_templates_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."excel_column_templates_id_seq" OWNED BY "public"."excel_column_templates"."id";



CREATE TABLE IF NOT EXISTS "public"."expense_categories" (
    "id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL
);


ALTER TABLE "public"."expense_categories" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."expense_categories_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."expense_categories_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."expense_categories_id_seq" OWNED BY "public"."expense_categories"."id";



CREATE TABLE IF NOT EXISTS "public"."expenses" (
    "id" bigint NOT NULL,
    "category_id" bigint,
    "amount" numeric(12,2) NOT NULL,
    "entry_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "payment_method" "text" DEFAULT 'cash'::"text",
    "description" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "voucher_no" "text",
    "is_deleted" boolean DEFAULT false,
    "deleted_at" timestamp with time zone,
    "extra_fields" "jsonb" DEFAULT '{}'::"jsonb",
    "extra_columns" "jsonb" DEFAULT '{}'::"jsonb",
    CONSTRAINT "expenses_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['cash'::"text", 'bkash'::"text", 'nagad'::"text", 'bank'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."expenses" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."expenses_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."expenses_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."expenses_id_seq" OWNED BY "public"."expenses"."id";



CREATE TABLE IF NOT EXISTS "public"."fee_payments" (
    "id" bigint NOT NULL,
    "student_id" bigint,
    "month" integer NOT NULL,
    "year" integer NOT NULL,
    "amount" numeric(12,2) NOT NULL,
    "payment_method" "text" DEFAULT 'cash'::"text",
    "receipt_no" "text",
    "payment_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "note" "text",
    "is_deleted" boolean DEFAULT false,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "monthly_fee_id" bigint,
    "deleted_at" timestamp with time zone,
    "extra_fields" "jsonb" DEFAULT '{}'::"jsonb",
    CONSTRAINT "fee_payments_month_check" CHECK ((("month" >= 1) AND ("month" <= 12))),
    CONSTRAINT "fee_payments_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['cash'::"text", 'bkash'::"text", 'nagad'::"text", 'bank'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."fee_payments" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."fee_payments_detail" WITH ("security_invoker"='on') AS
 SELECT "id",
    "student_id",
    "month",
    "year",
    "amount",
    "payment_date",
    "receipt_no",
    "payment_method",
    "note",
    "created_at"
   FROM "public"."fee_payments" "fp";


ALTER VIEW "public"."fee_payments_detail" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."fee_payments_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."fee_payments_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."fee_payments_id_seq" OWNED BY "public"."fee_payments"."id";



CREATE OR REPLACE VIEW "public"."fee_payments_public" AS
 SELECT "id",
    "student_id",
    "month",
    "year",
    "amount",
    "payment_date",
    "receipt_no",
    "payment_method"
   FROM "public"."fee_payments";


ALTER VIEW "public"."fee_payments_public" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."income_categories" (
    "id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL
);


ALTER TABLE "public"."income_categories" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."income_categories_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."income_categories_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."income_categories_id_seq" OWNED BY "public"."income_categories"."id";



CREATE TABLE IF NOT EXISTS "public"."incomes" (
    "id" bigint NOT NULL,
    "category_id" bigint,
    "student_id" bigint,
    "amount" numeric(12,2) NOT NULL,
    "entry_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "payment_method" "text" DEFAULT 'cash'::"text",
    "description" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "receipt_no" "text",
    "is_deleted" boolean DEFAULT false,
    "deleted_at" timestamp with time zone,
    "extra_fields" "jsonb" DEFAULT '{}'::"jsonb",
    "voucher_no" "text",
    "extra_columns" "jsonb" DEFAULT '{}'::"jsonb",
    CONSTRAINT "incomes_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['cash'::"text", 'bkash'::"text", 'nagad'::"text", 'bank'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."incomes" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."incomes_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."incomes_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."incomes_id_seq" OWNED BY "public"."incomes"."id";



CREATE TABLE IF NOT EXISTS "public"."keep_alive" (
    "id" bigint NOT NULL,
    "pinged_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."keep_alive" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."keep_alive_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."keep_alive_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."keep_alive_id_seq" OWNED BY "public"."keep_alive"."id";



CREATE TABLE IF NOT EXISTS "public"."madrasah_events" (
    "id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "start_date" "date",
    "end_date" "date",
    "default_fee" numeric(12,2) DEFAULT 0,
    "fee_mode" "text" DEFAULT 'same'::"text",
    "class_fees" "jsonb" DEFAULT '{}'::"jsonb",
    "applies_to" "text" DEFAULT 'all'::"text",
    "applies_to_value" "text",
    "is_closed" boolean DEFAULT false,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    CONSTRAINT "madrasah_events_applies_to_check" CHECK (("applies_to" = ANY (ARRAY['all'::"text", 'class'::"text", 'selected'::"text"]))),
    CONSTRAINT "madrasah_events_fee_mode_check" CHECK (("fee_mode" = ANY (ARRAY['same'::"text", 'per_class'::"text"])))
);


ALTER TABLE "public"."madrasah_events" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."madrasah_events_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."madrasah_events_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."madrasah_events_id_seq" OWNED BY "public"."madrasah_events"."id";



CREATE TABLE IF NOT EXISTS "public"."monthly_fees" (
    "id" bigint NOT NULL,
    "student_id" bigint,
    "month" integer NOT NULL,
    "year" integer NOT NULL,
    "payable_amount" numeric(12,2) DEFAULT 0 NOT NULL,
    "is_deleted" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "deleted_at" timestamp with time zone,
    CONSTRAINT "monthly_fees_month_check" CHECK ((("month" >= 1) AND ("month" <= 12)))
);


ALTER TABLE "public"."monthly_fees" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."monthly_fees_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."monthly_fees_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."monthly_fees_id_seq" OWNED BY "public"."monthly_fees"."id";



CREATE TABLE IF NOT EXISTS "public"."notification_reads" (
    "id" bigint NOT NULL,
    "user_id" "uuid",
    "notification_key" "text" NOT NULL,
    "read_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL
);


ALTER TABLE "public"."notification_reads" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."notification_reads_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."notification_reads_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."notification_reads_id_seq" OWNED BY "public"."notification_reads"."id";



CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" bigint NOT NULL,
    "user_id" "uuid" NOT NULL,
    "type" "text" NOT NULL,
    "title" "text" NOT NULL,
    "body" "text",
    "link" "text",
    "dedupe_key" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."notifications" OWNER TO "postgres";


ALTER TABLE "public"."notifications" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."notifications_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."print_templates" (
    "id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "class_name" "text",
    "columns" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "show_qr" boolean DEFAULT true,
    "show_photo" boolean DEFAULT false,
    "orientation" "text" DEFAULT 'portrait'::"text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    CONSTRAINT "print_templates_orientation_check" CHECK (("orientation" = ANY (ARRAY['portrait'::"text", 'landscape'::"text"])))
);


ALTER TABLE "public"."print_templates" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."print_templates_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."print_templates_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."print_templates_id_seq" OWNED BY "public"."print_templates"."id";



CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "full_name" "text" NOT NULL,
    "role" "text" DEFAULT 'pending'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "is_held" boolean DEFAULT false,
    "held_at" timestamp with time zone,
    "held_reason" "text",
    "email" "text",
    "requested_role" "text",
    "approved_at" timestamp with time zone,
    "approved_by" "uuid",
    CONSTRAINT "profiles_requested_role_check" CHECK ((("requested_role" IS NULL) OR ("requested_role" = 'teacher'::"text"))),
    CONSTRAINT "profiles_role_check" CHECK (("role" = ANY (ARRAY['pending'::"text", 'admin'::"text", 'accountant'::"text", 'viewer'::"text", 'teacher'::"text"])))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_attendance" (
    "id" bigint NOT NULL,
    "student_id" bigint NOT NULL,
    "class_name" "text" NOT NULL,
    "attendance_date" "date" NOT NULL,
    "status" "text" NOT NULL,
    "note" "text",
    "marked_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "student_attendance_status_check" CHECK (("status" = ANY (ARRAY['present'::"text", 'absent'::"text", 'late'::"text", 'leave'::"text"])))
);


ALTER TABLE "public"."student_attendance" OWNER TO "postgres";


ALTER TABLE "public"."student_attendance" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."student_attendance_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."students" (
    "id" bigint NOT NULL,
    "name" "text" NOT NULL,
    "class_name" "text" NOT NULL,
    "section" "text",
    "guardian_name" "text",
    "guardian_phone" "text",
    "monthly_fee" numeric(10,2) DEFAULT 0,
    "status" "text" DEFAULT 'active'::"text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "student_id" "text",
    "roll" "text",
    "address" "text",
    "admission_date" "date" DEFAULT CURRENT_DATE,
    "discount" numeric(10,2) DEFAULT 0,
    "discount_reason" "text",
    "is_deleted" boolean DEFAULT false,
    "deleted_at" timestamp with time zone,
    "photo_url" "text",
    "gender" "text",
    "blood_group" "text",
    "emergency_contact" "text",
    CONSTRAINT "students_gender_check" CHECK (("gender" = ANY (ARRAY['male'::"text", 'female'::"text", 'other'::"text"]))),
    CONSTRAINT "students_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'inactive'::"text"])))
);


ALTER TABLE "public"."students" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."student_public" AS
 SELECT "id",
    "name",
    "class_name",
    "roll",
    "section",
    "photo_url"
   FROM "public"."students"
  WHERE ("status" = 'active'::"text");


ALTER VIEW "public"."student_public" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."students_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."students_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."students_id_seq" OWNED BY "public"."students"."id";



CREATE TABLE IF NOT EXISTS "public"."teacher_classes" (
    "id" bigint NOT NULL,
    "teacher_id" "uuid" NOT NULL,
    "class_name" "text" NOT NULL,
    "assigned_by" "uuid",
    "assigned_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."teacher_classes" OWNER TO "postgres";


ALTER TABLE "public"."teacher_classes" ALTER COLUMN "id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME "public"."teacher_classes_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE OR REPLACE VIEW "public"."transactions_all" WITH ("security_invoker"='on') AS
 SELECT 'income'::"text" AS "type",
    "i"."id",
    "i"."entry_date" AS "date",
    "ic"."name" AS "category",
    "i"."amount",
    "i"."receipt_no" AS "ref_no",
    "i"."description",
    "i"."payment_method",
    "i"."created_by",
    "i"."created_at"
   FROM ("public"."incomes" "i"
     LEFT JOIN "public"."income_categories" "ic" ON (("ic"."id" = "i"."category_id")))
  WHERE (("i"."is_deleted" = false) OR ("i"."is_deleted" IS NULL))
UNION ALL
 SELECT 'expense'::"text" AS "type",
    "e"."id",
    "e"."entry_date" AS "date",
    "ec"."name" AS "category",
    "e"."amount",
    "e"."voucher_no" AS "ref_no",
    "e"."description",
    "e"."payment_method",
    "e"."created_by",
    "e"."created_at"
   FROM ("public"."expenses" "e"
     LEFT JOIN "public"."expense_categories" "ec" ON (("ec"."id" = "e"."category_id")))
  WHERE (("e"."is_deleted" = false) OR ("e"."is_deleted" IS NULL));


ALTER VIEW "public"."transactions_all" OWNER TO "postgres";


ALTER TABLE ONLY "public"."audit_logs" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."audit_logs_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."closed_months" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."closed_months_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."event_payments" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."event_payments_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."event_student_fees" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."event_student_fees_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."excel_column_templates" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."excel_column_templates_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."expense_categories" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."expense_categories_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."expenses" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."expenses_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."fee_payments" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."fee_payments_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."income_categories" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."income_categories_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."incomes" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."incomes_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."keep_alive" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."keep_alive_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."madrasah_events" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."madrasah_events_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."monthly_fees" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."monthly_fees_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."notification_reads" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."notification_reads_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."print_templates" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."print_templates_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."students" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."students_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."app_notifications"
    ADD CONSTRAINT "app_notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."app_notifications"
    ADD CONSTRAINT "app_notifications_user_id_dedupe_key_key" UNIQUE ("user_id", "dedupe_key");



ALTER TABLE ONLY "public"."app_settings"
    ADD CONSTRAINT "app_settings_pkey" PRIMARY KEY ("key");



ALTER TABLE ONLY "public"."attendance_holidays"
    ADD CONSTRAINT "attendance_holidays_pkey" PRIMARY KEY ("holiday_date");



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_student_id_attendance_date_key" UNIQUE ("student_id", "attendance_date");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "attendance_sessions_class_name_attendance_date_key" UNIQUE ("class_name", "attendance_date");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "attendance_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."closed_months"
    ADD CONSTRAINT "closed_months_month_year_key" UNIQUE ("month", "year");



ALTER TABLE ONLY "public"."closed_months"
    ADD CONSTRAINT "closed_months_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_payments"
    ADD CONSTRAINT "event_payments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_student_fees"
    ADD CONSTRAINT "event_student_fees_event_id_student_id_key" UNIQUE ("event_id", "student_id");



ALTER TABLE ONLY "public"."event_student_fees"
    ADD CONSTRAINT "event_student_fees_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."excel_column_templates"
    ADD CONSTRAINT "excel_column_templates_page_type_column_key_key" UNIQUE ("page_type", "column_key");



ALTER TABLE ONLY "public"."excel_column_templates"
    ADD CONSTRAINT "excel_column_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."expense_categories"
    ADD CONSTRAINT "expense_categories_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."expense_categories"
    ADD CONSTRAINT "expense_categories_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."fee_payments"
    ADD CONSTRAINT "fee_payments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."income_categories"
    ADD CONSTRAINT "income_categories_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."income_categories"
    ADD CONSTRAINT "income_categories_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."incomes"
    ADD CONSTRAINT "incomes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."keep_alive"
    ADD CONSTRAINT "keep_alive_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."madrasah_events"
    ADD CONSTRAINT "madrasah_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."monthly_fees"
    ADD CONSTRAINT "monthly_fees_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notification_reads"
    ADD CONSTRAINT "notification_reads_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notification_reads"
    ADD CONSTRAINT "notification_reads_user_id_notification_key_key" UNIQUE ("user_id", "notification_key");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."print_templates"
    ADD CONSTRAINT "print_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_attendance"
    ADD CONSTRAINT "student_attendance_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_attendance"
    ADD CONSTRAINT "student_attendance_student_id_attendance_date_key" UNIQUE ("student_id", "attendance_date");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_student_id_key" UNIQUE ("student_id");



ALTER TABLE ONLY "public"."teacher_classes"
    ADD CONSTRAINT "teacher_classes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."teacher_classes"
    ADD CONSTRAINT "teacher_classes_teacher_id_class_name_key" UNIQUE ("teacher_id", "class_name");



CREATE INDEX "attendance_records_class_date_idx" ON "public"."attendance_records" USING "btree" ("class_name", "attendance_date");



CREATE UNIQUE INDEX "fee_payments_unique_idx_v2" ON "public"."fee_payments" USING "btree" ("student_id", "month", "year", "amount", "payment_date") WHERE ("is_deleted" = false);



CREATE INDEX "idx_app_notifications_user_updated" ON "public"."app_notifications" USING "btree" ("user_id", "updated_at" DESC);



CREATE INDEX "idx_audit_logs_created_at" ON "public"."audit_logs" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_audit_logs_table" ON "public"."audit_logs" USING "btree" ("table_name");



CREATE INDEX "idx_audit_logs_user" ON "public"."audit_logs" USING "btree" ("user_id");



CREATE INDEX "idx_closed_months" ON "public"."closed_months" USING "btree" ("year", "month");



CREATE INDEX "idx_event_payments_event" ON "public"."event_payments" USING "btree" ("event_id");



CREATE INDEX "idx_event_payments_student" ON "public"."event_payments" USING "btree" ("student_id");



CREATE INDEX "idx_event_student_fees_event" ON "public"."event_student_fees" USING "btree" ("event_id");



CREATE INDEX "idx_event_student_fees_student" ON "public"."event_student_fees" USING "btree" ("student_id");



CREATE INDEX "idx_events_created_at" ON "public"."madrasah_events" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_events_is_closed" ON "public"."madrasah_events" USING "btree" ("is_closed");



CREATE INDEX "idx_student_attendance_class_date" ON "public"."student_attendance" USING "btree" ("class_name", "attendance_date");



CREATE INDEX "idx_student_attendance_date" ON "public"."student_attendance" USING "btree" ("attendance_date");



CREATE UNIQUE INDEX "monthly_fees_unique_idx" ON "public"."monthly_fees" USING "btree" ("student_id", "month", "year") WHERE ("is_deleted" = false);



CREATE INDEX "notifications_user_created_idx" ON "public"."notifications" USING "btree" ("user_id", "created_at" DESC);



CREATE UNIQUE INDEX "notifications_user_dedupe_idx" ON "public"."notifications" USING "btree" ("user_id", "dedupe_key") WHERE ("dedupe_key" IS NOT NULL);



CREATE INDEX "teacher_classes_class_idx" ON "public"."teacher_classes" USING "btree" ("class_name");



CREATE INDEX "teacher_classes_teacher_idx" ON "public"."teacher_classes" USING "btree" ("teacher_id");



CREATE OR REPLACE TRIGGER "audit_app_settings" AFTER INSERT OR DELETE OR UPDATE ON "public"."app_settings" FOR EACH ROW EXECUTE FUNCTION "public"."log_audit"();



CREATE OR REPLACE TRIGGER "audit_expenses" AFTER INSERT OR DELETE OR UPDATE ON "public"."expenses" FOR EACH ROW EXECUTE FUNCTION "public"."log_audit"();



CREATE OR REPLACE TRIGGER "audit_fee_payments" AFTER INSERT OR DELETE OR UPDATE ON "public"."fee_payments" FOR EACH ROW EXECUTE FUNCTION "public"."log_audit"();



CREATE OR REPLACE TRIGGER "audit_incomes" AFTER INSERT OR DELETE OR UPDATE ON "public"."incomes" FOR EACH ROW EXECUTE FUNCTION "public"."log_audit"();



CREATE OR REPLACE TRIGGER "audit_profiles" AFTER INSERT OR DELETE OR UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."log_audit"();



CREATE OR REPLACE TRIGGER "audit_students" AFTER INSERT OR DELETE OR UPDATE ON "public"."students" FOR EACH ROW EXECUTE FUNCTION "public"."log_audit"();



CREATE OR REPLACE TRIGGER "guard_event_payment_over_payable" BEFORE INSERT OR UPDATE ON "public"."event_payments" FOR EACH ROW EXECUTE FUNCTION "public"."guard_event_payment_over_payable"();



CREATE OR REPLACE TRIGGER "guard_teacher_student_write" BEFORE INSERT OR UPDATE ON "public"."students" FOR EACH ROW EXECUTE FUNCTION "public"."guard_teacher_student_write"();



CREATE OR REPLACE TRIGGER "on_student_created" AFTER INSERT ON "public"."students" FOR EACH ROW EXECUTE FUNCTION "public"."create_monthly_fee_for_student"();



CREATE OR REPLACE TRIGGER "prevent_closed_month_expense" BEFORE INSERT OR DELETE OR UPDATE ON "public"."expenses" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_closed_month_expense"();



CREATE OR REPLACE TRIGGER "prevent_closed_month_income" BEFORE INSERT OR DELETE OR UPDATE ON "public"."incomes" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_closed_month_income"();



CREATE OR REPLACE TRIGGER "prevent_closed_month_payment" BEFORE INSERT OR DELETE OR UPDATE ON "public"."fee_payments" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_closed_month_payment"();



CREATE OR REPLACE TRIGGER "protect_profile_privileged_columns" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."protect_profile_privileged_columns"();



CREATE OR REPLACE TRIGGER "students_assign_numbers" BEFORE INSERT ON "public"."students" FOR EACH ROW EXECUTE FUNCTION "public"."assign_student_numbers"();



CREATE OR REPLACE TRIGGER "trg_cleanup_teacher_classes" AFTER UPDATE OF "role" ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."cleanup_teacher_classes"();



CREATE OR REPLACE TRIGGER "trg_protect_profile_columns" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."protect_profile_columns"();



CREATE OR REPLACE TRIGGER "trg_students_teacher_guard" BEFORE INSERT OR UPDATE ON "public"."students" FOR EACH ROW EXECUTE FUNCTION "public"."students_teacher_guard"();



ALTER TABLE ONLY "public"."app_notifications"
    ADD CONSTRAINT "app_notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_marked_by_fkey" FOREIGN KEY ("marked_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "attendance_sessions_taken_by_fkey" FOREIGN KEY ("taken_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."closed_months"
    ADD CONSTRAINT "closed_months_closed_by_fkey" FOREIGN KEY ("closed_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."event_payments"
    ADD CONSTRAINT "event_payments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."event_payments"
    ADD CONSTRAINT "event_payments_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."madrasah_events"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_payments"
    ADD CONSTRAINT "event_payments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_student_fees"
    ADD CONSTRAINT "event_student_fees_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."madrasah_events"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_student_fees"
    ADD CONSTRAINT "event_student_fees_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."excel_column_templates"
    ADD CONSTRAINT "excel_column_templates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."expense_categories"("id");



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."fee_payments"
    ADD CONSTRAINT "fee_payments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."fee_payments"
    ADD CONSTRAINT "fee_payments_monthly_fee_id_fkey" FOREIGN KEY ("monthly_fee_id") REFERENCES "public"."monthly_fees"("id");



ALTER TABLE ONLY "public"."fee_payments"
    ADD CONSTRAINT "fee_payments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."incomes"
    ADD CONSTRAINT "incomes_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."income_categories"("id");



ALTER TABLE ONLY "public"."incomes"
    ADD CONSTRAINT "incomes_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."incomes"
    ADD CONSTRAINT "incomes_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."madrasah_events"
    ADD CONSTRAINT "madrasah_events_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."monthly_fees"
    ADD CONSTRAINT "monthly_fees_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notification_reads"
    ADD CONSTRAINT "notification_reads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."print_templates"
    ADD CONSTRAINT "print_templates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_attendance"
    ADD CONSTRAINT "student_attendance_marked_by_fkey" FOREIGN KEY ("marked_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."student_attendance"
    ADD CONSTRAINT "student_attendance_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."teacher_classes"
    ADD CONSTRAINT "teacher_classes_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."teacher_classes"
    ADD CONSTRAINT "teacher_classes_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



CREATE POLICY "admin delete attendance" ON "public"."student_attendance" FOR DELETE TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin delete expenses" ON "public"."expenses" FOR DELETE TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin delete fee_payments" ON "public"."fee_payments" FOR DELETE TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin delete incomes" ON "public"."incomes" FOR DELETE TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin delete profiles" ON "public"."profiles" FOR DELETE TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin delete students" ON "public"."students" FOR DELETE TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin insert app_settings" ON "public"."app_settings" FOR INSERT TO "authenticated" WITH CHECK (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin manage attendance_holidays" ON "public"."attendance_holidays" TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text")) WITH CHECK (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin manage attendance_records" ON "public"."attendance_records" TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text")) WITH CHECK (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin manage attendance_sessions" ON "public"."attendance_sessions" TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text")) WITH CHECK (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin manage closed_months" ON "public"."closed_months" TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text")) WITH CHECK (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin manage excel_column_templates" ON "public"."excel_column_templates" TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text")) WITH CHECK (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin manage print_templates" ON "public"."print_templates" TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text")) WITH CHECK (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin manage teacher_classes" ON "public"."teacher_classes" TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text")) WITH CHECK (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin read all profiles" ON "public"."profiles" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin read audit_logs" ON "public"."audit_logs" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin read deleted students" ON "public"."students" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin update all profiles" ON "public"."profiles" FOR UPDATE TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text")) WITH CHECK (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin update app_settings" ON "public"."app_settings" FOR UPDATE TO "authenticated" USING (("public"."get_my_role"() = 'admin'::"text")) WITH CHECK (("public"."get_my_role"() = 'admin'::"text"));



CREATE POLICY "admin/accountant insert expenses" ON "public"."expenses" FOR INSERT TO "authenticated" WITH CHECK (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant insert fee_payments" ON "public"."fee_payments" FOR INSERT TO "authenticated" WITH CHECK (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant insert incomes" ON "public"."incomes" FOR INSERT TO "authenticated" WITH CHECK (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant insert monthly_fees" ON "public"."monthly_fees" FOR INSERT TO "authenticated" WITH CHECK (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant insert students" ON "public"."students" FOR INSERT TO "authenticated" WITH CHECK (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant manage event_payments" ON "public"."event_payments" TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"]))) WITH CHECK (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant manage event_student_fees" ON "public"."event_student_fees" TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"]))) WITH CHECK (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant manage excel_column_templates" ON "public"."excel_column_templates" TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"]))) WITH CHECK (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant manage madrasah_events" ON "public"."madrasah_events" TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"]))) WITH CHECK (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant update fee_payments" ON "public"."fee_payments" FOR UPDATE TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant update monthly_fees" ON "public"."monthly_fees" FOR UPDATE TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "admin/accountant update students" ON "public"."students" FOR UPDATE TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text"])));



CREATE POLICY "anon can insert keep_alive" ON "public"."keep_alive" FOR INSERT TO "anon" WITH CHECK (true);



CREATE POLICY "anyone insert audit_logs" ON "public"."audit_logs" FOR INSERT TO "authenticated", "anon" WITH CHECK (true);



ALTER TABLE "public"."app_notifications" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."app_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."attendance_holidays" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."attendance_records" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."attendance_sessions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."audit_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."closed_months" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."event_payments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."event_student_fees" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."excel_column_templates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."expense_categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."expenses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."fee_payments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."income_categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."incomes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."keep_alive" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."madrasah_events" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."monthly_fees" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notification_reads" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."print_templates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "public read app_settings" ON "public"."app_settings" FOR SELECT TO "authenticated", "anon" USING (true);



CREATE POLICY "public read student basic info" ON "public"."students" FOR SELECT TO "anon" USING (true);



CREATE POLICY "read attendance_holidays" ON "public"."attendance_holidays" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text", 'viewer'::"text", 'teacher'::"text"])));



CREATE POLICY "read closed_months" ON "public"."closed_months" FOR SELECT TO "authenticated" USING (( SELECT "public"."is_staff_role"() AS "is_staff_role"));



CREATE POLICY "read event_payments" ON "public"."event_payments" FOR SELECT TO "authenticated" USING (( SELECT "public"."is_staff_role"() AS "is_staff_role"));



CREATE POLICY "read event_student_fees" ON "public"."event_student_fees" FOR SELECT TO "authenticated" USING (( SELECT "public"."is_staff_role"() AS "is_staff_role"));



CREATE POLICY "read excel_column_templates" ON "public"."excel_column_templates" FOR SELECT TO "authenticated" USING (( SELECT "public"."is_staff_role"() AS "is_staff_role"));



CREATE POLICY "read madrasah_events" ON "public"."madrasah_events" FOR SELECT TO "authenticated" USING (( SELECT "public"."is_staff_role"() AS "is_staff_role"));



CREATE POLICY "read own notifications" ON "public"."app_notifications" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "read print_templates" ON "public"."print_templates" FOR SELECT TO "authenticated" USING (( SELECT "public"."is_staff_role"() AS "is_staff_role"));



CREATE POLICY "read students" ON "public"."students" FOR SELECT TO "authenticated" USING ((("public"."get_my_role"() = 'admin'::"text") OR (("public"."get_my_role"() = ANY (ARRAY['accountant'::"text", 'viewer'::"text"])) AND (COALESCE("is_deleted", false) = false))));



CREATE POLICY "staff and teacher insert students" ON "public"."students" FOR INSERT TO "authenticated" WITH CHECK ((( SELECT "public"."is_finance_writer"() AS "is_finance_writer") OR "public"."teacher_has_class"("class_name")));



CREATE POLICY "staff read attendance" ON "public"."student_attendance" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text", 'viewer'::"text"])));



CREATE POLICY "staff read attendance_records" ON "public"."attendance_records" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['accountant'::"text", 'viewer'::"text"])));



CREATE POLICY "staff read attendance_sessions" ON "public"."attendance_sessions" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['accountant'::"text", 'viewer'::"text"])));



CREATE POLICY "staff read expense_categories" ON "public"."expense_categories" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text", 'viewer'::"text"])));



CREATE POLICY "staff read expenses" ON "public"."expenses" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text", 'viewer'::"text"])));



CREATE POLICY "staff read fee_payments" ON "public"."fee_payments" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text", 'viewer'::"text"])));



CREATE POLICY "staff read income_categories" ON "public"."income_categories" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text", 'viewer'::"text"])));



CREATE POLICY "staff read incomes" ON "public"."incomes" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text", 'viewer'::"text"])));



CREATE POLICY "staff read monthly_fees" ON "public"."monthly_fees" FOR SELECT TO "authenticated" USING (("public"."get_my_role"() = ANY (ARRAY['admin'::"text", 'accountant'::"text", 'viewer'::"text"])));



ALTER TABLE "public"."student_attendance" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."students" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "teacher insert own class students" ON "public"."students" FOR INSERT TO "authenticated" WITH CHECK ((("public"."get_my_role"() = 'teacher'::"text") AND "public"."teacher_can_access_class"("class_name")));



CREATE POLICY "teacher read own class attendance" ON "public"."student_attendance" FOR SELECT TO "authenticated" USING ((("public"."get_my_role"() = 'teacher'::"text") AND "public"."teacher_can_access_class"("class_name")));



CREATE POLICY "teacher read own class attendance_records" ON "public"."attendance_records" FOR SELECT TO "authenticated" USING ((("public"."get_my_role"() = 'teacher'::"text") AND "public"."teacher_can_access_class"("class_name")));



CREATE POLICY "teacher read own class attendance_sessions" ON "public"."attendance_sessions" FOR SELECT TO "authenticated" USING ((("public"."get_my_role"() = 'teacher'::"text") AND "public"."teacher_can_access_class"("class_name")));



CREATE POLICY "teacher read own class students" ON "public"."students" FOR SELECT TO "authenticated" USING ((("public"."get_my_role"() = 'teacher'::"text") AND (COALESCE("is_deleted", false) = false) AND "public"."teacher_can_access_class"("class_name")));



CREATE POLICY "teacher read own classes" ON "public"."teacher_classes" FOR SELECT TO "authenticated" USING (("teacher_id" = "auth"."uid"()));



CREATE POLICY "teacher update own class students" ON "public"."students" FOR UPDATE TO "authenticated" USING ((("public"."get_my_role"() = 'teacher'::"text") AND (COALESCE("is_deleted", false) = false) AND "public"."teacher_can_access_class"("class_name"))) WITH CHECK ((("public"."get_my_role"() = 'teacher'::"text") AND "public"."teacher_can_access_class"("class_name")));



ALTER TABLE "public"."teacher_classes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "users delete own notifications" ON "public"."notifications" FOR DELETE TO "authenticated" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "users insert own profile" ON "public"."profiles" FOR INSERT TO "authenticated" WITH CHECK ((("id" = "auth"."uid"()) AND ("role" = 'pending'::"text")));



CREATE POLICY "users manage own notification reads" ON "public"."notification_reads" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "users read own notifications" ON "public"."notifications" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "users read own profile" ON "public"."profiles" FOR SELECT TO "authenticated" USING (("id" = "auth"."uid"()));



CREATE POLICY "users update own profile" ON "public"."profiles" FOR UPDATE TO "authenticated" USING (("id" = "auth"."uid"())) WITH CHECK (("id" = "auth"."uid"()));





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";






















































































































































REVOKE ALL ON FUNCTION "public"."admin_approve_teacher"("p_user" "uuid", "p_classes" "text"[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_approve_teacher"("p_user" "uuid", "p_classes" "text"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_approve_teacher"("p_user" "uuid", "p_classes" "text"[]) TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_clear_all_data"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_clear_all_data"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_clear_all_data"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_revoke_teacher"("p_user" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_revoke_teacher"("p_user" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_revoke_teacher"("p_user" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_set_teacher_active"("p_user" "uuid", "p_active" boolean, "p_reason" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_set_teacher_active"("p_user" "uuid", "p_active" boolean, "p_reason" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_set_teacher_active"("p_user" "uuid", "p_active" boolean, "p_reason" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."admin_set_teacher_classes"("p_user" "uuid", "p_classes" "text"[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_set_teacher_classes"("p_user" "uuid", "p_classes" "text"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_set_teacher_classes"("p_user" "uuid", "p_classes" "text"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."assign_student_numbers"() TO "anon";
GRANT ALL ON FUNCTION "public"."assign_student_numbers"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."assign_student_numbers"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."attendance_month_summary"("p_class" "text", "p_year" integer, "p_month" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."attendance_month_summary"("p_class" "text", "p_year" integer, "p_month" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."attendance_month_summary"("p_class" "text", "p_year" integer, "p_month" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."class_teacher_ids"("p_class" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."class_teacher_ids"("p_class" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."cleanup_teacher_classes"() TO "anon";
GRANT ALL ON FUNCTION "public"."cleanup_teacher_classes"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."cleanup_teacher_classes"() TO "service_role";



GRANT ALL ON FUNCTION "public"."create_monthly_fee_for_student"() TO "anon";
GRANT ALL ON FUNCTION "public"."create_monthly_fee_for_student"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_monthly_fee_for_student"() TO "service_role";



GRANT ALL ON FUNCTION "public"."dhaka_today"() TO "anon";
GRANT ALL ON FUNCTION "public"."dhaka_today"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."dhaka_today"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."generate_attendance_alerts"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."generate_attendance_alerts"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_attendance_alerts"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_role"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_role"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_role"() TO "service_role";



GRANT ALL ON FUNCTION "public"."guard_event_payment_over_payable"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_event_payment_over_payable"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_event_payment_over_payable"() TO "service_role";



GRANT ALL ON FUNCTION "public"."guard_teacher_student_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_teacher_student_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_teacher_student_write"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."is_attendance_holiday"("p_date" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."is_attendance_holiday"("p_date" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_attendance_holiday"("p_date" "date") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_finance_writer"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_finance_writer"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_finance_writer"() TO "service_role";



GRANT ALL ON FUNCTION "public"."is_month_closed"("p_month" integer, "p_year" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."is_month_closed"("p_month" integer, "p_year" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_month_closed"("p_month" integer, "p_year" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."is_staff_role"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_staff_role"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_staff_role"() TO "service_role";



GRANT ALL ON FUNCTION "public"."log_audit"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_audit"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_audit"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_closed_month_expense"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_closed_month_expense"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_closed_month_expense"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_closed_month_income"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_closed_month_income"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_closed_month_income"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_closed_month_payment"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_closed_month_payment"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_closed_month_payment"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."preview_student_numbers"("p_class_name" "text", "p_admission_date" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."preview_student_numbers"("p_class_name" "text", "p_admission_date" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."preview_student_numbers"("p_class_name" "text", "p_admission_date" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."preview_student_numbers"("p_class_name" "text", "p_admission_date" "date") TO "service_role";



GRANT ALL ON FUNCTION "public"."protect_profile_columns"() TO "anon";
GRANT ALL ON FUNCTION "public"."protect_profile_columns"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."protect_profile_columns"() TO "service_role";



GRANT ALL ON FUNCTION "public"."protect_profile_privileged_columns"() TO "anon";
GRANT ALL ON FUNCTION "public"."protect_profile_privileged_columns"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."protect_profile_privileged_columns"() TO "service_role";



GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "anon";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."run_attendance_checks"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."run_attendance_checks"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."run_attendance_checks"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."save_class_attendance"("p_class" "text", "p_date" "date", "p_rows" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."save_class_attendance"("p_class" "text", "p_date" "date", "p_rows" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."save_class_attendance"("p_class" "text", "p_date" "date", "p_rows" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."students_teacher_guard"() TO "anon";
GRANT ALL ON FUNCTION "public"."students_teacher_guard"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."students_teacher_guard"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."submit_attendance"("p_class" "text", "p_date" "date", "p_entries" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."submit_attendance"("p_class" "text", "p_date" "date", "p_entries" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."submit_attendance"("p_class" "text", "p_date" "date", "p_entries" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."teacher_can_access_class"("p_class" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."teacher_can_access_class"("p_class" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."teacher_can_access_class"("p_class" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."teacher_has_class"("p_class" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."teacher_has_class"("p_class" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."teacher_has_class"("p_class" "text") TO "service_role";


















GRANT ALL ON TABLE "public"."app_notifications" TO "anon";
GRANT ALL ON TABLE "public"."app_notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."app_notifications" TO "service_role";



GRANT ALL ON SEQUENCE "public"."app_notifications_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."app_notifications_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."app_notifications_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."app_settings" TO "anon";
GRANT ALL ON TABLE "public"."app_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."app_settings" TO "service_role";



GRANT ALL ON TABLE "public"."attendance_holidays" TO "authenticated";
GRANT ALL ON TABLE "public"."attendance_holidays" TO "service_role";



GRANT ALL ON TABLE "public"."attendance_records" TO "authenticated";
GRANT ALL ON TABLE "public"."attendance_records" TO "service_role";



GRANT ALL ON SEQUENCE "public"."attendance_records_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."attendance_records_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."attendance_records_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."attendance_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."attendance_sessions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."attendance_sessions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."attendance_sessions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."attendance_sessions_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."audit_logs" TO "anon";
GRANT ALL ON TABLE "public"."audit_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."audit_logs" TO "service_role";



GRANT ALL ON SEQUENCE "public"."audit_logs_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."audit_logs_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."audit_logs_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."closed_months" TO "anon";
GRANT ALL ON TABLE "public"."closed_months" TO "authenticated";
GRANT ALL ON TABLE "public"."closed_months" TO "service_role";



GRANT ALL ON SEQUENCE "public"."closed_months_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."closed_months_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."closed_months_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."event_payments" TO "anon";
GRANT ALL ON TABLE "public"."event_payments" TO "authenticated";
GRANT ALL ON TABLE "public"."event_payments" TO "service_role";



GRANT ALL ON SEQUENCE "public"."event_payments_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."event_payments_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."event_payments_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."event_student_fees" TO "anon";
GRANT ALL ON TABLE "public"."event_student_fees" TO "authenticated";
GRANT ALL ON TABLE "public"."event_student_fees" TO "service_role";



GRANT ALL ON SEQUENCE "public"."event_student_fees_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."event_student_fees_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."event_student_fees_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."excel_column_templates" TO "anon";
GRANT ALL ON TABLE "public"."excel_column_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."excel_column_templates" TO "service_role";



GRANT ALL ON SEQUENCE "public"."excel_column_templates_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."excel_column_templates_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."excel_column_templates_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."expense_categories" TO "anon";
GRANT ALL ON TABLE "public"."expense_categories" TO "authenticated";
GRANT ALL ON TABLE "public"."expense_categories" TO "service_role";



GRANT ALL ON SEQUENCE "public"."expense_categories_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."expense_categories_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."expense_categories_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."expenses" TO "anon";
GRANT ALL ON TABLE "public"."expenses" TO "authenticated";
GRANT ALL ON TABLE "public"."expenses" TO "service_role";



GRANT ALL ON SEQUENCE "public"."expenses_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."expenses_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."expenses_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."fee_payments" TO "anon";
GRANT ALL ON TABLE "public"."fee_payments" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_payments" TO "service_role";



GRANT ALL ON TABLE "public"."fee_payments_detail" TO "anon";
GRANT ALL ON TABLE "public"."fee_payments_detail" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_payments_detail" TO "service_role";



GRANT ALL ON SEQUENCE "public"."fee_payments_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."fee_payments_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."fee_payments_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."fee_payments_public" TO "anon";
GRANT ALL ON TABLE "public"."fee_payments_public" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_payments_public" TO "service_role";



GRANT ALL ON TABLE "public"."income_categories" TO "anon";
GRANT ALL ON TABLE "public"."income_categories" TO "authenticated";
GRANT ALL ON TABLE "public"."income_categories" TO "service_role";



GRANT ALL ON SEQUENCE "public"."income_categories_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."income_categories_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."income_categories_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."incomes" TO "anon";
GRANT ALL ON TABLE "public"."incomes" TO "authenticated";
GRANT ALL ON TABLE "public"."incomes" TO "service_role";



GRANT ALL ON SEQUENCE "public"."incomes_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."incomes_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."incomes_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."keep_alive" TO "anon";
GRANT ALL ON TABLE "public"."keep_alive" TO "authenticated";
GRANT ALL ON TABLE "public"."keep_alive" TO "service_role";



GRANT ALL ON SEQUENCE "public"."keep_alive_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."keep_alive_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."keep_alive_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."madrasah_events" TO "anon";
GRANT ALL ON TABLE "public"."madrasah_events" TO "authenticated";
GRANT ALL ON TABLE "public"."madrasah_events" TO "service_role";



GRANT ALL ON SEQUENCE "public"."madrasah_events_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."madrasah_events_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."madrasah_events_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."monthly_fees" TO "anon";
GRANT ALL ON TABLE "public"."monthly_fees" TO "authenticated";
GRANT ALL ON TABLE "public"."monthly_fees" TO "service_role";



GRANT ALL ON SEQUENCE "public"."monthly_fees_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."monthly_fees_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."monthly_fees_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."notification_reads" TO "anon";
GRANT ALL ON TABLE "public"."notification_reads" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_reads" TO "service_role";



GRANT ALL ON SEQUENCE "public"."notification_reads_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."notification_reads_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."notification_reads_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";



GRANT ALL ON SEQUENCE "public"."notifications_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."notifications_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."notifications_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."print_templates" TO "anon";
GRANT ALL ON TABLE "public"."print_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."print_templates" TO "service_role";



GRANT ALL ON SEQUENCE "public"."print_templates_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."print_templates_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."print_templates_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."student_attendance" TO "anon";
GRANT ALL ON TABLE "public"."student_attendance" TO "authenticated";
GRANT ALL ON TABLE "public"."student_attendance" TO "service_role";



GRANT ALL ON SEQUENCE "public"."student_attendance_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."student_attendance_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."student_attendance_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."students" TO "anon";
GRANT ALL ON TABLE "public"."students" TO "authenticated";
GRANT ALL ON TABLE "public"."students" TO "service_role";



GRANT ALL ON TABLE "public"."student_public" TO "anon";
GRANT ALL ON TABLE "public"."student_public" TO "authenticated";
GRANT ALL ON TABLE "public"."student_public" TO "service_role";



GRANT ALL ON SEQUENCE "public"."students_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."students_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."students_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."teacher_classes" TO "anon";
GRANT ALL ON TABLE "public"."teacher_classes" TO "authenticated";
GRANT ALL ON TABLE "public"."teacher_classes" TO "service_role";



GRANT ALL ON SEQUENCE "public"."teacher_classes_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."teacher_classes_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."teacher_classes_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."transactions_all" TO "authenticated";
GRANT ALL ON TABLE "public"."transactions_all" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";



































