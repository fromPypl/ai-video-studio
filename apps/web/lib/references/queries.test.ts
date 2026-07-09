import { describe, expect, it } from "vitest";
import { createTranscriptReference, createUrlReference, listReferences } from "@/lib/references/queries";
import { createFakeSupabaseClient, REFERENCE_ROW_FIXTURE } from "@/test/fake-supabase";

describe("reference queries", () => {
  it("maps DB rows (snake_case) to the camelCase Reference shape", async () => {
    const supabase = createFakeSupabaseClient({
      results: { references: { data: [REFERENCE_ROW_FIXTURE], error: null } },
    });

    const references = await listReferences(supabase as never, REFERENCE_ROW_FIXTURE.project_id);

    expect(references).toEqual([
      {
        id: REFERENCE_ROW_FIXTURE.id,
        projectId: REFERENCE_ROW_FIXTURE.project_id,
        type: "youtube_url",
        originalUrl: REFERENCE_ROW_FIXTURE.original_url,
        canonicalUrl: REFERENCE_ROW_FIXTURE.canonical_url,
        platform: "youtube",
        featuresToReference: ["hook"],
        metadata: { title: "Test Video" },
        transcriptText: null,
        uploadedFileId: null,
        rightsAttested: false,
        rightsAttestedAt: null,
        analysisStatus: "metadata_only",
        createdAt: REFERENCE_ROW_FIXTURE.created_at,
      },
    ]);
  });

  it("scopes createUrlReference inserts to the given project", async () => {
    const supabase = createFakeSupabaseClient({
      results: { references: { data: REFERENCE_ROW_FIXTURE, error: null } },
    });

    await createUrlReference(supabase as never, REFERENCE_ROW_FIXTURE.project_id, {
      originalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      featuresToReference: ["hook"],
      metadata: null,
      platform: "youtube",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      analysisStatus: "metadata_only",
    });

    const builder = supabase.__buildersByTable.get("references") as {
      __insertPayload: { project_id: string; type: string };
    };
    expect(builder.__insertPayload.project_id).toBe(REFERENCE_ROW_FIXTURE.project_id);
    expect(builder.__insertPayload.type).toBe("youtube_url");
  });

  it("createTranscriptReference always sets rights_attested true with a timestamp", async () => {
    const supabase = createFakeSupabaseClient({
      results: { references: { data: REFERENCE_ROW_FIXTURE, error: null } },
    });

    await createTranscriptReference(supabase as never, REFERENCE_ROW_FIXTURE.project_id, {
      text: "こんにちは",
    });

    const builder = supabase.__buildersByTable.get("references") as {
      __insertPayload: { rights_attested: boolean; rights_attested_at: string | null };
    };
    expect(builder.__insertPayload.rights_attested).toBe(true);
    expect(builder.__insertPayload.rights_attested_at).not.toBeNull();
  });
});
