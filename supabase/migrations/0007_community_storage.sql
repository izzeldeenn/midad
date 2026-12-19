-- ---------------------------------------------------------------------------
-- مِداد MIDĀD — 0007 Community posts storage bucket & policies
-- Private bucket; post images are served via short-lived signed URLs.
-- Path layout: posts/{user_id}/{post_id}/{random}.webp
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'posts',
  'posts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "posts_storage_read_accessible" on storage.objects;
create policy "posts_storage_read_accessible"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'posts'
    and public.can_access_post_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

drop policy if exists "posts_storage_insert_own" on storage.objects;
create policy "posts_storage_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'posts'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.posts p
      where p.id::text = (storage.foldername(name))[2]
        and p.user_id = auth.uid()
    )
  );

drop policy if exists "posts_storage_update_own" on storage.objects;
create policy "posts_storage_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'posts'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'posts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "posts_storage_delete_own" on storage.objects;
create policy "posts_storage_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'posts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
