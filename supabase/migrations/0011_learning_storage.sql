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
