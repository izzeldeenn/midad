-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0005 Artwork storage bucket & policies
-- Private bucket; media is served to clients via short-lived signed URLs.
-- Path layout: artworks/{user_id}/{artwork_id}/{random}.{ext}
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'artworks',
  'artworks',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "artworks_storage_read_accessible" on storage.objects;
create policy "artworks_storage_read_accessible"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'artworks'
    and public.can_access_artwork_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

drop policy if exists "artworks_storage_insert_own" on storage.objects;
create policy "artworks_storage_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'artworks'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.artworks a
      where a.id::text = (storage.foldername(name))[2]
        and a.user_id = auth.uid()
    )
  );

drop policy if exists "artworks_storage_update_own" on storage.objects;
create policy "artworks_storage_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'artworks'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'artworks'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "artworks_storage_delete_own" on storage.objects;
create policy "artworks_storage_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'artworks'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
