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
