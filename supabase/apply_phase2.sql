-- MIDĀD — Phase 2 incremental schema for existing Phase 1 projects.
-- Generated from supabase/migrations/0004_artworks_schema.sql + 0005_artwork_storage.sql.
-- Run this once in the Supabase SQL Editor if you already applied apply_all.sql
-- (Phase 1). Fresh projects can simply run the updated apply_all.sql instead.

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
