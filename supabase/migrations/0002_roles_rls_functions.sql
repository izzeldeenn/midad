-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0002 Roles, RLS policies, helper functions & triggers
-- ---------------------------------------------------------------------------

-- Seed the fixed role catalogue --------------------------------------------

insert into public.roles (slug, name_ar, name_en, description_ar, description_en)
values
  ('member', 'عضو', 'Member', 'عضوية أساسية تتيح النشر والتفاعل.', 'Base membership that allows publishing and interaction.'),
  ('verified_student', 'طالب موثق', 'Verified Student', 'طالب تم توثيق انتسابه الجامعي.', 'Student with verified university affiliation.'),
  ('graduate', 'خريج', 'Graduate', 'خريج من كلية أو قسم فني.', 'Graduate of an art faculty or department.'),
  ('artist', 'فنان', 'Artist', 'فنان أو ممارس مستقل.', 'Independent artist or practitioner.'),
  ('educator', 'معلّم', 'Educator', 'معلم أو متخصص تعليمي.', 'Teacher or educational specialist.'),
  ('university_moderator', 'مشرف جامعة', 'University Moderator', 'إشراف محلي ضمن نطاق جامعة محددة.', 'Local moderation scoped to a specific university.'),
  ('global_moderator', 'مشرف عام', 'Global Moderator', 'إشراف عام على المجتمع والمحتوى.', 'Global moderation of community and content.'),
  ('administrator', 'مدير النظام', 'Administrator', 'إدارة النظام والصلاحيات والإعدادات الحساسة.', 'System, permissions and sensitive settings management.')
on conflict (slug) do update
set name_ar = excluded.name_ar,
    name_en = excluded.name_en,
    description_ar = excluded.description_ar,
    description_en = excluded.description_en;

-- Permission helpers (SECURITY DEFINER to avoid RLS recursion) -------------

create or replace function public.has_any_role(
  p_slugs text[],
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
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = p_user_id
      and r.slug = any(p_slugs)
  );
$$;

create or replace function public.is_admin(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.has_any_role(array['administrator', 'global_moderator'], p_user_id);
$$;

create or replace function public.is_moderator(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.has_any_role(
    array['administrator', 'global_moderator', 'university_moderator'],
    p_user_id
  );
$$;

create or replace function public.can_moderate_university(
  p_university_id uuid,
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
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = p_user_id
      and (
        r.slug in ('administrator', 'global_moderator')
        or (r.slug = 'university_moderator' and ur.university_id = p_university_id)
      )
  );
$$;

create or replace function public.is_profile_public(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id and p.is_public = true
  );
$$;

-- New auth user hook --------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_username text;
  v_display_name text;
  v_locale text;
  v_membership public.membership_type;
  v_membership_raw text;
begin
  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Member'
  );
  v_display_name := left(v_display_name, 80);

  v_username := lower(coalesce(trim(new.raw_user_meta_data ->> 'username'), ''));
  if v_username !~ '^[a-z0-9_]{3,30}$' then
    v_username := 'artist_' || replace(left(new.id::text, 8), '-', '');
  end if;

  while exists (select 1 from public.profiles p where p.username = v_username) loop
    v_username := left(v_username, 21) || '_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  end loop;

  v_locale := case
    when (new.raw_user_meta_data ->> 'locale') = 'en' then 'en'
    else 'ar'
  end;

  insert into public.profiles (id, username, display_name, locale)
  values (new.id, v_username, v_display_name, v_locale)
  on conflict (id) do nothing;

  v_membership_raw := coalesce(new.raw_user_meta_data ->> 'membership_type', 'student');
  begin
    v_membership := v_membership_raw::public.membership_type;
  exception when others then
    v_membership := 'student'::public.membership_type;
  end;

  insert into public.memberships (user_id, type, is_primary)
  values (new.id, v_membership, true)
  on conflict (user_id, type) do nothing;

  insert into public.user_roles (user_id, role_id)
  select new.id, r.id
  from public.roles r
  where r.slug = 'member'
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Public profile RPC --------------------------------------------------------
-- Exposes only public fields and masks academic data when show_university = false.

create or replace function public.get_public_profile(p_username text)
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
  updated_at timestamptz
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
    p.updated_at
  from public.profiles p
  where p.username = lower(trim(p_username))
    and p.is_public = true;
$$;

-- Username availability RPC ------------------------------------------------

create or replace function public.is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select not exists (
    select 1 from public.profiles p
    where p.username = lower(trim(p_username))
  );
$$;

-- Membership selection RPC --------------------------------------------------

create or replace function public.set_my_memberships(p_types public.membership_type[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_primary public.membership_type;
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if p_types is null or coalesce(array_length(p_types, 1), 0) = 0 then
    raise exception 'membership_required';
  end if;

  if array_length(p_types, 1) > 5 then
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.profiles p where p.id = v_user_id) then
    raise exception 'profile_not_found';
  end if;

  delete from public.memberships m
  where m.user_id = v_user_id
    and not (m.type = any(p_types))
    and m.verified_at is null;

  insert into public.memberships (user_id, type, is_primary)
  select v_user_id, t, false
  from (select distinct t from unnest(p_types) as t) s
  on conflict (user_id, type) do nothing;

  -- Prefer student as the primary label when selected, otherwise first choice.
  v_primary := case
    when 'student'::public.membership_type = any(p_types) then 'student'::public.membership_type
    else p_types[1]
  end;

  update public.memberships m
  set is_primary = (m.type = v_primary)
  where m.user_id = v_user_id
    and m.type = any(p_types);
end;
$$;

-- Verification review RPC ---------------------------------------------------

create or replace function public.review_verification_request(
  p_request_id uuid,
  p_decision public.verification_status,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_request public.verification_requests%rowtype;
begin
  if v_actor is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_request
  from public.verification_requests vr
  where vr.id = p_request_id
  for update;

  if not found then
    raise exception 'request_not_found';
  end if;

  if not public.can_moderate_university(v_request.university_id, v_actor) then
    raise exception 'not_authorized';
  end if;

  if v_request.status <> 'pending' then
    raise exception 'request_already_reviewed';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'invalid_decision';
  end if;

  update public.verification_requests
  set status = p_decision,
      reviewed_by = v_actor,
      reviewed_at = now(),
      review_note = left(nullif(trim(p_note), ''), 500)
  where id = p_request_id;

  if p_decision = 'approved' then
    insert into public.memberships (user_id, type, is_primary, verified_at)
    values (v_request.user_id, 'student', false, now())
    on conflict (user_id, type)
    do update set verified_at = excluded.verified_at;

    insert into public.user_roles (user_id, role_id, university_id, granted_by)
    select v_request.user_id, r.id, v_request.university_id, v_actor
    from public.roles r
    where r.slug = 'verified_student'
    on conflict do nothing;

    update public.profiles
    set university_id = v_request.university_id,
        faculty_id = v_request.faculty_id,
        department_id = v_request.department_id,
        academic_year = v_request.academic_year
    where id = v_request.user_id;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_actor,
    'verification.' || p_decision::text,
    'verification_request',
    v_request.id::text,
    jsonb_build_object(
      'user_id', v_request.user_id,
      'university_id', v_request.university_id,
      'decision', p_decision,
      'note', nullif(trim(p_note), '')
    )
  );
end;
$$;

-- Function grants -----------------------------------------------------------
-- Helper functions are used inside RLS policies; executable by both API roles.

revoke all on function public.has_any_role(text[], uuid) from public;
revoke all on function public.is_admin(uuid) from public;
revoke all on function public.is_moderator(uuid) from public;
revoke all on function public.can_moderate_university(uuid, uuid) from public;
revoke all on function public.is_profile_public(uuid) from public;
revoke all on function public.get_public_profile(text) from public;
revoke all on function public.is_username_available(text) from public;
revoke all on function public.set_my_memberships(public.membership_type[]) from public;
revoke all on function public.review_verification_request(uuid, public.verification_status, text) from public;

grant execute on function public.has_any_role(text[], uuid) to anon, authenticated;
grant execute on function public.is_admin(uuid) to anon, authenticated;
grant execute on function public.is_moderator(uuid) to anon, authenticated;
grant execute on function public.can_moderate_university(uuid, uuid) to anon, authenticated;
grant execute on function public.is_profile_public(uuid) to anon, authenticated;
grant execute on function public.get_public_profile(text) to anon, authenticated;
grant execute on function public.is_username_available(text) to anon, authenticated;
grant execute on function public.set_my_memberships(public.membership_type[]) to authenticated;
grant execute on function public.review_verification_request(uuid, public.verification_status, text) to authenticated;

-- Enable Row Level Security -------------------------------------------------

alter table public.universities enable row level security;
alter table public.faculties enable row level security;
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.roles enable row level security;
alter table public.user_roles enable row level security;
alter table public.verification_requests enable row level security;
alter table public.audit_logs enable row level security;

-- Academic structure policies ----------------------------------------------

drop policy if exists "universities_public_read" on public.universities;
create policy "universities_public_read"
  on public.universities for select
  to anon, authenticated
  using (is_active or public.is_admin());

drop policy if exists "universities_admin_write" on public.universities;
create policy "universities_admin_write"
  on public.universities for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "faculties_public_read" on public.faculties;
create policy "faculties_public_read"
  on public.faculties for select
  to anon, authenticated
  using (true);

drop policy if exists "faculties_admin_write" on public.faculties;
create policy "faculties_admin_write"
  on public.faculties for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "departments_public_read" on public.departments;
create policy "departments_public_read"
  on public.departments for select
  to anon, authenticated
  using (true);

drop policy if exists "departments_admin_write" on public.departments;
create policy "departments_admin_write"
  on public.departments for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Profile policies ----------------------------------------------------------
-- Public reads should use get_public_profile() so hidden fields stay private.

drop policy if exists "profiles_select_own_or_staff" on public.profiles;
create policy "profiles_select_own_or_staff"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_moderator());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Membership policies -------------------------------------------------------
-- Users change their memberships via set_my_memberships() RPC; direct insert
-- is limited to non-verified rows, and updates are admin-only.

drop policy if exists "memberships_select" on public.memberships;
create policy "memberships_select"
  on public.memberships for select
  to anon, authenticated
  using (
    user_id = auth.uid()
    or public.is_moderator()
    or public.is_profile_public(user_id)
  );

drop policy if exists "memberships_insert_own_unverified" on public.memberships;
create policy "memberships_insert_own_unverified"
  on public.memberships for insert
  to authenticated
  with check (user_id = auth.uid() and verified_at is null);

drop policy if exists "memberships_admin_write" on public.memberships;
create policy "memberships_admin_write"
  on public.memberships for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "memberships_delete_own_unverified" on public.memberships;
create policy "memberships_delete_own_unverified"
  on public.memberships for delete
  to authenticated
  using (user_id = auth.uid() and verified_at is null);

-- Role policies -------------------------------------------------------------

drop policy if exists "roles_public_read" on public.roles;
create policy "roles_public_read"
  on public.roles for select
  to anon, authenticated
  using (true);

drop policy if exists "roles_admin_write" on public.roles;
create policy "roles_admin_write"
  on public.roles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "user_roles_select_own_or_staff" on public.user_roles;
create policy "user_roles_select_own_or_staff"
  on public.user_roles for select
  to authenticated
  using (user_id = auth.uid() or public.is_moderator());

drop policy if exists "user_roles_admin_write" on public.user_roles;
create policy "user_roles_admin_write"
  on public.user_roles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Verification request policies --------------------------------------------

drop policy if exists "verification_requests_select_own_or_moderator" on public.verification_requests;
create policy "verification_requests_select_own_or_moderator"
  on public.verification_requests for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.can_moderate_university(university_id)
  );

drop policy if exists "verification_requests_insert_own_pending" on public.verification_requests;
create policy "verification_requests_insert_own_pending"
  on public.verification_requests for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and review_note is null
  );

-- Updates happen through review_verification_request() RPC only.

-- Audit log policies --------------------------------------------------------

drop policy if exists "audit_logs_admin_read" on public.audit_logs;
create policy "audit_logs_admin_read"
  on public.audit_logs for select
  to authenticated
  using (public.is_admin());

drop policy if exists "audit_logs_admin_insert" on public.audit_logs;
create policy "audit_logs_admin_insert"
  on public.audit_logs for insert
  to authenticated
  with check (public.is_admin());
