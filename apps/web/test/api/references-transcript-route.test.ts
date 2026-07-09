import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabaseClient, PROJECT_ROW_FIXTURE, REFERENCE_ROW_FIXTURE } from "@/test/fake-supabase";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

const { createClient } = await import("@/lib/supabase/server");
const { POST } = await import("@/app/api/projects/[id]/references/transcript/route");

const params = Promise.resolve({ id: PROJECT_ROW_FIXTURE.id });

function jsonRequest(body: unknown) {
  return new Request(`http://localhost/api/projects/${PROJECT_ROW_FIXTURE.id}/references/transcript`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

beforeEach(() => vi.mocked(createClient).mockReset());

describe("POST /api/projects/:id/references/transcript", () => {
  it("returns 401 when unauthenticated", async () => {
    const supabase = createFakeSupabaseClient({ user: null, result: { data: null, error: null } });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({ text: "hello", rightsAttested: true }), { params });
    expect(response.status).toBe(401);
  });

  it("returns 404 when the project is not owned by the caller", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: "someone-else" },
      results: { projects: { data: null, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({ text: "hello", rightsAttested: true }), { params });
    expect(response.status).toBe(404);
  });

  it("rejects rightsAttested: false with 400 (server-side enforcement, not just a disabled UI button)", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: { projects: { data: PROJECT_ROW_FIXTURE, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({ text: "hello", rightsAttested: false }), { params });
    expect(response.status).toBe(400);
  });

  it("rejects a missing rightsAttested field", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: { projects: { data: PROJECT_ROW_FIXTURE, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({ text: "hello" }), { params });
    expect(response.status).toBe(400);
  });

  it("rejects empty transcript text", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: { projects: { data: PROJECT_ROW_FIXTURE, error: null } },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(jsonRequest({ text: "", rightsAttested: true }), { params });
    expect(response.status).toBe(400);
  });

  it("creates a reference with rights_attested=true when valid", async () => {
    const supabase = createFakeSupabaseClient({
      user: { id: PROJECT_ROW_FIXTURE.user_id },
      results: {
        projects: { data: PROJECT_ROW_FIXTURE, error: null },
        references: {
          data: { ...REFERENCE_ROW_FIXTURE, type: "pasted_transcript", rights_attested: true },
          error: null,
        },
      },
    });
    vi.mocked(createClient).mockResolvedValue(supabase as never);

    const response = await POST(
      jsonRequest({ text: "書き起こしテキスト", rightsAttested: true, sourceLabel: "自分でメモした字幕" }),
      { params },
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.reference.rightsAttested).toBe(true);

    const insertPayload = supabase.__buildersByTable.get("references") as {
      __insertPayload: { rights_attested: boolean; transcript_text: string };
    };
    expect(insertPayload.__insertPayload.rights_attested).toBe(true);
    expect(insertPayload.__insertPayload.transcript_text).toBe("書き起こしテキスト");
  });
});
