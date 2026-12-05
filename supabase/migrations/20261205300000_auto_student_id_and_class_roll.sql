-- Automatically assign permanent student IDs and class-wise rolls.
-- The allocation trigger includes inactive and soft-deleted students so numbers are never reused.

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
$$;

revoke all on function public.preview_student_numbers(text, date) from public;
grant execute on function public.preview_student_numbers(text, date) to authenticated;

create or replace function public.assign_student_numbers()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

drop trigger if exists students_assign_numbers on public.students;
create trigger students_assign_numbers
  before insert on public.students
  for each row execute function public.assign_student_numbers();

