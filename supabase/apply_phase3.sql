-- MIDĀD — Phase 3 incremental schema for projects that already applied Phase 2.
-- Generated from supabase/migrations/0006_community_schema.sql + 0007_community_storage.sql.
-- Run this once in the Supabase SQL Editor if you already applied apply_phase2.sql.
-- Fresh projects can simply run the updated apply_all.sql instead.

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
