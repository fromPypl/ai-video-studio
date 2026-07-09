import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFakeSupabaseClient,
  PROJECT_ROW_FIXTURE,
  ASSET_ROW_FIXTURE,
  REFERENCE_ROW_FIXTURE,
} from "@/test/fake-supabase";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/lib/uploads/storage", () => ({
  readObjectPrefix: vi.fn(),
  removeUploadedObject: vi.fn(),
  UPLOADS_BUCKET: "uploads",
}));

vi.mock("@/lib/uploads/mime-sniff", () => ({
  matchesDeclaredMimeType: vi.fn(),
}));

const { createClient } = await import("@/lib/supabase/server");
const { readObjectPrefix, removeUploadedObject } = await import("@/lib/uploads/storage");
const { matchesDeclaredMimeType } = await import("@/lib/uploads/mime-sniff");
const { POST } = await import("@/app/api/projects/[id]/references/upload/complete/route");

const params = Promise.resolve({ id: PROJECT_ROW_FIXTURE.id });

function jsonRequest(body: unknown) {
  return new Request(`http://localhost/api/projects/${PROJECT_ROW_FIXTURE.id}/references/upload/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

const validBody = { fileId: ASSET_ROW_FIXTURE.id, rightsAttested: true };

beforeEach(() => {
  vi.mocked(createClient).mockReset();
  vi.mocked(readObjectPrefix).mockReset().mockResolvedValue(Buffer.from("fake-mp4-bytes"));
  vi.mocked(removeUploadedObject).mockReset().mockResolvedValue(undefined);
  vi.mocked(matchesDeclaredMimeType).mockReset().mockReturnValue(true);
});

function supabaseWith(overrides: { projects?: unknown; assets?: unknown; references?: unknown }) {
  // "in" (not `??`) so an explicit `null` override (e.g. "project not
  // found") isn't silently replaced by the default fixture — `null ?? X`
  // evaluates to `X`, which would have made the "not owned" tests
  // impossible to express.
  const projectsData = "projects" in overrides ? overrides.projects : PROJECT_ROW_FIXTURE;
  const assetsData = "assets" in overrides ? overrides.assets : ASSET_ROW_FIXTURE;
  const referencesData =
    "references" in overrides
      ? overrides.references
      : { ...REFERENCE_ROW_FIXTURE, type: "uploaded_video", rights_attested: true };

  return createFakeSupabaseClient({
    user: { id: PROJECT_ROW_FIXTURE.user_id },
    results: {
      projects: { data: projectsData, error: null },
      assets: { data: assetsData, error: null },
      references: { data: referencesData, error: null },
    },
  });
}

describe("POST /api/projects/:id/references/upload/complete", () => {
  it("returns 401 when unauthenticated", async () => {
    const supabase = createFakeSupabaseClient({ user: null, result: { data: null, error: null } });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest(validBody), { params });
    expect(response.status).toBe(401);
  });

  it("returns 404 when the project is not owned by the caller", async () => {
    const supabase = supabaseWith({ projects: null });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest(validBody), { params });
    expect(response.status).toBe(404);
  });

  it("rejects rightsAttested: false with 400 (AT-04)", async () => {
    const supabase = supabaseWith({});
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({ fileId: ASSET_ROW_FIXTURE.id, rightsAttested: false }), {
      params,
    });
    expect(response.status).toBe(400);
  });

  it("returns 404 when the asset does not belong to the caller (RLS-filtered)", async () => {
    const supabase = supabaseWith({ assets: null });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest(validBody), { params });
    expect(response.status).toBe(404);
  });

  it("returns 404 when the asset belongs to a different project", async () => {
    const supabase = supabaseWith({ assets: { ...ASSET_ROW_FIXTURE, project_id: "other-project-id" } });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest(validBody), { params });
    expect(response.status).toBe(404);
  });

  it("returns 409 when the upload was already finalized", async () => {
    const supabase = supabaseWith({ assets: { ...ASSET_ROW_FIXTURE, status: "ready" } });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest(validBody), { params });
    expect(response.status).toBe(409);
  });

  it("rejects and cleans up when the sniffed bytes don't match the declared mime type (AT-11)", async () => {
    vi.mocked(matchesDeclaredMimeType).mockReturnValue(false);
    const supabase = supabaseWith({});
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest(validBody), { params });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("UNSUPPORTED_FILE_TYPE");
    expect(removeUploadedObject).toHaveBeenCalledWith(supabase, ASSET_ROW_FIXTURE.storage_path);

    const updatePayload = supabase.__buildersByTable.get("assets") as {
      __updatePayload: { status: string };
    };
    expect(updatePayload.__updatePayload.status).toBe("rejected");
  });

  it("finalizes the asset and creates an uploaded_video reference when bytes match", async () => {
    const supabase = supabaseWith({});
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest(validBody), { params });
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.reference.type).toBe("uploaded_video");
    expect(body.reference.rightsAttested).toBe(true);
    expect(removeUploadedObject).not.toHaveBeenCalled();

    const assetUpdatePayload = supabase.__buildersByTable.get("assets") as {
      __updatePayload: { status: string };
    };
    expect(assetUpdatePayload.__updatePayload.status).toBe("ready");

    const referenceInsertPayload = supabase.__buildersByTable.get("references") as {
      __insertPayload: { type: string; uploaded_file_id: string; rights_attested: boolean };
    };
    expect(referenceInsertPayload.__insertPayload.type).toBe("uploaded_video");
    expect(referenceInsertPayload.__insertPayload.uploaded_file_id).toBe(ASSET_ROW_FIXTURE.id);
    expect(referenceInsertPayload.__insertPayload.rights_attested).toBe(true);
  });
});
