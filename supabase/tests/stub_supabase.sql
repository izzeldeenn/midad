-- ---------------------------------------------------------------------------
-- Minimal Supabase-compatible stub for running RLS tests on a local
-- PostgreSQL 16 instance. Do NOT run this against a real Supabase project.
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end $$;

grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant usage on types to anon, authenticated, service_role;

-- Minimal auth schema -------------------------------------------------------

create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

-- Minimal storage schema ----------------------------------------------------

create schema if not exists storage;
grant usage on schema storage to anon, authenticated, service_role;

create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[],
  created_at timestamptz not null default now()
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null references storage.buckets(id) on delete cascade,
  name text not null,
  owner uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table storage.objects enable row level security;

create or replace function storage.foldername(name text)
returns text[]
language sql
immutable
as $$
  select (string_to_array(name, '/'))[1:greatest(array_length(string_to_array(name, '/'), 1) - 1, 0)];
$$;

grant all on storage.buckets to anon, authenticated, service_role;
grant all on storage.objects to anon, authenticated, service_role;
grant execute on function storage.foldername(text) to anon, authenticated, service_role;

-- Test helpers --------------------------------------------------------------
-- Helpers run as SECURITY INVOKER so table privileges and RLS are evaluated
-- as the role that calls them.

create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.assert_true(condition boolean, label text)
returns void
language plpgsql
as $$
begin
  if condition is not true then
    raise exception 'ASSERT FAILED: %', label;
  end if;
end;
$$;

create or replace function tests.assert_affected(stmt text, expected integer, label text)
returns void
language plpgsql
as $$
declare
  affected integer;
begin
  execute stmt;
  get diagnostics affected = row_count;
  if affected <> expected then
    raise exception 'ASSERT FAILED (%): expected % row(s), got %', label, expected, affected;
  end if;
end;
$$;

create or replace function tests.expect_denied(stmt text, label text)
returns void
language plpgsql
as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlstate = '42501' then
      return;
    end if;
    raise exception 'ASSERT FAILED (%): expected RLS/permission denial, got % (%)', label, sqlerrm, sqlstate;
  end;
  raise exception 'ASSERT FAILED (%): expected RLS/permission denial, but statement succeeded', label;
end;
$$;

create or replace function tests.expect_error(stmt text, fragment text, label text)
returns void
language plpgsql
as $$
begin
  begin
    execute stmt;
  exception when others then
    if position(fragment in sqlerrm) > 0 then
      return;
    end if;
    raise exception 'ASSERT FAILED (%): expected error containing %, got %', label, fragment, sqlerrm;
  end;
  raise exception 'ASSERT FAILED (%): expected error containing %, but statement succeeded', label, fragment;
end;
$$;

grant execute on all functions in schema tests to anon, authenticated;
