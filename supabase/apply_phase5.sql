-- MIDĀD — Phase 5 incremental schema for projects that already applied Phase 3.
-- Generated from supabase/migrations/0008_challenges_critique_schema.sql and
-- 0009_exhibitions_ambassadors_schema.sql.
-- Run this once in the Supabase SQL Editor if you already applied apply_phase3.sql.
-- Fresh projects can simply run the updated apply_all.sql instead.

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
