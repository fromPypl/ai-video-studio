import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CreativeBrief,
  NormalizedScene,
  Outline,
  Revision,
  Script,
  Storyboard,
  StyleAnalysis,
} from "@ai-video-studio/schemas";
import type { TimedScene } from "@/lib/ai/scene-timing";

type AnySupabaseClient = SupabaseClient;

// ---------------------------------------------------------------------------
// style_analyses
// ---------------------------------------------------------------------------
type StyleAnalysisRow = {
  id: string;
  reference_id: string;
  analysis: StyleAnalysis;
  confidence: number;
  missing_information: string[];
  created_at: string;
};

const STYLE_ANALYSIS_COLUMNS = "id, reference_id, analysis, confidence, missing_information, created_at";

export async function createStyleAnalysis(
  supabase: AnySupabaseClient,
  referenceId: string,
  analysis: StyleAnalysis,
): Promise<{ id: string; analysis: StyleAnalysis; createdAt: string }> {
  const { data, error } = await supabase
    .from("style_analyses")
    .insert({
      reference_id: referenceId,
      schema_version: 1,
      summary: analysis.summary,
      analysis,
      confidence: analysis.confidence,
      missing_information: analysis.missingInformation,
    })
    .select(STYLE_ANALYSIS_COLUMNS)
    .single();

  if (error) throw error;
  const row = data as StyleAnalysisRow;
  return { id: row.id, analysis: row.analysis, createdAt: row.created_at };
}

export async function getLatestStyleAnalysisForReference(
  supabase: AnySupabaseClient,
  referenceId: string,
): Promise<{ id: string; analysis: StyleAnalysis; createdAt: string } | null> {
  const { data, error } = await supabase
    .from("style_analyses")
    .select(STYLE_ANALYSIS_COLUMNS)
    .eq("reference_id", referenceId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  const row = data as StyleAnalysisRow;
  return { id: row.id, analysis: row.analysis, createdAt: row.created_at };
}

// ---------------------------------------------------------------------------
// revisions + scenes
// ---------------------------------------------------------------------------
type RevisionRow = {
  id: string;
  project_id: string;
  parent_revision_id: string | null;
  revision_number: number;
  creative_brief: CreativeBrief | null;
  outline: Outline | null;
  script: Script | null;
  storyboard: Storyboard | null;
  target_duration_ms: number;
  estimated_duration_ms: number | null;
  actual_duration_ms: number | null;
  created_by: Revision["createdBy"];
  created_at: string;
};

type SceneRow = {
  id: string;
  scene_index: number;
  start_ms: number;
  end_ms: number;
  narration: string;
  visual_instruction: string;
  overlay_text: string | null;
  transition: string | null;
  asset_requirements: string[];
};

const REVISION_COLUMNS =
  "id, project_id, parent_revision_id, revision_number, creative_brief, outline, script, storyboard, target_duration_ms, estimated_duration_ms, actual_duration_ms, created_by, created_at";

const SCENE_COLUMNS =
  "id, scene_index, start_ms, end_ms, narration, visual_instruction, overlay_text, transition, asset_requirements";

function toNormalizedScene(row: SceneRow): NormalizedScene {
  return {
    id: row.id,
    sceneIndex: row.scene_index,
    startMs: row.start_ms,
    endMs: row.end_ms,
    narration: row.narration,
    visualInstruction: row.visual_instruction,
    overlayText: row.overlay_text,
    transition: row.transition,
    assetRequirements: row.asset_requirements ?? [],
  };
}

function toRevision(row: RevisionRow, scenes: SceneRow[]): Revision {
  return {
    id: row.id,
    projectId: row.project_id,
    parentRevisionId: row.parent_revision_id,
    revisionNumber: row.revision_number,
    creativeBrief: row.creative_brief,
    outline: row.outline,
    script: row.script,
    targetDurationMs: row.target_duration_ms,
    estimatedDurationMs: row.estimated_duration_ms,
    actualDurationMs: row.actual_duration_ms,
    createdBy: row.created_by,
    createdAt: row.created_at,
    scenes: scenes.map(toNormalizedScene),
  };
}

export async function getNextRevisionNumber(
  supabase: AnySupabaseClient,
  projectId: string,
): Promise<number> {
  const { data, error } = await supabase
    .from("revisions")
    .select("revision_number")
    .eq("project_id", projectId)
    .order("revision_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  const row = data as { revision_number: number } | null;
  return (row?.revision_number ?? 0) + 1;
}

export async function createRevision(
  supabase: AnySupabaseClient,
  input: {
    projectId: string;
    parentRevisionId: string | null;
    revisionNumber: number;
    creativeBrief: CreativeBrief;
    outline: Outline;
    script: Script;
    storyboard: Storyboard;
    targetDurationMs: number;
    estimatedDurationMs: number;
    scenes: Array<TimedScene & Pick<NormalizedScene, "narration" | "visualInstruction" | "overlayText" | "transition" | "assetRequirements">>;
  },
): Promise<Revision> {
  const { data: revisionData, error: revisionError } = await supabase
    .from("revisions")
    .insert({
      project_id: input.projectId,
      parent_revision_id: input.parentRevisionId,
      revision_number: input.revisionNumber,
      creative_brief: input.creativeBrief,
      outline: input.outline,
      script: input.script,
      storyboard: input.storyboard,
      target_duration_ms: input.targetDurationMs,
      estimated_duration_ms: input.estimatedDurationMs,
      created_by: "ai",
    })
    .select(REVISION_COLUMNS)
    .single();

  if (revisionError) throw revisionError;
  const revisionRow = revisionData as RevisionRow;

  const { data: sceneData, error: sceneError } = await supabase
    .from("scenes")
    .insert(
      input.scenes.map((scene) => ({
        revision_id: revisionRow.id,
        scene_index: scene.sceneIndex,
        start_ms: scene.startMs,
        end_ms: scene.endMs,
        narration: scene.narration,
        visual_instruction: scene.visualInstruction,
        overlay_text: scene.overlayText,
        transition: scene.transition,
        asset_requirements: scene.assetRequirements,
      })),
    )
    .select(SCENE_COLUMNS);

  if (sceneError) throw sceneError;

  const { error: updateProjectError } = await supabase
    .from("projects")
    .update({ current_revision_id: revisionRow.id })
    .eq("id", input.projectId);

  if (updateProjectError) throw updateProjectError;

  return toRevision(revisionRow, (sceneData as SceneRow[]) ?? []);
}

export async function listRevisions(
  supabase: AnySupabaseClient,
  projectId: string,
): Promise<Revision[]> {
  const { data, error } = await supabase
    .from("revisions")
    .select(REVISION_COLUMNS)
    .eq("project_id", projectId)
    .order("revision_number", { ascending: false });

  if (error) throw error;
  return ((data as RevisionRow[]) ?? []).map((row) => toRevision(row, []));
}

export async function getRevision(
  supabase: AnySupabaseClient,
  revisionId: string,
): Promise<Revision | null> {
  const { data, error } = await supabase
    .from("revisions")
    .select(REVISION_COLUMNS)
    .eq("id", revisionId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const { data: sceneData, error: sceneError } = await supabase
    .from("scenes")
    .select(SCENE_COLUMNS)
    .eq("revision_id", revisionId)
    .order("scene_index", { ascending: true });

  if (sceneError) throw sceneError;

  return toRevision(data as RevisionRow, (sceneData as SceneRow[]) ?? []);
}
