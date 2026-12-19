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
