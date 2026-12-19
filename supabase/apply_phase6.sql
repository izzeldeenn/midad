-- MIDĀD — Phase 6 incremental schema for projects that already applied Phase 5.
-- Generated from supabase/migrations/0010_learning_schema.sql through
-- 0016_events_storage.sql (Learning Hub, Marketplace, Collaboration, Events &
-- Art Games). Run this once in the Supabase SQL Editor if you already applied
-- apply_phase5.sql. Fresh projects can simply run the updated apply_all.sql.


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
