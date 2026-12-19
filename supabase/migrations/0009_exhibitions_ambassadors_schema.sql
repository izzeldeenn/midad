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
