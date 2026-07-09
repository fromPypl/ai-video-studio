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
const { POST } = await import("@/app/api/projects/[id]/analyze/route");

const params = Promise.resolve({ id: PROJECT_ROW_FIXTURE.id });

const VALID_STYLE_ANALYSIS = {
  summary: "テスト要約",
  targetAudience: "20代",
  hookStyle: "驚きの数字",
  sectionStructure: [{ label: "導入", description: "フック" }],
  estimatedTempo: "fast",
  captionPolicy: "大きめ",
  audioPolicy: "BGMなし",
  emotionalArc: "驚き→納得",
  cta: null,
  reproducibleAbstractElements: ["テンポの速さ"],
  nonReproducibleSpecificElements: [],
  confidence: 0.3,
  missingInformation: ["映像は未確認"],
};

function jsonRequest(body: unknown) {
  return new Request(`http://localhost/api/projects/${PROJECT_ROW_FIXTURE.id}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

beforeEach(() => {
  vi.mocked(createClient).mockReset();
  vi.mocked(createClaudeProvider).mockReset();
});

describe("POST /api/projects/:id/analyze", () => {
  it("returns 401 when unauthenticated", async () => {
    const supabase = createFakeSupabaseClient({ user: null, result: { data: null, error: null } });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({}), { params });
    expect(response.status).toBe(401);
  });

  it("returns 404 when the project is not owned by the caller", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: "someone-else" },
      results: { projects: { data: null, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({}), { params });
    expect(response.status).toBe(404);
  });

  it("returns 400 when the project has no references at all", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: {
        projects: { data: PROJECT_ROW_FIXTURE, error: null },
        references: { data: [], error: null },
      },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({}), { params });
    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.error.code).toBe("REFERENCE_NOT_FOUND");
  });

  it("runs style analysis on the most recent reference and saves it", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: {
        projects: { data: PROJECT_ROW_FIXTURE, error: null },
        references: { data: [REFERENCE_ROW_FIXTURE], error: null },
        style_analyses: {
          data: {
            id: "44444444-4444-4444-4444-444444444444",
            reference_id: REFERENCE_ROW_FIXTURE.id,
            analysis: VALID_STYLE_ANALYSIS,
            confidence: VALID_STYLE_ANALYSIS.confidence,
            missing_information: VALID_STYLE_ANALYSIS.missingInformation,
            created_at: "2026-01-02T00:00:00.000Z",
          },
          error: null,
        },
      },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);
    vi.mocked(createClaudeProvider).mockReturnValue({
      generateStructured: vi.fn().mockResolvedValue(VALID_STYLE_ANALYSIS),
    });

    const response = await POST(jsonRequest({}), { params });
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.styleAnalysis.summary).toBe(VALID_STYLE_ANALYSIS.summary);
    expect(body.styleAnalysis.missingInformation).toEqual(VALID_STYLE_ANALYSIS.missingInformation);

    const insertPayload = supabase.__buildersByTable.get("style_analyses") as {
      __insertPayload: { reference_id: string; confidence: number };
    };
    expect(insertPayload.__insertPayload.reference_id).toBe(REFERENCE_ROW_FIXTURE.id);
    expect(insertPayload.__insertPayload.confidence).toBe(VALID_STYLE_ANALYSIS.confidence);
  });

  it("returns 502 when the LLM call fails", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: {
        projects: { data: PROJECT_ROW_FIXTURE, error: null },
        references: { data: [REFERENCE_ROW_FIXTURE], error: null },
      },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);
    vi.mocked(createClaudeProvider).mockReturnValue({
      generateStructured: vi.fn().mockRejectedValue(new LlmGenerationError("boom")),
    });

    const response = await POST(jsonRequest({}), { params });
    const body = await response.json();
    expect(response.status).toBe(502);
    expect(body.error.code).toBe("ANALYSIS_FAILED");
  });
});
