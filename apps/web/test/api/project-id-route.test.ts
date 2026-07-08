import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeSupabaseClient, PROJECT_ROW_FIXTURE } from "@/test/fake-supabase";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

const { createClient } = await import("@/lib/supabase/server");
const { GET, PATCH, DELETE } = await import("@/app/api/projects/[id]/route");

const OTHER_USER_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const params = Promise.resolve({ id: PROJECT_ROW_FIXTURE.id });

function getRequest() {
  return new Request(`http://localhost/api/projects/${PROJECT_ROW_FIXTURE.id}`) as never;
}

function patchRequest(body: unknown) {
  return new Request(`http://localhost/api/projects/${PROJECT_ROW_FIXTURE.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

beforeEach(() => {
  vi.mocked(createClient).mockReset();
});

describe("GET /api/projects/:id", () => {
  it("returns 401 when unauthenticated", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({ user: null, result: { data: null, error: null } }) as never,
    );

    const response = await GET(getRequest(), { params });
    expect(response.status).toBe(401);
  });

  it("returns 404 (not 403) for another user's project, since RLS hides the row (AT-09)", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({
        user: { id: OTHER_USER_ID },
        result: { data: null, error: null }, // RLS makes the row invisible
      }) as never,
    );

    const response = await GET(getRequest(), { params });
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe("PROJECT_NOT_FOUND");
  });

  it("returns the project for its owner", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({
        user: { id: PROJECT_ROW_FIXTURE.user_id },
        result: { data: PROJECT_ROW_FIXTURE, error: null },
      }) as never,
    );

    const response = await GET(getRequest(), { params });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.project.id).toBe(PROJECT_ROW_FIXTURE.id);
  });
});

describe("PATCH /api/projects/:id", () => {
  it("returns 400 for an invalid payload", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({
        user: { id: PROJECT_ROW_FIXTURE.user_id },
        result: { data: null, error: null },
      }) as never,
    );

    const response = await PATCH(patchRequest({ title: "" }), { params });
    expect(response.status).toBe(400);
  });

  it("returns 404 when the row is not owned by the caller", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({
        user: { id: OTHER_USER_ID },
        result: { data: null, error: null },
      }) as never,
    );

    const response = await PATCH(patchRequest({ title: "新しい名前" }), { params });
    expect(response.status).toBe(404);
  });

  it("applies the rename for the owner", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({
        user: { id: PROJECT_ROW_FIXTURE.user_id },
        result: { data: { ...PROJECT_ROW_FIXTURE, title: "新しい名前" }, error: null },
      }) as never,
    );

    const response = await PATCH(patchRequest({ title: "新しい名前" }), { params });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.project.title).toBe("新しい名前");
  });
});

describe("DELETE /api/projects/:id", () => {
  it("returns 404 when no row was deleted", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({
        user: { id: OTHER_USER_ID },
        result: { data: null, error: null },
      }) as never,
    );

    const response = await DELETE(getRequest(), { params });
    expect(response.status).toBe(404);
  });

  it("returns 204 when the owner's project is soft-deleted", async () => {
    vi.mocked(createClient).mockResolvedValue(
      createFakeSupabaseClient({
        user: { id: PROJECT_ROW_FIXTURE.user_id },
        result: { data: { id: PROJECT_ROW_FIXTURE.id }, error: null },
      }) as never,
    );

    const response = await DELETE(getRequest(), { params });
    expect(response.status).toBe(204);
  });
});
