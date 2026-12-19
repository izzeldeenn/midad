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
