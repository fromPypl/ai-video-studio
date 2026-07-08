-- Fixes "permission denied for table projects" (Postgres 42501).
-- RLS policies only filter rows a role is *already* allowed to touch;
-- the role still needs a base table-level GRANT first. Newer Supabase
-- projects no longer auto-expose newly created tables to the Data API
-- roles (see `api.auto_expose_new_tables` in supabase/config.toml), so
-- 0001_init.sql's tables were never granted to `authenticated`.

grant usage on schema public to authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.projects to authenticated;
