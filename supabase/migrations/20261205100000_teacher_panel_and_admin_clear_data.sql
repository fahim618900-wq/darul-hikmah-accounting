-- শিক্ষক প্যানেল (রেজিস্ট্রেশন, আবেদন, অনুমোদন, শ্রেণি বরাদ্দ) + "সব ডেটা মুছুন" ঠিক করার মাইগ্রেশন।
-- Supabase Dashboard > SQL Editor-এ পুরোটা একসাথে পেস্ট করে Run করুন।
-- বারবার চালালেও সমস্যা নেই (idempotent)।
begin;

-- ─────────────────────────────────────────────
-- ১. profiles: নতুন কলাম + teacher role চালু
-- ─────────────────────────────────────────────
alter table public.profiles
  add column if not exists email text,
  add column if not exists requested_role text,
  add column if not exists approved_at timestamptz;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role = any (array['pending','admin','accountant','viewer','teacher']));

alter table public.profiles drop constraint if exists profiles_requested_role_check;
alter table public.profiles
  add constraint profiles_requested_role_check
  check (requested_role is null or requested_role = 'teacher');

-- আগে যারা রেজিস্টার করেছেন তাদের ইমেইল ও "শিক্ষক আবেদন" তথ্য পূরণ করা
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and p.email is null;

update public.profiles p
set requested_role = 'teacher'
from auth.users u
where u.id = p.id
  and p.role = 'pending'
  and p.requested_role is null
  and u.raw_user_meta_data->>'requested_role' = 'teacher';

-- ─────────────────────────────────────────────
-- ২. নতুন ইউজার রেজিস্টার হলে profile তৈরি (requested_role সহ)
-- ─────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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

-- auth.users-এ trigger না থাকলে তৈরি করা (থাকলে কিছুই করে না)
do $$
begin
  if not exists (
    select 1
    from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    where t.tgrelid = 'auth.users'::regclass
      and p.proname = 'handle_new_user'
      and not t.tgisinternal
  ) then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function public.handle_new_user();
  end if;
exception when others then
  raise notice 'auth.users trigger তৈরি করা যায়নি: %', sqlerrm;
end;
$$;

-- ─────────────────────────────────────────────
-- ৩. শিক্ষকের শ্রেণি বরাদ্দ টেবিল
-- ─────────────────────────────────────────────
create table if not exists public.teacher_classes (
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_name text not null,
  created_at timestamptz not null default now(),
  primary key (teacher_id, class_name)
);

alter table public.teacher_classes enable row level security;

drop policy if exists "admin manage teacher_classes" on public.teacher_classes;
create policy "admin manage teacher_classes" on public.teacher_classes
  for all to authenticated
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

drop policy if exists "teacher read own classes" on public.teacher_classes;
create policy "teacher read own classes" on public.teacher_classes
  for select to authenticated
  using (teacher_id = auth.uid());

grant select, insert, update, delete on public.teacher_classes to authenticated;
grant all on public.teacher_classes to service_role;

-- এই শিক্ষক (সক্রিয় ও Hold নয়) কি এই শ্রেণির দায়িত্বে আছেন?
create or replace function public.teacher_can_access_class(p_class text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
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

-- ─────────────────────────────────────────────
-- ৪. profiles: ব্যবহারকারী নিজের role/Hold নিজে বদলাতে পারবে না
-- ─────────────────────────────────────────────
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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

drop trigger if exists protect_profile_privileged_columns on public.profiles;
create trigger protect_profile_privileged_columns
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_columns();

-- ─────────────────────────────────────────────
-- ৫. অ্যাডমিনের শিক্ষক ব্যবস্থাপনা ফাংশন (RPC)
-- ─────────────────────────────────────────────
-- আগে থেকে একই নামের ফাংশন (ভিন্ন default/রিটার্ন টাইপসহ) থাকলে সরিয়ে নতুনটা বসানো
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'admin_approve_teacher', 'admin_set_teacher_classes',
        'admin_set_teacher_active', 'admin_revoke_teacher', 'admin_clear_all_data'
      )
  loop
    execute 'drop function ' || r.sig;
  end loop;
end;
$$;

create or replace function public.admin_approve_teacher(p_user uuid, p_classes text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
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

create or replace function public.admin_set_teacher_classes(p_user uuid, p_classes text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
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

create or replace function public.admin_set_teacher_active(p_user uuid, p_active boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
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

create or replace function public.admin_revoke_teacher(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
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

revoke all on function public.admin_approve_teacher(uuid, text[]) from public, anon;
revoke all on function public.admin_set_teacher_classes(uuid, text[]) from public, anon;
revoke all on function public.admin_set_teacher_active(uuid, boolean, text) from public, anon;
revoke all on function public.admin_revoke_teacher(uuid) from public, anon;
grant execute on function public.admin_approve_teacher(uuid, text[]) to authenticated;
grant execute on function public.admin_set_teacher_classes(uuid, text[]) to authenticated;
grant execute on function public.admin_set_teacher_active(uuid, boolean, text) to authenticated;
grant execute on function public.admin_revoke_teacher(uuid) to authenticated;

-- ─────────────────────────────────────────────
-- ৬. students: শিক্ষক শুধু নিজের শ্রেণির শিক্ষার্থী দেখবে/যোগ করবে/বদলাবে
-- ─────────────────────────────────────────────
drop policy if exists "read students" on public.students;
create policy "read students" on public.students
  for select to authenticated
  using (
    public.get_my_role() = 'admin'
    or (public.get_my_role() in ('accountant', 'viewer') and coalesce(is_deleted, false) = false)
  );

drop policy if exists "teacher read own class students" on public.students;
create policy "teacher read own class students" on public.students
  for select to authenticated
  using (
    public.get_my_role() = 'teacher'
    and coalesce(is_deleted, false) = false
    and public.teacher_can_access_class(class_name)
  );

drop policy if exists "admin/accountant can insert students" on public.students;
drop policy if exists "admin/accountant insert students" on public.students;
create policy "admin/accountant insert students" on public.students
  for insert to authenticated
  with check (public.get_my_role() in ('admin', 'accountant'));

drop policy if exists "teacher insert own class students" on public.students;
create policy "teacher insert own class students" on public.students
  for insert to authenticated
  with check (
    public.get_my_role() = 'teacher'
    and public.teacher_can_access_class(class_name)
  );

drop policy if exists "teacher update own class students" on public.students;
create policy "teacher update own class students" on public.students
  for update to authenticated
  using (
    public.get_my_role() = 'teacher'
    and coalesce(is_deleted, false) = false
    and public.teacher_can_access_class(class_name)
  )
  with check (
    public.get_my_role() = 'teacher'
    and public.teacher_can_access_class(class_name)
  );

-- শিক্ষক বেতন/ছাড়/স্ট্যাটাস/ছবি/ডিলিট ফিল্ড বদলাতে পারবে না
create or replace function public.guard_teacher_student_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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

drop trigger if exists guard_teacher_student_write on public.students;
create trigger guard_teacher_student_write
  before insert or update on public.students
  for each row execute function public.guard_teacher_student_write();

-- ─────────────────────────────────────────────
-- ৭. আয়-ব্যয়-বেতনের টেবিল: শিক্ষক (ও অনুমোদনহীন ব্যবহারকারী) দেখতে/লিখতে পারবে না
-- ─────────────────────────────────────────────
drop policy if exists "logged in users can read expenses" on public.expenses;
drop policy if exists "staff read expenses" on public.expenses;
create policy "staff read expenses" on public.expenses
  for select to authenticated
  using (public.get_my_role() in ('admin', 'accountant', 'viewer'));

drop policy if exists "admin/accountant can insert expenses" on public.expenses;
drop policy if exists "admin/accountant insert expenses" on public.expenses;
create policy "admin/accountant insert expenses" on public.expenses
  for insert to authenticated
  with check (public.get_my_role() in ('admin', 'accountant'));

drop policy if exists "logged in users can read incomes" on public.incomes;
drop policy if exists "staff read incomes" on public.incomes;
create policy "staff read incomes" on public.incomes
  for select to authenticated
  using (public.get_my_role() in ('admin', 'accountant', 'viewer'));

drop policy if exists "admin/accountant can insert incomes" on public.incomes;
drop policy if exists "admin/accountant insert incomes" on public.incomes;
create policy "admin/accountant insert incomes" on public.incomes
  for insert to authenticated
  with check (public.get_my_role() in ('admin', 'accountant'));

drop policy if exists "logged in users read fee_payments" on public.fee_payments;
drop policy if exists "staff read fee_payments" on public.fee_payments;
create policy "staff read fee_payments" on public.fee_payments
  for select to authenticated
  using (public.get_my_role() in ('admin', 'accountant', 'viewer'));

drop policy if exists "admin/accountant insert fee_payments" on public.fee_payments;
create policy "admin/accountant insert fee_payments" on public.fee_payments
  for insert to authenticated
  with check (public.get_my_role() in ('admin', 'accountant'));

drop policy if exists "admin/accountant update fee_payments" on public.fee_payments;
create policy "admin/accountant update fee_payments" on public.fee_payments
  for update to authenticated
  using (public.get_my_role() in ('admin', 'accountant'));

drop policy if exists "logged in read monthly_fees" on public.monthly_fees;
drop policy if exists "staff read monthly_fees" on public.monthly_fees;
create policy "staff read monthly_fees" on public.monthly_fees
  for select to authenticated
  using (public.get_my_role() in ('admin', 'accountant', 'viewer'));

drop policy if exists "admin/accountant insert monthly_fees" on public.monthly_fees;
create policy "admin/accountant insert monthly_fees" on public.monthly_fees
  for insert to authenticated
  with check (public.get_my_role() in ('admin', 'accountant'));

drop policy if exists "admin/accountant update monthly_fees" on public.monthly_fees;
create policy "admin/accountant update monthly_fees" on public.monthly_fees
  for update to authenticated
  using (public.get_my_role() in ('admin', 'accountant'));

drop policy if exists "logged in users can read expense_categories" on public.expense_categories;
drop policy if exists "staff read expense_categories" on public.expense_categories;
create policy "staff read expense_categories" on public.expense_categories
  for select to authenticated
  using (public.get_my_role() in ('admin', 'accountant', 'viewer'));

drop policy if exists "logged in users can read income_categories" on public.income_categories;
drop policy if exists "staff read income_categories" on public.income_categories;
create policy "staff read income_categories" on public.income_categories
  for select to authenticated
  using (public.get_my_role() in ('admin', 'accountant', 'viewer'));

-- ─────────────────────────────────────────────
-- ৮. "সব ডেটা মুছুন" — একটাই নিরাপদ ফাংশন (শুধু অ্যাডমিন)
--    TRUNCATE ব্যবহার করায় foreign key, RLS ও "মাস বন্ধ" ট্রিগার বাধা দেয় না।
--    মুছে যায়: শিক্ষার্থী, বেতন, আদায়, রশিদ, advance, ইভেন্ট, আয়, ব্যয়, বন্ধ মাস।
--    থাকে: ব্যবহারকারী/শিক্ষক, শ্রেণি বরাদ্দ, ক্যাটাগরি, সেটিংস, অডিট লগ।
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
