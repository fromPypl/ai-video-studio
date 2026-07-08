-- Sprint 1: profiles + projects, RLS enforced multi-tenant isolation.
-- current_revision_id is intentionally omitted here; it will be added
-- alongside the revisions table in a later migration (see ADR-0001).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  plan text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Auto-create a profile row whenever a new auth user signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------
create type public.project_platform as enum (
  'youtube',
  'youtube_shorts',
  'tiktok',
  'instagram_reels',
  'generic'
);

create type public.project_aspect_ratio as enum (
  '16:9',
  '9:16',
  '1:1'
);

create type public.project_status as enum (
  'draft',
  'analyzing',
  'planned',
  'rendering',
  'ready',
  'revising',
  'failed',
  'archived'
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  platform public.project_platform not null,
  aspect_ratio public.project_aspect_ratio not null,
  target_duration_ms integer not null check (target_duration_ms > 0),
  language text not null default 'ja',
  purpose text not null,
  audience text not null,
  topic text not null,
  cta text,
  brand_tone text,
  prohibited_terms jsonb not null default '[]'::jsonb,
  status public.project_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index projects_user_id_idx on public.projects (user_id) where deleted_at is null;

alter table public.projects enable row level security;

create policy "projects_select_own"
  on public.projects for select
  using (auth.uid() = user_id);

create policy "projects_insert_own"
  on public.projects for insert
  with check (auth.uid() = user_id);

create policy "projects_update_own"
  on public.projects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "projects_delete_own"
  on public.projects for delete
  using (auth.uid() = user_id);

-- keep updated_at current on every row change
create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute procedure public.set_updated_at();
