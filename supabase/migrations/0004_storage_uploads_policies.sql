-- Storage authorization is a SEPARATE RLS surface from our own `public`
-- schema tables: it lives on `storage.objects`, managed by the Storage
-- service. Declaring a private bucket in config.toml is not sufficient by
-- itself — without policies here, either every authenticated user can
-- read/write every other user's objects, or (if Storage's own defaults are
-- deny-by-default) uploads silently fail. This is exactly the same class of
-- "looks configured but isn't actually enforced" gap as the Sprint 1 GRANT
-- incident, just on a different table.
--
-- Objects are stored at `${auth.uid()}/${random}.${ext}` so a policy can
-- scope access using the first path segment (storage.foldername).

create policy "uploads_insert_own_folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "uploads_select_own_folder"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "uploads_update_own_folder"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "uploads_delete_own_folder"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
