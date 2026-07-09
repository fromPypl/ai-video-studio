import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabaseClient, PROJECT_ROW_FIXTURE, ASSET_ROW_FIXTURE } from "@/test/fake-supabase";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

const { createClient } = await import("@/lib/supabase/server");
const { POST } = await import("@/app/api/projects/[id]/references/upload/init/route");

const params = Promise.resolve({ id: PROJECT_ROW_FIXTURE.id });

function jsonRequest(body: unknown) {
  return new Request(`http://localhost/api/projects/${PROJECT_ROW_FIXTURE.id}/references/upload/init`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

const validBody = { fileName: "clip.mp4", mimeType: "video/mp4", sizeBytes: 1000 };

beforeEach(() => vi.mocked(createClient).mockReset());

describe("POST /api/projects/:id/references/upload/init", () => {
  it("returns 401 when unauthenticated", async () => {
    const supabase = createFakeSupabaseClient({ user: null, result: { data: null, error: null } });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest(validBody), { params });
    expect(response.status).toBe(401);
  });

  it("returns 404 when the project is not owned by the caller", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: "someone-else" },
      results: { projects: { data: null, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest(validBody), { params });
    expect(response.status).toBe(404);
  });

  it("rejects a disallowed mime type", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: { projects: { data: PROJECT_ROW_FIXTURE, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(
      jsonRequest({ fileName: "clip.exe", mimeType: "application/x-msdownload", sizeBytes: 1000 }),
      { params },
    );
    expect(response.status).toBe(400);
  });

  it("rejects a file over the size limit", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: { projects: { data: PROJECT_ROW_FIXTURE, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(
      jsonRequest({ fileName: "clip.mp4", mimeType: "video/mp4", sizeBytes: 600_000_000 }),
      { params },
    );
    expect(response.status).toBe(400);
  });

  it("creates a pending_upload asset owned by the caller and returns a signed upload URL", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: {
        projects: { data: PROJECT_ROW_FIXTURE, error: null },
        assets: { data: ASSET_ROW_FIXTURE, error: null },
      },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest(validBody), { params });
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.fileId).toBe(ASSET_ROW_FIXTURE.id);
    expect(body.path).toBeDefined();
    expect(body.token).toBeDefined();

    const insertPayload = supabase.__buildersByTable.get("assets") as {
      __insertPayload: {
        owner_user_id: string;
        project_id: string;
        mime_type: string;
        status: string;
        storage_path: string;
      };
    };
    expect(insertPayload.__insertPayload.owner_user_id).toBe(PROJECT_ROW_FIXTURE.user_id);
    expect(insertPayload.__insertPayload.project_id).toBe(PROJECT_ROW_FIXTURE.id);
    expect(insertPayload.__insertPayload.mime_type).toBe("video/mp4");
    expect(insertPayload.__insertPayload.status).toBe("pending_upload");
    // Random storage key must live under the uploading user's own folder,
    // which the storage.objects RLS policies rely on.
    expect(insertPayload.__insertPayload.storage_path.startsWith(`${PROJECT_ROW_FIXTURE.user_id}/`)).toBe(
      true,
    );
  });
});
