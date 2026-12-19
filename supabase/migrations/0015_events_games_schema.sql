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
