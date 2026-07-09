import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabaseClient, PROJECT_ROW_FIXTURE, REFERENCE_ROW_FIXTURE } from "@/test/fake-supabase";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/lib/ai/claude-provider", () => ({
  createClaudeProvider: vi.fn(),
}));

const { createClient } = await import("@/lib/supabase/server");
const { createClaudeProvider } = await import("@/lib/ai/claude-provider");
const { LlmGenerationError } = await import("@/lib/ai/llm-provider");
const { POST } = await import("@/app/api/projects/[id]/revisions/generate/route");

const params = Promise.resolve({ id: PROJECT_ROW_FIXTURE.id });

const STYLE_ANALYSIS_ROW = {
  id: "sa-1",
  reference_id: REFERENCE_ROW_FIXTURE.id,
  analysis: {
    summary: "要約",
    targetAudience: "20代",
    hookStyle: "驚き",
    sectionStructure: [],
    estimatedTempo: "fast",
    captionPolicy: "大きめ",
    audioPolicy: "なし",
    emotionalArc: "驚き→納得",
    cta: null,
    reproducibleAbstractElements: ["テンポ"],
    nonReproducibleSpecificElements: [],
    confidence: 0.6,
    missingInformation: [],
  },
  confidence: 0.6,
  missing_information: [],
  created_at: "2026-01-02T00:00:00.000Z",
};

const VALID_CREATIVE_AND_OUTLINE = {
  creativeBrief: {
    coreMessage: "手軽さ",
    toneGuidelines: "軽快",
    keyTakeaways: ["時短"],
    provisionalHook: "え、これだけ？",
    cta: "今すぐ試す",
    prohibitedTermsAcknowledged: [],
    risksOrCautions: [],
  },
  outline: {
    sections: [
      { index: 0, label: "導入", purpose: "フック", estimatedDurationMs: 5000, isHook: true, isCta: false },
      { index: 1, label: "紹介", purpose: "本編", estimatedDurationMs: 20000, isHook: false, isCta: false },
      { index: 2, label: "CTA", purpose: "誘導", estimatedDurationMs: 5000, isHook: false, isCta: true },
    ],
  },
};

function validScriptAndStoryboard(narrations: string[]) {
  return {
    sections: narrations.map((narration, i) => ({
      sectionIndex: i,
      narration,
      onScreenText: [],
      bRollInstructions: null,
      soundEffect: null,
      visualInstruction: "商品を映す",
      overlayText: null,
      transition: null,
      assetRequirements: [],
      estimatedDurationMs: 10000,
      isHook: i === 0,
      isCta: i === narrations.length - 1,
    })),
  };
}

function jsonRequest(body: unknown) {
  return new Request(`http://localhost/api/projects/${PROJECT_ROW_FIXTURE.id}/revisions/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

function supabaseWith(overrides: {
  projects?: unknown;
  references?: unknown;
  style_analyses?: unknown;
  revisions?: unknown;
  scenes?: unknown;
}) {
  const projectsData = "projects" in overrides ? overrides.projects : PROJECT_ROW_FIXTURE;
  const referencesData = "references" in overrides ? overrides.references : [REFERENCE_ROW_FIXTURE];
  const styleAnalysesData = "style_analyses" in overrides ? overrides.style_analyses : STYLE_ANALYSIS_ROW;
  const revisionsData =
    "revisions" in overrides
      ? overrides.revisions
      : {
          id: "rev-1",
          project_id: PROJECT_ROW_FIXTURE.id,
          parent_revision_id: null,
          revision_number: 1,
          creative_brief: VALID_CREATIVE_AND_OUTLINE.creativeBrief,
          outline: VALID_CREATIVE_AND_OUTLINE.outline,
          script: {},
          storyboard: {},
          target_duration_ms: PROJECT_ROW_FIXTURE.target_duration_ms,
          estimated_duration_ms: PROJECT_ROW_FIXTURE.target_duration_ms,
          actual_duration_ms: null,
          created_by: "ai",
          created_at: "2026-01-03T00:00:00.000Z",
        };
  const scenesData =
    "scenes" in overrides
      ? overrides.scenes
      : [
          {
            id: "scene-1",
            scene_index: 0,
            start_ms: 0,
            end_ms: 10000,
            narration: "n",
            visual_instruction: "v",
            overlay_text: null,
            transition: null,
            asset_requirements: [],
          },
        ];

  return createFakeSupabaseClient({
    user: { id: PROJECT_ROW_FIXTURE.user_id },
    results: {
      projects: { data: projectsData, error: null },
      references: { data: referencesData, error: null },
      style_analyses: { data: styleAnalysesData, error: null },
      revisions: { data: revisionsData, error: null },
      scenes: { data: scenesData, error: null },
    },
  });
}

beforeEach(() => {
  vi.mocked(createClient).mockReset();
  vi.mocked(createClaudeProvider).mockReset();
});

describe("POST /api/projects/:id/revisions/generate", () => {
  it("returns 401 when unauthenticated", async () => {
    const supabase = createFakeSupabaseClient({ user: null, result: { data: null, error: null } });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({}), { params });
    expect(response.status).toBe(401);
  });

  it("returns 404 when the project is not owned by the caller", async () => {
    const supabase = supabaseWith({ projects: null });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({}), { params });
    expect(response.status).toBe(404);
  });

  it("returns 400 when there is no reference to base generation on", async () => {
    const supabase = supabaseWith({ references: [] });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({}), { params });
    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.error.code).toBe("REFERENCE_NOT_FOUND");
  });

  it("returns 400 when the reference has not been style-analyzed yet", async () => {
    const supabase = supabaseWith({ style_analyses: null });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({}), { params });
    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.error.code).toBe("STYLE_ANALYSIS_REQUIRED");
  });

  it("returns 502 when the LLM call fails", async () => {
    const supabase = supabaseWith({});
    vi.mocked(createClient).mockResolvedValue(supabase as never);
    vi.mocked(createClaudeProvider).mockReturnValue({
      generateStructured: vi.fn().mockRejectedValue(new LlmGenerationError("boom")),
    });

    const response = await POST(jsonRequest({}), { params });
    const body = await response.json();
    expect(response.status).toBe(502);
    expect(body.error.code).toBe("GENERATION_FAILED");
  });

  it("returns 422 when generated narration verbatim-copies the reference transcript", async () => {
    const longVerbatim = "今日は誰も教えてくれない副業の始め方について徹底的に解説していきます";
    const supabase = supabaseWith({
      references: [{ ...REFERENCE_ROW_FIXTURE, transcript_text: longVerbatim }],
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const generateStructured = vi
      .fn()
      .mockResolvedValueOnce(VALID_CREATIVE_AND_OUTLINE)
      .mockResolvedValueOnce(validScriptAndStoryboard([longVerbatim, "本編です", "CTAです"]));
    vi.mocked(createClaudeProvider).mockReturnValue({ generateStructured });

    const response = await POST(jsonRequest({}), { params });
    const body = await response.json();
    expect(response.status).toBe(422);
    expect(body.error.code).toBe("SIMILARITY_GUARD_TRIGGERED");
  });

  it("generates and saves a revision whose scene durations sum to the target duration exactly", async () => {
    const supabase = supabaseWith({});
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const generateStructured = vi
      .fn()
      .mockResolvedValueOnce(VALID_CREATIVE_AND_OUTLINE)
      .mockResolvedValueOnce(validScriptAndStoryboard(["フックです", "本編です", "CTAです"]));
    vi.mocked(createClaudeProvider).mockReturnValue({ generateStructured });

    const response = await POST(jsonRequest({}), { params });
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.revision.id).toBe("rev-1");

    const revisionsBuilder = supabase.__buildersByTable.get("revisions") as {
      __insertPayload: { target_duration_ms: number; estimated_duration_ms: number };
    };
    // estimated_duration_ms must equal target_duration_ms exactly — this is
    // the deterministic normalizeSceneTimings guarantee, not an LLM promise.
    expect(revisionsBuilder.__insertPayload.estimated_duration_ms).toBe(
      revisionsBuilder.__insertPayload.target_duration_ms,
    );

    const scenesBuilder = supabase.__buildersByTable.get("scenes") as {
      __insertPayload: Array<{ start_ms: number; end_ms: number }>;
    };
    expect(scenesBuilder.__insertPayload).toHaveLength(3);
    const totalMs =
      scenesBuilder.__insertPayload[scenesBuilder.__insertPayload.length - 1]!.end_ms -
      scenesBuilder.__insertPayload[0]!.start_ms;
    expect(totalMs).toBe(PROJECT_ROW_FIXTURE.target_duration_ms);

    const projectsBuilder = supabase.__buildersByTable.get("projects") as {
      __updatePayload: { current_revision_id: string };
    };
    expect(projectsBuilder.__updatePayload.current_revision_id).toBe("rev-1");
  });
});
