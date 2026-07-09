import { NextResponse, type NextRequest } from "next/server";
import { uploadInitSchema } from "@ai-video-studio/schemas";
import { createClient } from "@/lib/supabase/server";
import { getProject } from "@/lib/projects/queries";
import { createPendingUploadAsset } from "@/lib/assets/queries";
import { buildUploadStoragePath, createSignedUploadUrl } from "@/lib/uploads/storage";
import { apiError, notFound, unauthorized } from "@/lib/api/response";

type RouteContext = { params: Promise<{ id: string }> };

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
  const parsed = uploadInitSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "入力内容を確認してください");
  }

  const storagePath = buildUploadStoragePath(user.id, parsed.data.fileName);

  const asset = await createPendingUploadAsset(supabase, {
    projectId: id,
    ownerUserId: user.id,
    storagePath,
    mimeType: parsed.data.mimeType,
    sizeBytes: parsed.data.sizeBytes,
  });

  const signed = await createSignedUploadUrl(supabase, storagePath);

  return NextResponse.json(
    {
      fileId: asset.id,
      path: signed.path,
      token: signed.token,
    },
    { status: 201 },
  );
}
