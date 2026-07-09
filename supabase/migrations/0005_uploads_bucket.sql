-- The declarative `[storage.buckets.uploads]` block in supabase/config.toml
-- did NOT actually create the bucket on this CLI version, even after a
-- full `supabase stop` + `supabase start` (verified empirically: `select *
-- from storage.buckets` came back empty). Rather than trust that config
-- block, create the bucket directly so it is guaranteed to exist wherever
-- these migrations run (including CI, if a Supabase service is added
-- there later). The config.toml block is left in place as documentation
-- of intent, but this insert is the actual source of truth.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'uploads',
  'uploads',
  false,
  524288000, -- 500MiB, matches MAX_UPLOAD_BYTES in .env.example
  array['video/mp4', 'video/quicktime', 'video/webm']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
