import { describe, expect, it } from "vitest";
import {
  createRevision,
  createStyleAnalysis,
  getLatestStyleAnalysisForReference,
  getNextRevisionNumber,
} from "@/lib/revisions/queries";
import { createFakeSupabaseClient, PROJECT_ROW_FIXTURE } from "@/test/fake-supabase";

const STYLE_ANALYSIS = {
  summary: "要約",
  targetAudience: "20代",
  hookStyle: "驚き",
  sectionStructure: [],
  estimatedTempo: "fast" as const,
  captionPolicy: "大きめ",
  audioPolicy: "なし",
  emotionalArc: "驚き→納得",
  cta: null,
  reproducibleAbstractElements: [],
  nonReproducibleSpecificElements: [],
  confidence: 0.5,
  missingInformation: ["映像は未確認"],
};

describe("createStyleAnalysis", () => {
  it("inserts with the reference_id and flattened confidence/missing_information", async () => {
    const supabase = createFakeSupabaseClient({
      results: {
        style_analyses: {
          data: {
            id: "sa-1",
            reference_id: "ref-1",
            analysis: STYLE_ANALYSIS,
            confidence: STYLE_ANALYSIS.confidence,
            missing_information: STYLE_ANALYSIS.missingInformation,
            created_at: "2026-01-01T00:00:00.000Z",
          },
          error: null,
        },
      },
    });

    const result = await createStyleAnalysis(supabase as never, "ref-1", STYLE_ANALYSIS);
    expect(result.analysis.summary).toBe("要約");

    const builder = supabase.__buildersByTable.get("style_analyses") as {
      __insertPayload: { reference_id: string; confidence: number; missing_information: string[] };
    };
    expect(builder.__insertPayload.reference_id).toBe("ref-1");
    expect(builder.__insertPayload.confidence).toBe(0.5);
    expect(builder.__insertPayload.missing_information).toEqual(["映像は未確認"]);
  });
});

describe("getLatestStyleAnalysisForReference", () => {
  it("returns null when no analysis exists yet", async () => {
    const supabase = createFakeSupabaseClient({
      results: { style_analyses: { data: null, error: null } },
    });
    expect(await getLatestStyleAnalysisForReference(supabase as never, "ref-1")).toBeNull();
  });

  it("returns the analysis when one exists", async () => {
    const supabase = createFakeSupabaseClient({
      results: {
        style_analyses: {
          data: {
            id: "sa-1",
            reference_id: "ref-1",
            analysis: STYLE_ANALYSIS,
            confidence: 0.5,
            missing_information: [],
            created_at: "2026-01-01T00:00:00.000Z",
          },
          error: null,
        },
      },
    });
    const result = await getLatestStyleAnalysisForReference(supabase as never, "ref-1");
    expect(result?.analysis.summary).toBe("要約");
  });
});

describe("getNextRevisionNumber", () => {
  it("returns 1 when no prior revisions exist", async () => {
    const supabase = createFakeSupabaseClient({
      results: { revisions: { data: null, error: null } },
    });
    expect(await getNextRevisionNumber(supabase as never, PROJECT_ROW_FIXTURE.id)).toBe(1);
  });

  it("returns prior + 1 when a revision already exists", async () => {
    const supabase = createFakeSupabaseClient({
      results: { revisions: { data: { revision_number: 3 }, error: null } },
    });
    expect(await getNextRevisionNumber(supabase as never, PROJECT_ROW_FIXTURE.id)).toBe(4);
  });
});

describe("createRevision", () => {
  it("inserts the revision, its scenes, and updates the project's current_revision_id", async () => {
    const supabase = createFakeSupabaseClient({
      results: {
        revisions: {
          data: {
            id: "rev-1",
            project_id: PROJECT_ROW_FIXTURE.id,
            parent_revision_id: null,
            revision_number: 1,
            creative_brief: {},
            outline: {},
            script: {},
            storyboard: {},
            target_duration_ms: 30_000,
            estimated_duration_ms: 30_000,
            actual_duration_ms: null,
            created_by: "ai",
            created_at: "2026-01-01T00:00:00.000Z",
          },
          error: null,
        },
        scenes: {
          data: [
            {
              id: "scene-1",
              scene_index: 0,
              start_ms: 0,
              end_ms: 30_000,
              narration: "n",
              visual_instruction: "v",
              overlay_text: null,
              transition: null,
              asset_requirements: [],
            },
          ],
          error: null,
        },
        projects: { data: null, error: null },
      },
    });

    const revision = await createRevision(supabase as never, {
      projectId: PROJECT_ROW_FIXTURE.id,
      parentRevisionId: null,
      revisionNumber: 1,
      creativeBrief: {} as never,
      outline: {} as never,
      script: {} as never,
      storyboard: {} as never,
      targetDurationMs: 30_000,
      estimatedDurationMs: 30_000,
      scenes: [
        {
          sceneIndex: 0,
          startMs: 0,
          endMs: 30_000,
          narration: "n",
          visualInstruction: "v",
          overlayText: null,
          transition: null,
          assetRequirements: [],
        },
      ],
    });

    expect(revision.id).toBe("rev-1");
    expect(revision.scenes).toHaveLength(1);

    const revisionsBuilder = supabase.__buildersByTable.get("revisions") as {
      __insertPayload: { project_id: string; revision_number: number };
    };
    expect(revisionsBuilder.__insertPayload.project_id).toBe(PROJECT_ROW_FIXTURE.id);

    const projectsBuilder = supabase.__buildersByTable.get("projects") as {
      __updatePayload: { current_revision_id: string };
    };
    expect(projectsBuilder.__updatePayload.current_revision_id).toBe("rev-1");
  });
});
