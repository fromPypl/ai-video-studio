import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabaseClient, PROJECT_ROW_FIXTURE, REFERENCE_ROW_FIXTURE } from "@/test/fake-supabase";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/lib/providers", () => {
  class MetadataUnavailableError extends Error {}
  return {
    getMetadataProvider: vi.fn(),
    MetadataUnavailableError,
  };
});

const { createClient } = await import("@/lib/supabase/server");
const { getMetadataProvider, MetadataUnavailableError } = await import("@/lib/providers");
const { POST } = await import("@/app/api/projects/[id]/references/url/route");

const params = Promise.resolve({ id: PROJECT_ROW_FIXTURE.id });

function jsonRequest(body: unknown) {
  return new Request(`http://localhost/api/projects/${PROJECT_ROW_FIXTURE.id}/references/url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

beforeEach(() => {
  vi.mocked(createClient).mockReset();
  vi.mocked(getMetadataProvider).mockReset();
});

describe("POST /api/projects/:id/references/url", () => {
  it("returns 401 when unauthenticated", async () => {
    const supabase = createFakeSupabaseClient({ user: null, result: { data: null, error: null } });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({ url: "https://www.youtube.com/watch?v=x" }), { params });
    expect(response.status).toBe(401);
  });

  it("returns 404 when the project is not owned by the caller (RLS-filtered)", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: "someone-else" },
      results: { projects: { data: null, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({ url: "https://www.youtube.com/watch?v=x" }), { params });
    expect(response.status).toBe(404);
  });

  it("returns 400 for a malformed URL", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: { projects: { data: PROJECT_ROW_FIXTURE, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({ url: "not a url" }), { params });
    expect(response.status).toBe(400);
  });

  it("returns 400 URL_NOT_SUPPORTED for a recognized-but-unsupported host (e.g. Vimeo)", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: { projects: { data: PROJECT_ROW_FIXTURE, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({ url: "https://vimeo.com/12345" }), { params });
    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.error.code).toBe("URL_NOT_SUPPORTED");
    expect(getMetadataProvider).not.toHaveBeenCalled();
  });

  it("creates a metadata_only reference and never touches a video-download endpoint when metadata succeeds", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: {
        projects: { data: PROJECT_ROW_FIXTURE, error: null },
        references: { data: REFERENCE_ROW_FIXTURE, error: null },
      },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const fetchMetadata = vi.fn().mockResolvedValue({
      platform: "youtube",
      videoId: "dQw4w9WgXcQ",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      title: "Test",
      authorName: "Channel",
      thumbnailUrl: null,
      embeddable: true,
    });
    vi.mocked(getMetadataProvider).mockReturnValue({ supports: () => true, fetch: fetchMetadata });

    const response = await POST(
      jsonRequest({ url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", featuresToReference: ["hook"] }),
      { params },
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.guidance).toBeNull();
    expect(fetchMetadata).toHaveBeenCalledTimes(1);

    const insertPayload = supabase.__buildersByTable.get("references") as {
      __insertPayload: { analysis_status: string };
    };
    expect(insertPayload.__insertPayload.analysis_status).toBe("metadata_only");
  });

  it("still creates the reference AND returns guidance when metadata is unavailable (AT-03)", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: {
        projects: { data: PROJECT_ROW_FIXTURE, error: null },
        references: { data: { ...REFERENCE_ROW_FIXTURE, analysis_status: "insufficient" }, error: null },
      },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const fetchMetadata = vi.fn().mockRejectedValue(new MetadataUnavailableError("embedding disabled"));
    vi.mocked(getMetadataProvider).mockReturnValue({ supports: () => true, fetch: fetchMetadata });

    const response = await POST(
      jsonRequest({ url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }),
      { params },
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.reference).toBeDefined();
    expect(body.guidance.code).toBe("REFERENCE_INFORMATION_INSUFFICIENT");
    expect(body.guidance.action).toContain("字幕");

    const insertPayload = supabase.__buildersByTable.get("references") as {
      __insertPayload: { analysis_status: string };
    };
    expect(insertPayload.__insertPayload.analysis_status).toBe("insufficient");
  });
});
