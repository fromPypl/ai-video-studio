import { NextResponse, type NextRequest } from "next/server";
import { registerUrlReferenceSchema } from "@ai-video-studio/schemas";
import { createClient } from "@/lib/supabase/server";
import { getProject } from "@/lib/projects/queries";
import { createUrlReference } from "@/lib/references/queries";
import { normalizeReferenceUrl } from "@/lib/references/url";
import { getMetadataProvider, MetadataUnavailableError } from "@/lib/providers";
import { apiError, guidance, notFound, unauthorized } from "@/lib/api/response";

type RouteContext = { params: Promise<{ id: string }> };

const INSUFFICIENT_ACTION =
  "字幕を貼り付けるか、権利を持つ動画をアップロードしてください。";

export async function POST(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return unauthorized();

  const project = await getProject(supabase, id);
  if (!project) return notFound();

  const body = await request.json().catch(() => null);
  const parsed = registerUrlReferenceSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "入力内容を確認してください");
  }

  // CLAUDE.md 3.1: never download the video/audio file itself — only
  // classify the URL and, if recognized, fetch public oEmbed metadata.
  const normalized = normalizeReferenceUrl(parsed.data.url);
  if (!normalized) {
    return apiError(
      400,
      "URL_NOT_SUPPORTED",
      "対応しているのはYouTube / TikTokのURLです。",
      INSUFFICIENT_ACTION,
    );
  }

  const provider = getMetadataProvider(new URL(normalized.canonicalUrl));

  let metadata = null;
  let analysisStatus: "metadata_only" | "insufficient" = "metadata_only";
  let insufficientMessage: string | null = null;

  if (provider) {
    try {
      metadata = await provider.fetch(new URL(normalized.canonicalUrl));
    } catch (err) {
      analysisStatus = "insufficient";
      insufficientMessage =
        err instanceof MetadataUnavailableError
          ? err.message
          : "公開メタデータを取得できませんでした。";
    }
  } else {
    // Recognized by normalizeReferenceUrl but no provider registered for
    // it — should not happen given both are kept in sync, but fail safe.
    analysisStatus = "insufficient";
    insufficientMessage = "公開メタデータを取得できませんでした。";
  }

  const reference = await createUrlReference(supabase, id, {
    originalUrl: parsed.data.url,
    featuresToReference: parsed.data.featuresToReference,
    metadata,
    platform: normalized.platform,
    canonicalUrl: normalized.canonicalUrl,
    analysisStatus,
  });

  return NextResponse.json(
    {
      reference,
      guidance:
        analysisStatus === "insufficient"
          ? guidance(
              "REFERENCE_INFORMATION_INSUFFICIENT",
              insufficientMessage ?? "URLだけでは構成分析に必要な情報を取得できませんでした。",
              INSUFFICIENT_ACTION,
            )
          : null,
    },
    { status: 201 },
  );
}
