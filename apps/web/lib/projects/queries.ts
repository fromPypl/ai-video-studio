import type { SupabaseClient } from "@supabase/supabase-js";
import type { CreateProjectInput, Project, UpdateProjectInput } from "@ai-video-studio/schemas";

// Row shape as stored in Postgres (snake_case) vs. the camelCase Project
// type the API/UI work with.
type ProjectRow = {
  id: string;
  user_id: string;
  title: string;
  platform: Project["platform"];
  aspect_ratio: Project["aspectRatio"];
  target_duration_ms: number;
  language: string;
  purpose: string;
  audience: string;
  topic: string;
  cta: string | null;
  brand_tone: string | null;
  prohibited_terms: string[];
  status: Project["status"];
  current_revision_id: string | null;
  created_at: string;
  updated_at: string;
};

function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    platform: row.platform,
    aspectRatio: row.aspect_ratio,
    targetDurationMs: row.target_duration_ms,
    language: row.language,
    purpose: row.purpose,
    audience: row.audience,
    topic: row.topic,
    cta: row.cta,
    brandTone: row.brand_tone,
    prohibitedTerms: row.prohibited_terms ?? [],
    status: row.status,
    currentRevisionId: row.current_revision_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const PROJECT_COLUMNS =
  "id, user_id, title, platform, aspect_ratio, target_duration_ms, language, purpose, audience, topic, cta, brand_tone, prohibited_terms, status, current_revision_id, created_at, updated_at";

type AnySupabaseClient = SupabaseClient;

export async function listProjects(supabase: AnySupabaseClient): Promise<Project[]> {
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_COLUMNS)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data as ProjectRow[]).map(toProject);
}

// RLS scopes every query to the caller's own rows, so a project owned by
// someone else simply comes back as "not found" here (404), never a 403
// leaking that the row exists (see AT-09 in ACCEPTANCE_TESTS.md).
export async function getProject(
  supabase: AnySupabaseClient,
  id: string,
): Promise<Project | null> {
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_COLUMNS)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) throw error;
  return data ? toProject(data as ProjectRow) : null;
}

export async function createProject(
  supabase: AnySupabaseClient,
  userId: string,
  input: CreateProjectInput,
): Promise<Project> {
  const { data, error } = await supabase
    .from("projects")
    .insert({
      user_id: userId,
      title: input.title,
      platform: input.platform,
      aspect_ratio: input.aspectRatio,
      target_duration_ms: input.targetDurationMs,
      language: input.language,
      purpose: input.purpose,
      audience: input.audience,
      topic: input.topic,
      cta: input.cta ?? null,
      brand_tone: input.brandTone ?? null,
      prohibited_terms: input.prohibitedTerms,
    })
    .select(PROJECT_COLUMNS)
    .single();

  if (error) throw error;
  return toProject(data as ProjectRow);
}

export async function updateProject(
  supabase: AnySupabaseClient,
  id: string,
  input: UpdateProjectInput,
): Promise<Project | null> {
  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.purpose !== undefined) patch.purpose = input.purpose;
  if (input.audience !== undefined) patch.audience = input.audience;
  if (input.topic !== undefined) patch.topic = input.topic;
  if (input.cta !== undefined) patch.cta = input.cta;
  if (input.brandTone !== undefined) patch.brand_tone = input.brandTone;
  if (input.prohibitedTerms !== undefined) patch.prohibited_terms = input.prohibitedTerms;

  const { data, error } = await supabase
    .from("projects")
    .update(patch)
    .eq("id", id)
    .is("deleted_at", null)
    .select(PROJECT_COLUMNS)
    .maybeSingle();

  if (error) throw error;
  return data ? toProject(data as ProjectRow) : null;
}

export async function softDeleteProject(
  supabase: AnySupabaseClient,
  id: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("projects")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  return Boolean(data);
}
