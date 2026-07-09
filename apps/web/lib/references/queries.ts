import type { SupabaseClient } from "@supabase/supabase-js";
import type { Reference } from "@ai-video-studio/schemas";
import type { ReferenceMetadata } from "@/lib/providers/metadata-provider";

type AnySupabaseClient = SupabaseClient;

type ReferenceRow = {
  id: string;
  project_id: string;
  type: Reference["type"];
  original_url: string | null;
  canonical_url: string | null;
  platform: string | null;
  features_to_reference: string[];
  metadata: Record<string, unknown>;
  transcript_text: string | null;
  uploaded_file_id: string | null;
  rights_attested: boolean;
  rights_attested_at: string | null;
  analysis_status: Reference["analysisStatus"];
  created_at: string;
};

const REFERENCE_COLUMNS =
  "id, project_id, type, original_url, canonical_url, platform, features_to_reference, metadata, transcript_text, uploaded_file_id, rights_attested, rights_attested_at, analysis_status, created_at";

function toReference(row: ReferenceRow): Reference {
  return {
    id: row.id,
    projectId: row.project_id,
    type: row.type,
    originalUrl: row.original_url,
    canonicalUrl: row.canonical_url,
    platform: row.platform,
    featuresToReference: row.features_to_reference ?? [],
    metadata: row.metadata ?? {},
    transcriptText: row.transcript_text,
    uploadedFileId: row.uploaded_file_id,
    rightsAttested: row.rights_attested,
    rightsAttestedAt: row.rights_attested_at,
    analysisStatus: row.analysis_status,
    createdAt: row.created_at,
  };
}

// `references` has no user_id column — RLS scopes every query through the
// parent project's ownership (see 0003_references_and_assets.sql), so a
// project_id belonging to another user simply yields zero rows here, same
// as lib/projects/queries.ts's pattern.
export async function listReferences(
  supabase: AnySupabaseClient,
  projectId: string,
): Promise<Reference[]> {
  const { data, error } = await supabase
    .from("references")
    .select(REFERENCE_COLUMNS)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data as ReferenceRow[]).map(toReference);
}

// Scoped by both id AND project_id — RLS already restricts to the caller's
// own rows, but requiring project_id too stops one of a user's OWN
// references from being usable against a DIFFERENT one of their own
// projects, which RLS alone would still allow.
export async function getReference(
  supabase: AnySupabaseClient,
  projectId: string,
  referenceId: string,
): Promise<Reference | null> {
  const { data, error } = await supabase
    .from("references")
    .select(REFERENCE_COLUMNS)
    .eq("id", referenceId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (error) throw error;
  return data ? toReference(data as ReferenceRow) : null;
}

export async function createUrlReference(
  supabase: AnySupabaseClient,
  projectId: string,
  input: {
    originalUrl: string;
    featuresToReference: string[];
    metadata: ReferenceMetadata | null;
    platform: "youtube" | "tiktok";
    canonicalUrl: string;
    analysisStatus: "metadata_only" | "insufficient";
  },
): Promise<Reference> {
  const { data, error } = await supabase
    .from("references")
    .insert({
      project_id: projectId,
      type: input.platform === "youtube" ? "youtube_url" : "tiktok_url",
      original_url: input.originalUrl,
      canonical_url: input.canonicalUrl,
      platform: input.platform,
      features_to_reference: input.featuresToReference,
      metadata: input.metadata ?? {},
      analysis_status: input.analysisStatus,
    })
    .select(REFERENCE_COLUMNS)
    .single();

  if (error) throw error;
  return toReference(data as ReferenceRow);
}

export async function createTranscriptReference(
  supabase: AnySupabaseClient,
  projectId: string,
  input: { text: string; sourceLabel?: string },
): Promise<Reference> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("references")
    .insert({
      project_id: projectId,
      type: "pasted_transcript",
      transcript_text: input.text,
      metadata: input.sourceLabel ? { sourceLabel: input.sourceLabel } : {},
      rights_attested: true,
      rights_attested_at: now,
      analysis_status: "ready_for_analysis",
    })
    .select(REFERENCE_COLUMNS)
    .single();

  if (error) throw error;
  return toReference(data as ReferenceRow);
}

export async function createUploadedVideoReference(
  supabase: AnySupabaseClient,
  projectId: string,
  assetId: string,
): Promise<Reference> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("references")
    .insert({
      project_id: projectId,
      type: "uploaded_video",
      uploaded_file_id: assetId,
      rights_attested: true,
      rights_attested_at: now,
      analysis_status: "ready_for_analysis",
    })
    .select(REFERENCE_COLUMNS)
    .single();

  if (error) throw error;
  return toReference(data as ReferenceRow);
}
