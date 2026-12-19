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
