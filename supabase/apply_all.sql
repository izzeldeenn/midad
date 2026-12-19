-- MIDĀD — combined schema bootstrap for the Supabase SQL Editor.
-- Generated from supabase/migrations/0001..0007 + supabase/seed.sql.
-- Paste this entire file into SQL Editor and run once on a fresh project.

-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0001 Identity schema
-- Core academic structure, profiles, memberships, roles, verification & audit.
-- ---------------------------------------------------------------------------

create extension if not exists "pgcrypto";

do $$
begin
  if not exists (select 1 from pg_type where typname = 'membership_type') then
    create type public.membership_type as enum (
      'student',
      'graduate',
      'artist',
      'educator',
      'organization'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'verification_status') then
    create type public.verification_status as enum (
      'pending',
      'approved',
      'rejected'
    );
  end if;
end $$;

-- Academic structure --------------------------------------------------------

create table if not exists public.universities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  city text,
  logo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint universities_slug_format check (slug ~ '^[a-z0-9-]+$'),
  constraint universities_name_ar_length check (char_length(trim(name_ar)) between 2 and 160),
  constraint universities_name_en_length check (char_length(trim(name_en)) between 2 and 160)
);

create table if not exists public.faculties (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id) on delete cascade,
  slug text not null,
  name_ar text not null,
  name_en text not null,
  created_at timestamptz not null default now(),
  constraint faculties_slug_format check (slug ~ '^[a-z0-9-]+$'),
  constraint faculties_university_slug_unique unique (university_id, slug)
);

create index if not exists faculties_university_id_idx on public.faculties(university_id);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.faculties(id) on delete cascade,
  slug text not null,
  name_ar text not null,
  name_en text not null,
  created_at timestamptz not null default now(),
  constraint departments_slug_format check (slug ~ '^[a-z0-9-]+$'),
  constraint departments_faculty_slug_unique unique (faculty_id, slug)
);

create index if not exists departments_faculty_id_idx on public.departments(faculty_id);

-- Profiles ------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  bio text,
  avatar_url text,
  cover_url text,
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  university_id uuid references public.universities(id) on delete set null,
  faculty_id uuid references public.faculties(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  academic_year text,
  is_public boolean not null default true,
  show_university boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,30}$'),
  constraint profiles_display_name_length check (char_length(trim(display_name)) between 2 and 80),
  constraint profiles_bio_length check (bio is null or char_length(bio) <= 600),
  constraint profiles_academic_year_length check (academic_year is null or char_length(academic_year) <= 40)
);

create index if not exists profiles_university_id_idx on public.profiles(university_id);
create index if not exists profiles_faculty_id_idx on public.profiles(faculty_id);
create index if not exists profiles_department_id_idx on public.profiles(department_id);
create index if not exists profiles_created_at_idx on public.profiles(created_at desc);

-- Memberships ---------------------------------------------------------------

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type public.membership_type not null,
  is_primary boolean not null default false,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint memberships_user_type_unique unique (user_id, type)
);

create unique index if not exists memberships_one_primary_per_user
  on public.memberships(user_id) where is_primary = true;

create index if not exists memberships_user_id_idx on public.memberships(user_id);

-- Roles & role assignments --------------------------------------------------

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  created_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete cascade,
  university_id uuid references public.universities(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now()
);

create unique index if not exists user_roles_unique_assignment
  on public.user_roles(user_id, role_id, university_id) nulls not distinct;

create index if not exists user_roles_user_id_idx on public.user_roles(user_id);
create index if not exists user_roles_role_id_idx on public.user_roles(role_id);
create index if not exists user_roles_university_id_idx on public.user_roles(university_id);

-- Student verification requests ---------------------------------------------

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  university_id uuid not null references public.universities(id) on delete restrict,
  faculty_id uuid not null references public.faculties(id) on delete restrict,
  department_id uuid not null references public.departments(id) on delete restrict,
  academic_year text not null,
  method text not null default 'manual'
    check (method in ('university_email', 'student_card', 'manual')),
  proof_url text,
  note text check (note is null or char_length(note) <= 500),
  status public.verification_status not null default 'pending',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 500),
  created_at timestamptz not null default now()
);

create unique index if not exists verification_requests_one_pending_per_user
  on public.verification_requests(user_id) where status = 'pending';

create index if not exists verification_requests_user_id_idx on public.verification_requests(user_id);
create index if not exists verification_requests_status_idx on public.verification_requests(status);
create index if not exists verification_requests_university_id_idx on public.verification_requests(university_id);

-- Audit logs ----------------------------------------------------------------

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_actor_id_idx on public.audit_logs(actor_id);
create index if not exists audit_logs_created_at_idx on public.audit_logs(created_at desc);
create index if not exists audit_logs_entity_idx on public.audit_logs(entity_type, entity_id);

-- Shared helpers ------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Keep profile academic affiliation consistent.
create or replace function public.validate_profile_affiliation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_faculty_id uuid;
  v_university_id uuid;
begin
  if new.department_id is not null then
    select d.faculty_id into v_faculty_id
    from public.departments d
    where d.id = new.department_id;

    if v_faculty_id is null then
      raise exception 'invalid_department';
    end if;

    if new.faculty_id is not null and new.faculty_id <> v_faculty_id then
      raise exception 'invalid_affiliation';
    end if;

    new.faculty_id := v_faculty_id;
  end if;

  if new.faculty_id is not null then
    select f.university_id into v_university_id
    from public.faculties f
    where f.id = new.faculty_id;

    if v_university_id is null then
      raise exception 'invalid_faculty';
    end if;

    if new.university_id is not null and new.university_id <> v_university_id then
      raise exception 'invalid_affiliation';
    end if;

    new.university_id := v_university_id;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_validate_affiliation on public.profiles;
create trigger profiles_validate_affiliation
  before insert or update of department_id, faculty_id, university_id on public.profiles
  for each row execute function public.validate_profile_affiliation();

-- Validate verification request academic links match each other.
create or replace function public.validate_verification_affiliation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_university_id uuid;
begin
  select f.university_id into v_university_id
  from public.faculties f
  where f.id = new.faculty_id;

  if v_university_id is null or v_university_id <> new.university_id then
    raise exception 'invalid_affiliation';
  end if;

  if not exists (
    select 1 from public.departments d
    where d.id = new.department_id and d.faculty_id = new.faculty_id
  ) then
    raise exception 'invalid_affiliation';
  end if;

  return new;
end;
$$;

drop trigger if exists verification_requests_validate_affiliation on public.verification_requests;
create trigger verification_requests_validate_affiliation
  before insert or update of university_id, faculty_id, department_id on public.verification_requests
  for each row execute function public.validate_verification_affiliation();


-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0002 Roles, RLS policies, helper functions & triggers
-- ---------------------------------------------------------------------------

-- Seed the fixed role catalogue --------------------------------------------

insert into public.roles (slug, name_ar, name_en, description_ar, description_en)
values
  ('member', 'عضو', 'Member', 'عضوية أساسية تتيح النشر والتفاعل.', 'Base membership that allows publishing and interaction.'),
  ('verified_student', 'طالب موثق', 'Verified Student', 'طالب تم توثيق انتسابه الجامعي.', 'Student with verified university affiliation.'),
  ('graduate', 'خريج', 'Graduate', 'خريج من كلية أو قسم فني.', 'Graduate of an art faculty or department.'),
  ('artist', 'فنان', 'Artist', 'فنان أو ممارس مستقل.', 'Independent artist or practitioner.'),
  ('educator', 'معلّم', 'Educator', 'معلم أو متخصص تعليمي.', 'Teacher or educational specialist.'),
  ('university_moderator', 'مشرف جامعة', 'University Moderator', 'إشراف محلي ضمن نطاق جامعة محددة.', 'Local moderation scoped to a specific university.'),
  ('global_moderator', 'مشرف عام', 'Global Moderator', 'إشراف عام على المجتمع والمحتوى.', 'Global moderation of community and content.'),
  ('administrator', 'مدير النظام', 'Administrator', 'إدارة النظام والصلاحيات والإعدادات الحساسة.', 'System, permissions and sensitive settings management.')
on conflict (slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en,
    description_ar = excluded.description_ar,
    description_en = excluded.description_en;

-- Permission helpers (SECURITY DEFINER to avoid RLS recursion) -------------

create or replace function public.has_any_role(
  p_slugs text[],
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = p_user_id
      and r.slug = any(p_slugs)
  );
$$;

create or replace function public.is_admin(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.has_any_role(array['administrator', 'global_moderator'], p_user_id);
$$;

create or replace function public.is_moderator(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.has_any_role(
    array['administrator', 'global_moderator', 'university_moderator'],
    p_user_id
  );
$$;

create or replace function public.can_moderate_university(
  p_university_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = p_user_id
      and (
        r.slug in ('administrator', 'global_moderator')
        or (r.slug = 'university_moderator' and ur.university_id = p_university_id)
      )
  );
$$;

create or replace function public.is_profile_public(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id and p.is_public = true
  );
$$;

-- New auth user hook --------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_username text;
  v_display_name text;
  v_locale text;
  v_membership public.membership_type;
  v_membership_raw text;
begin
  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Member'
  );
  v_display_name := left(v_display_name, 80);

  v_username := lower(coalesce(trim(new.raw_user_meta_data ->> 'username'), ''));
  if v_username !~ '^[a-z0-9_]{3,30}$' then
    v_username := 'artist_' || replace(left(new.id::text, 8), '-', '');
  end if;

  while exists (select 1 from public.profiles p where p.username = v_username) loop
    v_username := left(v_username, 21) || '_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  end loop;

  v_locale := case
    when (new.raw_user_meta_data ->> 'locale') = 'en' then 'en'
    else 'ar'
  end;

  insert into public.profiles (id, username, display_name, locale)
  values (new.id, v_username, v_display_name, v_locale)
  on conflict (id) do nothing;

  v_membership_raw := coalesce(new.raw_user_meta_data ->> 'membership_type', 'student');
  begin
    v_membership := v_membership_raw::public.membership_type;
  exception when others then
    v_membership := 'student'::public.membership_type;
  end;

  insert into public.memberships (user_id, type, is_primary)
  values (new.id, v_membership, true)
  on conflict (user_id, type) do nothing;

  insert into public.user_roles (user_id, role_id)
  select new.id, r.id
  from public.roles r
  where r.slug = 'member'
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Public profile RPC --------------------------------------------------------
-- Exposes only public fields and masks academic data when show_university = false.

create or replace function public.get_public_profile(p_username text)
returns table (
  id uuid,
  username text,
  display_name text,
  bio text,
  avatar_url text,
  cover_url text,
  locale text,
  university_id uuid,
  faculty_id uuid,
  department_id uuid,
  academic_year text,
  show_university boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    p.username,
    p.display_name,
    p.bio,
    p.avatar_url,
    p.cover_url,
    p.locale,
    case when p.show_university then p.university_id else null end,
    case when p.show_university then p.faculty_id else null end,
    case when p.show_university then p.department_id else null end,
    case when p.show_university then p.academic_year else null end,
    p.show_university,
    p.created_at,
    p.updated_at
  from public.profiles p
  where p.username = lower(trim(p_username))
    and p.is_public = true;
$$;

-- Username availability RPC ------------------------------------------------

create or replace function public.is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select not exists (
    select 1 from public.profiles p
    where p.username = lower(trim(p_username))
  );
$$;

-- Membership selection RPC --------------------------------------------------

create or replace function public.set_my_memberships(p_types public.membership_type[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_primary public.membership_type;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if p_types is null or coalesce(array_length(p_types, 1), 0) = 0 then
    raise exception 'membership_required';
  end if;

  if array_length(p_types, 1) > 5 then
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.profiles p where p.id = v_user_id) then
    raise exception 'profile_not_found';
  end if;

  delete from public.memberships m
  where m.user_id = v_user_id
    and not (m.type = any(p_types))
    and m.verified_at is null;

  insert into public.memberships (user_id, type, is_primary)
  select v_user_id, t, false
  from (select distinct t from unnest(p_types) as t) s
  on conflict (user_id, type) do nothing;

  -- Prefer student as the primary label when selected, otherwise first choice.
  v_primary := case
    when 'student'::public.membership_type = any(p_types) then 'student'::public.membership_type
    else p_types[1]
  end;

  update public.memberships m
  set is_primary = (m.type = v_primary)
  where m.user_id = v_user_id
    and m.type = any(p_types);
end;
$$;

-- Verification review RPC ---------------------------------------------------

create or replace function public.review_verification_request(
  p_request_id uuid,
  p_decision public.verification_status,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_request public.verification_requests%rowtype;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_request
  from public.verification_requests vr
  where vr.id = p_request_id
  for update;

  if not found then
    raise exception 'request_not_found';
  end if;

  if not public.can_moderate_university(v_request.university_id, v_actor) then
    raise exception 'not_authorized';
  end if;

  if v_request.status <> 'pending' then
    raise exception 'request_already_reviewed';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'invalid_decision';
  end if;

  update public.verification_requests
  set status = p_decision,
      reviewed_by = v_actor,
      reviewed_at = now(),
      review_note = left(nullif(trim(p_note), ''), 500)
  where id = p_request_id;

  if p_decision = 'approved' then
    insert into public.memberships (user_id, type, is_primary, verified_at)
    values (v_request.user_id, 'student', false, now())
    on conflict (user_id, type)
    do update set verified_at = excluded.verified_at;

    insert into public.user_roles (user_id, role_id, university_id, granted_by)
    select v_request.user_id, r.id, v_request.university_id, v_actor
    from public.roles r
    where r.slug = 'verified_student'
    on conflict do nothing;

    update public.profiles
    set university_id = v_request.university_id,
        faculty_id = v_request.faculty_id,
        department_id = v_request.department_id,
        academic_year = v_request.academic_year
    where id = v_request.user_id;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_actor,
    'verification.' || p_decision::text,
    'verification_request',
    v_request.id::text,
    jsonb_build_object(
      'user_id', v_request.user_id,
      'university_id', v_request.university_id,
      'decision', p_decision,
      'note', nullif(trim(p_note), '')
    )
  );
end;
$$;

-- Function grants -----------------------------------------------------------
-- Helper functions are used inside RLS policies; executable by both API roles.

revoke all on function public.has_any_role(text[], uuid) from public;
revoke all on function public.is_admin(uuid) from public;
revoke all on function public.is_moderator(uuid) from public;
revoke all on function public.can_moderate_university(uuid, uuid) from public;
revoke all on function public.is_profile_public(uuid) from public;
revoke all on function public.get_public_profile(text) from public;
revoke all on function public.is_username_available(text) from public;
revoke all on function public.set_my_memberships(public.membership_type[]) from public;
revoke all on function public.review_verification_request(uuid, public.verification_status, text) from public;

grant execute on function public.has_any_role(text[], uuid) to anon, authenticated;
grant execute on function public.is_admin(uuid) to anon, authenticated;
grant execute on function public.is_moderator(uuid) to anon, authenticated;
grant execute on function public.can_moderate_university(uuid, uuid) to anon, authenticated;
grant execute on function public.is_profile_public(uuid) to anon, authenticated;
grant execute on function public.get_public_profile(text) to anon, authenticated;
grant execute on function public.is_username_available(text) to anon, authenticated;
grant execute on function public.set_my_memberships(public.membership_type[]) to authenticated;
grant execute on function public.review_verification_request(uuid, public.verification_status, text) to authenticated;

-- Enable Row Level Security -------------------------------------------------

alter table public.universities enable row level security;
alter table public.faculties enable row level security;
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.roles enable row level security;
alter table public.user_roles enable row level security;
alter table public.verification_requests enable row level security;
alter table public.audit_logs enable row level security;

-- Academic structure policies ----------------------------------------------

drop policy if exists "universities_public_read" on public.universities;
create policy "universities_public_read"
  on public.universities for select
  to anon, authenticated
  using (is_active or public.is_admin());

drop policy if exists "universities_admin_write" on public.universities;
create policy "universities_admin_write"
  on public.universities for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "faculties_public_read" on public.faculties;
create policy "faculties_public_read"
  on public.faculties for select
  to anon, authenticated
  using (true);

drop policy if exists "faculties_admin_write" on public.faculties;
create policy "faculties_admin_write"
  on public.faculties for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "departments_public_read" on public.departments;
create policy "departments_public_read"
  on public.departments for select
  to anon, authenticated
  using (true);

drop policy if exists "departments_admin_write" on public.departments;
create policy "departments_admin_write"
  on public.departments for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Profile policies ----------------------------------------------------------
-- Public reads should use get_public_profile() so hidden fields stay private.

drop policy if exists "profiles_select_own_or_staff" on public.profiles;
create policy "profiles_select_own_or_staff"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_moderator());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Membership policies -------------------------------------------------------
-- Users change their memberships via set_my_memberships() RPC; direct insert
-- is limited to non-verified rows, and updates are admin-only.

drop policy if exists "memberships_select" on public.memberships;
create policy "memberships_select"
  on public.memberships for select
  to anon, authenticated
  using (
    user_id = auth.uid()
    or public.is_moderator()
    or public.is_profile_public(user_id)
  );

drop policy if exists "memberships_insert_own_unverified" on public.memberships;
create policy "memberships_insert_own_unverified"
  on public.memberships for insert
  to authenticated
  with check (user_id = auth.uid() and verified_at is null);

drop policy if exists "memberships_admin_write" on public.memberships;
create policy "memberships_admin_write"
  on public.memberships for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "memberships_delete_own_unverified" on public.memberships;
create policy "memberships_delete_own_unverified"
  on public.memberships for delete
  to authenticated
  using (user_id = auth.uid() and verified_at is null);

-- Role policies -------------------------------------------------------------

drop policy if exists "roles_public_read" on public.roles;
create policy "roles_public_read"
  on public.roles for select
  to anon, authenticated
  using (true);

drop policy if exists "roles_admin_write" on public.roles;
create policy "roles_admin_write"
  on public.roles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "user_roles_select_own_or_staff" on public.user_roles;
create policy "user_roles_select_own_or_staff"
  on public.user_roles for select
  to authenticated
  using (user_id = auth.uid() or public.is_moderator());

drop policy if exists "user_roles_admin_write" on public.user_roles;
create policy "user_roles_admin_write"
  on public.user_roles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Verification request policies --------------------------------------------

drop policy if exists "verification_requests_select_own_or_moderator" on public.verification_requests;
create policy "verification_requests_select_own_or_moderator"
  on public.verification_requests for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.can_moderate_university(university_id)
  );

drop policy if exists "verification_requests_insert_own_pending" on public.verification_requests;
create policy "verification_requests_insert_own_pending"
  on public.verification_requests for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and review_note is null
  );

-- Updates happen through review_verification_request() RPC only.

-- Audit log policies --------------------------------------------------------

drop policy if exists "audit_logs_admin_read" on public.audit_logs;
create policy "audit_logs_admin_read"
  on public.audit_logs for select
  to authenticated
  using (public.is_admin());

drop policy if exists "audit_logs_admin_insert" on public.audit_logs;
create policy "audit_logs_admin_insert"
  on public.audit_logs for insert
  to authenticated
  with check (public.is_admin());


-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0003 Storage buckets & policies
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists "avatars_user_insert_own_folder" on storage.objects;
create policy "avatars_user_insert_own_folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_user_update_own_folder" on storage.objects;
create policy "avatars_user_update_own_folder"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_user_delete_own_folder" on storage.objects;
create policy "avatars_user_delete_own_folder"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );


-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0004 Artworks & portfolio schema
-- Profile skills/links, artwork categories, artworks, media, tags, privacy,
-- RLS policies and public read RPCs.
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_type where typname = 'privacy_level') then
    create type public.privacy_level as enum ('public', 'unlisted', 'private');
  end if;
end $$;

-- Profile extensions --------------------------------------------------------

alter table public.profiles
  add column if not exists skills text[] not null default '{}'::text[],
  add column if not exists external_links jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_skills_count'
  ) then
    alter table public.profiles
      add constraint profiles_skills_count check (cardinality(skills) <= 20);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_external_links_shape'
  ) then
    alter table public.profiles
      add constraint profiles_external_links_shape check (
        jsonb_typeof(external_links) = 'array'
        and jsonb_array_length(external_links) <= 6
      );
  end if;
end $$;

-- Artwork categories --------------------------------------------------------

create table if not exists public.artwork_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint artwork_categories_slug_format check (slug ~ '^[a-z0-9_]+$')
);

insert into public.artwork_categories (slug, name_ar, name_en, sort_order)
values
  ('painting', 'تصوير', 'Painting', 10),
  ('drawing', 'رسم', 'Drawing', 20),
  ('graphic_design', 'تصميم جرافيكي', 'Graphic Design', 30),
  ('interior_design', 'تصميم داخلي', 'Interior Design', 40),
  ('sculpture', 'نحت', 'Sculpture', 50),
  ('photography', 'تصوير فوتوغرافي', 'Photography', 60),
  ('3d_art', 'فن ثلاثي الأبعاد', '3D Art', 70),
  ('animation', 'رسوم متحركة', 'Animation', 80),
  ('crafts', 'حرف فنية', 'Crafts', 90),
  ('other', 'أعمال أخرى', 'Other', 100)
on conflict (slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en,
    sort_order = excluded.sort_order;

-- Artworks ------------------------------------------------------------------

create table if not exists public.artworks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null
    constraint artworks_user_id_fkey references public.profiles(id) on delete cascade,
  category_id uuid not null
    constraint artworks_category_id_fkey references public.artwork_categories(id) on delete restrict,
  title text not null,
  description text,
  year integer,
  materials text,
  visibility public.privacy_level not null default 'public',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint artworks_title_length check (char_length(trim(title)) between 2 and 140),
  constraint artworks_description_length check (description is null or char_length(description) <= 3000),
  constraint artworks_materials_length check (materials is null or char_length(materials) <= 160),
  constraint artworks_year_range check (year is null or year between 1000 and 2100)
);

create index if not exists artworks_user_id_idx on public.artworks(user_id);
create index if not exists artworks_category_id_idx on public.artworks(category_id);
create index if not exists artworks_user_visibility_created_idx
  on public.artworks(user_id, visibility, created_at desc);
create index if not exists artworks_created_at_idx on public.artworks(created_at desc);

drop trigger if exists artworks_set_updated_at on public.artworks;
create trigger artworks_set_updated_at
  before update on public.artworks
  for each row execute function public.set_updated_at();

-- Artwork media -------------------------------------------------------------

create table if not exists public.artwork_media (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null
    constraint artwork_media_artwork_id_fkey references public.artworks(id) on delete cascade,
  storage_path text not null unique,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create index if not exists artwork_media_artwork_id_idx
  on public.artwork_media(artwork_id, position);

-- Tags ----------------------------------------------------------------------

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now(),
  constraint tags_name_length check (char_length(name) between 1 and 30),
  constraint tags_name_normalized check (name = lower(trim(name)))
);

create table if not exists public.artwork_tags (
  artwork_id uuid not null
    constraint artwork_tags_artwork_id_fkey references public.artworks(id) on delete cascade,
  tag_id uuid not null
    constraint artwork_tags_tag_id_fkey references public.tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (artwork_id, tag_id)
);

create index if not exists artwork_tags_tag_id_idx on public.artwork_tags(tag_id);

-- Helpers -------------------------------------------------------------------

create or replace function public.is_artwork_public(p_artwork_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.artworks a
    where a.id = p_artwork_id
      and a.visibility = 'public'
      and public.is_profile_public(a.user_id)
  );
$$;

-- Used by storage.objects policies: maps an object path segment pair to an
-- accessible artwork without exposing private rows.
create or replace function public.can_access_artwork_media(
  p_owner_id text,
  p_artwork_id text
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.artworks a
    join public.profiles p on p.id = a.user_id
    where a.id::text = p_artwork_id
      and a.user_id::text = p_owner_id
      and (
        a.user_id = auth.uid()
        or (a.visibility in ('public', 'unlisted') and p.is_public = true)
      )
  );
$$;

-- Public profile RPC (recreated to include skills and external links) -------

drop function if exists public.get_public_profile(text);

create function public.get_public_profile(p_username text)
returns table (
  id uuid,
  username text,
  display_name text,
  bio text,
  avatar_url text,
  cover_url text,
  locale text,
  university_id uuid,
  faculty_id uuid,
  department_id uuid,
  academic_year text,
  show_university boolean,
  created_at timestamptz,
  updated_at timestamptz,
  skills text[],
  external_links jsonb
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    p.username,
    p.display_name,
    p.bio,
    p.avatar_url,
    p.cover_url,
    p.locale,
    case when p.show_university then p.university_id else null end,
    case when p.show_university then p.faculty_id else null end,
    case when p.show_university then p.department_id else null end,
    case when p.show_university then p.academic_year else null end,
    p.show_university,
    p.created_at,
    p.updated_at,
    p.skills,
    p.external_links
  from public.profiles p
  where p.username = lower(trim(p_username))
    and p.is_public = true;
$$;

-- Artwork detail RPC --------------------------------------------------------
-- Returns public/unlisted artworks for public profiles, plus own artworks
-- regardless of visibility. Used for unlisted share links and private previews.

create or replace function public.get_artwork_detail(p_artwork_id uuid)
returns table (
  id uuid,
  user_id uuid,
  title text,
  description text,
  year integer,
  materials text,
  visibility public.privacy_level,
  created_at timestamptz,
  updated_at timestamptz,
  category_id uuid,
  category_slug text,
  category_name_ar text,
  category_name_en text,
  author_username text,
  author_display_name text,
  author_avatar_url text,
  media jsonb,
  tags text[]
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    a.id,
    a.user_id,
    a.title,
    a.description,
    a.year,
    a.materials,
    a.visibility,
    a.created_at,
    a.updated_at,
    c.id,
    c.slug,
    c.name_ar,
    c.name_en,
    p.username,
    p.display_name,
    p.avatar_url,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', m.id,
            'storage_path', m.storage_path,
            'position', m.position
          )
          order by m.position, m.created_at
        )
        from public.artwork_media m
        where m.artwork_id = a.id
      ),
      '[]'::jsonb
    ),
    coalesce(
      (
        select array_agg(t.name order by t.name)
        from public.artwork_tags art
        join public.tags t on t.id = art.tag_id
        where art.artwork_id = a.id
      ),
      array[]::text[]
    )
  from public.artworks a
  join public.artwork_categories c on c.id = a.category_id
  join public.profiles p on p.id = a.user_id
  where a.id = p_artwork_id
    and (
      a.user_id = auth.uid()
      or (a.visibility in ('public', 'unlisted') and p.is_public = true)
    );
$$;

-- Function grants -----------------------------------------------------------

revoke all on function public.get_public_profile(text) from public;
revoke all on function public.is_artwork_public(uuid) from public;
revoke all on function public.can_access_artwork_media(text, text) from public;
revoke all on function public.get_artwork_detail(uuid) from public;

grant execute on function public.get_public_profile(text) to anon, authenticated;
grant execute on function public.is_artwork_public(uuid) to anon, authenticated;
grant execute on function public.can_access_artwork_media(text, text) to anon, authenticated;
grant execute on function public.get_artwork_detail(uuid) to anon, authenticated;

-- Row Level Security --------------------------------------------------------

alter table public.artwork_categories enable row level security;
alter table public.artworks enable row level security;
alter table public.artwork_media enable row level security;
alter table public.tags enable row level security;
alter table public.artwork_tags enable row level security;

-- Categories ---------------------------------------------------------------

drop policy if exists "artwork_categories_public_read" on public.artwork_categories;
create policy "artwork_categories_public_read"
  on public.artwork_categories for select
  to anon, authenticated
  using (true);

drop policy if exists "artwork_categories_admin_write" on public.artwork_categories;
create policy "artwork_categories_admin_write"
  on public.artwork_categories for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Artworks -----------------------------------------------------------------

drop policy if exists "artworks_select_public_or_own" on public.artworks;
create policy "artworks_select_public_or_own"
  on public.artworks for select
  to anon, authenticated
  using (
    user_id = auth.uid()
    or (
      visibility = 'public'
      and public.is_profile_public(user_id)
    )
  );

drop policy if exists "artworks_insert_own" on public.artworks;
create policy "artworks_insert_own"
  on public.artworks for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "artworks_update_own" on public.artworks;
create policy "artworks_update_own"
  on public.artworks for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "artworks_delete_own" on public.artworks;
create policy "artworks_delete_own"
  on public.artworks for delete
  to authenticated
  using (user_id = auth.uid());

-- Artwork media ------------------------------------------------------------

drop policy if exists "artwork_media_select_public_or_own" on public.artwork_media;
create policy "artwork_media_select_public_or_own"
  on public.artwork_media for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.artworks a
      where a.id = artwork_id
        and (
          a.user_id = auth.uid()
          or (a.visibility = 'public' and public.is_profile_public(a.user_id))
        )
    )
  );

drop policy if exists "artwork_media_insert_own" on public.artwork_media;
create policy "artwork_media_insert_own"
  on public.artwork_media for insert
  to authenticated
  with check (
    exists (
      select 1 from public.artworks a
      where a.id = artwork_id and a.user_id = auth.uid()
    )
  );

drop policy if exists "artwork_media_update_own" on public.artwork_media;
create policy "artwork_media_update_own"
  on public.artwork_media for update
  to authenticated
  using (
    exists (
      select 1 from public.artworks a
      where a.id = artwork_id and a.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.artworks a
      where a.id = artwork_id and a.user_id = auth.uid()
    )
  );

drop policy if exists "artwork_media_delete_own" on public.artwork_media;
create policy "artwork_media_delete_own"
  on public.artwork_media for delete
  to authenticated
  using (
    exists (
      select 1 from public.artworks a
      where a.id = artwork_id and a.user_id = auth.uid()
    )
  );

-- Tags ---------------------------------------------------------------------

drop policy if exists "tags_public_read" on public.tags;
create policy "tags_public_read"
  on public.tags for select
  to anon, authenticated
  using (true);

drop policy if exists "tags_authenticated_insert" on public.tags;
create policy "tags_authenticated_insert"
  on public.tags for insert
  to authenticated
  with check (true);

drop policy if exists "tags_admin_write" on public.tags;
create policy "tags_admin_write"
  on public.tags for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Artwork tags -------------------------------------------------------------

drop policy if exists "artwork_tags_select_public_or_own" on public.artwork_tags;
create policy "artwork_tags_select_public_or_own"
  on public.artwork_tags for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.artworks a
      where a.id = artwork_id
        and (
          a.user_id = auth.uid()
          or (a.visibility = 'public' and public.is_profile_public(a.user_id))
        )
    )
  );

drop policy if exists "artwork_tags_insert_own" on public.artwork_tags;
create policy "artwork_tags_insert_own"
  on public.artwork_tags for insert
  to authenticated
  with check (
    exists (
      select 1 from public.artworks a
      where a.id = artwork_id and a.user_id = auth.uid()
    )
  );

drop policy if exists "artwork_tags_delete_own" on public.artwork_tags;
create policy "artwork_tags_delete_own"
  on public.artwork_tags for delete
  to authenticated
  using (
    exists (
      select 1 from public.artworks a
      where a.id = artwork_id and a.user_id = auth.uid()
    )
  );


-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0005 Artwork storage bucket & policies
-- Private bucket; media is served to clients via short-lived signed URLs.
-- Path layout: artworks/{user_id}/{artwork_id}/{random}.{ext}
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'artworks',
  'artworks',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "artworks_storage_read_accessible" on storage.objects;
create policy "artworks_storage_read_accessible"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'artworks'
    and public.can_access_artwork_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

drop policy if exists "artworks_storage_insert_own" on storage.objects;
create policy "artworks_storage_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'artworks'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.artworks a
      where a.id::text = (storage.foldername(name))[2]
        and a.user_id = auth.uid()
    )
  );

drop policy if exists "artworks_storage_update_own" on storage.objects;
create policy "artworks_storage_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'artworks'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'artworks'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "artworks_storage_delete_own" on storage.objects;
create policy "artworks_storage_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'artworks'
    and (storage.foldername(name))[1] = auth.uid()::text
  );


-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0006 Community schema
-- Posts, media, comments, reactions, bookmarks, follows, reports, moderation
-- actions, RPCs, grants and RLS policies.
-- ---------------------------------------------------------------------------

-- Posts ---------------------------------------------------------------------

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null
    constraint posts_user_id_fkey references public.profiles(id) on delete cascade,
  artwork_id uuid
    constraint posts_artwork_id_fkey references public.artworks(id) on delete set null,
  category_id uuid
    constraint posts_category_id_fkey references public.artwork_categories(id) on delete set null,
  body text not null default '',
  visibility public.privacy_level not null default 'public',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_body_length check (char_length(body) <= 2000)
);

create index if not exists posts_user_id_idx on public.posts(user_id);
create index if not exists posts_category_id_idx on public.posts(category_id);
create index if not exists posts_artwork_id_idx on public.posts(artwork_id);
create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists posts_visibility_created_idx
  on public.posts(visibility, created_at desc);

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

create or replace function public.validate_post_artwork_owner()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.artwork_id is not null then
    if not exists (
      select 1 from public.artworks a
      where a.id = new.artwork_id
        and a.user_id = new.user_id
    ) then
      raise exception 'artwork_not_found';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists posts_validate_artwork_owner on public.posts;
create trigger posts_validate_artwork_owner
  before insert or update of artwork_id, user_id on public.posts
  for each row execute function public.validate_post_artwork_owner();

-- Post media ----------------------------------------------------------------

create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null
    constraint post_media_post_id_fkey references public.posts(id) on delete cascade,
  storage_path text not null unique,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create index if not exists post_media_post_id_idx
  on public.post_media(post_id, position);

-- Comments ------------------------------------------------------------------

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null
    constraint comments_post_id_fkey references public.posts(id) on delete cascade,
  user_id uuid not null
    constraint comments_user_id_fkey references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint comments_body_length check (char_length(trim(body)) between 1 and 1000)
);

create index if not exists comments_post_id_idx
  on public.comments(post_id, created_at asc);
create index if not exists comments_user_id_idx on public.comments(user_id);

-- Reactions -----------------------------------------------------------------

create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null
    constraint reactions_post_id_fkey references public.posts(id) on delete cascade,
  user_id uuid not null
    constraint reactions_user_id_fkey references public.profiles(id) on delete cascade,
  kind text not null default 'like'
    constraint reactions_kind_check check (kind in ('like')),
  created_at timestamptz not null default now(),
  constraint reactions_post_user_kind_unique unique (post_id, user_id, kind)
);

create index if not exists reactions_post_id_idx on public.reactions(post_id);
create index if not exists reactions_user_id_idx on public.reactions(user_id);

-- Bookmarks -----------------------------------------------------------------

create table if not exists public.bookmarks (
  user_id uuid not null
    constraint bookmarks_user_id_fkey references public.profiles(id) on delete cascade,
  post_id uuid not null
    constraint bookmarks_post_id_fkey references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create index if not exists bookmarks_post_id_idx on public.bookmarks(post_id);

-- Follows -------------------------------------------------------------------

create table if not exists public.follows (
  follower_id uuid not null
    constraint follows_follower_id_fkey references public.profiles(id) on delete cascade,
  following_id uuid not null
    constraint follows_following_id_fkey references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_no_self check (follower_id <> following_id)
);

create index if not exists follows_following_id_idx on public.follows(following_id);

-- Reports & moderation ------------------------------------------------------

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid
    constraint reports_reporter_id_fkey references public.profiles(id) on delete set null,
  target_type text not null
    constraint reports_target_type_check
      check (target_type in ('post', 'comment', 'artwork', 'profile')),
  target_id uuid not null,
  reason text not null
    constraint reports_reason_check
      check (reason in ('spam', 'harassment', 'copyright', 'inappropriate', 'other')),
  details text,
  status text not null default 'open'
    constraint reports_status_check
      check (status in ('open', 'reviewed', 'resolved', 'dismissed')),
  reviewed_by uuid
    constraint reports_reviewed_by_fkey references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now(),
  constraint reports_details_length check (details is null or char_length(details) <= 500),
  constraint reports_resolution_note_length
    check (resolution_note is null or char_length(resolution_note) <= 500)
);

create index if not exists reports_status_created_idx
  on public.reports(status, created_at desc);
create index if not exists reports_target_idx
  on public.reports(target_type, target_id);
create unique index if not exists reports_reporter_target_open_unique
  on public.reports(reporter_id, target_type, target_id)
  where status = 'open';

create table if not exists public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid
    constraint moderation_actions_moderator_id_fkey references public.profiles(id) on delete set null,
  report_id uuid
    constraint moderation_actions_report_id_fkey references public.reports(id) on delete set null,
  target_type text not null
    constraint moderation_actions_target_type_check
      check (target_type in ('post', 'comment', 'artwork', 'profile')),
  target_id uuid not null,
  action text not null,
  note text,
  created_at timestamptz not null default now(),
  constraint moderation_actions_note_length check (note is null or char_length(note) <= 500)
);

create index if not exists moderation_actions_created_idx
  on public.moderation_actions(created_at desc);
create index if not exists moderation_actions_report_idx
  on public.moderation_actions(report_id);

-- Helpers -------------------------------------------------------------------

create or replace function public.can_view_post(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.posts p
    where p.id = p_post_id
      and (
        p.user_id = auth.uid()
        or (p.visibility in ('public', 'unlisted') and public.is_profile_public(p.user_id))
      )
  );
$$;

create or replace function public.can_access_post_media(
  p_owner_id text,
  p_post_id text
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.posts p
    join public.profiles pr on pr.id = p.user_id
    where p.id::text = p_post_id
      and p.user_id::text = p_owner_id
      and (
        p.user_id = auth.uid()
        or (p.visibility in ('public', 'unlisted') and pr.is_public = true)
      )
  );
$$;

-- Feed / search RPC ---------------------------------------------------------

create or replace function public.get_feed_posts(
  p_limit integer default 10,
  p_offset integer default 0,
  p_category_slug text default null,
  p_query text default null,
  p_following_only boolean default false,
  p_bookmarked_only boolean default false
)
returns table (
  id uuid,
  user_id uuid,
  body text,
  visibility public.privacy_level,
  category_id uuid,
  category_slug text,
  category_name_ar text,
  category_name_en text,
  artwork_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  author_username text,
  author_display_name text,
  author_avatar_url text,
  media jsonb,
  reaction_count integer,
  comment_count integer,
  viewer_reacted boolean,
  viewer_bookmarked boolean,
  viewer_follows_author boolean,
  artwork jsonb,
  total_count bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with filtered as (
    select
      p.*,
      count(*) over() as total_count
    from public.posts p
    where (
      p.user_id = auth.uid()
      or (p.visibility = 'public' and public.is_profile_public(p.user_id))
      or (
        coalesce(p_bookmarked_only, false)
        and p.visibility = 'unlisted'
        and public.is_profile_public(p.user_id)
      )
    )
    and (
      p_category_slug is null
      or trim(p_category_slug) = ''
      or exists (
        select 1
        from public.artwork_categories c
        where c.id = p.category_id
          and c.slug = trim(p_category_slug)
      )
    )
    and (
      p_query is null
      or trim(p_query) = ''
      or lower(p.body) like (
        '%' ||
        replace(
          replace(
            replace(lower(trim(p_query)), '\', '\\'),
            '%', '\%'
          ),
          '_', '\_'
        ) || '%'
      ) escape '\'
    )
    and (
      coalesce(p_following_only, false) = false
      or exists (
        select 1
        from public.follows f
        where f.follower_id = auth.uid()
          and f.following_id = p.user_id
      )
    )
    and (
      coalesce(p_bookmarked_only, false) = false
      or exists (
        select 1
        from public.bookmarks b
        where b.post_id = p.id
          and b.user_id = auth.uid()
      )
    )
    order by p.created_at desc
    limit greatest(1, least(coalesce(p_limit, 10), 30))
    offset greatest(0, coalesce(p_offset, 0))
  )
  select
    f.id,
    f.user_id,
    f.body,
    f.visibility,
    f.category_id,
    c.slug,
    c.name_ar,
    c.name_en,
    f.artwork_id,
    f.created_at,
    f.updated_at,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', m.id,
            'storage_path', m.storage_path,
            'position', m.position
          )
          order by m.position, m.created_at
        )
        from public.post_media m
        where m.post_id = f.id
      ),
      '[]'::jsonb
    ),
    (
      select count(*)::integer
      from public.reactions r
      where r.post_id = f.id
        and r.kind = 'like'
    ),
    (
      select count(*)::integer
      from public.comments cm
      where cm.post_id = f.id
    ),
    exists (
      select 1 from public.reactions r
      where r.post_id = f.id
        and r.user_id = auth.uid()
        and r.kind = 'like'
    ),
    exists (
      select 1 from public.bookmarks b
      where b.post_id = f.id
        and b.user_id = auth.uid()
    ),
    exists (
      select 1 from public.follows fo
      where fo.follower_id = auth.uid()
        and fo.following_id = f.user_id
    ),
    case
      when f.artwork_id is not null then (
        select jsonb_build_object(
          'id', aw.id,
          'title', aw.title,
          'cover_path', (
            select am.storage_path
            from public.artwork_media am
            where am.artwork_id = aw.id
            order by am.position, am.created_at
            limit 1
          )
        )
        from public.artworks aw
        where aw.id = f.artwork_id
          and (
            aw.user_id = auth.uid()
            or (
              aw.visibility in ('public', 'unlisted')
              and public.is_profile_public(aw.user_id)
            )
          )
      )
      else null
    end,
    f.total_count
  from filtered f
  join public.profiles pr on pr.id = f.user_id
  left join public.artwork_categories c on c.id = f.category_id
  order by f.created_at desc;
$$;

create or replace function public.get_post_detail(p_post_id uuid)
returns table (
  id uuid,
  user_id uuid,
  body text,
  visibility public.privacy_level,
  category_id uuid,
  category_slug text,
  category_name_ar text,
  category_name_en text,
  artwork_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  author_username text,
  author_display_name text,
  author_avatar_url text,
  media jsonb,
  reaction_count integer,
  comment_count integer,
  viewer_reacted boolean,
  viewer_bookmarked boolean,
  viewer_follows_author boolean,
  artwork jsonb,
  total_count bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    p.user_id,
    p.body,
    p.visibility,
    p.category_id,
    c.slug,
    c.name_ar,
    c.name_en,
    p.artwork_id,
    p.created_at,
    p.updated_at,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', m.id,
            'storage_path', m.storage_path,
            'position', m.position
          )
          order by m.position, m.created_at
        )
        from public.post_media m
        where m.post_id = p.id
      ),
      '[]'::jsonb
    ),
    (
      select count(*)::integer
      from public.reactions r
      where r.post_id = p.id
        and r.kind = 'like'
    ),
    (
      select count(*)::integer
      from public.comments cm
      where cm.post_id = p.id
    ),
    exists (
      select 1 from public.reactions r
      where r.post_id = p.id
        and r.user_id = auth.uid()
        and r.kind = 'like'
    ),
    exists (
      select 1 from public.bookmarks b
      where b.post_id = p.id
        and b.user_id = auth.uid()
    ),
    exists (
      select 1 from public.follows fo
      where fo.follower_id = auth.uid()
        and fo.following_id = p.user_id
    ),
    case
      when p.artwork_id is not null then (
        select jsonb_build_object(
          'id', aw.id,
          'title', aw.title,
          'cover_path', (
            select am.storage_path
            from public.artwork_media am
            where am.artwork_id = aw.id
            order by am.position, am.created_at
            limit 1
          )
        )
        from public.artworks aw
        where aw.id = p.artwork_id
          and (
            aw.user_id = auth.uid()
            or (
              aw.visibility in ('public', 'unlisted')
              and public.is_profile_public(aw.user_id)
            )
          )
      )
      else null
    end,
    1::bigint
  from public.posts p
  join public.profiles pr on pr.id = p.user_id
  left join public.artwork_categories c on c.id = p.category_id
  where p.id = p_post_id
    and (
      p.user_id = auth.uid()
      or (p.visibility in ('public', 'unlisted') and public.is_profile_public(p.user_id))
    );
$$;

create or replace function public.get_post_comments(p_post_id uuid)
returns table (
  id uuid,
  post_id uuid,
  user_id uuid,
  body text,
  created_at timestamptz,
  author_username text,
  author_display_name text,
  author_avatar_url text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    cm.id,
    cm.post_id,
    cm.user_id,
    cm.body,
    cm.created_at,
    pr.username,
    pr.display_name,
    pr.avatar_url
  from public.comments cm
  join public.profiles pr on pr.id = cm.user_id
  where cm.post_id = p_post_id
    and public.can_view_post(p_post_id)
  order by cm.created_at asc
  limit 200;
$$;

-- Search RPCs ---------------------------------------------------------------

create or replace function public.search_public_profiles(
  p_query text,
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  bio text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with pattern as (
    select case
      when p_query is null or trim(p_query) = '' then ''
      else '%' || replace(
        replace(
          replace(lower(trim(p_query)), '\', '\\'),
          '%', '\%'
        ),
        '_', '\_'
      ) || '%'
    end as term
  )
  select p.id, p.username, p.display_name, p.avatar_url, p.bio
  from public.profiles p
  cross join pattern pt
  where p.is_public = true
    and (
      pt.term = ''
      or lower(p.username) like pt.term escape '\'
      or lower(p.display_name) like pt.term escape '\'
      or lower(coalesce(p.bio, '')) like pt.term escape '\'
    )
  order by p.display_name asc
  limit greatest(1, least(coalesce(p_limit, 12), 30))
  offset greatest(0, coalesce(p_offset, 0));
$$;

create or replace function public.search_artworks(
  p_query text,
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  id uuid,
  user_id uuid,
  title text,
  description text,
  year integer,
  materials text,
  visibility public.privacy_level,
  created_at timestamptz,
  category_slug text,
  category_name_ar text,
  category_name_en text,
  author_username text,
  author_display_name text,
  author_avatar_url text,
  cover_path text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with pattern as (
    select case
      when p_query is null or trim(p_query) = '' then ''
      else '%' || replace(
        replace(
          replace(lower(trim(p_query)), '\', '\\'),
          '%', '\%'
        ),
        '_', '\_'
      ) || '%'
    end as term
  )
  select
    aw.id,
    aw.user_id,
    aw.title,
    aw.description,
    aw.year,
    aw.materials,
    aw.visibility,
    aw.created_at,
    c.slug,
    c.name_ar,
    c.name_en,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    (
      select am.storage_path
      from public.artwork_media am
      where am.artwork_id = aw.id
      order by am.position, am.created_at
      limit 1
    ) as cover_path
  from public.artworks aw
  join public.profiles pr on pr.id = aw.user_id
  left join public.artwork_categories c on c.id = aw.category_id
  cross join pattern pt
  where (
    aw.user_id = auth.uid()
    or (aw.visibility = 'public' and public.is_profile_public(aw.user_id))
  )
  and (
    pt.term = ''
    or lower(aw.title) like pt.term escape '\'
    or lower(coalesce(aw.description, '')) like pt.term escape '\'
    or lower(coalesce(aw.materials, '')) like pt.term escape '\'
    or exists (
      select 1
      from public.artwork_tags at
      join public.tags t on t.id = at.tag_id
      where at.artwork_id = aw.id
        and lower(t.name) like pt.term escape '\'
    )
  )
  order by aw.created_at desc
  limit greatest(1, least(coalesce(p_limit, 12), 30))
  offset greatest(0, coalesce(p_offset, 0));
$$;

-- Follow / interaction RPCs -------------------------------------------------

create or replace function public.get_profile_follow_info(p_user_id uuid)
returns table (
  follower_count integer,
  following_count integer,
  viewer_following boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    (
      select count(*)::integer
      from public.follows f
      where f.following_id = p_user_id
    ),
    (
      select count(*)::integer
      from public.follows f
      where f.follower_id = p_user_id
    ),
    exists (
      select 1 from public.follows f
      where f.follower_id = auth.uid()
        and f.following_id = p_user_id
    )
  where exists (
    select 1 from public.profiles p
    where p.id = p_user_id
      and (p.is_public = true or p.id = auth.uid())
  );
$$;

create or replace function public.toggle_post_reaction(p_post_id uuid)
returns table (reacted boolean, reaction_count integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_reacted boolean;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if not public.can_view_post(p_post_id) then
    raise exception 'post_not_found';
  end if;

  if exists (
    select 1 from public.reactions r
    where r.post_id = p_post_id
      and r.user_id = v_user_id
      and r.kind = 'like'
  ) then
    delete from public.reactions r
    where r.post_id = p_post_id
      and r.user_id = v_user_id
      and r.kind = 'like';
    v_reacted := false;
  else
    insert into public.reactions (post_id, user_id, kind)
    values (p_post_id, v_user_id, 'like')
    on conflict (post_id, user_id, kind) do nothing;
    v_reacted := true;
  end if;

  select count(*)::integer into v_count
  from public.reactions r
  where r.post_id = p_post_id
    and r.kind = 'like';

  return query select v_reacted, v_count;
end;
$$;

create or replace function public.toggle_post_bookmark(p_post_id uuid)
returns table (bookmarked boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_bookmarked boolean;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if not public.can_view_post(p_post_id) then
    raise exception 'post_not_found';
  end if;

  if exists (
    select 1 from public.bookmarks b
    where b.post_id = p_post_id
      and b.user_id = v_user_id
  ) then
    delete from public.bookmarks b
    where b.post_id = p_post_id
      and b.user_id = v_user_id;
    v_bookmarked := false;
  else
    insert into public.bookmarks (user_id, post_id)
    values (v_user_id, p_post_id)
    on conflict (user_id, post_id) do nothing;
    v_bookmarked := true;
  end if;

  return query select v_bookmarked;
end;
$$;

create or replace function public.toggle_follow(p_target_user_id uuid)
returns table (following boolean, follower_count integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_following boolean;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if v_user_id = p_target_user_id then
    raise exception 'invalid_input';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_target_user_id
      and p.is_public = true
  ) then
    raise exception 'profile_not_found';
  end if;

  if exists (
    select 1 from public.follows f
    where f.follower_id = v_user_id
      and f.following_id = p_target_user_id
  ) then
    delete from public.follows f
    where f.follower_id = v_user_id
      and f.following_id = p_target_user_id;
    v_following := false;
  else
    insert into public.follows (follower_id, following_id)
    values (v_user_id, p_target_user_id)
    on conflict (follower_id, following_id) do nothing;
    v_following := true;
  end if;

  select count(*)::integer into v_count
  from public.follows f
  where f.following_id = p_target_user_id;

  return query select v_following, v_count;
end;
$$;

-- Moderation RPCs -----------------------------------------------------------

create or replace function public.get_moderation_reports(
  p_status text default 'open',
  p_limit integer default 50
)
returns table (
  id uuid,
  target_type text,
  target_id uuid,
  reason text,
  details text,
  status text,
  created_at timestamptz,
  reporter_username text,
  reporter_display_name text,
  target_preview text,
  target_author_username text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    r.id,
    r.target_type,
    r.target_id,
    r.reason,
    r.details,
    r.status,
    r.created_at,
    rp.username,
    rp.display_name,
    case r.target_type
      when 'post' then (
        select left(p.body, 240) from public.posts p where p.id = r.target_id
      )
      when 'comment' then (
        select left(c.body, 240) from public.comments c where c.id = r.target_id
      )
      when 'artwork' then (
        select aw.title from public.artworks aw where aw.id = r.target_id
      )
      when 'profile' then (
        select pr.username || ' · ' || pr.display_name
        from public.profiles pr
        where pr.id = r.target_id
      )
    end,
    case r.target_type
      when 'post' then (
        select pr2.username
        from public.posts p
        join public.profiles pr2 on pr2.id = p.user_id
        where p.id = r.target_id
      )
      when 'comment' then (
        select pr2.username
        from public.comments c
        join public.profiles pr2 on pr2.id = c.user_id
        where c.id = r.target_id
      )
      when 'artwork' then (
        select pr2.username
        from public.artworks aw
        join public.profiles pr2 on pr2.id = aw.user_id
        where aw.id = r.target_id
      )
      when 'profile' then (
        select pr2.username from public.profiles pr2 where pr2.id = r.target_id
      )
    end
  from public.reports r
  left join public.profiles rp on rp.id = r.reporter_id
  where public.is_moderator(auth.uid())
    and (
      p_status is null
      or p_status = ''
      or r.status = p_status
    )
  order by r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 100));
$$;

create or replace function public.review_report(
  p_report_id uuid,
  p_action text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_report public.reports%rowtype;
  v_note text := left(nullif(trim(coalesce(p_note, '')), ''), 500);
  v_status text;
  v_action_key text;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  if not public.is_moderator(v_actor) then
    raise exception 'not_authorized';
  end if;

  if p_action not in ('dismiss', 'resolve', 'remove_content') then
    raise exception 'invalid_decision';
  end if;

  select * into v_report
  from public.reports r
  where r.id = p_report_id
  for update;

  if not found then
    raise exception 'report_not_found';
  end if;

  if v_report.status in ('resolved', 'dismissed') then
    raise exception 'report_already_reviewed';
  end if;

  if p_action = 'dismiss' then
    v_status := 'dismissed';
    v_action_key := 'dismissed';
    update public.reports r
    set status = v_status,
        reviewed_by = v_actor,
        reviewed_at = now(),
        resolution_note = v_note
    where r.id = p_report_id;
  elsif p_action = 'resolve' then
    v_status := 'resolved';
    v_action_key := 'resolved';
    update public.reports r
    set status = v_status,
        reviewed_by = v_actor,
        reviewed_at = now(),
        resolution_note = v_note
    where r.id = p_report_id;
  else
    v_status := 'resolved';
    v_action_key := 'content_removed';

    if v_report.target_type = 'post' then
      delete from public.posts p where p.id = v_report.target_id;
    elsif v_report.target_type = 'comment' then
      delete from public.comments c where c.id = v_report.target_id;
    elsif v_report.target_type = 'artwork' then
      update public.artworks aw
      set visibility = 'private'
      where aw.id = v_report.target_id;
    elsif v_report.target_type = 'profile' then
      update public.profiles pr
      set is_public = false
      where pr.id = v_report.target_id;
    end if;

    update public.reports r
    set status = v_status,
        reviewed_by = v_actor,
        reviewed_at = now(),
        resolution_note = v_note
    where r.id = p_report_id
      or (
        r.target_type = v_report.target_type
        and r.target_id = v_report.target_id
        and r.status in ('open', 'reviewed')
      );
  end if;

  insert into public.moderation_actions (
    moderator_id,
    report_id,
    target_type,
    target_id,
    action,
    note
  ) values (
    v_actor,
    p_report_id,
    v_report.target_type,
    v_report.target_id,
    v_action_key,
    v_note
  );

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  ) values (
    v_actor,
    'report.' || v_action_key,
    'report',
    p_report_id::text,
    jsonb_build_object(
      'target_type', v_report.target_type,
      'target_id', v_report.target_id,
      'note', v_note
    )
  );
end;
$$;

-- Function grants -----------------------------------------------------------

revoke all on function public.can_view_post(uuid) from public;
revoke all on function public.can_access_post_media(text, text) from public;
revoke all on function public.get_feed_posts(integer, integer, text, text, boolean, boolean) from public;
revoke all on function public.get_post_detail(uuid) from public;
revoke all on function public.get_post_comments(uuid) from public;
revoke all on function public.search_public_profiles(text, integer, integer) from public;
revoke all on function public.search_artworks(text, integer, integer) from public;
revoke all on function public.get_profile_follow_info(uuid) from public;
revoke all on function public.toggle_post_reaction(uuid) from public;
revoke all on function public.toggle_post_bookmark(uuid) from public;
revoke all on function public.toggle_follow(uuid) from public;
revoke all on function public.get_moderation_reports(text, integer) from public;
revoke all on function public.review_report(uuid, text, text) from public;

grant execute on function public.can_view_post(uuid) to anon, authenticated;
grant execute on function public.can_access_post_media(text, text) to anon, authenticated;
grant execute on function public.get_feed_posts(integer, integer, text, text, boolean, boolean) to anon, authenticated;
grant execute on function public.get_post_detail(uuid) to anon, authenticated;
grant execute on function public.get_post_comments(uuid) to anon, authenticated;
grant execute on function public.search_public_profiles(text, integer, integer) to anon, authenticated;
grant execute on function public.search_artworks(text, integer, integer) to anon, authenticated;
grant execute on function public.get_profile_follow_info(uuid) to anon, authenticated;
grant execute on function public.toggle_post_reaction(uuid) to authenticated;
grant execute on function public.toggle_post_bookmark(uuid) to authenticated;
grant execute on function public.toggle_follow(uuid) to authenticated;
grant execute on function public.get_moderation_reports(text, integer) to authenticated;
grant execute on function public.review_report(uuid, text, text) to authenticated;

-- Row Level Security --------------------------------------------------------

alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.bookmarks enable row level security;
alter table public.follows enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_actions enable row level security;

-- Posts --------------------------------------------------------------------

drop policy if exists "posts_select_public_or_own" on public.posts;
create policy "posts_select_public_or_own"
  on public.posts for select
  to anon, authenticated
  using (
    user_id = auth.uid()
    or (
      visibility = 'public'
      and public.is_profile_public(user_id)
    )
  );

drop policy if exists "posts_insert_own" on public.posts;
create policy "posts_insert_own"
  on public.posts for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "posts_update_own" on public.posts;
create policy "posts_update_own"
  on public.posts for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "posts_delete_own" on public.posts;
create policy "posts_delete_own"
  on public.posts for delete
  to authenticated
  using (user_id = auth.uid());

-- Post media ---------------------------------------------------------------

drop policy if exists "post_media_select_accessible" on public.post_media;
create policy "post_media_select_accessible"
  on public.post_media for select
  to anon, authenticated
  using (public.can_view_post(post_id));

drop policy if exists "post_media_insert_own" on public.post_media;
create policy "post_media_insert_own"
  on public.post_media for insert
  to authenticated
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "post_media_update_own" on public.post_media;
create policy "post_media_update_own"
  on public.post_media for update
  to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "post_media_delete_own" on public.post_media;
create policy "post_media_delete_own"
  on public.post_media for delete
  to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.user_id = auth.uid()
    )
  );

-- Comments -----------------------------------------------------------------

drop policy if exists "comments_select_accessible" on public.comments;
create policy "comments_select_accessible"
  on public.comments for select
  to anon, authenticated
  using (public.can_view_post(post_id));

drop policy if exists "comments_insert_authenticated" on public.comments;
create policy "comments_insert_authenticated"
  on public.comments for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and public.can_view_post(post_id)
  );

drop policy if exists "comments_delete_own" on public.comments;
create policy "comments_delete_own"
  on public.comments for delete
  to authenticated
  using (user_id = auth.uid());

-- Reactions ----------------------------------------------------------------

drop policy if exists "reactions_select_own_or_staff" on public.reactions;
create policy "reactions_select_own_or_staff"
  on public.reactions for select
  to authenticated
  using (user_id = auth.uid() or public.is_moderator());

drop policy if exists "reactions_insert_own" on public.reactions;
create policy "reactions_insert_own"
  on public.reactions for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and public.can_view_post(post_id)
  );

drop policy if exists "reactions_delete_own" on public.reactions;
create policy "reactions_delete_own"
  on public.reactions for delete
  to authenticated
  using (user_id = auth.uid());

-- Bookmarks ----------------------------------------------------------------

drop policy if exists "bookmarks_select_own" on public.bookmarks;
create policy "bookmarks_select_own"
  on public.bookmarks for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "bookmarks_insert_own" on public.bookmarks;
create policy "bookmarks_insert_own"
  on public.bookmarks for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and public.can_view_post(post_id)
  );

drop policy if exists "bookmarks_delete_own" on public.bookmarks;
create policy "bookmarks_delete_own"
  on public.bookmarks for delete
  to authenticated
  using (user_id = auth.uid());

-- Follows ------------------------------------------------------------------

drop policy if exists "follows_select_own_relation" on public.follows;
create policy "follows_select_own_relation"
  on public.follows for select
  to authenticated
  using (
    follower_id = auth.uid()
    or following_id = auth.uid()
  );

drop policy if exists "follows_insert_own" on public.follows;
create policy "follows_insert_own"
  on public.follows for insert
  to authenticated
  with check (
    follower_id = auth.uid()
    and follower_id <> following_id
    and public.is_profile_public(following_id)
  );

drop policy if exists "follows_delete_own" on public.follows;
create policy "follows_delete_own"
  on public.follows for delete
  to authenticated
  using (follower_id = auth.uid());

-- Reports ------------------------------------------------------------------

drop policy if exists "reports_select_own_or_staff" on public.reports;
create policy "reports_select_own_or_staff"
  on public.reports for select
  to authenticated
  using (
    reporter_id = auth.uid()
    or public.is_moderator()
  );

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own"
  on public.reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

drop policy if exists "reports_update_staff" on public.reports;
create policy "reports_update_staff"
  on public.reports for update
  to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

-- Moderation actions -------------------------------------------------------

drop policy if exists "moderation_actions_staff_read" on public.moderation_actions;
create policy "moderation_actions_staff_read"
  on public.moderation_actions for select
  to authenticated
  using (public.is_moderator());

drop policy if exists "moderation_actions_staff_insert" on public.moderation_actions;
create policy "moderation_actions_staff_insert"
  on public.moderation_actions for insert
  to authenticated
  with check (
    public.is_moderator()
    and moderator_id = auth.uid()
  );


-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0007 Community posts storage bucket & policies
-- Private bucket; post images are served via short-lived signed URLs.
-- Path layout: posts/{user_id}/{post_id}/{random}.webp
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'posts',
  'posts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "posts_storage_read_accessible" on storage.objects;
create policy "posts_storage_read_accessible"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'posts'
    and public.can_access_post_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

drop policy if exists "posts_storage_insert_own" on storage.objects;
create policy "posts_storage_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'posts'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.posts p
      where p.id::text = (storage.foldername(name))[2]
        and p.user_id = auth.uid()
    )
  );

drop policy if exists "posts_storage_update_own" on storage.objects;
create policy "posts_storage_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'posts'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'posts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "posts_storage_delete_own" on storage.objects;
create policy "posts_storage_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'posts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );


-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — Initial seed data
-- The university below is editable initial data; manage it from the database
-- or the admin dashboard. Admins can add more universities/faculties later.
-- ---------------------------------------------------------------------------

insert into public.universities (slug, name_ar, name_en, city, is_active)
values
  ('helwan-university', 'جامعة حلوان', 'Helwan University', 'Cairo', true)
on conflict (slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en,
    city = excluded.city,
    is_active = excluded.is_active;

insert into public.faculties (university_id, slug, name_ar, name_en)
select u.id, f.slug, f.name_ar, f.name_en
from public.universities u
cross join (
  values
    ('faculty-of-fine-arts', 'كلية الفنون الجميلة', 'Faculty of Fine Arts'),
    ('faculty-of-applied-arts', 'كلية الفنون التطبيقية', 'Faculty of Applied Arts'),
    ('faculty-of-art-education', 'كلية التربية الفنية', 'Faculty of Art Education')
) as f(slug, name_ar, name_en)
where u.slug = 'helwan-university'
on conflict (university_id, slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en;

insert into public.departments (faculty_id, slug, name_ar, name_en)
select fa.id, d.slug, d.name_ar, d.name_en
from public.faculties fa
join public.universities u on u.id = fa.university_id
join (
  values
    ('faculty-of-fine-arts', 'painting', 'التصوير', 'Painting'),
    ('faculty-of-fine-arts', 'drawing', 'الرسم', 'Drawing'),
    ('faculty-of-fine-arts', 'sculpture', 'النحت', 'Sculpture'),
    ('faculty-of-fine-arts', 'graphic', 'طباعة', 'Graphic / Printmaking'),
    ('faculty-of-fine-arts', 'interior-architecture', 'العمارة الداخلية', 'Interior Architecture'),
    ('faculty-of-fine-arts', 'ceramics', 'الخزف', 'Ceramics'),
    ('faculty-of-fine-arts', 'photography', 'التصوير الفوتوغرافي', 'Photography'),
    ('faculty-of-fine-arts', 'animation', 'الرسوم المتحركة', 'Animation'),
    ('faculty-of-fine-arts', 'art-history', 'تاريخ الفن', 'Art History'),

    ('faculty-of-applied-arts', 'industrial-design', 'التصميم الصناعي', 'Industrial Design'),
    ('faculty-of-applied-arts', 'interior-design', 'التصميم الداخلي', 'Interior Design'),
    ('faculty-of-applied-arts', 'furniture-design', 'تصميم الأثاث', 'Furniture Design'),
    ('faculty-of-applied-arts', 'graphic-advertising', 'الإعلان', 'Graphic & Advertising'),
    ('faculty-of-applied-arts', 'textile-design', 'تصميم المنسوجات', 'Textile Design'),
    ('faculty-of-applied-arts', 'ceramics-glass', 'الخزف والزجاج', 'Ceramics & Glass'),
    ('faculty-of-applied-arts', 'metal-design', 'تشكيل المعادن', 'Metal Design'),
    ('faculty-of-applied-arts', 'photography-cinema-tv', 'التصوير السينمائي والتليفزيون', 'Photography, Cinema & TV'),

    ('faculty-of-art-education', 'art-education', 'التربية الفنية', 'Art Education'),
    ('faculty-of-art-education', 'art-criticism', 'النقد الفني', 'Art Criticism'),
    ('faculty-of-art-education', 'design-education', 'التصميم', 'Design')
) as d(faculty_slug, slug, name_ar, name_en)
  on d.faculty_slug = fa.slug
where u.slug = 'helwan-university'
on conflict (faculty_id, slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en;
