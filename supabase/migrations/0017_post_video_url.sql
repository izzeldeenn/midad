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
