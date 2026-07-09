-- Sprint 3: style analysis + creative brief/outline/script/storyboard
-- revisions, plus the normalized scenes table. Tables, RLS, and GRANTs are
-- kept in one file (see ADR-0001/0002 — this is the second time that
-- lesson has mattered, after the Sprint 1 GRANT incident and the Sprint 2
-- quoted-identifier regex miss).

create type public.revision_created_by as enum ('ai', 'user', 'system');

-- ---------------------------------------------------------------------------
-- style_analyses (one per analyzed reference; a reference can be
-- re-analyzed, so this is insert-only history, not a 1:1 with references)
-- ---------------------------------------------------------------------------
create table public.style_analyses (
  id uuid primary key default gen_random_uuid(),
  reference_id uuid not null references public."references" (id) on delete cascade,
  schema_version integer not null default 1,
  summary text not null,
  analysis jsonb not null,
  confidence numeric(3, 2) not null check (confidence >= 0 and confidence <= 1),
  missing_information jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index style_analyses_reference_id_idx on public.style_analyses (reference_id);

alter table public.style_analyses enable row level security;

-- No user_id on style_analyses OR its parent `references` — scope through
-- two joins: style_analyses -> references -> projects.user_id.
create policy "style_analyses_select_via_project_owner"
  on public.style_analyses for select
  using (
    exists (
      select 1 from public."references" r
      join public.projects p on p.id = r.project_id
      where r.id = style_analyses.reference_id and p.user_id = auth.uid()
    )
  );

create policy "style_analyses_insert_via_project_owner"
  on public.style_analyses for insert
  with check (
    exists (
      select 1 from public."references" r
      join public.projects p on p.id = r.project_id
      where r.id = style_analyses.reference_id and p.user_id = auth.uid()
    )
  );

grant usage on schema public to authenticated;
grant select, insert on public.style_analyses to authenticated;

-- ---------------------------------------------------------------------------
-- revisions
-- ---------------------------------------------------------------------------
create table public.revisions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  parent_revision_id uuid references public.revisions (id) on delete set null,
  revision_number integer not null,
  creative_brief jsonb,
  outline jsonb,
  script jsonb,
  storyboard jsonb,
  target_duration_ms integer not null check (target_duration_ms > 0),
  estimated_duration_ms integer,
  actual_duration_ms integer,
  created_by public.revision_created_by not null default 'ai',
  created_at timestamptz not null default now(),
  unique (project_id, revision_number)
);

create index revisions_project_id_idx on public.revisions (project_id);

alter table public.revisions enable row level security;

create policy "revisions_select_via_project_owner"
  on public.revisions for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = revisions.project_id and p.user_id = auth.uid()
    )
  );

create policy "revisions_insert_via_project_owner"
  on public.revisions for insert
  with check (
    exists (
      select 1 from public.projects p
      where p.id = revisions.project_id and p.user_id = auth.uid()
    )
  );

grant select, insert on public.revisions to authenticated;

-- Now that `revisions` exists, wire up the FK deferred in Sprint 1
-- (see ADR-0001: "projects.current_revision_id はrevisionsテーブルが
-- まだ存在しないためSprint 1のmigrationには含めない").
alter table public.projects
  add column current_revision_id uuid references public.revisions (id) on delete set null;

-- Project owners may set current_revision_id (e.g. after generating a
-- revision) but the rest of the row is already covered by
-- projects_update_own from 0001_init.sql — no new policy needed, just the
-- column + GRANT (UPDATE on projects was already granted in 0001).

-- ---------------------------------------------------------------------------
-- scenes (normalized storyboard scenes — see DATA_MODEL.md: kept alongside
-- revisions.storyboard jsonb for search/diff/re-render, not instead of it)
-- ---------------------------------------------------------------------------
create table public.scenes (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references public.revisions (id) on delete cascade,
  scene_index integer not null,
  start_ms integer not null check (start_ms >= 0),
  end_ms integer not null check (end_ms > start_ms),
  narration text not null,
  visual_instruction text not null,
  overlay_text text,
  transition text,
  asset_requirements jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (revision_id, scene_index)
);

create index scenes_revision_id_idx on public.scenes (revision_id);

alter table public.scenes enable row level security;

create policy "scenes_select_via_project_owner"
  on public.scenes for select
  using (
    exists (
      select 1 from public.revisions rev
      join public.projects p on p.id = rev.project_id
      where rev.id = scenes.revision_id and p.user_id = auth.uid()
    )
  );

create policy "scenes_insert_via_project_owner"
  on public.scenes for insert
  with check (
    exists (
      select 1 from public.revisions rev
      join public.projects p on p.id = rev.project_id
      where rev.id = scenes.revision_id and p.user_id = auth.uid()
    )
  );

grant select, insert on public.scenes to authenticated;
