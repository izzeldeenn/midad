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
