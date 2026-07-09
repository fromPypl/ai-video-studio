import { describe, expect, it } from "vitest";
import {
  createProject,
  getProject,
  listProjects,
  softDeleteProject,
  updateProject,
} from "@/lib/projects/queries";
import { createFakeSupabaseClient, PROJECT_ROW_FIXTURE } from "@/test/fake-supabase";

describe("project queries", () => {
  it("maps DB rows (snake_case) to the camelCase Project shape", async () => {
    const supabase = createFakeSupabaseClient({
      result: { data: [PROJECT_ROW_FIXTURE], error: null },
    });

    const projects = await listProjects(supabase as never);

    expect(projects).toEqual([
      {
        id: PROJECT_ROW_FIXTURE.id,
        userId: PROJECT_ROW_FIXTURE.user_id,
        title: "テストproject",
        platform: "tiktok",
        aspectRatio: "9:16",
        targetDurationMs: 30_000,
        language: "ja",
        purpose: "商品理解",
        audience: "20代会社員",
        topic: "新しいタスク管理アプリ",
        cta: "無料登録",
        brandTone: "率直で軽快",
        prohibitedTerms: [],
        status: "draft",
        currentRevisionId: null,
        createdAt: PROJECT_ROW_FIXTURE.created_at,
        updatedAt: PROJECT_ROW_FIXTURE.updated_at,
      },
    ]);
  });

  it("returns null from getProject when RLS/the row filter excludes the row", async () => {
    // Simulates another user's project: RLS makes the row invisible, so the
    // query builder resolves with no data, and the app layer must treat
    // this as a plain not-found rather than throwing.
    const supabase = createFakeSupabaseClient({ result: { data: null, error: null } });

    const project = await getProject(supabase as never, "someone-elses-project-id");

    expect(project).toBeNull();
  });

  it("scopes createProject inserts to the authenticated user's id", async () => {
    const supabase = createFakeSupabaseClient({
      result: { data: PROJECT_ROW_FIXTURE, error: null },
    });

    await createProject(supabase as never, PROJECT_ROW_FIXTURE.user_id, {
      title: "テストproject",
      platform: "tiktok",
      aspectRatio: "9:16",
      targetDurationMs: 30_000,
      language: "ja",
      purpose: "商品理解",
      audience: "20代会社員",
      topic: "新しいタスク管理アプリ",
      cta: "無料登録",
      brandTone: "率直で軽快",
      prohibitedTerms: [],
    });

    const builder = supabase.__builder as { __insertPayload: { user_id: string } };
    expect(builder.__insertPayload.user_id).toBe(PROJECT_ROW_FIXTURE.user_id);
  });

  it("returns null from updateProject and softDeleteProject when no row matched", async () => {
    const supabase = createFakeSupabaseClient({ result: { data: null, error: null } });

    await expect(updateProject(supabase as never, "missing-id", { title: "x" })).resolves.toBeNull();
    await expect(softDeleteProject(supabase as never, "missing-id")).resolves.toBe(false);
  });
});
