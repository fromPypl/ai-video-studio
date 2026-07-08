import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabaseClient, PROJECT_ROW_FIXTURE } from "@/test/fake-supabase";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

const { createClient } = await import("@/lib/supabase/server");
const { GET, POST } = await import("@/app/api/projects/route");

const validBody = {
  title: "テストproject",
  platform: "tiktok",
  aspectRatio: "9:16",
  targetDurationMs: 30_000,
  purpose: "商品理解",
  audience: "20代会社員",
  topic: "新しいタスク管理アプリ",
};

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

beforeEach(() => {
  vi.mocked(createClient).mockReset();
});

describe("GET /api/projects", () => {
  it("returns 401 when there is no authenticated user", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({ user: null, result: { data: [], error: null } }) as never,
    );

    const response = await GET();

    expect(response.status).toBe(401);
  });

  it("returns the caller's projects when authenticated", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({
        user: { id: PROJECT_ROW_FIXTURE.user_id },
        result: { data: [PROJECT_ROW_FIXTURE], error: null },
      }) as never,
    );

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.projects).toHaveLength(1);
    expect(body.projects[0].id).toBe(PROJECT_ROW_FIXTURE.id);
  });
});

describe("POST /api/projects", () => {
  it("returns 401 when there is no authenticated user", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({ user: null, result: { data: null, error: null } }) as never,
    );

    const response = await POST(jsonRequest(validBody));

    expect(response.status).toBe(401);
  });

  it("returns 400 with a Zod validation error for an invalid payload", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({
        user: { id: PROJECT_ROW_FIXTURE.user_id },
        result: { data: null, error: null },
      }) as never,
    );

    const response = await POST(jsonRequest({ ...validBody, title: "" }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("creates a project owned by the authenticated user", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({
        user: { id: PROJECT_ROW_FIXTURE.user_id },
        result: { data: PROJECT_ROW_FIXTURE, error: null },
      }) as never,
    );

    const response = await POST(jsonRequest(validBody));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.project.userId).toBe(PROJECT_ROW_FIXTURE.user_id);
  });
});
