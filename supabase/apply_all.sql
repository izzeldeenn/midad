-- MIDĀD — combined schema bootstrap for the Supabase SQL Editor.
-- Generated from supabase/migrations/0001..0017 + supabase/seed.sql.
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

-- ---------------------------------------------------------------------------
-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0008 Challenges, critique & achievements schema (Phase 5)
-- Challenges with submissions, bounded voting and recorded results; structured
-- artwork critique requests; achievement catalogue and user awards; report
-- targets extended to challenges, submissions and critiques.
-- ---------------------------------------------------------------------------

-- Challenges ----------------------------------------------------------------

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null
    constraint challenges_created_by_fkey references public.profiles(id) on delete cascade,
  university_id uuid
    constraint challenges_university_id_fkey references public.universities(id) on delete set null,
  category_id uuid
    constraint challenges_category_id_fkey references public.artwork_categories(id) on delete set null,
  title text not null
    constraint challenges_title_length check (char_length(trim(title)) between 2 and 140),
  description text not null default ''
    constraint challenges_description_length check (char_length(description) <= 5000),
  rules text
    constraint challenges_rules_length check (rules is null or char_length(rules) <= 3000),
  status text not null default 'draft'
    constraint challenges_status_check
      check (status in ('draft', 'open', 'voting', 'closed')),
  starts_at timestamptz not null default now(),
  submissions_deadline_at timestamptz not null,
  voting_deadline_at timestamptz,
  max_votes_per_user integer not null default 3
    constraint challenges_max_votes_check check (max_votes_per_user between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint challenges_deadline_after_start
    check (submissions_deadline_at > starts_at),
  constraint challenges_voting_after_submissions
    check (voting_deadline_at is null or voting_deadline_at > submissions_deadline_at)
);

create index if not exists challenges_status_deadline_idx
  on public.challenges(status, submissions_deadline_at);
create index if not exists challenges_created_by_idx on public.challenges(created_by);
create index if not exists challenges_category_id_idx on public.challenges(category_id);

drop trigger if exists challenges_set_updated_at on public.challenges;
create trigger challenges_set_updated_at
  before update on public.challenges
  for each row execute function public.set_updated_at();

create table if not exists public.challenge_submissions (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null
    constraint challenge_submissions_challenge_id_fkey references public.challenges(id) on delete cascade,
  user_id uuid not null
    constraint challenge_submissions_user_id_fkey references public.profiles(id) on delete cascade,
  artwork_id uuid not null
    constraint challenge_submissions_artwork_id_fkey references public.artworks(id) on delete cascade,
  statement text
    constraint challenge_submissions_statement_length
      check (statement is null or char_length(statement) <= 1000),
  created_at timestamptz not null default now(),
  constraint challenge_submissions_one_per_user unique (challenge_id, user_id),
  constraint challenge_submissions_one_artwork_per_challenge unique (challenge_id, artwork_id)
);

create index if not exists challenge_submissions_challenge_idx
  on public.challenge_submissions(challenge_id, created_at asc);
create index if not exists challenge_submissions_user_idx
  on public.challenge_submissions(user_id);

create table if not exists public.challenge_votes (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null
    constraint challenge_votes_challenge_id_fkey references public.challenges(id) on delete cascade,
  submission_id uuid not null
    constraint challenge_votes_submission_id_fkey references public.challenge_submissions(id) on delete cascade,
  voter_id uuid not null
    constraint challenge_votes_voter_id_fkey references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint challenge_votes_one_per_submission unique (submission_id, voter_id)
);

create index if not exists challenge_votes_challenge_voter_idx
  on public.challenge_votes(challenge_id, voter_id);
create index if not exists challenge_votes_submission_idx
  on public.challenge_votes(submission_id);

-- Achievements ---------------------------------------------------------------

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  created_at timestamptz not null default now()
);

insert into public.achievements (slug, name_ar, name_en, description_ar, description_en)
values
  (
    'first_challenge_entry',
    'أول مشاركة في تحدٍّ',
    'First challenge entry',
    'قدّم أول عمل فني في أحد تحديات مِداد.',
    'Submitted a first artwork to a MIDĀD challenge.'
  ),
  (
    'challenge_participant',
    'مشارك في تحدٍّ',
    'Challenge participant',
    'شارك بعمل فني في تحدٍّ مكتمل المشاركة.',
    'Took part in a MIDĀD challenge.'
  ),
  (
    'challenge_winner',
    'فائز بتحدٍّ',
    'Challenge winner',
    'حصل عمله على أعلى الأصوات في أحد التحديات.',
    'Won a MIDĀD challenge with the most votes.'
  ),
  (
    'helpful_critique',
    'نقد مفيد',
    'Helpful critique',
    'اعتُبر نقده الفني مفيدًا من صاحب العمل.',
    'Received a critique marked helpful by an artwork owner.'
  )
on conflict (slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en,
    description_ar = excluded.description_ar,
    description_en = excluded.description_en;

create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null
    constraint user_achievements_user_id_fkey references public.profiles(id) on delete cascade,
  achievement_id uuid not null
    constraint user_achievements_achievement_id_fkey references public.achievements(id) on delete cascade,
  reference_id uuid,
  awarded_at timestamptz not null default now()
);

create unique index if not exists user_achievements_unique_award
  on public.user_achievements(
    user_id,
    achievement_id,
    coalesce(reference_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );
create index if not exists user_achievements_user_idx
  on public.user_achievements(user_id, awarded_at desc);

-- Critique -------------------------------------------------------------------

create table if not exists public.critique_requests (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null
    constraint critique_requests_artwork_id_fkey references public.artworks(id) on delete cascade,
  user_id uuid not null
    constraint critique_requests_user_id_fkey references public.profiles(id) on delete cascade,
  focus text not null default 'overall'
    constraint critique_requests_focus_check
      check (focus in ('overall', 'composition', 'color', 'technique', 'idea')),
  note text
    constraint critique_requests_note_length check (note is null or char_length(note) <= 500),
  status text not null default 'open'
    constraint critique_requests_status_check check (status in ('open', 'closed')),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists critique_requests_one_open_per_artwork
  on public.critique_requests(artwork_id)
  where status = 'open';
create index if not exists critique_requests_artwork_idx
  on public.critique_requests(artwork_id, created_at desc);

drop trigger if exists critique_requests_set_updated_at on public.critique_requests;
create trigger critique_requests_set_updated_at
  before update on public.critique_requests
  for each row execute function public.set_updated_at();

create table if not exists public.artwork_critiques (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null
    constraint artwork_critiques_request_id_fkey references public.critique_requests(id) on delete cascade,
  artwork_id uuid not null
    constraint artwork_critiques_artwork_id_fkey references public.artworks(id) on delete cascade,
  user_id uuid not null
    constraint artwork_critiques_user_id_fkey references public.profiles(id) on delete cascade,
  axis text not null default 'general'
    constraint artwork_critiques_axis_check
      check (axis in ('general', 'composition', 'color', 'technique', 'idea')),
  body text not null
    constraint artwork_critiques_body_length check (char_length(trim(body)) between 1 and 1500),
  helpful_marked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists artwork_critiques_artwork_idx
  on public.artwork_critiques(artwork_id, created_at asc);
create index if not exists artwork_critiques_request_idx
  on public.artwork_critiques(request_id, created_at asc);

-- Reports: extend target types ------------------------------------------------

alter table public.reports
  drop constraint if exists reports_target_type_check;
alter table public.reports
  add constraint reports_target_type_check
    check (target_type in (
      'post', 'comment', 'artwork', 'profile',
      'challenge', 'challenge_submission', 'critique'
    ));

alter table public.moderation_actions
  drop constraint if exists moderation_actions_target_type_check;
alter table public.moderation_actions
  add constraint moderation_actions_target_type_check
    check (target_type in (
      'post', 'comment', 'artwork', 'profile',
      'challenge', 'challenge_submission', 'critique'
    ));

-- Helpers ---------------------------------------------------------------------

create or replace function public.can_view_artwork(p_artwork_id uuid)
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
    where a.id = p_artwork_id
      and (
        a.user_id = auth.uid()
        or (a.visibility in ('public', 'unlisted') and p.is_public = true)
      )
  );
$$;

create or replace function public.can_manage_challenge(p_challenge_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.challenges c
    where c.id = p_challenge_id
      and (
        c.created_by = auth.uid()
        or public.can_moderate_university(c.university_id, auth.uid())
      )
  );
$$;

create or replace function public.can_view_challenge(p_challenge_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.challenges c
    where c.id = p_challenge_id
      and (c.status <> 'draft' or public.can_manage_challenge(c.id))
  );
$$;

create or replace function public.award_achievement(
  p_user_id uuid,
  p_slug text,
  p_reference_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_achievement_id uuid;
begin
  select a.id into v_achievement_id
  from public.achievements a
  where a.slug = p_slug;

  if v_achievement_id is null then
    return;
  end if;

  insert into public.user_achievements (user_id, achievement_id, reference_id)
  values (p_user_id, v_achievement_id, p_reference_id)
  on conflict do nothing;
end;
$$;

-- Challenge read RPCs ---------------------------------------------------------

create or replace function public.get_challenges(
  p_status text default null,
  p_limit integer default 24
)
returns table (
  id uuid,
  created_by uuid,
  university_id uuid,
  university_name_ar text,
  university_name_en text,
  category_id uuid,
  category_slug text,
  category_name_ar text,
  category_name_en text,
  title text,
  description text,
  rules text,
  status text,
  starts_at timestamptz,
  submissions_deadline_at timestamptz,
  voting_deadline_at timestamptz,
  max_votes_per_user integer,
  created_at timestamptz,
  updated_at timestamptz,
  submission_count integer,
  viewer_submitted boolean,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    c.id,
    c.created_by,
    c.university_id,
    u.name_ar,
    u.name_en,
    c.category_id,
    cat.slug,
    cat.name_ar,
    cat.name_en,
    c.title,
    c.description,
    c.rules,
    c.status,
    c.starts_at,
    c.submissions_deadline_at,
    c.voting_deadline_at,
    c.max_votes_per_user,
    c.created_at,
    c.updated_at,
    (
      select count(*)::integer
      from public.challenge_submissions s
      where s.challenge_id = c.id
    ),
    exists (
      select 1
      from public.challenge_submissions s
      where s.challenge_id = c.id
        and s.user_id = auth.uid()
    ),
    public.can_manage_challenge(c.id)
  from public.challenges c
  left join public.universities u on u.id = c.university_id
  left join public.artwork_categories cat on cat.id = c.category_id
  where public.can_view_challenge(c.id)
    and (
      p_status is null
      or trim(p_status) = ''
      or c.status = trim(p_status)
    )
  order by
    case c.status
      when 'open' then 0
      when 'voting' then 1
      when 'draft' then 2
      else 3
    end,
    c.created_at desc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

create or replace function public.get_challenge_detail(p_challenge_id uuid)
returns table (
  id uuid,
  created_by uuid,
  university_id uuid,
  university_name_ar text,
  university_name_en text,
  category_id uuid,
  category_slug text,
  category_name_ar text,
  category_name_en text,
  title text,
  description text,
  rules text,
  status text,
  starts_at timestamptz,
  submissions_deadline_at timestamptz,
  voting_deadline_at timestamptz,
  max_votes_per_user integer,
  created_at timestamptz,
  updated_at timestamptz,
  submission_count integer,
  viewer_submitted boolean,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    c.id,
    c.created_by,
    c.university_id,
    u.name_ar,
    u.name_en,
    c.category_id,
    cat.slug,
    cat.name_ar,
    cat.name_en,
    c.title,
    c.description,
    c.rules,
    c.status,
    c.starts_at,
    c.submissions_deadline_at,
    c.voting_deadline_at,
    c.max_votes_per_user,
    c.created_at,
    c.updated_at,
    (
      select count(*)::integer
      from public.challenge_submissions s
      where s.challenge_id = c.id
    ),
    exists (
      select 1
      from public.challenge_submissions s
      where s.challenge_id = c.id
        and s.user_id = auth.uid()
    ),
    public.can_manage_challenge(c.id)
  from public.challenges c
  left join public.universities u on u.id = c.university_id
  left join public.artwork_categories cat on cat.id = c.category_id
  where c.id = p_challenge_id
    and public.can_view_challenge(c.id);
$$;

create or replace function public.get_challenge_submissions(p_challenge_id uuid)
returns table (
  id uuid,
  challenge_id uuid,
  user_id uuid,
  artwork_id uuid,
  statement text,
  created_at timestamptz,
  author_username text,
  author_display_name text,
  author_avatar_url text,
  artwork_title text,
  cover_path text,
  vote_count integer,
  viewer_voted boolean,
  is_own_submission boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    s.id,
    s.challenge_id,
    s.user_id,
    s.artwork_id,
    s.statement,
    s.created_at,
    p.username,
    p.display_name,
    p.avatar_url,
    aw.title,
    (
      select am.storage_path
      from public.artwork_media am
      where am.artwork_id = aw.id
      order by am.position, am.created_at
      limit 1
    ) as cover_path,
    (
      select count(*)::integer
      from public.challenge_votes v
      where v.submission_id = s.id
    ) as vote_count,
    exists (
      select 1
      from public.challenge_votes v
      where v.submission_id = s.id
        and v.voter_id = auth.uid()
    ) as viewer_voted,
    s.user_id = auth.uid() as is_own_submission
  from public.challenge_submissions s
  join public.profiles p on p.id = s.user_id
  join public.artworks aw on aw.id = s.artwork_id
  where s.challenge_id = p_challenge_id
    and public.can_view_challenge(p_challenge_id)
    and (public.is_artwork_public(aw.id) or aw.user_id = auth.uid())
  order by vote_count desc, s.created_at asc
  limit 200;
$$;

create or replace function public.get_user_achievements(p_user_id uuid)
returns table (
  achievement_id uuid,
  slug text,
  name_ar text,
  name_en text,
  description_ar text,
  description_en text,
  reference_id uuid,
  awarded_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    a.id,
    a.slug,
    a.name_ar,
    a.name_en,
    a.description_ar,
    a.description_en,
    ua.reference_id,
    ua.awarded_at
  from public.user_achievements ua
  join public.achievements a on a.id = ua.achievement_id
  where ua.user_id = p_user_id
    and (
      ua.user_id = auth.uid()
      or public.is_profile_public(p_user_id)
      or public.is_moderator(auth.uid())
    )
  order by ua.awarded_at desc
  limit 100;
$$;

-- Challenge write RPCs --------------------------------------------------------

create or replace function public.submit_challenge_entry(
  p_challenge_id uuid,
  p_artwork_id uuid,
  p_statement text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_challenge public.challenges%rowtype;
  v_artwork public.artworks%rowtype;
  v_submission_id uuid;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_challenge
  from public.challenges c
  where c.id = p_challenge_id;

  if not found or not public.can_view_challenge(p_challenge_id) then
    raise exception 'challenge_not_found';
  end if;

  if v_challenge.status <> 'open' or now() < v_challenge.starts_at then
    raise exception 'challenge_not_open';
  end if;

  if now() > v_challenge.submissions_deadline_at then
    raise exception 'challenge_deadline_passed';
  end if;

  select * into v_artwork
  from public.artworks a
  where a.id = p_artwork_id;

  if not found or v_artwork.user_id <> v_user_id then
    raise exception 'artwork_not_found';
  end if;

  if v_artwork.visibility <> 'public' or not public.is_profile_public(v_user_id) then
    raise exception 'challenge_artwork_not_public';
  end if;

  if v_challenge.category_id is not null
     and v_artwork.category_id <> v_challenge.category_id then
    raise exception 'challenge_category_mismatch';
  end if;

  begin
    insert into public.challenge_submissions (challenge_id, user_id, artwork_id, statement)
    values (
      p_challenge_id,
      v_user_id,
      p_artwork_id,
      left(nullif(trim(coalesce(p_statement, '')), ''), 1000)
    )
    returning id into v_submission_id;
  exception when unique_violation then
    if exists (
      select 1 from public.challenge_submissions s
      where s.challenge_id = p_challenge_id and s.user_id = v_user_id
    ) then
      raise exception 'challenge_already_submitted';
    else
      raise exception 'challenge_artwork_already_submitted';
    end if;
  end;

  perform public.award_achievement(v_user_id, 'first_challenge_entry', null);
  perform public.award_achievement(v_user_id, 'challenge_participant', p_challenge_id);

  return v_submission_id;
end;
$$;

create or replace function public.withdraw_challenge_submission(p_submission_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_submission public.challenge_submissions%rowtype;
  v_challenge public.challenges%rowtype;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_submission
  from public.challenge_submissions s
  where s.id = p_submission_id;

  if not found then
    raise exception 'challenge_submission_not_found';
  end if;

  if v_submission.user_id <> v_user_id then
    raise exception 'not_authorized';
  end if;

  select * into v_challenge
  from public.challenges c
  where c.id = v_submission.challenge_id;

  if v_challenge.status <> 'open' or now() > v_challenge.submissions_deadline_at then
    raise exception 'challenge_not_open';
  end if;

  delete from public.challenge_submissions s where s.id = p_submission_id;
end;
$$;

create or replace function public.toggle_challenge_vote(p_submission_id uuid)
returns table (voted boolean, vote_count integer, viewer_vote_count integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_submission public.challenge_submissions%rowtype;
  v_challenge public.challenges%rowtype;
  v_voted boolean;
  v_count integer;
  v_viewer_votes integer;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_submission
  from public.challenge_submissions s
  where s.id = p_submission_id;

  if not found then
    raise exception 'challenge_submission_not_found';
  end if;

  select * into v_challenge
  from public.challenges c
  where c.id = v_submission.challenge_id;

  if not public.can_view_challenge(v_challenge.id) then
    raise exception 'challenge_not_found';
  end if;

  if v_challenge.status <> 'voting' then
    raise exception 'challenge_voting_not_open';
  end if;

  if v_challenge.voting_deadline_at is not null
     and now() > v_challenge.voting_deadline_at then
    raise exception 'challenge_deadline_passed';
  end if;

  if v_submission.user_id = v_user_id then
    raise exception 'challenge_cannot_vote_own';
  end if;

  if exists (
    select 1 from public.challenge_votes v
    where v.submission_id = p_submission_id
      and v.voter_id = v_user_id
  ) then
    delete from public.challenge_votes v
    where v.submission_id = p_submission_id
      and v.voter_id = v_user_id;
    v_voted := false;
  else
    select count(*)::integer into v_viewer_votes
    from public.challenge_votes v
    where v.challenge_id = v_challenge.id
      and v.voter_id = v_user_id;

    if v_viewer_votes >= v_challenge.max_votes_per_user then
      raise exception 'challenge_vote_limit_reached';
    end if;

    insert into public.challenge_votes (challenge_id, submission_id, voter_id)
    values (v_challenge.id, p_submission_id, v_user_id)
    on conflict (submission_id, voter_id) do nothing;
    v_voted := true;
  end if;

  select count(*)::integer into v_count
  from public.challenge_votes v
  where v.submission_id = p_submission_id;

  select count(*)::integer into v_viewer_votes
  from public.challenge_votes v
  where v.challenge_id = v_challenge.id
    and v.voter_id = v_user_id;

  return query select v_voted, v_count, v_viewer_votes;
end;
$$;

create or replace function public.set_challenge_status(
  p_challenge_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_challenge public.challenges%rowtype;
  v_max_votes integer;
  v_winner_user_id uuid;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  if p_status not in ('open', 'voting', 'closed') then
    raise exception 'challenge_invalid_transition';
  end if;

  select * into v_challenge
  from public.challenges c
  where c.id = p_challenge_id
  for update;

  if not found then
    raise exception 'challenge_not_found';
  end if;

  if not public.can_manage_challenge(p_challenge_id) then
    raise exception 'not_authorized';
  end if;

  if not (
    (v_challenge.status = 'draft' and p_status = 'open')
    or (v_challenge.status = 'open' and p_status in ('voting', 'closed'))
    or (v_challenge.status = 'voting' and p_status = 'closed')
  ) then
    raise exception 'challenge_invalid_transition';
  end if;

  if p_status = 'open' and now() > v_challenge.submissions_deadline_at then
    raise exception 'challenge_deadline_passed';
  end if;

  update public.challenges c
  set status = p_status
  where c.id = p_challenge_id;

  if p_status = 'closed' then
    select coalesce(max(cnt), 0) into v_max_votes
    from (
      select count(v.id) as cnt
      from public.challenge_submissions s
      left join public.challenge_votes v on v.submission_id = s.id
      where s.challenge_id = p_challenge_id
      group by s.id
    ) counts;

    if v_max_votes > 0 then
      for v_winner_user_id in
        select s.user_id
        from public.challenge_submissions s
        left join public.challenge_votes v on v.submission_id = s.id
        where s.challenge_id = p_challenge_id
        group by s.id, s.user_id
        having count(v.id) = v_max_votes
      loop
        perform public.award_achievement(v_winner_user_id, 'challenge_winner', p_challenge_id);
      end loop;
    end if;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_actor,
    'challenge.status_' || p_status,
    'challenge',
    p_challenge_id::text,
    jsonb_build_object('from', v_challenge.status, 'to', p_status)
  );
end;
$$;

-- Critique RPCs ----------------------------------------------------------------

create or replace function public.get_critique_request(p_artwork_id uuid)
returns table (
  id uuid,
  artwork_id uuid,
  user_id uuid,
  focus text,
  note text,
  status text,
  closed_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    r.id,
    r.artwork_id,
    r.user_id,
    r.focus,
    r.note,
    r.status,
    r.closed_at,
    r.created_at,
    r.updated_at
  from public.critique_requests r
  where r.artwork_id = p_artwork_id
    and public.can_view_artwork(p_artwork_id)
  order by (r.status = 'open') desc, r.created_at desc
  limit 1;
$$;

create or replace function public.get_artwork_critiques(p_artwork_id uuid)
returns table (
  id uuid,
  request_id uuid,
  artwork_id uuid,
  user_id uuid,
  axis text,
  body text,
  helpful boolean,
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
    ac.id,
    ac.request_id,
    ac.artwork_id,
    ac.user_id,
    ac.axis,
    ac.body,
    ac.helpful_marked_at is not null,
    ac.created_at,
    p.username,
    p.display_name,
    p.avatar_url
  from public.artwork_critiques ac
  join public.profiles p on p.id = ac.user_id
  where ac.artwork_id = p_artwork_id
    and public.can_view_artwork(p_artwork_id)
    and exists (
      select 1 from public.critique_requests r
      where r.artwork_id = p_artwork_id
    )
  order by ac.created_at asc
  limit 200;
$$;

create or replace function public.create_critique_request(
  p_artwork_id uuid,
  p_focus text,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_artwork public.artworks%rowtype;
  v_request_id uuid;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if p_focus not in ('overall', 'composition', 'color', 'technique', 'idea') then
    raise exception 'critique_focus_invalid';
  end if;

  select * into v_artwork
  from public.artworks a
  where a.id = p_artwork_id;

  if not found or v_artwork.user_id <> v_user_id then
    raise exception 'artwork_not_found';
  end if;

  if exists (
    select 1 from public.critique_requests r
    where r.artwork_id = p_artwork_id and r.status = 'open'
  ) then
    raise exception 'critique_request_exists';
  end if;

  begin
    insert into public.critique_requests (artwork_id, user_id, focus, note)
    values (
      p_artwork_id,
      v_user_id,
      p_focus,
      left(nullif(trim(coalesce(p_note, '')), ''), 500)
    )
    returning id into v_request_id;
  exception when unique_violation then
    raise exception 'critique_request_exists';
  end;

  return v_request_id;
end;
$$;

create or replace function public.close_critique_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_request public.critique_requests%rowtype;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_request
  from public.critique_requests r
  where r.id = p_request_id
  for update;

  if not found then
    raise exception 'critique_request_not_found';
  end if;

  if v_request.user_id <> v_user_id then
    raise exception 'not_authorized';
  end if;

  if v_request.status = 'closed' then
    return;
  end if;

  update public.critique_requests r
  set status = 'closed', closed_at = now()
  where r.id = p_request_id;
end;
$$;

create or replace function public.add_artwork_critique(
  p_request_id uuid,
  p_axis text,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_request public.critique_requests%rowtype;
  v_critique_id uuid;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if p_axis not in ('general', 'composition', 'color', 'technique', 'idea') then
    raise exception 'critique_axis_invalid';
  end if;

  select * into v_request
  from public.critique_requests r
  where r.id = p_request_id;

  if not found or not public.can_view_artwork(v_request.artwork_id) then
    raise exception 'critique_request_not_found';
  end if;

  if v_request.status <> 'open' then
    raise exception 'critique_request_closed';
  end if;

  if char_length(trim(coalesce(p_body, ''))) = 0 then
    raise exception 'critique_required';
  end if;

  insert into public.artwork_critiques (request_id, artwork_id, user_id, axis, body)
  values (
    p_request_id,
    v_request.artwork_id,
    v_user_id,
    p_axis,
    left(trim(p_body), 1500)
  )
  returning id into v_critique_id;

  return v_critique_id;
end;
$$;

create or replace function public.toggle_critique_helpful(p_critique_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_critique public.artwork_critiques%rowtype;
  v_now timestamptz;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_critique
  from public.artwork_critiques ac
  where ac.id = p_critique_id
  for update;

  if not found then
    raise exception 'critique_not_found';
  end if;

  if not exists (
    select 1 from public.artworks a
    where a.id = v_critique.artwork_id and a.user_id = v_user_id
  ) then
    raise exception 'not_authorized';
  end if;

  v_now := case when v_critique.helpful_marked_at is null then now() else null end;

  update public.artwork_critiques ac
  set helpful_marked_at = v_now
  where ac.id = p_critique_id;

  if v_now is not null then
    perform public.award_achievement(v_critique.user_id, 'helpful_critique', p_critique_id);
  end if;

  return v_now is not null;
end;
$$;

create or replace function public.delete_artwork_critique(p_critique_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_critique public.artwork_critiques%rowtype;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_critique
  from public.artwork_critiques ac
  where ac.id = p_critique_id;

  if not found then
    raise exception 'critique_not_found';
  end if;

  if v_critique.user_id <> v_user_id and not public.is_moderator(v_user_id) then
    raise exception 'not_authorized';
  end if;

  delete from public.artwork_critiques ac where ac.id = p_critique_id;
end;
$$;

-- Moderation extensions (recreated with Phase 5 target types) ------------------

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
      when 'challenge' then (
        select ch.title from public.challenges ch where ch.id = r.target_id
      )
      when 'challenge_submission' then (
        select aw.title
        from public.challenge_submissions s
        join public.artworks aw on aw.id = s.artwork_id
        where s.id = r.target_id
      )
      when 'critique' then (
        select left(ac.body, 240) from public.artwork_critiques ac where ac.id = r.target_id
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
      when 'challenge' then (
        select pr2.username
        from public.challenges ch
        join public.profiles pr2 on pr2.id = ch.created_by
        where ch.id = r.target_id
      )
      when 'challenge_submission' then (
        select pr2.username
        from public.challenge_submissions s
        join public.profiles pr2 on pr2.id = s.user_id
        where s.id = r.target_id
      )
      when 'critique' then (
        select pr2.username
        from public.artwork_critiques ac
        join public.profiles pr2 on pr2.id = ac.user_id
        where ac.id = r.target_id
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
    elsif v_report.target_type = 'challenge' then
      update public.challenges ch
      set status = 'closed'
      where ch.id = v_report.target_id;
    elsif v_report.target_type = 'challenge_submission' then
      delete from public.challenge_submissions s where s.id = v_report.target_id;
    elsif v_report.target_type = 'critique' then
      delete from public.artwork_critiques ac where ac.id = v_report.target_id;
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

-- Function grants ---------------------------------------------------------------

revoke all on function public.can_view_artwork(uuid) from public;
revoke all on function public.can_manage_challenge(uuid) from public;
revoke all on function public.can_view_challenge(uuid) from public;
revoke all on function public.award_achievement(uuid, text, uuid) from public;
revoke all on function public.get_challenges(text, integer) from public;
revoke all on function public.get_challenge_detail(uuid) from public;
revoke all on function public.get_challenge_submissions(uuid) from public;
revoke all on function public.get_user_achievements(uuid) from public;
revoke all on function public.submit_challenge_entry(uuid, uuid, text) from public;
revoke all on function public.withdraw_challenge_submission(uuid) from public;
revoke all on function public.toggle_challenge_vote(uuid) from public;
revoke all on function public.set_challenge_status(uuid, text) from public;
revoke all on function public.get_critique_request(uuid) from public;
revoke all on function public.get_artwork_critiques(uuid) from public;
revoke all on function public.create_critique_request(uuid, text, text) from public;
revoke all on function public.close_critique_request(uuid) from public;
revoke all on function public.add_artwork_critique(uuid, text, text) from public;
revoke all on function public.toggle_critique_helpful(uuid) from public;
revoke all on function public.delete_artwork_critique(uuid) from public;

grant execute on function public.can_view_artwork(uuid) to anon, authenticated;
grant execute on function public.can_manage_challenge(uuid) to anon, authenticated;
grant execute on function public.can_view_challenge(uuid) to anon, authenticated;
grant execute on function public.get_challenges(text, integer) to anon, authenticated;
grant execute on function public.get_challenge_detail(uuid) to anon, authenticated;
grant execute on function public.get_challenge_submissions(uuid) to anon, authenticated;
grant execute on function public.get_user_achievements(uuid) to anon, authenticated;
grant execute on function public.submit_challenge_entry(uuid, uuid, text) to authenticated;
grant execute on function public.withdraw_challenge_submission(uuid) to authenticated;
grant execute on function public.toggle_challenge_vote(uuid) to authenticated;
grant execute on function public.set_challenge_status(uuid, text) to authenticated;
grant execute on function public.get_critique_request(uuid) to anon, authenticated;
grant execute on function public.get_artwork_critiques(uuid) to anon, authenticated;
grant execute on function public.create_critique_request(uuid, text, text) to authenticated;
grant execute on function public.close_critique_request(uuid) to authenticated;
grant execute on function public.add_artwork_critique(uuid, text, text) to authenticated;
grant execute on function public.toggle_critique_helpful(uuid) to authenticated;
grant execute on function public.delete_artwork_critique(uuid) to authenticated;

-- Row Level Security -------------------------------------------------------------

alter table public.challenges enable row level security;
alter table public.challenge_submissions enable row level security;
alter table public.challenge_votes enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.critique_requests enable row level security;
alter table public.artwork_critiques enable row level security;

-- Challenges --------------------------------------------------------------------

drop policy if exists "challenges_select_published_or_managed" on public.challenges;
create policy "challenges_select_published_or_managed"
  on public.challenges for select
  to anon, authenticated
  using (status <> 'draft' or public.can_manage_challenge(id));

drop policy if exists "challenges_insert_scoped_moderators" on public.challenges;
create policy "challenges_insert_scoped_moderators"
  on public.challenges for insert
  to authenticated
  with check (
    created_by = auth.uid()
    and public.can_moderate_university(university_id)
  );

drop policy if exists "challenges_update_managers" on public.challenges;
create policy "challenges_update_managers"
  on public.challenges for update
  to authenticated
  using (public.can_manage_challenge(id))
  with check (public.can_manage_challenge(id));

drop policy if exists "challenges_delete_own_draft_or_admin" on public.challenges;
create policy "challenges_delete_own_draft_or_admin"
  on public.challenges for delete
  to authenticated
  using (
    (created_by = auth.uid() and status = 'draft')
    or public.is_admin()
  );

-- Challenge submissions ------------------------------------------------------------

drop policy if exists "challenge_submissions_select_visible" on public.challenge_submissions;
create policy "challenge_submissions_select_visible"
  on public.challenge_submissions for select
  to anon, authenticated
  using (
    public.can_view_challenge(challenge_id)
    and (
      public.is_artwork_public(artwork_id)
      or exists (
        select 1 from public.artworks a
        where a.id = artwork_id and a.user_id = auth.uid()
      )
    )
  );

drop policy if exists "challenge_submissions_insert_own_while_open" on public.challenge_submissions;
create policy "challenge_submissions_insert_own_while_open"
  on public.challenge_submissions for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.challenges c
      join public.artworks a on a.id = challenge_submissions.artwork_id
      where c.id = challenge_submissions.challenge_id
        and c.status = 'open'
        and now() >= c.starts_at
        and now() <= c.submissions_deadline_at
        and a.user_id = auth.uid()
        and a.visibility = 'public'
        and public.is_profile_public(auth.uid())
        and (c.category_id is null or c.category_id = a.category_id)
    )
  );

drop policy if exists "challenge_submissions_delete_own_while_open" on public.challenge_submissions;
create policy "challenge_submissions_delete_own_while_open"
  on public.challenge_submissions for delete
  to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.challenges c
      where c.id = challenge_submissions.challenge_id
        and c.status = 'open'
        and now() <= c.submissions_deadline_at
    )
  );

-- Challenge votes -------------------------------------------------------------------

drop policy if exists "challenge_votes_select_own_or_staff" on public.challenge_votes;
create policy "challenge_votes_select_own_or_staff"
  on public.challenge_votes for select
  to authenticated
  using (voter_id = auth.uid() or public.is_moderator());

drop policy if exists "challenge_votes_insert_own_while_voting" on public.challenge_votes;
create policy "challenge_votes_insert_own_while_voting"
  on public.challenge_votes for insert
  to authenticated
  with check (
    voter_id = auth.uid()
    and exists (
      select 1
      from public.challenge_submissions s
      join public.challenges c on c.id = challenge_votes.challenge_id
      where s.id = challenge_votes.submission_id
        and s.challenge_id = challenge_votes.challenge_id
        and c.status = 'voting'
        and (c.voting_deadline_at is null or now() <= c.voting_deadline_at)
        and s.user_id <> auth.uid()
    )
  );

drop policy if exists "challenge_votes_delete_own" on public.challenge_votes;
create policy "challenge_votes_delete_own"
  on public.challenge_votes for delete
  to authenticated
  using (voter_id = auth.uid());

-- Achievements ------------------------------------------------------------------------

drop policy if exists "achievements_public_read" on public.achievements;
create policy "achievements_public_read"
  on public.achievements for select
  to anon, authenticated
  using (true);

drop policy if exists "user_achievements_select_own_or_public" on public.user_achievements;
create policy "user_achievements_select_own_or_public"
  on public.user_achievements for select
  to anon, authenticated
  using (
    user_id = auth.uid()
    or public.is_profile_public(user_id)
    or public.is_moderator()
  );

-- Critique requests ---------------------------------------------------------------------

drop policy if exists "critique_requests_select_viewable_artwork" on public.critique_requests;
create policy "critique_requests_select_viewable_artwork"
  on public.critique_requests for select
  to anon, authenticated
  using (public.can_view_artwork(artwork_id));

drop policy if exists "critique_requests_insert_artwork_owner" on public.critique_requests;
create policy "critique_requests_insert_artwork_owner"
  on public.critique_requests for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.artworks a
      where a.id = artwork_id and a.user_id = auth.uid()
    )
  );

drop policy if exists "critique_requests_update_owner" on public.critique_requests;
create policy "critique_requests_update_owner"
  on public.critique_requests for update
  to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.artworks a
      where a.id = artwork_id and a.user_id = auth.uid()
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.artworks a
      where a.id = artwork_id and a.user_id = auth.uid()
    )
  );

-- Artwork critiques ----------------------------------------------------------------------

drop policy if exists "artwork_critiques_select_viewable_artwork" on public.artwork_critiques;
create policy "artwork_critiques_select_viewable_artwork"
  on public.artwork_critiques for select
  to anon, authenticated
  using (public.can_view_artwork(artwork_id));

drop policy if exists "artwork_critiques_insert_viewable_open_request" on public.artwork_critiques;
create policy "artwork_critiques_insert_viewable_open_request"
  on public.artwork_critiques for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and public.can_view_artwork(artwork_id)
    and exists (
      select 1 from public.critique_requests r
      where r.id = request_id
        and r.artwork_id = artwork_critiques.artwork_id
        and r.status = 'open'
    )
  );

drop policy if exists "artwork_critiques_delete_own_or_staff" on public.artwork_critiques;
create policy "artwork_critiques_delete_own_or_staff"
  on public.artwork_critiques for delete
  to authenticated
  using (user_id = auth.uid() or public.is_moderator());

-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0009 Digital exhibitions & department ambassadors (Phase 5)
-- Curated digital exhibitions (exhibitions + exhibition_artworks) with scoped
-- moderator management; department ambassadors with moderator appointment;
-- additional achievements (first artwork, exhibited artwork).
-- ---------------------------------------------------------------------------

-- Exhibitions -----------------------------------------------------------------

create table if not exists public.exhibitions (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null
    constraint exhibitions_created_by_fkey references public.profiles(id) on delete cascade,
  university_id uuid
    constraint exhibitions_university_id_fkey references public.universities(id) on delete set null,
  title text not null
    constraint exhibitions_title_length check (char_length(trim(title)) between 2 and 140),
  description text not null default ''
    constraint exhibitions_description_length check (char_length(description) <= 5000),
  curator_note text
    constraint exhibitions_curator_note_length check (curator_note is null or char_length(curator_note) <= 3000),
  status text not null default 'draft'
    constraint exhibitions_status_check check (status in ('draft', 'published', 'archived')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exhibitions_dates_order
    check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create index if not exists exhibitions_status_starts_at_idx
  on public.exhibitions(status, starts_at desc nulls last);
create index if not exists exhibitions_created_by_idx on public.exhibitions(created_by);
create index if not exists exhibitions_university_id_idx on public.exhibitions(university_id);

drop trigger if exists exhibitions_set_updated_at on public.exhibitions;
create trigger exhibitions_set_updated_at
  before update on public.exhibitions
  for each row execute function public.set_updated_at();

create table if not exists public.exhibition_artworks (
  id uuid primary key default gen_random_uuid(),
  exhibition_id uuid not null
    constraint exhibition_artworks_exhibition_id_fkey references public.exhibitions(id) on delete cascade,
  artwork_id uuid not null
    constraint exhibition_artworks_artwork_id_fkey references public.artworks(id) on delete cascade,
  added_by uuid not null
    constraint exhibition_artworks_added_by_fkey references public.profiles(id) on delete cascade,
  sort_order integer not null default 0
    constraint exhibition_artworks_sort_order_check check (sort_order between 0 and 9999),
  created_at timestamptz not null default now(),
  constraint exhibition_artworks_exhibition_artwork_unique unique (exhibition_id, artwork_id)
);

create index if not exists exhibition_artworks_exhibition_idx
  on public.exhibition_artworks(exhibition_id, sort_order asc, created_at asc);
create index if not exists exhibition_artworks_artwork_idx
  on public.exhibition_artworks(artwork_id);

-- Department ambassadors ------------------------------------------------------

create table if not exists public.department_ambassadors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null
    constraint department_ambassadors_user_id_fkey references public.profiles(id) on delete cascade,
  department_id uuid not null
    constraint department_ambassadors_department_id_fkey references public.departments(id) on delete cascade,
  bio text
    constraint department_ambassadors_bio_length check (bio is null or char_length(bio) <= 500),
  term_start date not null default current_date,
  term_end date,
  is_active boolean not null default true,
  appointed_by uuid
    constraint department_ambassadors_appointed_by_fkey references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint department_ambassadors_user_department_unique unique (user_id, department_id),
  constraint department_ambassadors_term_order
    check (term_end is null or term_end >= term_start)
);

create index if not exists department_ambassadors_department_idx
  on public.department_ambassadors(department_id, is_active);
create index if not exists department_ambassadors_user_idx
  on public.department_ambassadors(user_id, is_active);

drop trigger if exists department_ambassadors_set_updated_at on public.department_ambassadors;
create trigger department_ambassadors_set_updated_at
  before update on public.department_ambassadors
  for each row execute function public.set_updated_at();

-- Additional achievements -----------------------------------------------------

insert into public.achievements (slug, name_ar, name_en, description_ar, description_en)
values
  (
    'first_artwork',
    'أول عمل منشور',
    'First published artwork',
    'نشر أول عمل فني في ملفه الشخصي على مِداد.',
    'Published a first artwork on their MIDĀD portfolio.'
  ),
  (
    'exhibition_featured',
    'عمل ضمن معرض رقمي',
    'Exhibited artwork',
    'اختير عمل من أعماله ضمن معرض رقمي منشور على مِداد.',
    'Had an artwork curated into a published MIDĀD digital exhibition.'
  )
on conflict (slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en,
    description_ar = excluded.description_ar,
    description_en = excluded.description_en;

-- Helpers ---------------------------------------------------------------------

create or replace function public.can_manage_exhibition(p_exhibition_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.exhibitions e
    where e.id = p_exhibition_id
      and (
        e.created_by = auth.uid()
        or public.can_moderate_university(e.university_id, auth.uid())
      )
  );
$$;

create or replace function public.can_view_exhibition(p_exhibition_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.exhibitions e
    where e.id = p_exhibition_id
      and (e.status <> 'draft' or public.can_manage_exhibition(e.id))
  );
$$;

create or replace function public.can_moderate_department(p_department_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.departments d
    join public.faculties f on f.id = d.faculty_id
    where d.id = p_department_id
      and public.can_moderate_university(f.university_id, auth.uid())
  );
$$;

create or replace function public.award_first_artwork_achievement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.award_achievement(new.user_id, 'first_artwork', null);
  return new;
end;
$$;

drop trigger if exists artworks_award_first_artwork on public.artworks;
create trigger artworks_award_first_artwork
  after insert on public.artworks
  for each row execute function public.award_first_artwork_achievement();

-- Exhibition read RPCs --------------------------------------------------------

create or replace function public.get_exhibitions(
  p_status text default null,
  p_limit integer default 24
)
returns table (
  id uuid,
  created_by uuid,
  university_id uuid,
  university_name_ar text,
  university_name_en text,
  title text,
  description text,
  curator_note text,
  status text,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  artwork_count integer,
  cover_path text,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    e.id,
    e.created_by,
    e.university_id,
    u.name_ar,
    u.name_en,
    e.title,
    e.description,
    e.curator_note,
    e.status,
    e.starts_at,
    e.ends_at,
    e.created_at,
    e.updated_at,
    (
      select count(*)::integer
      from public.exhibition_artworks ea
      where ea.exhibition_id = e.id
        and (
          public.is_artwork_public(ea.artwork_id)
          or public.can_manage_exhibition(e.id)
        )
    ),
    (
      select am.storage_path
      from public.exhibition_artworks ea
      join public.artworks aw on aw.id = ea.artwork_id
      join public.artwork_media am on am.artwork_id = aw.id
      where ea.exhibition_id = e.id
        and public.is_artwork_public(aw.id)
      order by ea.sort_order asc, ea.created_at asc, am.position asc, am.created_at asc
      limit 1
    ),
    public.can_manage_exhibition(e.id)
  from public.exhibitions e
  left join public.universities u on u.id = e.university_id
  where public.can_view_exhibition(e.id)
    and (
      p_status is null
      or trim(p_status) = ''
      or e.status = trim(p_status)
    )
  order by
    case e.status
      when 'published' then 0
      when 'draft' then 1
      else 2
    end,
    coalesce(e.starts_at, e.created_at) desc,
    e.created_at desc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

create or replace function public.get_exhibition_detail(p_exhibition_id uuid)
returns table (
  id uuid,
  created_by uuid,
  university_id uuid,
  university_name_ar text,
  university_name_en text,
  title text,
  description text,
  curator_note text,
  status text,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  artwork_count integer,
  cover_path text,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    e.id,
    e.created_by,
    e.university_id,
    u.name_ar,
    u.name_en,
    e.title,
    e.description,
    e.curator_note,
    e.status,
    e.starts_at,
    e.ends_at,
    e.created_at,
    e.updated_at,
    (
      select count(*)::integer
      from public.exhibition_artworks ea
      where ea.exhibition_id = e.id
        and (
          public.is_artwork_public(ea.artwork_id)
          or public.can_manage_exhibition(e.id)
        )
    ),
    (
      select am.storage_path
      from public.exhibition_artworks ea
      join public.artworks aw on aw.id = ea.artwork_id
      join public.artwork_media am on am.artwork_id = aw.id
      where ea.exhibition_id = e.id
        and public.is_artwork_public(aw.id)
      order by ea.sort_order asc, ea.created_at asc, am.position asc, am.created_at asc
      limit 1
    ),
    public.can_manage_exhibition(e.id)
  from public.exhibitions e
  left join public.universities u on u.id = e.university_id
  where e.id = p_exhibition_id
    and public.can_view_exhibition(e.id);
$$;

create or replace function public.get_exhibition_artworks(p_exhibition_id uuid)
returns table (
  id uuid,
  exhibition_id uuid,
  artwork_id uuid,
  sort_order integer,
  created_at timestamptz,
  title text,
  description text,
  year integer,
  materials text,
  category_slug text,
  category_name_ar text,
  category_name_en text,
  author_username text,
  author_display_name text,
  author_avatar_url text,
  cover_path text,
  is_own_artwork boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    ea.id,
    ea.exhibition_id,
    ea.artwork_id,
    ea.sort_order,
    ea.created_at,
    aw.title,
    aw.description,
    aw.year,
    aw.materials,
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
      order by am.position asc, am.created_at asc
      limit 1
    ),
    aw.user_id = auth.uid()
  from public.exhibition_artworks ea
  join public.artworks aw on aw.id = ea.artwork_id
  join public.profiles pr on pr.id = aw.user_id
  left join public.artwork_categories c on c.id = aw.category_id
  where ea.exhibition_id = p_exhibition_id
    and public.can_view_exhibition(p_exhibition_id)
    and (
      public.is_artwork_public(aw.id)
      or aw.user_id = auth.uid()
      or public.can_manage_exhibition(p_exhibition_id)
    )
  order by ea.sort_order asc, ea.created_at asc
  limit 200;
$$;

-- Exhibition write RPCs -------------------------------------------------------

create or replace function public.add_exhibition_artwork(
  p_exhibition_id uuid,
  p_artwork_id uuid,
  p_position integer default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_exhibition public.exhibitions%rowtype;
  v_artwork public.artworks%rowtype;
  v_entry_id uuid;
  v_position integer;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_exhibition
  from public.exhibitions e
  where e.id = p_exhibition_id
  for update;

  if not found then
    raise exception 'exhibition_not_found';
  end if;

  if not public.can_manage_exhibition(p_exhibition_id) then
    raise exception 'not_authorized';
  end if;

  select * into v_artwork
  from public.artworks a
  where a.id = p_artwork_id;

  if not found then
    raise exception 'artwork_not_found';
  end if;

  if not public.is_artwork_public(p_artwork_id) then
    raise exception 'exhibition_artwork_not_public';
  end if;

  if p_position is not null and (p_position < 0 or p_position > 9999) then
    raise exception 'invalid_input';
  end if;

  if p_position is null then
    select coalesce(max(ea.sort_order), 0) + 1 into v_position
    from public.exhibition_artworks ea
    where ea.exhibition_id = p_exhibition_id;
  else
    v_position := p_position;
  end if;

  begin
    insert into public.exhibition_artworks (
      exhibition_id,
      artwork_id,
      added_by,
      sort_order
    ) values (
      p_exhibition_id,
      p_artwork_id,
      v_actor,
      v_position
    )
    returning id into v_entry_id;
  exception when unique_violation then
    raise exception 'exhibition_artwork_exists';
  end;

  if v_exhibition.status = 'published' then
    perform public.award_achievement(v_artwork.user_id, 'exhibition_featured', p_exhibition_id);
  end if;

  return v_entry_id;
end;
$$;

create or replace function public.remove_exhibition_artwork(
  p_exhibition_id uuid,
  p_artwork_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  if not public.can_manage_exhibition(p_exhibition_id) then
    raise exception 'not_authorized';
  end if;

  delete from public.exhibition_artworks ea
  where ea.exhibition_id = p_exhibition_id
    and ea.artwork_id = p_artwork_id;

  if not found then
    raise exception 'exhibition_artwork_not_found';
  end if;
end;
$$;

create or replace function public.set_exhibition_status(
  p_exhibition_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_exhibition public.exhibitions%rowtype;
  v_artwork_count integer;
  v_owner uuid;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  if p_status not in ('published', 'archived') then
    raise exception 'exhibition_invalid_transition';
  end if;

  select * into v_exhibition
  from public.exhibitions e
  where e.id = p_exhibition_id
  for update;

  if not found then
    raise exception 'exhibition_not_found';
  end if;

  if not public.can_manage_exhibition(p_exhibition_id) then
    raise exception 'not_authorized';
  end if;

  if not (
    (v_exhibition.status = 'draft' and p_status = 'published')
    or (v_exhibition.status = 'published' and p_status = 'archived')
    or (v_exhibition.status = 'archived' and p_status = 'published')
  ) then
    raise exception 'exhibition_invalid_transition';
  end if;

  if p_status = 'published' then
    select count(*)::integer into v_artwork_count
    from public.exhibition_artworks ea
    where ea.exhibition_id = p_exhibition_id
      and public.is_artwork_public(ea.artwork_id);

    if v_artwork_count = 0 then
      raise exception 'exhibition_empty';
    end if;

    for v_owner in
      select distinct aw.user_id
      from public.exhibition_artworks ea
      join public.artworks aw on aw.id = ea.artwork_id
      where ea.exhibition_id = p_exhibition_id
        and public.is_artwork_public(aw.id)
    loop
      perform public.award_achievement(v_owner, 'exhibition_featured', p_exhibition_id);
    end loop;
  end if;

  update public.exhibitions e
  set status = p_status
  where e.id = p_exhibition_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_actor,
    'exhibition.status_' || p_status,
    'exhibition',
    p_exhibition_id::text,
    jsonb_build_object('from', v_exhibition.status, 'to', p_status)
  );
end;
$$;

-- Ambassador RPCs -------------------------------------------------------------

create or replace function public.get_department_ambassadors(
  p_university_id uuid default null,
  p_department_id uuid default null,
  p_include_inactive boolean default false,
  p_limit integer default 60
)
returns table (
  id uuid,
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  bio text,
  term_start date,
  term_end date,
  is_active boolean,
  department_id uuid,
  department_name_ar text,
  department_name_en text,
  faculty_id uuid,
  faculty_name_ar text,
  faculty_name_en text,
  university_id uuid,
  university_name_ar text,
  university_name_en text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    da.id,
    da.user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    da.bio,
    da.term_start,
    da.term_end,
    da.is_active,
    d.id,
    d.name_ar,
    d.name_en,
    f.id,
    f.name_ar,
    f.name_en,
    u.id,
    u.name_ar,
    u.name_en
  from public.department_ambassadors da
  join public.profiles pr on pr.id = da.user_id
  join public.departments d on d.id = da.department_id
  join public.faculties f on f.id = d.faculty_id
  join public.universities u on u.id = f.university_id
  where (
    da.is_active
    or (
      coalesce(p_include_inactive, false)
      and public.can_moderate_department(da.department_id)
    )
  )
    and (
      public.is_profile_public(pr.id)
      or pr.id = auth.uid()
      or public.can_moderate_department(da.department_id)
    )
    and (p_university_id is null or u.id = p_university_id)
    and (p_department_id is null or d.id = p_department_id)
    and u.is_active
  order by da.is_active desc, da.created_at desc
  limit greatest(1, least(coalesce(p_limit, 60), 100));
$$;

create or replace function public.get_profile_ambassadors(p_user_id uuid)
returns table (
  id uuid,
  user_id uuid,
  bio text,
  term_start date,
  term_end date,
  department_id uuid,
  department_name_ar text,
  department_name_en text,
  faculty_id uuid,
  faculty_name_ar text,
  faculty_name_en text,
  university_id uuid,
  university_name_ar text,
  university_name_en text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    da.id,
    da.user_id,
    da.bio,
    da.term_start,
    da.term_end,
    d.id,
    d.name_ar,
    d.name_en,
    f.id,
    f.name_ar,
    f.name_en,
    u.id,
    u.name_ar,
    u.name_en
  from public.department_ambassadors da
  join public.departments d on d.id = da.department_id
  join public.faculties f on f.id = d.faculty_id
  join public.universities u on u.id = f.university_id
  where da.user_id = p_user_id
    and da.is_active
    and u.is_active
    and (
      p_user_id = auth.uid()
      or public.is_profile_public(p_user_id)
      or public.is_moderator(auth.uid())
    )
  order by da.created_at desc
  limit 20;
$$;

create or replace function public.appoint_department_ambassador(
  p_user_id uuid,
  p_department_id uuid,
  p_bio text default null,
  p_term_end date default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_existing public.department_ambassadors%rowtype;
  v_id uuid;
  v_bio text;
  v_today date := current_date;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  if not exists (
    select 1 from public.departments d where d.id = p_department_id
  ) then
    raise exception 'ambassador_department_not_found';
  end if;

  if not public.can_moderate_department(p_department_id) then
    raise exception 'not_authorized';
  end if;

  if not exists (
    select 1 from public.profiles pr where pr.id = p_user_id
  ) then
    raise exception 'ambassador_user_not_found';
  end if;

  if p_bio is not null and char_length(trim(p_bio)) > 500 then
    raise exception 'ambassador_bio_long';
  end if;

  if p_term_end is not null and p_term_end < v_today then
    raise exception 'ambassador_term_invalid';
  end if;

  v_bio := left(nullif(trim(coalesce(p_bio, '')), ''), 500);

  select * into v_existing
  from public.department_ambassadors da
  where da.user_id = p_user_id
    and da.department_id = p_department_id
  for update;

  if found and v_existing.is_active then
    raise exception 'ambassador_already_appointed';
  end if;

  if found then
    update public.department_ambassadors da
    set is_active = true,
        bio = v_bio,
        term_start = v_today,
        term_end = p_term_end,
        appointed_by = v_actor
    where da.id = v_existing.id
    returning da.id into v_id;
  else
    insert into public.department_ambassadors (
      user_id,
      department_id,
      bio,
      term_start,
      term_end,
      appointed_by
    ) values (
      p_user_id,
      p_department_id,
      v_bio,
      v_today,
      p_term_end,
      v_actor
    )
    returning id into v_id;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_actor,
    'ambassador.appointed',
    'department_ambassador',
    v_id::text,
    jsonb_build_object('user_id', p_user_id, 'department_id', p_department_id)
  );

  return v_id;
end;
$$;

create or replace function public.remove_department_ambassador(
  p_ambassador_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_existing public.department_ambassadors%rowtype;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_existing
  from public.department_ambassadors da
  where da.id = p_ambassador_id
  for update;

  if not found or not v_existing.is_active then
    raise exception 'ambassador_not_found';
  end if;

  if not public.can_moderate_department(v_existing.department_id) then
    raise exception 'not_authorized';
  end if;

  update public.department_ambassadors da
  set is_active = false
  where da.id = p_ambassador_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_actor,
    'ambassador.removed',
    'department_ambassador',
    p_ambassador_id::text,
    jsonb_build_object(
      'user_id', v_existing.user_id,
      'department_id', v_existing.department_id
    )
  );
end;
$$;

-- Function grants ---------------------------------------------------------------

revoke all on function public.can_manage_exhibition(uuid) from public;
revoke all on function public.can_view_exhibition(uuid) from public;
revoke all on function public.can_moderate_department(uuid) from public;
revoke all on function public.award_first_artwork_achievement() from public;
revoke all on function public.get_exhibitions(text, integer) from public;
revoke all on function public.get_exhibition_detail(uuid) from public;
revoke all on function public.get_exhibition_artworks(uuid) from public;
revoke all on function public.add_exhibition_artwork(uuid, uuid, integer) from public;
revoke all on function public.remove_exhibition_artwork(uuid, uuid) from public;
revoke all on function public.set_exhibition_status(uuid, text) from public;
revoke all on function public.get_department_ambassadors(uuid, uuid, boolean, integer) from public;
revoke all on function public.get_profile_ambassadors(uuid) from public;
revoke all on function public.appoint_department_ambassador(uuid, uuid, text, date) from public;
revoke all on function public.remove_department_ambassador(uuid) from public;

grant execute on function public.can_manage_exhibition(uuid) to anon, authenticated;
grant execute on function public.can_view_exhibition(uuid) to anon, authenticated;
grant execute on function public.can_moderate_department(uuid) to anon, authenticated;
grant execute on function public.get_exhibitions(text, integer) to anon, authenticated;
grant execute on function public.get_exhibition_detail(uuid) to anon, authenticated;
grant execute on function public.get_exhibition_artworks(uuid) to anon, authenticated;
grant execute on function public.add_exhibition_artwork(uuid, uuid, integer) to authenticated;
grant execute on function public.remove_exhibition_artwork(uuid, uuid) to authenticated;
grant execute on function public.set_exhibition_status(uuid, text) to authenticated;
grant execute on function public.get_department_ambassadors(uuid, uuid, boolean, integer) to anon, authenticated;
grant execute on function public.get_profile_ambassadors(uuid) to anon, authenticated;
grant execute on function public.appoint_department_ambassador(uuid, uuid, text, date) to authenticated;
grant execute on function public.remove_department_ambassador(uuid) to authenticated;

-- Row Level Security -------------------------------------------------------------

alter table public.exhibitions enable row level security;
alter table public.exhibition_artworks enable row level security;
alter table public.department_ambassadors enable row level security;

-- Exhibitions ---------------------------------------------------------------------

drop policy if exists "exhibitions_select_published_or_managed" on public.exhibitions;
create policy "exhibitions_select_published_or_managed"
  on public.exhibitions for select
  to anon, authenticated
  using (status <> 'draft' or public.can_manage_exhibition(id));

drop policy if exists "exhibitions_insert_scoped_moderators" on public.exhibitions;
create policy "exhibitions_insert_scoped_moderators"
  on public.exhibitions for insert
  to authenticated
  with check (
    created_by = auth.uid()
    and public.can_moderate_university(university_id)
  );

drop policy if exists "exhibitions_update_managers" on public.exhibitions;
create policy "exhibitions_update_managers"
  on public.exhibitions for update
  to authenticated
  using (public.can_manage_exhibition(id))
  with check (public.can_manage_exhibition(id));

drop policy if exists "exhibitions_delete_own_draft_or_admin" on public.exhibitions;
create policy "exhibitions_delete_own_draft_or_admin"
  on public.exhibitions for delete
  to authenticated
  using (
    (created_by = auth.uid() and status = 'draft')
    or public.is_admin()
  );

-- Exhibition artworks ---------------------------------------------------------------

drop policy if exists "exhibition_artworks_select_visible" on public.exhibition_artworks;
create policy "exhibition_artworks_select_visible"
  on public.exhibition_artworks for select
  to anon, authenticated
  using (
    public.can_view_exhibition(exhibition_id)
    and (
      public.is_artwork_public(artwork_id)
      or exists (
        select 1 from public.artworks a
        where a.id = artwork_id and a.user_id = auth.uid()
      )
      or public.can_manage_exhibition(exhibition_id)
    )
  );

drop policy if exists "exhibition_artworks_insert_managers" on public.exhibition_artworks;
create policy "exhibition_artworks_insert_managers"
  on public.exhibition_artworks for insert
  to authenticated
  with check (
    added_by = auth.uid()
    and public.can_manage_exhibition(exhibition_id)
    and public.is_artwork_public(artwork_id)
  );

drop policy if exists "exhibition_artworks_delete_managers" on public.exhibition_artworks;
create policy "exhibition_artworks_delete_managers"
  on public.exhibition_artworks for delete
  to authenticated
  using (public.can_manage_exhibition(exhibition_id));

-- Department ambassadors ---------------------------------------------------------------

drop policy if exists "department_ambassadors_select_visible" on public.department_ambassadors;
create policy "department_ambassadors_select_visible"
  on public.department_ambassadors for select
  to anon, authenticated
  using (
    user_id = auth.uid()
    or (is_active and public.is_profile_public(user_id))
    or public.can_moderate_department(department_id)
  );

drop policy if exists "department_ambassadors_insert_scoped_moderators" on public.department_ambassadors;
create policy "department_ambassadors_insert_scoped_moderators"
  on public.department_ambassadors for insert
  to authenticated
  with check (
    appointed_by = auth.uid()
    and public.can_moderate_department(department_id)
  );

drop policy if exists "department_ambassadors_update_scoped_moderators" on public.department_ambassadors;
create policy "department_ambassadors_update_scoped_moderators"
  on public.department_ambassadors for update
  to authenticated
  using (public.can_moderate_department(department_id))
  with check (public.can_moderate_department(department_id));

drop policy if exists "department_ambassadors_delete_admin" on public.department_ambassadors;
create policy "department_ambassadors_delete_admin"
  on public.department_ambassadors for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0010 Learning Hub schema (Phase 6)
-- Learning paths, courses, lessons, resources, bookmarks, progress and ratings.
-- Reads go through SECURITY DEFINER RPCs so drafts stay private and aggregate
-- counts/ratings never expose hidden rows.
-- ---------------------------------------------------------------------------

-- Tables -----------------------------------------------------------------------

create table if not exists public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null
    constraint learning_paths_created_by_fkey references public.profiles(id) on delete cascade,
  title text not null
    constraint learning_paths_title_length check (char_length(trim(title)) between 2 and 160),
  description text not null default ''
    constraint learning_paths_description_length check (char_length(description) <= 3000),
  status text not null default 'draft'
    constraint learning_paths_status_check check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists learning_paths_status_created_idx
  on public.learning_paths(status, created_at desc);
create index if not exists learning_paths_created_by_idx
  on public.learning_paths(created_by);

drop trigger if exists learning_paths_set_updated_at on public.learning_paths;
create trigger learning_paths_set_updated_at
  before update on public.learning_paths
  for each row execute function public.set_updated_at();

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  path_id uuid
    constraint courses_path_id_fkey references public.learning_paths(id) on delete set null,
  created_by uuid not null
    constraint courses_created_by_fkey references public.profiles(id) on delete cascade,
  title text not null
    constraint courses_title_length check (char_length(trim(title)) between 2 and 160),
  description text not null default ''
    constraint courses_description_length check (char_length(description) <= 5000),
  level text not null default 'beginner'
    constraint courses_level_check check (level in ('beginner', 'intermediate', 'advanced')),
  status text not null default 'draft'
    constraint courses_status_check check (status in ('draft', 'published', 'archived')),
  sort_order integer not null default 0
    constraint courses_sort_order_check check (sort_order between 0 and 9999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists courses_status_created_idx
  on public.courses(status, created_at desc);
create index if not exists courses_path_idx
  on public.courses(path_id, sort_order asc, created_at asc);
create index if not exists courses_created_by_idx on public.courses(created_by);

drop trigger if exists courses_set_updated_at on public.courses;
create trigger courses_set_updated_at
  before update on public.courses
  for each row execute function public.set_updated_at();

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null
    constraint lessons_course_id_fkey references public.courses(id) on delete cascade,
  created_by uuid not null
    constraint lessons_created_by_fkey references public.profiles(id) on delete cascade,
  title text not null
    constraint lessons_title_length check (char_length(trim(title)) between 2 and 160),
  content text not null default ''
    constraint lessons_content_length check (char_length(content) <= 20000),
  external_url text
    constraint lessons_external_url_length check (external_url is null or char_length(external_url) <= 500),
  duration_minutes integer
    constraint lessons_duration_check check (duration_minutes is null or duration_minutes between 1 and 600),
  sort_order integer not null default 0
    constraint lessons_sort_order_check check (sort_order between 0 and 9999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lessons_content_or_link
    check (char_length(trim(content)) > 0 or external_url is not null)
);

create index if not exists lessons_course_idx
  on public.lessons(course_id, sort_order asc, created_at asc);
create index if not exists lessons_created_by_idx on public.lessons(created_by);

drop trigger if exists lessons_set_updated_at on public.lessons;
create trigger lessons_set_updated_at
  before update on public.lessons
  for each row execute function public.set_updated_at();

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null
    constraint resources_lesson_id_fkey references public.lessons(id) on delete cascade,
  created_by uuid not null
    constraint resources_created_by_fkey references public.profiles(id) on delete cascade,
  title text not null
    constraint resources_title_length check (char_length(trim(title)) between 1 and 160),
  url text
    constraint resources_url_length check (url is null or char_length(url) <= 500),
  storage_path text
    constraint resources_storage_path_length check (storage_path is null or char_length(storage_path) <= 500),
  created_at timestamptz not null default now(),
  constraint resources_target_present check (url is not null or storage_path is not null)
);

create index if not exists resources_lesson_idx
  on public.resources(lesson_id, created_at asc);

create table if not exists public.learning_progress (
  user_id uuid not null
    constraint learning_progress_user_id_fkey references public.profiles(id) on delete cascade,
  lesson_id uuid not null
    constraint learning_progress_lesson_id_fkey references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index if not exists learning_progress_lesson_idx on public.learning_progress(lesson_id);

create table if not exists public.lesson_bookmarks (
  user_id uuid not null
    constraint lesson_bookmarks_user_id_fkey references public.profiles(id) on delete cascade,
  lesson_id uuid not null
    constraint lesson_bookmarks_lesson_id_fkey references public.lessons(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index if not exists lesson_bookmarks_lesson_idx on public.lesson_bookmarks(lesson_id);

create table if not exists public.lesson_ratings (
  user_id uuid not null
    constraint lesson_ratings_user_id_fkey references public.profiles(id) on delete cascade,
  lesson_id uuid not null
    constraint lesson_ratings_lesson_id_fkey references public.lessons(id) on delete cascade,
  rating smallint not null
    constraint lesson_ratings_value_check check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index if not exists lesson_ratings_lesson_idx on public.lesson_ratings(lesson_id);

drop trigger if exists lesson_ratings_set_updated_at on public.lesson_ratings;
create trigger lesson_ratings_set_updated_at
  before update on public.lesson_ratings
  for each row execute function public.set_updated_at();

-- Achievements -----------------------------------------------------------------

insert into public.achievements (slug, name_ar, name_en, description_ar, description_en)
values
  (
    'learning_contributor',
    'مساهم تعليمي',
    'Learning contributor',
    'شارك بدرس أو محتوى تعليمي في مركز التعلم على مِداد.',
    'Contributed a lesson or learning content to the MIDĀD Learning Hub.'
  ),
  (
    'active_member',
    'عضو نشط',
    'Active member',
    'شارك بفاعلية في مبادرات ومشاريع وفعاليات المجتمع.',
    'Took part actively in community initiatives, projects or events.'
  ),
  (
    'event_organizer',
    'منظم فعالية',
    'Event organizer',
    'نشر فعالية فنية مجتمعية على مِداد.',
    'Published a community art event on MIDĀD.'
  ),
  (
    'game_player',
    'لاعب في الألعاب الفنية',
    'Art games player',
    'سجّل نتيجته الأولى في ألعاب مِداد الفنية.',
    'Recorded a first score in the MIDĀD art games.'
  ),
  (
    'game_master',
    'خبير الألعاب الفنية',
    'Art games master',
    'حقق نتيجة متميزة في إحدى ألعاب مِداد الفنية.',
    'Achieved a distinguished score in one of the MIDĀD art games.'
  )
on conflict (slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en,
    description_ar = excluded.description_ar,
    description_en = excluded.description_en;

create or replace function public.award_learning_contributor()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.award_achievement(new.created_by, 'learning_contributor', null);
  return new;
end;
$$;

drop trigger if exists lessons_award_learning_contributor on public.lessons;
create trigger lessons_award_learning_contributor
  after insert on public.lessons
  for each row execute function public.award_learning_contributor();

-- Helpers -----------------------------------------------------------------------

create or replace function public.can_author_learning(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    public.has_any_role(
      array['educator', 'administrator', 'global_moderator', 'university_moderator'],
      p_user_id
    )
    or exists (
      select 1
      from public.memberships m
      where m.user_id = p_user_id
        and m.type = 'educator'::public.membership_type
    );
$$;

create or replace function public.can_manage_learning_path(
  p_path_id uuid,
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
    from public.learning_paths lp
    where lp.id = p_path_id
      and (lp.created_by = p_user_id or public.is_moderator(p_user_id))
  );
$$;

create or replace function public.can_manage_course(
  p_course_id uuid,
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
    from public.courses c
    left join public.learning_paths lp on lp.id = c.path_id
    where c.id = p_course_id
      and (
        c.created_by = p_user_id
        or lp.created_by = p_user_id
        or public.is_moderator(p_user_id)
      )
  );
$$;

create or replace function public.can_view_learning_path(p_path_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.learning_paths lp
    where lp.id = p_path_id
      and (lp.status <> 'draft' or public.can_manage_learning_path(lp.id))
  );
$$;

create or replace function public.can_view_course(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.courses c
    left join public.learning_paths lp on lp.id = c.path_id
    where c.id = p_course_id
      and (
        public.can_manage_course(c.id)
        or (
          c.status <> 'draft'
          and (lp.id is null or lp.status <> 'draft')
        )
      )
  );
$$;

create or replace function public.can_view_lesson(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.lessons l
    where l.id = p_lesson_id
      and public.can_view_course(l.course_id)
  );
$$;

create or replace function public.can_manage_lesson(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.lessons l
    where l.id = p_lesson_id
      and public.can_manage_course(l.course_id)
  );
$$;

create or replace function public.can_manage_learning_media(
  p_user_folder text,
  p_lesson_folder text
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.lessons l
    where l.id::text = p_lesson_folder
      and public.can_manage_lesson(l.id)
  );
$$;

create or replace function public.can_access_learning_media(
  p_user_folder text,
  p_lesson_folder text
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.lessons l
    where l.id::text = p_lesson_folder
      and public.can_view_lesson(l.id)
  );
$$;

-- Read RPCs ---------------------------------------------------------------------

create or replace function public.get_learning_paths(p_limit integer default 24)
returns table (
  id uuid,
  created_by uuid,
  title text,
  description text,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  course_count integer,
  lesson_count integer,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    lp.id,
    lp.created_by,
    lp.title,
    lp.description,
    lp.status,
    lp.created_at,
    lp.updated_at,
    (
      select count(*)::integer
      from public.courses c
      where c.path_id = lp.id
        and public.can_view_course(c.id)
    ),
    (
      select count(*)::integer
      from public.courses c
      join public.lessons l on l.course_id = c.id
      where c.path_id = lp.id
        and public.can_view_course(c.id)
    ),
    public.can_manage_learning_path(lp.id)
  from public.learning_paths lp
  where public.can_view_learning_path(lp.id)
  order by
    case lp.status when 'published' then 0 when 'draft' then 1 else 2 end,
    lp.created_at desc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

create or replace function public.get_learning_path_detail(p_path_id uuid)
returns table (
  id uuid,
  created_by uuid,
  title text,
  description text,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  course_count integer,
  lesson_count integer,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    lp.id,
    lp.created_by,
    lp.title,
    lp.description,
    lp.status,
    lp.created_at,
    lp.updated_at,
    (
      select count(*)::integer
      from public.courses c
      where c.path_id = lp.id
        and public.can_view_course(c.id)
    ),
    (
      select count(*)::integer
      from public.courses c
      join public.lessons l on l.course_id = c.id
      where c.path_id = lp.id
        and public.can_view_course(c.id)
    ),
    public.can_manage_learning_path(lp.id)
  from public.learning_paths lp
  where lp.id = p_path_id
    and public.can_view_learning_path(lp.id);
$$;

create or replace function public.get_courses(
  p_path_id uuid default null,
  p_limit integer default 24
)
returns table (
  id uuid,
  path_id uuid,
  path_title text,
  created_by uuid,
  title text,
  description text,
  level text,
  status text,
  sort_order integer,
  created_at timestamptz,
  updated_at timestamptz,
  lesson_count integer,
  rating_average numeric,
  rating_count integer,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    c.id,
    c.path_id,
    lp.title,
    c.created_by,
    c.title,
    c.description,
    c.level,
    c.status,
    c.sort_order,
    c.created_at,
    c.updated_at,
    (
      select count(*)::integer
      from public.lessons l
      where l.course_id = c.id
    ),
    (
      select round(avg(lr.rating)::numeric, 2)
      from public.lessons l
      join public.lesson_ratings lr on lr.lesson_id = l.id
      where l.course_id = c.id
    ),
    (
      select count(*)::integer
      from public.lessons l
      join public.lesson_ratings lr on lr.lesson_id = l.id
      where l.course_id = c.id
    ),
    public.can_manage_course(c.id)
  from public.courses c
  left join public.learning_paths lp on lp.id = c.path_id
  where public.can_view_course(c.id)
    and (p_path_id is null or c.path_id = p_path_id)
  order by
    case c.status when 'published' then 0 when 'draft' then 1 else 2 end,
    c.sort_order asc,
    c.created_at desc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

create or replace function public.get_course_detail(p_course_id uuid)
returns table (
  id uuid,
  path_id uuid,
  path_title text,
  created_by uuid,
  title text,
  description text,
  level text,
  status text,
  sort_order integer,
  created_at timestamptz,
  updated_at timestamptz,
  lesson_count integer,
  rating_average numeric,
  rating_count integer,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    c.id,
    c.path_id,
    lp.title,
    c.created_by,
    c.title,
    c.description,
    c.level,
    c.status,
    c.sort_order,
    c.created_at,
    c.updated_at,
    (
      select count(*)::integer
      from public.courses c2
      join public.lessons l on l.course_id = c2.id
      where c2.id = c.id
    ),
    (
      select round(avg(lr.rating)::numeric, 2)
      from public.lessons l
      join public.lesson_ratings lr on lr.lesson_id = l.id
      where l.course_id = c.id
    ),
    (
      select count(*)::integer
      from public.lessons l
      join public.lesson_ratings lr on lr.lesson_id = l.id
      where l.course_id = c.id
    ),
    public.can_manage_course(c.id)
  from public.courses c
  left join public.learning_paths lp on lp.id = c.path_id
  where c.id = p_course_id
    and public.can_view_course(c.id);
$$;

create or replace function public.get_course_lessons(p_course_id uuid)
returns table (
  id uuid,
  course_id uuid,
  created_by uuid,
  title text,
  duration_minutes integer,
  sort_order integer,
  created_at timestamptz,
  updated_at timestamptz,
  completed boolean,
  bookmarked boolean,
  viewer_rating integer,
  rating_average numeric,
  rating_count integer,
  resource_count integer,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    l.id,
    l.course_id,
    l.created_by,
    l.title,
    l.duration_minutes,
    l.sort_order,
    l.created_at,
    l.updated_at,
    exists (
      select 1 from public.learning_progress lp
      where lp.lesson_id = l.id and lp.user_id = auth.uid()
    ),
    exists (
      select 1 from public.lesson_bookmarks lb
      where lb.lesson_id = l.id and lb.user_id = auth.uid()
    ),
    (
      select lr.rating::integer
      from public.lesson_ratings lr
      where lr.lesson_id = l.id and lr.user_id = auth.uid()
    ),
    (
      select round(avg(lr.rating)::numeric, 2)
      from public.lesson_ratings lr
      where lr.lesson_id = l.id
    ),
    (
      select count(*)::integer
      from public.lesson_ratings lr
      where lr.lesson_id = l.id
    ),
    (
      select count(*)::integer
      from public.resources r
      where r.lesson_id = l.id
    ),
    public.can_manage_course(l.course_id)
  from public.lessons l
  where l.course_id = p_course_id
    and public.can_view_course(p_course_id)
  order by l.sort_order asc, l.created_at asc;
$$;

create or replace function public.get_lesson_detail(p_lesson_id uuid)
returns table (
  id uuid,
  course_id uuid,
  course_title text,
  path_id uuid,
  path_title text,
  created_by uuid,
  title text,
  content text,
  external_url text,
  duration_minutes integer,
  sort_order integer,
  created_at timestamptz,
  updated_at timestamptz,
  completed boolean,
  bookmarked boolean,
  viewer_rating integer,
  rating_average numeric,
  rating_count integer,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    l.id,
    l.course_id,
    c.title,
    c.path_id,
    lp.title,
    l.created_by,
    l.title,
    l.content,
    l.external_url,
    l.duration_minutes,
    l.sort_order,
    l.created_at,
    l.updated_at,
    exists (
      select 1 from public.learning_progress prog
      where prog.lesson_id = l.id and prog.user_id = auth.uid()
    ),
    exists (
      select 1 from public.lesson_bookmarks lb
      where lb.lesson_id = l.id and lb.user_id = auth.uid()
    ),
    (
      select lr.rating::integer
      from public.lesson_ratings lr
      where lr.lesson_id = l.id and lr.user_id = auth.uid()
    ),
    (
      select round(avg(lr.rating)::numeric, 2)
      from public.lesson_ratings lr
      where lr.lesson_id = l.id
    ),
    (
      select count(*)::integer
      from public.lesson_ratings lr
      where lr.lesson_id = l.id
    ),
    public.can_manage_lesson(l.id)
  from public.lessons l
  join public.courses c on c.id = l.course_id
  left join public.learning_paths lp on lp.id = c.path_id
  where l.id = p_lesson_id
    and public.can_view_lesson(l.id);
$$;

create or replace function public.get_lesson_resources(p_lesson_id uuid)
returns table (
  id uuid,
  lesson_id uuid,
  title text,
  url text,
  storage_path text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    r.id,
    r.lesson_id,
    r.title,
    r.url,
    r.storage_path,
    r.created_at
  from public.resources r
  where r.lesson_id = p_lesson_id
    and public.can_view_lesson(p_lesson_id)
  order by r.created_at asc;
$$;

create or replace function public.get_my_learning_bookmarks()
returns table (
  id uuid,
  course_id uuid,
  course_title text,
  path_id uuid,
  path_title text,
  title text,
  duration_minutes integer,
  created_at timestamptz,
  bookmarked_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    l.id,
    l.course_id,
    c.title,
    c.path_id,
    lp.title,
    l.title,
    l.duration_minutes,
    l.created_at,
    lb.created_at
  from public.lesson_bookmarks lb
  join public.lessons l on l.id = lb.lesson_id
  join public.courses c on c.id = l.course_id
  left join public.learning_paths lp on lp.id = c.path_id
  where lb.user_id = auth.uid()
    and public.can_view_lesson(l.id)
  order by lb.created_at desc
  limit 100;
$$;

-- Function grants ----------------------------------------------------------------

revoke all on function public.award_learning_contributor() from public;
revoke all on function public.can_author_learning(uuid) from public;
revoke all on function public.can_manage_learning_path(uuid, uuid) from public;
revoke all on function public.can_manage_course(uuid, uuid) from public;
revoke all on function public.can_view_learning_path(uuid) from public;
revoke all on function public.can_view_course(uuid) from public;
revoke all on function public.can_view_lesson(uuid) from public;
revoke all on function public.can_manage_lesson(uuid) from public;
revoke all on function public.can_manage_learning_media(text, text) from public;
revoke all on function public.can_access_learning_media(text, text) from public;
revoke all on function public.get_learning_paths(integer) from public;
revoke all on function public.get_learning_path_detail(uuid) from public;
revoke all on function public.get_courses(uuid, integer) from public;
revoke all on function public.get_course_detail(uuid) from public;
revoke all on function public.get_course_lessons(uuid) from public;
revoke all on function public.get_lesson_detail(uuid) from public;
revoke all on function public.get_lesson_resources(uuid) from public;
revoke all on function public.get_my_learning_bookmarks() from public;

grant execute on function public.can_author_learning(uuid) to anon, authenticated;
grant execute on function public.can_manage_learning_path(uuid, uuid) to authenticated;
grant execute on function public.can_manage_course(uuid, uuid) to authenticated;
grant execute on function public.can_view_learning_path(uuid) to anon, authenticated;
grant execute on function public.can_view_course(uuid) to anon, authenticated;
grant execute on function public.can_view_lesson(uuid) to anon, authenticated;
grant execute on function public.can_manage_lesson(uuid) to authenticated;
grant execute on function public.can_manage_learning_media(text, text) to authenticated;
grant execute on function public.can_access_learning_media(text, text) to anon, authenticated;
grant execute on function public.get_learning_paths(integer) to anon, authenticated;
grant execute on function public.get_learning_path_detail(uuid) to anon, authenticated;
grant execute on function public.get_courses(uuid, integer) to anon, authenticated;
grant execute on function public.get_course_detail(uuid) to anon, authenticated;
grant execute on function public.get_course_lessons(uuid) to anon, authenticated;
grant execute on function public.get_lesson_detail(uuid) to anon, authenticated;
grant execute on function public.get_lesson_resources(uuid) to anon, authenticated;
grant execute on function public.get_my_learning_bookmarks() to authenticated;

-- Row Level Security -------------------------------------------------------------

alter table public.learning_paths enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.resources enable row level security;
alter table public.learning_progress enable row level security;
alter table public.lesson_bookmarks enable row level security;
alter table public.lesson_ratings enable row level security;

drop policy if exists "learning_paths_select_visible" on public.learning_paths;
create policy "learning_paths_select_visible"
  on public.learning_paths for select
  to anon, authenticated
  using (public.can_view_learning_path(id));

drop policy if exists "learning_paths_insert_authors" on public.learning_paths;
create policy "learning_paths_insert_authors"
  on public.learning_paths for insert
  to authenticated
  with check (created_by = auth.uid() and public.can_author_learning());

drop policy if exists "learning_paths_update_managers" on public.learning_paths;
create policy "learning_paths_update_managers"
  on public.learning_paths for update
  to authenticated
  using (public.can_manage_learning_path(id))
  with check (public.can_manage_learning_path(id));

drop policy if exists "learning_paths_delete_managers" on public.learning_paths;
create policy "learning_paths_delete_managers"
  on public.learning_paths for delete
  to authenticated
  using (public.can_manage_learning_path(id));

drop policy if exists "courses_select_visible" on public.courses;
create policy "courses_select_visible"
  on public.courses for select
  to anon, authenticated
  using (public.can_view_course(id));

drop policy if exists "courses_insert_authors" on public.courses;
create policy "courses_insert_authors"
  on public.courses for insert
  to authenticated
  with check (
    created_by = auth.uid()
    and public.can_author_learning()
    and (path_id is null or public.can_manage_learning_path(path_id))
  );

drop policy if exists "courses_update_managers" on public.courses;
create policy "courses_update_managers"
  on public.courses for update
  to authenticated
  using (public.can_manage_course(id))
  with check (public.can_manage_course(id));

drop policy if exists "courses_delete_managers" on public.courses;
create policy "courses_delete_managers"
  on public.courses for delete
  to authenticated
  using (public.can_manage_course(id));

drop policy if exists "lessons_select_visible" on public.lessons;
create policy "lessons_select_visible"
  on public.lessons for select
  to anon, authenticated
  using (public.can_view_lesson(id));

drop policy if exists "lessons_insert_authors" on public.lessons;
create policy "lessons_insert_authors"
  on public.lessons for insert
  to authenticated
  with check (
    created_by = auth.uid()
    and public.can_author_learning()
    and public.can_manage_course(course_id)
  );

drop policy if exists "lessons_update_managers" on public.lessons;
create policy "lessons_update_managers"
  on public.lessons for update
  to authenticated
  using (public.can_manage_lesson(id))
  with check (public.can_manage_lesson(id));

drop policy if exists "lessons_delete_managers" on public.lessons;
create policy "lessons_delete_managers"
  on public.lessons for delete
  to authenticated
  using (public.can_manage_lesson(id));

drop policy if exists "resources_select_visible" on public.resources;
create policy "resources_select_visible"
  on public.resources for select
  to anon, authenticated
  using (public.can_view_lesson(lesson_id));

drop policy if exists "resources_insert_authors" on public.resources;
create policy "resources_insert_authors"
  on public.resources for insert
  to authenticated
  with check (
    created_by = auth.uid()
    and public.can_author_learning()
    and public.can_manage_lesson(lesson_id)
  );

drop policy if exists "resources_update_managers" on public.resources;
create policy "resources_update_managers"
  on public.resources for update
  to authenticated
  using (public.can_manage_lesson(lesson_id))
  with check (public.can_manage_lesson(lesson_id));

drop policy if exists "resources_delete_managers" on public.resources;
create policy "resources_delete_managers"
  on public.resources for delete
  to authenticated
  using (public.can_manage_lesson(lesson_id));

drop policy if exists "learning_progress_own" on public.learning_progress;
create policy "learning_progress_own"
  on public.learning_progress for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.can_view_lesson(lesson_id));

drop policy if exists "lesson_bookmarks_own" on public.lesson_bookmarks;
create policy "lesson_bookmarks_own"
  on public.lesson_bookmarks for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.can_view_lesson(lesson_id));

drop policy if exists "lesson_ratings_select_own" on public.lesson_ratings;
create policy "lesson_ratings_select_own"
  on public.lesson_ratings for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "lesson_ratings_insert_own" on public.lesson_ratings;
create policy "lesson_ratings_insert_own"
  on public.lesson_ratings for insert
  to authenticated
  with check (user_id = auth.uid() and public.can_view_lesson(lesson_id));

drop policy if exists "lesson_ratings_update_own" on public.lesson_ratings;
create policy "lesson_ratings_update_own"
  on public.lesson_ratings for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.can_view_lesson(lesson_id));

drop policy if exists "lesson_ratings_delete_own" on public.lesson_ratings;
create policy "lesson_ratings_delete_own"
  on public.lesson_ratings for delete
  to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0011 Learning resources storage bucket & policies (Phase 6)
-- Private bucket for lesson attachments (PDF and processed images).
-- Path layout: learning/{user_id}/{lesson_id}/{random}.{ext}
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'learning',
  'learning',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "learning_storage_read_accessible" on storage.objects;
create policy "learning_storage_read_accessible"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'learning'
    and public.can_access_learning_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

drop policy if exists "learning_storage_insert_manager" on storage.objects;
create policy "learning_storage_insert_manager"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'learning'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_manage_learning_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

drop policy if exists "learning_storage_update_manager" on storage.objects;
create policy "learning_storage_update_manager"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'learning'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.can_manage_learning_media(
        (storage.foldername(name))[1],
        (storage.foldername(name))[2]
      )
    )
  )
  with check (
    bucket_id = 'learning'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.can_manage_learning_media(
        (storage.foldername(name))[1],
        (storage.foldername(name))[2]
      )
    )
  );

drop policy if exists "learning_storage_delete_manager" on storage.objects;
create policy "learning_storage_delete_manager"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'learning'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.can_manage_learning_media(
        (storage.foldername(name))[1],
        (storage.foldername(name))[2]
      )
    )
  );

-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0012 Marketplace schema (Phase 6)
-- Products, product media and buyer-to-seller inquiries. No payments/orders in
-- v1. Reads go through SECURITY DEFINER RPCs so drafts never leak and seller
-- contact details are only exposed through public profile fields.
-- ---------------------------------------------------------------------------

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null
    constraint products_created_by_fkey references public.profiles(id) on delete cascade,
  title text not null
    constraint products_title_length check (char_length(trim(title)) between 2 and 160),
  description text not null default ''
    constraint products_description_length check (char_length(description) <= 5000),
  product_type text not null
    constraint products_type_check
      check (product_type in ('artwork', 'print', 'craft', 'service', 'material', 'other')),
  price numeric(12, 2) not null
    constraint products_price_check check (price >= 0 and price <= 9999999999.99),
  status text not null default 'draft'
    constraint products_status_check
      check (status in ('draft', 'published', 'sold_out', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_status_created_idx
  on public.products(status, created_at desc);
create index if not exists products_created_by_idx
  on public.products(created_by, created_at desc);
create index if not exists products_type_idx
  on public.products(product_type);

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create table if not exists public.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null
    constraint product_media_product_id_fkey references public.products(id) on delete cascade,
  storage_path text not null
    constraint product_media_storage_path_length check (char_length(storage_path) <= 500),
  position integer not null default 0
    constraint product_media_position_check check (position between 0 and 20),
  created_at timestamptz not null default now()
);

create index if not exists product_media_product_idx
  on public.product_media(product_id, position asc, created_at asc);

create table if not exists public.product_inquiries (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null
    constraint product_inquiries_product_id_fkey references public.products(id) on delete cascade,
  buyer_id uuid not null
    constraint product_inquiries_buyer_id_fkey references public.profiles(id) on delete cascade,
  message text not null
    constraint product_inquiries_message_length check (char_length(trim(message)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists product_inquiries_product_idx
  on public.product_inquiries(product_id, created_at desc);
create index if not exists product_inquiries_buyer_idx
  on public.product_inquiries(buyer_id, created_at desc);

-- Helpers ---------------------------------------------------------------------

create or replace function public.can_manage_product(
  p_product_id uuid,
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
    from public.products p
    where p.id = p_product_id
      and (p.created_by = p_user_id or public.is_moderator(p_user_id))
  );
$$;

create or replace function public.can_view_product(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.products p
    where p.id = p_product_id
      and (
        p.status in ('published', 'sold_out')
        or public.can_manage_product(p.id)
      )
  );
$$;

create or replace function public.can_access_product_media(p_product_folder text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.products p
    where p.id::text = p_product_folder
      and public.can_view_product(p.id)
  );
$$;

create or replace function public.can_manage_product_media(p_product_folder text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.products p
    where p.id::text = p_product_folder
      and public.can_manage_product(p.id)
  );
$$;

-- Read RPCs -------------------------------------------------------------------

create or replace function public.get_products(
  p_type text default null,
  p_query text default null,
  p_limit integer default 24
)
returns table (
  id uuid,
  created_by uuid,
  seller_username text,
  seller_display_name text,
  seller_avatar_url text,
  title text,
  description text,
  product_type text,
  price numeric,
  status text,
  cover_path text,
  created_at timestamptz,
  updated_at timestamptz,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    p.created_by,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    p.title,
    p.description,
    p.product_type,
    p.price,
    p.status,
    (
      select pm.storage_path
      from public.product_media pm
      where pm.product_id = p.id
      order by pm.position asc, pm.created_at asc
      limit 1
    ),
    p.created_at,
    p.updated_at,
    public.can_manage_product(p.id)
  from public.products p
  join public.profiles pr on pr.id = p.created_by
  where public.can_view_product(p.id)
    and (p.status in ('published', 'sold_out') or public.can_manage_product(p.id))
    and (p_type is null or p.product_type = p_type)
    and (
      p_query is null
      or trim(p_query) = ''
      or p.title ilike '%' || left(trim(p_query), 80) || '%'
      or p.description ilike '%' || left(trim(p_query), 80) || '%'
    )
  order by
    case p.status when 'published' then 0 when 'sold_out' then 1 else 2 end,
    p.created_at desc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

create or replace function public.get_product_detail(p_product_id uuid)
returns table (
  id uuid,
  created_by uuid,
  seller_username text,
  seller_display_name text,
  seller_avatar_url text,
  title text,
  description text,
  product_type text,
  price numeric,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  cover_path text,
  is_manager boolean,
  is_seller boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    p.created_by,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    p.title,
    p.description,
    p.product_type,
    p.price,
    p.status,
    p.created_at,
    p.updated_at,
    (
      select pm.storage_path
      from public.product_media pm
      where pm.product_id = p.id
      order by pm.position asc, pm.created_at asc
      limit 1
    ),
    public.can_manage_product(p.id),
    p.created_by = auth.uid()
  from public.products p
  join public.profiles pr on pr.id = p.created_by
  where p.id = p_product_id
    and public.can_view_product(p.id);
$$;

create or replace function public.get_seller_products(
  p_username text,
  p_limit integer default 24
)
returns table (
  id uuid,
  created_by uuid,
  seller_username text,
  seller_display_name text,
  seller_avatar_url text,
  title text,
  description text,
  product_type text,
  price numeric,
  status text,
  cover_path text,
  created_at timestamptz,
  updated_at timestamptz,
  is_manager boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    p.created_by,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    p.title,
    p.description,
    p.product_type,
    p.price,
    p.status,
    (
      select pm.storage_path
      from public.product_media pm
      where pm.product_id = p.id
      order by pm.position asc, pm.created_at asc
      limit 1
    ),
    p.created_at,
    p.updated_at,
    public.can_manage_product(p.id)
  from public.products p
  join public.profiles pr on pr.id = p.created_by
  where lower(pr.username) = lower(trim(coalesce(p_username, '')))
    and public.can_view_product(p.id)
  order by p.created_at desc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

create or replace function public.get_product_inquiries(p_product_id uuid)
returns table (
  id uuid,
  product_id uuid,
  buyer_id uuid,
  buyer_username text,
  buyer_display_name text,
  buyer_avatar_url text,
  message text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    pi.id,
    pi.product_id,
    pi.buyer_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    pi.message,
    pi.created_at
  from public.product_inquiries pi
  join public.profiles pr on pr.id = pi.buyer_id
  where pi.product_id = p_product_id
    and (
      public.can_manage_product(p_product_id)
      or pi.buyer_id = auth.uid()
    )
  order by pi.created_at desc
  limit 100;
$$;

-- Function grants -------------------------------------------------------------

revoke all on function public.can_manage_product(uuid, uuid) from public;
revoke all on function public.can_view_product(uuid) from public;
revoke all on function public.can_access_product_media(text) from public;
revoke all on function public.can_manage_product_media(text) from public;
revoke all on function public.get_products(text, text, integer) from public;
revoke all on function public.get_product_detail(uuid) from public;
revoke all on function public.get_seller_products(text, integer) from public;
revoke all on function public.get_product_inquiries(uuid) from public;

grant execute on function public.can_manage_product(uuid, uuid) to authenticated;
grant execute on function public.can_view_product(uuid) to anon, authenticated;
grant execute on function public.can_access_product_media(text) to anon, authenticated;
grant execute on function public.can_manage_product_media(text) to authenticated;
grant execute on function public.get_products(text, text, integer) to anon, authenticated;
grant execute on function public.get_product_detail(uuid) to anon, authenticated;
grant execute on function public.get_seller_products(text, integer) to anon, authenticated;
grant execute on function public.get_product_inquiries(uuid) to authenticated;

-- Reports: allow reporting products ------------------------------------------

alter table public.reports
  drop constraint if exists reports_target_type_check;
alter table public.reports
  add constraint reports_target_type_check
    check (target_type in (
      'post', 'comment', 'artwork', 'profile',
      'challenge', 'challenge_submission', 'critique',
      'product'
    ));

alter table public.moderation_actions
  drop constraint if exists moderation_actions_target_type_check;
alter table public.moderation_actions
  add constraint moderation_actions_target_type_check
    check (target_type in (
      'post', 'comment', 'artwork', 'profile',
      'challenge', 'challenge_submission', 'critique',
      'product'
    ));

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
    elsif v_report.target_type = 'challenge' then
      update public.challenges ch
      set status = 'closed'
      where ch.id = v_report.target_id;
    elsif v_report.target_type = 'challenge_submission' then
      delete from public.challenge_submissions s where s.id = v_report.target_id;
    elsif v_report.target_type = 'critique' then
      delete from public.artwork_critiques ac where ac.id = v_report.target_id;
    elsif v_report.target_type = 'product' then
      update public.products p
      set status = 'archived'
      where p.id = v_report.target_id;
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

revoke all on function public.review_report(uuid, text, text) from public;
grant execute on function public.review_report(uuid, text, text) to authenticated;

-- Row Level Security ----------------------------------------------------------

alter table public.products enable row level security;
alter table public.product_media enable row level security;
alter table public.product_inquiries enable row level security;

drop policy if exists "products_select_visible" on public.products;
create policy "products_select_visible"
  on public.products for select
  to anon, authenticated
  using (public.can_view_product(id));

drop policy if exists "products_insert_own" on public.products;
create policy "products_insert_own"
  on public.products for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "products_update_managers" on public.products;
create policy "products_update_managers"
  on public.products for update
  to authenticated
  using (public.can_manage_product(id))
  with check (public.can_manage_product(id));

drop policy if exists "products_delete_managers" on public.products;
create policy "products_delete_managers"
  on public.products for delete
  to authenticated
  using (public.can_manage_product(id));

drop policy if exists "product_media_select_visible" on public.product_media;
create policy "product_media_select_visible"
  on public.product_media for select
  to anon, authenticated
  using (public.can_view_product(product_id));

drop policy if exists "product_media_insert_managers" on public.product_media;
create policy "product_media_insert_managers"
  on public.product_media for insert
  to authenticated
  with check (public.can_manage_product(product_id));

drop policy if exists "product_media_update_managers" on public.product_media;
create policy "product_media_update_managers"
  on public.product_media for update
  to authenticated
  using (public.can_manage_product(product_id))
  with check (public.can_manage_product(product_id));

drop policy if exists "product_media_delete_managers" on public.product_media;
create policy "product_media_delete_managers"
  on public.product_media for delete
  to authenticated
  using (public.can_manage_product(product_id));

drop policy if exists "product_inquiries_select_participants" on public.product_inquiries;
create policy "product_inquiries_select_participants"
  on public.product_inquiries for select
  to authenticated
  using (
    buyer_id = auth.uid()
    or public.can_manage_product(product_id)
  );

drop policy if exists "product_inquiries_insert_buyers" on public.product_inquiries;
create policy "product_inquiries_insert_buyers"
  on public.product_inquiries for insert
  to authenticated
  with check (
    buyer_id = auth.uid()
    and exists (
      select 1
      from public.products p
      where p.id = product_id
        and p.status in ('published', 'sold_out')
        and p.created_by <> auth.uid()
    )
  );

drop policy if exists "product_inquiries_delete_managers" on public.product_inquiries;
create policy "product_inquiries_delete_managers"
  on public.product_inquiries for delete
  to authenticated
  using (
    buyer_id = auth.uid()
    or public.can_manage_product(product_id)
  );

-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0013 Marketplace product images storage bucket (Phase 6)
-- Private bucket; product images are served via short-lived signed URLs.
-- Path layout: products/{user_id}/{product_id}/{random}.webp
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'products',
  'products',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "products_storage_read_visible" on storage.objects;
create policy "products_storage_read_visible"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'products'
    and public.can_access_product_media((storage.foldername(name))[2])
  );

drop policy if exists "products_storage_insert_manager" on storage.objects;
create policy "products_storage_insert_manager"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'products'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_manage_product_media((storage.foldername(name))[2])
  );

drop policy if exists "products_storage_update_manager" on storage.objects;
create policy "products_storage_update_manager"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'products'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_manage_product_media((storage.foldername(name))[2])
  )
  with check (
    bucket_id = 'products'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_manage_product_media((storage.foldername(name))[2])
  );

drop policy if exists "products_storage_delete_manager" on storage.objects;
create policy "products_storage_delete_manager"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'products'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_manage_product_media((storage.foldername(name))[2])
  );

-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0014 Collaboration schema (Phase 6)
-- Projects, required skills, join applications and project members.
-- Applications are reviewed by the project owner (or moderators) through a
-- SECURITY DEFINER RPC so capacity and duplicate rules stay consistent.
-- ---------------------------------------------------------------------------

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null
    constraint projects_created_by_fkey references public.profiles(id) on delete cascade,
  title text not null
    constraint projects_title_length check (char_length(trim(title)) between 2 and 160),
  description text not null default ''
    constraint projects_description_length check (char_length(description) <= 5000),
  status text not null default 'draft'
    constraint projects_status_check
      check (status in ('draft', 'open', 'in_progress', 'completed', 'cancelled')),
  max_members integer not null default 10
    constraint projects_max_members_check check (max_members between 1 and 50),
  deadline date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_status_created_idx
  on public.projects(status, created_at desc);
create index if not exists projects_created_by_idx
  on public.projects(created_by, created_at desc);

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

create table if not exists public.project_skills (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null
    constraint project_skills_project_id_fkey references public.projects(id) on delete cascade,
  name text not null
    constraint project_skills_name_length check (char_length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);

create unique index if not exists project_skills_unique_name
  on public.project_skills(project_id, lower(trim(name)));
create index if not exists project_skills_project_idx
  on public.project_skills(project_id, created_at asc);

create table if not exists public.project_applications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null
    constraint project_applications_project_id_fkey references public.projects(id) on delete cascade,
  applicant_id uuid not null
    constraint project_applications_applicant_id_fkey references public.profiles(id) on delete cascade,
  message text not null
    constraint project_applications_message_length check (char_length(trim(message)) between 1 and 1000),
  status text not null default 'pending'
    constraint project_applications_status_check
      check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  reviewed_by uuid
    constraint project_applications_reviewed_by_fkey references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint project_applications_project_applicant_unique
    unique (project_id, applicant_id)
);

create index if not exists project_applications_project_idx
  on public.project_applications(project_id, created_at desc);
create index if not exists project_applications_applicant_idx
  on public.project_applications(applicant_id, created_at desc);

create table if not exists public.project_members (
  project_id uuid not null
    constraint project_members_project_id_fkey references public.projects(id) on delete cascade,
  user_id uuid not null
    constraint project_members_user_id_fkey references public.profiles(id) on delete cascade,
  role text not null default 'member'
    constraint project_members_role_check check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists project_members_user_idx on public.project_members(user_id);

-- Helpers ---------------------------------------------------------------------

create or replace function public.can_manage_project(
  p_project_id uuid,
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
    from public.projects p
    where p.id = p_project_id
      and (p.created_by = p_user_id or public.is_moderator(p_user_id))
  );
$$;

create or replace function public.can_view_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and (p.status <> 'draft' or public.can_manage_project(p.id))
  );
$$;

create or replace function public.is_project_member(
  p_project_id uuid,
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
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.user_id = p_user_id
  );
$$;

create or replace function public.award_project_owner_achievement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status in ('open', 'in_progress') then
    perform public.award_achievement(new.created_by, 'active_member', null);
  end if;
  return new;
end;
$$;

drop trigger if exists projects_award_owner_achievement on public.projects;
create trigger projects_award_owner_achievement
  after insert or update of status on public.projects
  for each row execute function public.award_project_owner_achievement();

create or replace function public.add_project_owner_member()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.created_by, 'owner')
  on conflict (project_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists projects_add_owner_member on public.projects;
create trigger projects_add_owner_member
  after insert on public.projects
  for each row execute function public.add_project_owner_member();

-- Read RPCs -------------------------------------------------------------------

create or replace function public.get_projects(
  p_status text default null,
  p_limit integer default 24
)
returns table (
  id uuid,
  created_by uuid,
  owner_username text,
  owner_display_name text,
  owner_avatar_url text,
  title text,
  description text,
  status text,
  max_members integer,
  deadline date,
  created_at timestamptz,
  updated_at timestamptz,
  member_count integer,
  skill_count integer,
  is_manager boolean,
  is_member boolean,
  application_status text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    pj.id,
    pj.created_by,
    prf.username,
    prf.display_name,
    prf.avatar_url,
    pj.title,
    pj.description,
    pj.status,
    pj.max_members,
    pj.deadline,
    pj.created_at,
    pj.updated_at,
    (
      select count(*)::integer
      from public.project_members pm
      where pm.project_id = pj.id
    ),
    (
      select count(*)::integer
      from public.project_skills ps
      where ps.project_id = pj.id
    ),
    public.can_manage_project(pj.id),
    public.is_project_member(pj.id),
    (
      select pa.status
      from public.project_applications pa
      where pa.project_id = pj.id
        and pa.applicant_id = auth.uid()
      order by pa.created_at desc
      limit 1
    )
  from public.projects pj
  join public.profiles prf on prf.id = pj.created_by
  where public.can_view_project(pj.id)
    and (p_status is null or p_status = '' or pj.status = p_status)
  order by
    case pj.status
      when 'open' then 0
      when 'in_progress' then 1
      when 'completed' then 2
      when 'draft' then 3
      else 4
    end,
    pj.created_at desc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

create or replace function public.get_project_detail(p_project_id uuid)
returns table (
  id uuid,
  created_by uuid,
  owner_username text,
  owner_display_name text,
  owner_avatar_url text,
  title text,
  description text,
  status text,
  max_members integer,
  deadline date,
  created_at timestamptz,
  updated_at timestamptz,
  member_count integer,
  skill_count integer,
  is_manager boolean,
  is_member boolean,
  application_status text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    pj.id,
    pj.created_by,
    prf.username,
    prf.display_name,
    prf.avatar_url,
    pj.title,
    pj.description,
    pj.status,
    pj.max_members,
    pj.deadline,
    pj.created_at,
    pj.updated_at,
    (
      select count(*)::integer
      from public.project_members pm
      where pm.project_id = pj.id
    ),
    (
      select count(*)::integer
      from public.project_skills ps
      where ps.project_id = pj.id
    ),
    public.can_manage_project(pj.id),
    public.is_project_member(pj.id),
    (
      select pa.status
      from public.project_applications pa
      where pa.project_id = pj.id
        and pa.applicant_id = auth.uid()
      order by pa.created_at desc
      limit 1
    )
  from public.projects pj
  join public.profiles prf on prf.id = pj.created_by
  where pj.id = p_project_id
    and public.can_view_project(pj.id);
$$;

create or replace function public.get_project_skills(p_project_id uuid)
returns table (
  id uuid,
  name text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select ps.id, ps.name, ps.created_at
  from public.project_skills ps
  where ps.project_id = p_project_id
    and public.can_view_project(p_project_id)
  order by ps.created_at asc;
$$;

create or replace function public.get_project_members(p_project_id uuid)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  role text,
  joined_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    pm.user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    pm.role,
    pm.joined_at
  from public.project_members pm
  join public.profiles pr on pr.id = pm.user_id
  where pm.project_id = p_project_id
    and public.can_view_project(p_project_id)
    and (
      public.is_profile_public(pm.user_id)
      or pm.user_id = auth.uid()
      or public.can_manage_project(p_project_id)
    )
  order by
    case pm.role when 'owner' then 0 else 1 end,
    pm.joined_at asc;
$$;

create or replace function public.get_project_applications(p_project_id uuid)
returns table (
  id uuid,
  project_id uuid,
  applicant_id uuid,
  applicant_username text,
  applicant_display_name text,
  applicant_avatar_url text,
  message text,
  status text,
  reviewed_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    pa.id,
    pa.project_id,
    pa.applicant_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    pa.message,
    pa.status,
    pa.reviewed_at,
    pa.created_at
  from public.project_applications pa
  join public.profiles pr on pr.id = pa.applicant_id
  where pa.project_id = p_project_id
    and (
      public.can_manage_project(p_project_id)
      or pa.applicant_id = auth.uid()
    )
  order by pa.created_at desc;
$$;

-- Write RPCs ------------------------------------------------------------------

create or replace function public.apply_to_project(
  p_project_id uuid,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_project public.projects%rowtype;
  v_message text := trim(coalesce(p_message, ''));
  v_id uuid;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_project
  from public.projects pj
  where pj.id = p_project_id;

  if not found then
    raise exception 'project_not_found';
  end if;

  if not public.can_view_project(p_project_id) then
    raise exception 'project_not_found';
  end if;

  if v_project.status <> 'open' then
    raise exception 'project_not_open';
  end if;

  if v_project.created_by = v_actor or public.is_project_member(p_project_id, v_actor) then
    raise exception 'project_already_member';
  end if;

  if char_length(v_message) not between 1 and 1000 then
    raise exception 'project_message_invalid';
  end if;

  if exists (
    select 1 from public.project_applications pa
    where pa.project_id = p_project_id
      and pa.applicant_id = v_actor
  ) then
    raise exception 'project_application_exists';
  end if;

  insert into public.project_applications (project_id, applicant_id, message)
  values (p_project_id, v_actor, v_message)
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.review_project_application(
  p_application_id uuid,
  p_decision text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_app public.project_applications%rowtype;
  v_project public.projects%rowtype;
  v_count integer;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  if p_decision not in ('accept', 'reject') then
    raise exception 'invalid_decision';
  end if;

  select * into v_app
  from public.project_applications pa
  where pa.id = p_application_id
  for update;

  if not found then
    raise exception 'project_application_not_found';
  end if;

  if not public.can_manage_project(v_app.project_id, v_actor) then
    raise exception 'not_authorized';
  end if;

  if v_app.status <> 'pending' then
    raise exception 'project_application_reviewed';
  end if;

  select * into v_project
  from public.projects pj
  where pj.id = v_app.project_id
  for update;

  if p_decision = 'accept' then
    select count(*)::integer into v_count
    from public.project_members pm
    where pm.project_id = v_app.project_id;

    if v_count >= v_project.max_members then
      raise exception 'project_full';
    end if;

    update public.project_applications pa
    set status = 'accepted',
        reviewed_by = v_actor,
        reviewed_at = now()
    where pa.id = p_application_id;

    insert into public.project_members (project_id, user_id, role)
    values (v_app.project_id, v_app.applicant_id, 'member')
    on conflict (project_id, user_id) do nothing;

    perform public.award_achievement(v_app.applicant_id, 'active_member', null);

    select count(*)::integer into v_count
    from public.project_members pm
    where pm.project_id = v_app.project_id;

    if v_count >= v_project.max_members and v_project.status = 'open' then
      update public.projects pj
      set status = 'in_progress'
      where pj.id = v_app.project_id;
    end if;
  else
    update public.project_applications pa
    set status = 'rejected',
        reviewed_by = v_actor,
        reviewed_at = now()
    where pa.id = p_application_id;
  end if;
end;
$$;

-- Function grants -------------------------------------------------------------

revoke all on function public.can_manage_project(uuid, uuid) from public;
revoke all on function public.can_view_project(uuid) from public;
revoke all on function public.is_project_member(uuid, uuid) from public;
revoke all on function public.award_project_owner_achievement() from public;
revoke all on function public.add_project_owner_member() from public;
revoke all on function public.get_projects(text, integer) from public;
revoke all on function public.get_project_detail(uuid) from public;
revoke all on function public.get_project_skills(uuid) from public;
revoke all on function public.get_project_members(uuid) from public;
revoke all on function public.get_project_applications(uuid) from public;
revoke all on function public.apply_to_project(uuid, text) from public;
revoke all on function public.review_project_application(uuid, text) from public;

grant execute on function public.can_manage_project(uuid, uuid) to authenticated;
grant execute on function public.can_view_project(uuid) to anon, authenticated;
grant execute on function public.is_project_member(uuid, uuid) to authenticated;
grant execute on function public.get_projects(text, integer) to anon, authenticated;
grant execute on function public.get_project_detail(uuid) to anon, authenticated;
grant execute on function public.get_project_skills(uuid) to anon, authenticated;
grant execute on function public.get_project_members(uuid) to anon, authenticated;
grant execute on function public.get_project_applications(uuid) to authenticated;
grant execute on function public.apply_to_project(uuid, text) to authenticated;
grant execute on function public.review_project_application(uuid, text) to authenticated;

-- Row Level Security ----------------------------------------------------------

alter table public.projects enable row level security;
alter table public.project_skills enable row level security;
alter table public.project_applications enable row level security;
alter table public.project_members enable row level security;

drop policy if exists "projects_select_visible" on public.projects;
create policy "projects_select_visible"
  on public.projects for select
  to anon, authenticated
  using (public.can_view_project(id));

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own"
  on public.projects for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "projects_update_managers" on public.projects;
create policy "projects_update_managers"
  on public.projects for update
  to authenticated
  using (public.can_manage_project(id))
  with check (public.can_manage_project(id));

drop policy if exists "projects_delete_managers" on public.projects;
create policy "projects_delete_managers"
  on public.projects for delete
  to authenticated
  using (public.can_manage_project(id));

drop policy if exists "project_skills_select_visible" on public.project_skills;
create policy "project_skills_select_visible"
  on public.project_skills for select
  to anon, authenticated
  using (public.can_view_project(project_id));

drop policy if exists "project_skills_insert_managers" on public.project_skills;
create policy "project_skills_insert_managers"
  on public.project_skills for insert
  to authenticated
  with check (public.can_manage_project(project_id));

drop policy if exists "project_skills_update_managers" on public.project_skills;
create policy "project_skills_update_managers"
  on public.project_skills for update
  to authenticated
  using (public.can_manage_project(project_id))
  with check (public.can_manage_project(project_id));

drop policy if exists "project_skills_delete_managers" on public.project_skills;
create policy "project_skills_delete_managers"
  on public.project_skills for delete
  to authenticated
  using (public.can_manage_project(project_id));

drop policy if exists "project_applications_select_participants" on public.project_applications;
create policy "project_applications_select_participants"
  on public.project_applications for select
  to authenticated
  using (
    applicant_id = auth.uid()
    or public.can_manage_project(project_id)
  );

drop policy if exists "project_applications_insert_own" on public.project_applications;
create policy "project_applications_insert_own"
  on public.project_applications for insert
  to authenticated
  with check (
    applicant_id = auth.uid()
    and exists (
      select 1
      from public.projects pj
      where pj.id = project_id
        and pj.status = 'open'
        and pj.created_by <> auth.uid()
    )
  );

drop policy if exists "project_applications_update_managers" on public.project_applications;
create policy "project_applications_update_managers"
  on public.project_applications for update
  to authenticated
  using (public.can_manage_project(project_id))
  with check (public.can_manage_project(project_id));

drop policy if exists "project_applications_delete_managers" on public.project_applications;
create policy "project_applications_delete_managers"
  on public.project_applications for delete
  to authenticated
  using (
    public.can_manage_project(project_id)
    or (applicant_id = auth.uid() and status = 'pending')
  );

drop policy if exists "project_members_select_visible" on public.project_members;
create policy "project_members_select_visible"
  on public.project_members for select
  to anon, authenticated
  using (public.can_view_project(project_id));

drop policy if exists "project_members_insert_managers" on public.project_members;
create policy "project_members_insert_managers"
  on public.project_members for insert
  to authenticated
  with check (public.can_manage_project(project_id));

drop policy if exists "project_members_delete_managers" on public.project_members;
create policy "project_members_delete_managers"
  on public.project_members for delete
  to authenticated
  using (public.can_manage_project(project_id) and role <> 'owner');

-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0015 Events & Art Games schema (Phase 6)
-- Community events with registrations, plus game scores and leaderboards.
-- Digital exhibitions remain in migration 0009.
-- ---------------------------------------------------------------------------

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null
    constraint events_created_by_fkey references public.profiles(id) on delete cascade,
  university_id uuid
    constraint events_university_id_fkey references public.universities(id) on delete set null,
  title text not null
    constraint events_title_length check (char_length(trim(title)) between 2 and 160),
  description text not null
    constraint events_description_length check (char_length(trim(description)) between 1 and 8000),
  location text not null
    constraint events_location_length check (char_length(trim(location)) between 2 and 200),
  starts_at timestamptz not null,
  ends_at timestamptz,
  capacity integer
    constraint events_capacity_check check (capacity is null or capacity between 1 and 5000),
  status text not null default 'draft'
    constraint events_status_check
      check (status in ('draft', 'published', 'cancelled', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_dates_check check (ends_at is null or ends_at > starts_at)
);

create index if not exists events_status_starts_idx
  on public.events(status, starts_at asc);
create index if not exists events_created_by_idx
  on public.events(created_by, created_at desc);

drop trigger if exists events_set_updated_at on public.events;
create trigger events_set_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

create table if not exists public.event_media (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null
    constraint event_media_event_id_fkey references public.events(id) on delete cascade,
  storage_path text not null
    constraint event_media_storage_path_length check (char_length(storage_path) <= 500),
  position integer not null default 0
    constraint event_media_position_check check (position between 0 and 20),
  created_at timestamptz not null default now()
);

create index if not exists event_media_event_idx
  on public.event_media(event_id, position asc, created_at asc);

create table if not exists public.event_registrations (
  event_id uuid not null
    constraint event_registrations_event_id_fkey references public.events(id) on delete cascade,
  user_id uuid not null
    constraint event_registrations_user_id_fkey references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index if not exists event_registrations_user_idx
  on public.event_registrations(user_id, created_at desc);

-- Achievements triggers for events --------------------------------------------

create or replace function public.award_event_organizer_achievement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'published' then
    perform public.award_achievement(new.created_by, 'event_organizer', null);
  end if;
  return new;
end;
$$;

drop trigger if exists events_award_organizer_achievement on public.events;
create trigger events_award_organizer_achievement
  after insert or update of status on public.events
  for each row execute function public.award_event_organizer_achievement();

create or replace function public.award_active_member_on_registration()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.award_achievement(new.user_id, 'active_member', null);
  return new;
end;
$$;

drop trigger if exists event_registrations_award_active_member on public.event_registrations;
create trigger event_registrations_award_active_member
  after insert on public.event_registrations
  for each row execute function public.award_active_member_on_registration();

-- Event helpers ---------------------------------------------------------------

create or replace function public.can_manage_event(
  p_event_id uuid,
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
    from public.events e
    where e.id = p_event_id
      and (e.created_by = p_user_id or public.is_moderator(p_user_id))
  );
$$;

create or replace function public.can_view_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.events e
    where e.id = p_event_id
      and (e.status <> 'draft' or public.can_manage_event(e.id))
  );
$$;

create or replace function public.can_access_event_media(p_event_folder text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.events e
    where e.id::text = p_event_folder
      and public.can_view_event(e.id)
  );
$$;

create or replace function public.can_manage_event_media(p_event_folder text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.events e
    where e.id::text = p_event_folder
      and public.can_manage_event(e.id)
  );
$$;

-- Event read RPCs -------------------------------------------------------------

create or replace function public.get_events(
  p_status text default null,
  p_limit integer default 24
)
returns table (
  id uuid,
  created_by uuid,
  creator_username text,
  creator_display_name text,
  creator_avatar_url text,
  university_id uuid,
  university_name_ar text,
  university_name_en text,
  title text,
  description text,
  location text,
  starts_at timestamptz,
  ends_at timestamptz,
  capacity integer,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  registration_count integer,
  cover_path text,
  is_manager boolean,
  is_registered boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    e.id,
    e.created_by,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    e.university_id,
    u.name_ar,
    u.name_en,
    e.title,
    e.description,
    e.location,
    e.starts_at,
    e.ends_at,
    e.capacity,
    e.status,
    e.created_at,
    e.updated_at,
    (
      select count(*)::integer
      from public.event_registrations er
      where er.event_id = e.id
    ),
    (
      select em.storage_path
      from public.event_media em
      where em.event_id = e.id
      order by em.position asc, em.created_at asc
      limit 1
    ),
    public.can_manage_event(e.id),
    exists (
      select 1 from public.event_registrations er
      where er.event_id = e.id and er.user_id = auth.uid()
    )
  from public.events e
  join public.profiles pr on pr.id = e.created_by
  left join public.universities u on u.id = e.university_id
  where public.can_view_event(e.id)
    and (p_status is null or p_status = '' or e.status = p_status)
  order by
    case when e.starts_at >= now() then 0 else 1 end,
    case when e.starts_at >= now() then e.starts_at end asc,
    e.starts_at desc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

create or replace function public.get_event_detail(p_event_id uuid)
returns table (
  id uuid,
  created_by uuid,
  creator_username text,
  creator_display_name text,
  creator_avatar_url text,
  university_id uuid,
  university_name_ar text,
  university_name_en text,
  title text,
  description text,
  location text,
  starts_at timestamptz,
  ends_at timestamptz,
  capacity integer,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  registration_count integer,
  cover_path text,
  is_manager boolean,
  is_registered boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    e.id,
    e.created_by,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    e.university_id,
    u.name_ar,
    u.name_en,
    e.title,
    e.description,
    e.location,
    e.starts_at,
    e.ends_at,
    e.capacity,
    e.status,
    e.created_at,
    e.updated_at,
    (
      select count(*)::integer
      from public.event_registrations er
      where er.event_id = e.id
    ),
    (
      select em.storage_path
      from public.event_media em
      where em.event_id = e.id
      order by em.position asc, em.created_at asc
      limit 1
    ),
    public.can_manage_event(e.id),
    exists (
      select 1 from public.event_registrations er
      where er.event_id = e.id and er.user_id = auth.uid()
    )
  from public.events e
  join public.profiles pr on pr.id = e.created_by
  left join public.universities u on u.id = e.university_id
  where e.id = p_event_id
    and public.can_view_event(e.id);
$$;

create or replace function public.get_event_registrations(p_event_id uuid)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    er.user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    er.created_at
  from public.event_registrations er
  join public.profiles pr on pr.id = er.user_id
  where er.event_id = p_event_id
    and public.can_view_event(p_event_id)
    and (
      public.is_profile_public(er.user_id)
      or er.user_id = auth.uid()
      or public.can_manage_event(p_event_id)
    )
  order by er.created_at asc
  limit 500;
$$;

create or replace function public.register_for_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_event public.events%rowtype;
  v_count integer;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_event
  from public.events e
  where e.id = p_event_id
  for update;

  if not found then
    raise exception 'event_not_found';
  end if;

  if v_event.status <> 'published' then
    raise exception 'event_not_open';
  end if;

  if v_event.starts_at <= now() then
    raise exception 'event_registration_closed';
  end if;

  if exists (
    select 1 from public.event_registrations er
    where er.event_id = p_event_id and er.user_id = v_actor
  ) then
    return;
  end if;

  if v_event.capacity is not null then
    select count(*)::integer into v_count
    from public.event_registrations er
    where er.event_id = p_event_id;
    if v_count >= v_event.capacity then
      raise exception 'event_full';
    end if;
  end if;

  insert into public.event_registrations (event_id, user_id)
  values (p_event_id, v_actor);
end;
$$;

create or replace function public.cancel_event_registration(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  if not public.can_view_event(p_event_id) then
    raise exception 'event_not_found';
  end if;

  delete from public.event_registrations er
  where er.event_id = p_event_id and er.user_id = v_actor;
end;
$$;

-- Art games -------------------------------------------------------------------

create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null
    constraint game_scores_user_id_fkey references public.profiles(id) on delete cascade,
  game_key text not null
    constraint game_scores_game_key_check
      check (game_key in ('color_master', 'composition_challenge', 'shape_puzzle', 'art_quiz')),
  score integer not null
    constraint game_scores_score_check check (score between 0 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists game_scores_leaderboard_idx
  on public.game_scores(game_key, score desc, created_at asc);
create index if not exists game_scores_user_idx
  on public.game_scores(user_id, created_at desc);

create or replace function public.record_game_score(
  p_game_key text,
  p_score integer
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  if p_game_key not in ('color_master', 'composition_challenge', 'shape_puzzle', 'art_quiz') then
    raise exception 'game_invalid';
  end if;

  if p_score is null or p_score < 0 or p_score > 1000 then
    raise exception 'game_score_invalid';
  end if;

  insert into public.game_scores (user_id, game_key, score)
  values (v_actor, p_game_key, p_score)
  returning id into v_id;

  perform public.award_achievement(v_actor, 'game_player', null);
  if p_score >= 800 then
    perform public.award_achievement(v_actor, 'game_master', null);
  end if;

  return v_id;
end;
$$;

create or replace function public.get_game_leaderboard(
  p_game_key text,
  p_limit integer default 10
)
returns table (
  game_key text,
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  best_score integer,
  achieved_at timestamptz,
  rank integer
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with best as (
    select
      gs.user_id,
      max(gs.score)::integer as best_score,
      (array_agg(gs.created_at order by gs.score desc, gs.created_at asc))[1] as achieved_at
    from public.game_scores gs
    where gs.game_key = p_game_key
    group by gs.user_id
  ),
  ranked as (
    select
      b.user_id,
      b.best_score,
      b.achieved_at,
      row_number() over (
        order by b.best_score desc, b.achieved_at asc, b.user_id asc
      )::integer as rank
    from best b
    join public.profiles pr on pr.id = b.user_id
    where public.is_profile_public(b.user_id)
      or b.user_id = auth.uid()
      or public.is_moderator(auth.uid())
  )
  select
    p_game_key,
    r.user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    r.best_score,
    r.achieved_at,
    r.rank
  from ranked r
  join public.profiles pr on pr.id = r.user_id
  where r.rank <= greatest(1, least(coalesce(p_limit, 10), 50))
  order by r.rank asc;
$$;

-- Function grants -------------------------------------------------------------

revoke all on function public.award_event_organizer_achievement() from public;
revoke all on function public.award_active_member_on_registration() from public;
revoke all on function public.can_manage_event(uuid, uuid) from public;
revoke all on function public.can_view_event(uuid) from public;
revoke all on function public.can_access_event_media(text) from public;
revoke all on function public.can_manage_event_media(text) from public;
revoke all on function public.get_events(text, integer) from public;
revoke all on function public.get_event_detail(uuid) from public;
revoke all on function public.get_event_registrations(uuid) from public;
revoke all on function public.register_for_event(uuid) from public;
revoke all on function public.cancel_event_registration(uuid) from public;
revoke all on function public.record_game_score(text, integer) from public;
revoke all on function public.get_game_leaderboard(text, integer) from public;

grant execute on function public.can_manage_event(uuid, uuid) to authenticated;
grant execute on function public.can_view_event(uuid) to anon, authenticated;
grant execute on function public.can_access_event_media(text) to anon, authenticated;
grant execute on function public.can_manage_event_media(text) to authenticated;
grant execute on function public.get_events(text, integer) to anon, authenticated;
grant execute on function public.get_event_detail(uuid) to anon, authenticated;
grant execute on function public.get_event_registrations(uuid) to anon, authenticated;
grant execute on function public.register_for_event(uuid) to authenticated;
grant execute on function public.cancel_event_registration(uuid) to authenticated;
grant execute on function public.record_game_score(text, integer) to authenticated;
grant execute on function public.get_game_leaderboard(text, integer) to anon, authenticated;

-- Row Level Security ----------------------------------------------------------

alter table public.events enable row level security;
alter table public.event_media enable row level security;
alter table public.event_registrations enable row level security;
alter table public.game_scores enable row level security;

drop policy if exists "events_select_visible" on public.events;
create policy "events_select_visible"
  on public.events for select
  to anon, authenticated
  using (public.can_view_event(id));

drop policy if exists "events_insert_own" on public.events;
create policy "events_insert_own"
  on public.events for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "events_update_managers" on public.events;
create policy "events_update_managers"
  on public.events for update
  to authenticated
  using (public.can_manage_event(id))
  with check (public.can_manage_event(id));

drop policy if exists "events_delete_managers" on public.events;
create policy "events_delete_managers"
  on public.events for delete
  to authenticated
  using (public.can_manage_event(id));

drop policy if exists "event_media_select_visible" on public.event_media;
create policy "event_media_select_visible"
  on public.event_media for select
  to anon, authenticated
  using (public.can_view_event(event_id));

drop policy if exists "event_media_insert_managers" on public.event_media;
create policy "event_media_insert_managers"
  on public.event_media for insert
  to authenticated
  with check (public.can_manage_event(event_id));

drop policy if exists "event_media_update_managers" on public.event_media;
create policy "event_media_update_managers"
  on public.event_media for update
  to authenticated
  using (public.can_manage_event(event_id))
  with check (public.can_manage_event(event_id));

drop policy if exists "event_media_delete_managers" on public.event_media;
create policy "event_media_delete_managers"
  on public.event_media for delete
  to authenticated
  using (public.can_manage_event(event_id));

drop policy if exists "event_registrations_select_visible" on public.event_registrations;
create policy "event_registrations_select_visible"
  on public.event_registrations for select
  to anon, authenticated
  using (public.can_view_event(event_id));

drop policy if exists "event_registrations_insert_own" on public.event_registrations;
create policy "event_registrations_insert_own"
  on public.event_registrations for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published'
    )
  );

drop policy if exists "event_registrations_delete_own" on public.event_registrations;
create policy "event_registrations_delete_own"
  on public.event_registrations for delete
  to authenticated
  using (user_id = auth.uid() or public.can_manage_event(event_id));

drop policy if exists "game_scores_select_own" on public.game_scores;
create policy "game_scores_select_own"
  on public.game_scores for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "game_scores_insert_own" on public.game_scores;
create policy "game_scores_insert_own"
  on public.game_scores for insert
  to authenticated
  with check (user_id = auth.uid() and score between 0 and 1000);

-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0016 Events media storage bucket (Phase 6)
-- Private bucket; event images are served via short-lived signed URLs.
-- Path layout: events/{user_id}/{event_id}/{random}.webp
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'events',
  'events',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "events_storage_read_visible" on storage.objects;
create policy "events_storage_read_visible"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'events'
    and public.can_access_event_media((storage.foldername(name))[2])
  );

drop policy if exists "events_storage_insert_manager" on storage.objects;
create policy "events_storage_insert_manager"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'events'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_manage_event_media((storage.foldername(name))[2])
  );

drop policy if exists "events_storage_update_manager" on storage.objects;
create policy "events_storage_update_manager"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'events'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_manage_event_media((storage.foldername(name))[2])
  )
  with check (
    bucket_id = 'events'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_manage_event_media((storage.foldername(name))[2])
  );

drop policy if exists "events_storage_delete_manager" on storage.objects;
create policy "events_storage_delete_manager"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'events'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.can_manage_event_media((storage.foldername(name))[2])
  );

-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0017 Post external video link
-- Adds an optional external video URL (YouTube/Vimeo) to community posts.
-- Videos are embedded from the provider; no video files are stored in Supabase.
-- ---------------------------------------------------------------------------

alter table public.posts
  add column if not exists video_url text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'posts_video_url_check'
      and conrelid = 'public.posts'::regclass
  ) then
    alter table public.posts
      add constraint posts_video_url_check
      check (
        video_url is null
        or (
          char_length(video_url) <= 500
          and video_url ~ '^https://(www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}|vimeo\.com/[0-9]{1,15}(/[A-Za-z0-9]{1,64})?)$'
        )
      );
  end if;
end $$;

-- The RPC return type changes (new video_url column), so recreate the functions
-- before re-applying their grants.
drop function if exists public.get_feed_posts(integer, integer, text, text, boolean, boolean);

create function public.get_feed_posts(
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
  video_url text,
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
    f.video_url,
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

drop function if exists public.get_post_detail(uuid);

create function public.get_post_detail(p_post_id uuid)
returns table (
  id uuid,
  user_id uuid,
  body text,
  video_url text,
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
    p.video_url,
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

revoke all on function public.get_feed_posts(integer, integer, text, text, boolean, boolean) from public;
revoke all on function public.get_post_detail(uuid) from public;
grant execute on function public.get_feed_posts(integer, integer, text, text, boolean, boolean) to anon, authenticated;
grant execute on function public.get_post_detail(uuid) to anon, authenticated;
