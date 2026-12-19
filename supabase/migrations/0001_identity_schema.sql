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
