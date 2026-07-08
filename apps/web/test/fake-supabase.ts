import { vi } from "vitest";

type QueryResult = { data: unknown; error: unknown };

// Minimal stand-in for the Supabase Postgrest query builder, covering only
// the chain shapes lib/projects/queries.ts actually issues. `order`,
// `single`, and `maybeSingle` are always the terminal call in that file, so
// they resolve; everything else just returns `this` to keep chaining.
export function createFakeQueryBuilder(result: QueryResult) {
  const builder: Record<string, unknown> = {};
  const chainable = ["select", "eq"];

  for (const method of chainable) {
    builder[method] = vi.fn(() => builder);
  }

  builder.is = vi.fn(() => builder);
  builder.insert = vi.fn((payload: unknown) => {
    builder.__insertPayload = payload;
    return builder;
  });
  builder.update = vi.fn((payload: unknown) => {
    builder.__updatePayload = payload;
    return builder;
  });
  builder.order = vi.fn(() => Promise.resolve(result));
  builder.single = vi.fn(() => Promise.resolve(result));
  builder.maybeSingle = vi.fn(() => Promise.resolve(result));

  return builder;
}

export function createFakeSupabaseClient(opts: {
  user?: { id: string; email?: string } | null;
  result: QueryResult;
}) {
  const builder = createFakeQueryBuilder(opts.result);
  const from = vi.fn(() => builder);

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: opts.user ?? null }, error: null }),
    },
    from,
    __builder: builder,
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
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};
