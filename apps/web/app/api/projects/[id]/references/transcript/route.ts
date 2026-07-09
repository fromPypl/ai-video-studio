import { NextResponse, type NextRequest } from "next/server";
import { transcriptReferenceSchema } from "@ai-video-studio/schemas";
import { createClient } from "@/lib/supabase/server";
import { getProject } from "@/lib/projects/queries";
import { createTranscriptReference } from "@/lib/references/queries";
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
  // transcriptReferenceSchema requires rightsAttested === true, so a
  // missing/false value is rejected here as a 400 before any row is
  // written — the rights confirmation is enforced server-side, not just
  // disabled in the UI.
  const parsed = transcriptReferenceSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "入力内容を確認してください");
  }

  const reference = await createTranscriptReference(supabase, id, {
    text: parsed.data.text,
    sourceLabel: parsed.data.sourceLabel,
  });

  return NextResponse.json({ reference }, { status: 201 });
}
