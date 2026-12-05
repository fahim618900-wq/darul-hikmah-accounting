-- Reusable student numbering rules:
-- * IDs: first available number for the admission year; active and inactive rows reserve IDs.
-- * Hard-deleted rows release IDs. Existing student IDs are immutable on UPDATE.
-- * Rolls: first available number per class among active, non-deleted students.
-- * Inactive students keep their ID but do not reserve a roll.
-- * A partial unique index prevents duplicate active rolls within a class.

create or replace function public.preview_student_numbers(
  p_class_name text,
  p_admission_date date default current_date
)
returns table (student_id text, roll text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.get_my_role();
  v_year integer;
  v_suffix bigint;
  v_roll bigint;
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

  select candidate.n
    into v_suffix
  from generate_series(
    1,
    coalesce((
      select max(substring(s.student_id from 5)::bigint)
      from public.students s
      where s.student_id ~ ('^' || v_year::text || '[0-9]{3,}$')
        and coalesce(s.is_deleted, false) = false
    ), 0) + 1
  ) as candidate(n)
  where not exists (
    select 1
    from public.students s
    where s.student_id = v_year::text ||
      case when length(candidate.n::text) < 3 then lpad(candidate.n::text, 3, '0') else candidate.n::text end
      and coalesce(s.is_deleted, false) = false
  )
  order by candidate.n
  limit 1;

  select candidate.n
    into v_roll
  from generate_series(
    1,
    coalesce((
      select max(s.roll::bigint)
      from public.students s
      where s.class_name = p_class_name
        and s.roll ~ '^[0-9]+$'
        and s.status = 'active'
        and coalesce(s.is_deleted, false) = false
    ), 0) + 1
  ) as candidate(n)
  where not exists (
    select 1
    from public.students s
    where s.class_name = p_class_name
      and s.roll = candidate.n::text
      and s.status = 'active'
      and coalesce(s.is_deleted, false) = false
  )
  order by candidate.n
  limit 1;

  return query
    select v_year::text ||
      case when length(v_suffix::text) < 3 then lpad(v_suffix::text, 3, '0') else v_suffix::text end,
      v_roll::text;
end;
$$;

revoke all on function public.preview_student_numbers(text, date) from public;
grant execute on function public.preview_student_numbers(text, date) to authenticated;

-- Only active students reserve a roll within their class.
drop index if exists public.students_active_class_roll_unique;
create unique index students_active_class_roll_unique
  on public.students (class_name, roll)
  where status = 'active'
    and coalesce(is_deleted, false) = false
    and roll is not null;

create or replace function public.assign_student_numbers()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_year integer;
  v_suffix bigint;
  v_roll bigint;
begin
  if tg_op = 'UPDATE' then
    -- Student identity is permanent: never transfer or edit an existing ID.
    new.student_id := old.student_id;

    -- If a student becomes inactive, their roll is released. If reactivated,
    -- the unique index ensures that an occupied roll cannot be duplicated.
    if new.status is distinct from old.status
       and new.status = 'inactive' then
      return new;
    end if;

    -- Keep explicitly changed roll values; the unique index validates them.
    if new.roll is distinct from old.roll then
      return new;
    end if;

    -- A class transfer without a manually selected roll gets the first free roll.
    if new.class_name is distinct from old.class_name then
      new.roll := null;
    else
      return new;
    end if;
  end if;

  v_year := extract(year from coalesce(new.admission_date, current_date))::integer;

  perform pg_advisory_xact_lock(hashtextextended('student-id:' || v_year::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('student-roll:' || new.class_name, 0));

  if tg_op = 'INSERT' then
    select candidate.n
      into v_suffix
    from generate_series(
      1,
      coalesce((
        select max(substring(s.student_id from 5)::bigint)
        from public.students s
        where s.student_id ~ ('^' || v_year::text || '[0-9]{3,}$')
          and coalesce(s.is_deleted, false) = false
      ), 0) + 1
    ) as candidate(n)
    where not exists (
      select 1
      from public.students s
      where s.student_id = v_year::text ||
        case when length(candidate.n::text) < 3 then lpad(candidate.n::text, 3, '0') else candidate.n::text end
        and coalesce(s.is_deleted, false) = false
    )
    order by candidate.n
    limit 1;

    new.student_id := v_year::text ||
      case when length(v_suffix::text) < 3 then lpad(v_suffix::text, 3, '0') else v_suffix::text end;
  end if;

  if new.roll is null or btrim(new.roll) = '' then
    select candidate.n
      into v_roll
    from generate_series(
      1,
      coalesce((
        select max(s.roll::bigint)
        from public.students s
        where s.class_name = new.class_name
          and s.roll ~ '^[0-9]+$'
          and s.status = 'active'
          and coalesce(s.is_deleted, false) = false
      ), 0) + 1
    ) as candidate(n)
    where not exists (
      select 1
      from public.students s
      where s.class_name = new.class_name
        and s.roll = candidate.n::text
        and s.status = 'active'
        and coalesce(s.is_deleted, false) = false
      )
    order by candidate.n
    limit 1;

    new.roll := v_roll::text;
  end if;

  return new;
end;
$$;

drop trigger if exists students_assign_numbers on public.students;
create trigger students_assign_numbers
  before insert or update of student_id, roll, class_name, status, admission_date
  on public.students
  for each row execute function public.assign_student_numbers();
