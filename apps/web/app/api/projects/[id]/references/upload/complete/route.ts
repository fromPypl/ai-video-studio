import { NextResponse, type NextRequest } from "next/server";
import { uploadCompleteSchema } from "@ai-video-studio/schemas";
import { createClient } from "@/lib/supabase/server";
import { getProject } from "@/lib/projects/queries";
import { getOwnedAsset, updateAssetStatus } from "@/lib/assets/queries";
import { readObjectPrefix, removeUploadedObject } from "@/lib/uploads/storage";
import { matchesDeclaredMimeType } from "@/lib/uploads/mime-sniff";
import { createUploadedVideoReference } from "@/lib/references/queries";
import { apiError, notFound, unauthorized } from "@/lib/api/response";

type RouteContext = { params: Promise<{ id: string }> };

const SNIFF_BYTES = 64;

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
  // uploadCompleteSchema requires rightsAttested === true — a missing or
  // false value is rejected here, before the upload is ever finalized
  // (AT-04: "rightsAttestedがfalseならupload完了処理を拒否する").
  const parsed = uploadCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "入力内容を確認してください");
  }

  // RLS scopes getOwnedAsset to the caller's own assets, so an id
  // belonging to another user (or a typo) comes back null here — treated
  // as 404, same defense-in-depth pattern as projects.
  const asset = await getOwnedAsset(supabase, parsed.data.fileId);
  if (!asset || asset.projectId !== id) return notFound();

  if (asset.status !== "pending_upload") {
    return apiError(409, "UPLOAD_ALREADY_FINALIZED", "このアップロードは既に処理済みです");
  }

  // MIME sniff: verify the actual uploaded bytes match the declared
  // mime type, rather than trusting the client-supplied Content-Type
  // (AT-11 — an mp4 extension whose content is really something else).
  let prefix: Buffer;
  try {
    prefix = await readObjectPrefix(supabase, asset.storagePath, SNIFF_BYTES);
  } catch {
    return apiError(502, "UPLOAD_READ_FAILED", "アップロードされたファイルを確認できませんでした");
  }

  if (!matchesDeclaredMimeType(prefix, asset.mimeType)) {
    await updateAssetStatus(supabase, asset.id, "rejected");
    await removeUploadedObject(supabase, asset.storagePath).catch(() => {
      // best-effort cleanup; the row is already marked rejected either way
    });
    return apiError(
      400,
      "UNSUPPORTED_FILE_TYPE",
      "アップロードされたファイルの内容が拡張子/形式と一致しません",
      "対応形式（mp4 / mov / webm）の動画ファイルを再度アップロードしてください。",
    );
  }

  await updateAssetStatus(supabase, asset.id, "ready");
  const reference = await createUploadedVideoReference(supabase, id, asset.id);

  return NextResponse.json({ reference }, { status: 201 });
}
