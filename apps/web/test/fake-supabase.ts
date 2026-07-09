import { vi } from "vitest";

type QueryResult = { data: unknown; error: unknown };

// Minimal stand-in for the Supabase Postgrest query builder. Covers every
// chain shape this codebase's lib/**/queries.ts files issue, including
// chains with no explicit terminal method (e.g. `.update(...).eq(...)` or
// `.select(...).order(...)` awaited directly) — real Postgrest builders are
// thenable at every step, so `.then` is implemented here too rather than
// only on `single`/`maybeSingle`. `order`/`limit` are chainable, not
// terminal — `.order().limit().maybeSingle()` is a real shape this codebase
// uses (see lib/revisions/queries.ts), so they must return `this` like
// `select`/`eq` do, not resolve a Promise directly.
export function createFakeQueryBuilder(result: QueryResult) {
  const builder: Record<string, unknown> = {};
  const chainable = ["select", "eq", "is", "in", "limit", "order"];

  for (const method of chainable) {
    builder[method] = vi.fn(() => builder);
  }

  builder.insert = vi.fn((payload: unknown) => {
    builder.__insertPayload = payload;
    return builder;
  });
  builder.update = vi.fn((payload: unknown) => {
    builder.__updatePayload = payload;
    return builder;
  });
  builder.single = vi.fn(() => Promise.resolve(result));
  builder.maybeSingle = vi.fn(() => Promise.resolve(result));
  builder.then = (
    onFulfilled?: ((value: QueryResult) => unknown) | null,
    onRejected?: ((reason: unknown) => unknown) | null,
  ) => Promise.resolve(result).then(onFulfilled, onRejected);

  return builder;
}

type StorageOverrides = {
  createSignedUploadUrl?: ReturnType<typeof vi.fn>;
  createSignedUrl?: ReturnType<typeof vi.fn>;
  remove?: ReturnType<typeof vi.fn>;
};

export function createFakeSupabaseClient(opts: {
  user?: { id: string; email?: string } | null;
  // Single shared result for every table (Sprint 1 style — sufficient
  // when a test only ever touches one table).
  result?: QueryResult;
  // Per-table results, for tests spanning multiple tables in one request
  // (e.g. the references API touches `projects` for the ownership check
  // and `references`/`assets` for the actual operation).
  results?: Record<string, QueryResult>;
  storage?: StorageOverrides;
}) {
  const buildersByTable = new Map<string, ReturnType<typeof createFakeQueryBuilder>>();
  let lastBuilder: ReturnType<typeof createFakeQueryBuilder> | undefined;

  const from = vi.fn((table: string) => {
    if (!buildersByTable.has(table)) {
      const result = opts.results?.[table] ?? opts.result ?? { data: null, error: null };
      buildersByTable.set(table, createFakeQueryBuilder(result));
    }
    lastBuilder = buildersByTable.get(table)!;
    return lastBuilder;
  });

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: opts.user ?? null }, error: null }),
    },
    from,
    storage: {
      from: vi.fn(() => ({
        createSignedUploadUrl:
          opts.storage?.createSignedUploadUrl ??
          vi.fn().mockResolvedValue({ data: { path: "fake-path", token: "fake-token" }, error: null }),
        createSignedUrl:
          opts.storage?.createSignedUrl ??
          vi
            .fn()
            .mockResolvedValue({ data: { signedUrl: "https://example.invalid/signed" }, error: null }),
        remove: opts.storage?.remove ?? vi.fn().mockResolvedValue({ data: null, error: null }),
      })),
    },
    __buildersByTable: buildersByTable,
    get __builder() {
      return lastBuilder;
    },
  };
}

export const PROJECT_ROW_FIXTURE = {
  id: "11111111-1111-1111-1111-111111111111",
  user_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  title: "テストproject",
  platform: "tiktok",
  aspect_ratio: "9:16",
  target_duration_ms: 30_000,
  language: "ja",
  purpose: "商品理解",
  audience: "20代会社員",
  topic: "新しいタスク管理アプリ",
  cta: "無料登録",
  brand_tone: "率直で軽快",
  prohibited_terms: [],
  status: "draft",
  current_revision_id: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

export const REFERENCE_ROW_FIXTURE = {
  id: "22222222-2222-2222-2222-222222222222",
  project_id: PROJECT_ROW_FIXTURE.id,
  type: "youtube_url",
  original_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  canonical_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  platform: "youtube",
  features_to_reference: ["hook"],
  metadata: { title: "Test Video" },
  transcript_text: null,
  uploaded_file_id: null,
  rights_attested: false,
  rights_attested_at: null,
  analysis_status: "metadata_only",
  created_at: "2026-01-01T00:00:00.000Z",
};

export const ASSET_ROW_FIXTURE = {
  id: "33333333-3333-3333-3333-333333333333",
  project_id: PROJECT_ROW_FIXTURE.id,
  owner_user_id: PROJECT_ROW_FIXTURE.user_id,
  storage_path: `${PROJECT_ROW_FIXTURE.user_id}/some-random-key.mp4`,
  mime_type: "video/mp4",
  size_bytes: 12_345,
  status: "pending_upload",
};
