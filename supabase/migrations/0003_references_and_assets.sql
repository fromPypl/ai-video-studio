-- Sprint 2: reference URL / transcript / upload registration.
--
-- Lesson applied from the Sprint 1 incident (permission denied for table
-- projects, 42501): table creation, RLS policies, and GRANTs now ship in
-- the SAME migration file instead of being split across two, so it is not
-- possible to forget the GRANT half again. See docs/ADR/0001 "Update" and
-- docs/ADR/0002.

-- ---------------------------------------------------------------------------
-- assets (uploaded/generated material; Sprint 2 only exercises source_type
-- = 'upload'. Columns for later sprints — duration_ms/width/height/
-- license_info/attribution_text/expires_at — are included now per
-- DATA_MODEL.md so this table doesn't need another shape-changing
-- migration later, but are nullable/unused until then.)
-- ---------------------------------------------------------------------------
create type public.asset_source_type as enum ('upload', 'generated', 'stock', 'system');
create type public.asset_status as enum (
  'pending_upload',
  'validating',
  'ready',
  'rejected',
  'quarantined'
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  source_type public.asset_source_type not null,
  storage_path text not null unique,
  mime_type text not null,
  size_bytes bigint,
  duration_ms integer,
  width integer,
  height integer,
  license_info jsonb not null default '{}'::jsonb,
  attribution_text text,
  status public.asset_status not null default 'pending_upload',
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create index assets_project_id_idx on public.assets (project_id);

alter table public.assets enable row level security;

create policy "assets_select_own"
  on public.assets for select
  using (auth.uid() = owner_user_id);

create policy "assets_insert_own"
  on public.assets for insert
  with check (auth.uid() = owner_user_id);

create policy "assets_update_own"
  on public.assets for update
  using (auth.uid() = owner_user_id)
  with check (auth.uid() = owner_user_id);

create policy "assets_delete_own"
  on public.assets for delete
  using (auth.uid() = owner_user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.assets to authenticated;

-- ---------------------------------------------------------------------------
-- references (a project's reference material: registered URL, pasted
-- transcript, or an uploaded rights-owned video)
-- ---------------------------------------------------------------------------
create type public.reference_type as enum (
  'youtube_url',
  'tiktok_url',
  'uploaded_video',
  'pasted_transcript'
);

create type public.reference_analysis_status as enum (
  'metadata_only',
  'insufficient',
  'ready_for_analysis',
  'analyzing',
  'analyzed',
  'failed'
);

create table public."references" (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  type public.reference_type not null,
  original_url text,
  canonical_url text,
  platform public.project_platform,
  features_to_reference jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  transcript_text text,
  uploaded_file_id uuid references public.assets (id) on delete set null,
  rights_attested boolean not null default false,
  rights_attested_at timestamptz,
  analysis_status public.reference_analysis_status not null default 'metadata_only',
  created_at timestamptz not null default now(),
  -- URL-type references never carry rights_attested=true (they are
  -- metadata/embed references, not user-owned uploads); upload/transcript
  -- references must have attested before being usable.
  constraint references_rights_attested_at_consistent check (
    (rights_attested = false and rights_attested_at is null)
    or (rights_attested = true and rights_attested_at is not null)
  )
);

create index references_project_id_idx on public."references" (project_id);

alter table public."references" enable row level security;

-- `references` has no user_id column of its own (see DATA_MODEL.md); every
-- policy scopes through the parent project's ownership instead.
create policy "references_select_via_project_owner"
  on public."references" for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = "references".project_id and p.user_id = auth.uid()
    )
  );

create policy "references_insert_via_project_owner"
  on public."references" for insert
  with check (
    exists (
      select 1 from public.projects p
      where p.id = "references".project_id and p.user_id = auth.uid()
    )
  );

create policy "references_update_via_project_owner"
  on public."references" for update
  using (
    exists (
      select 1 from public.projects p
      where p.id = "references".project_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = "references".project_id and p.user_id = auth.uid()
    )
  );

create policy "references_delete_via_project_owner"
  on public."references" for delete
  using (
    exists (
      select 1 from public.projects p
      where p.id = "references".project_id and p.user_id = auth.uid()
    )
  );

grant select, insert, update, delete on public."references" to authenticated;
