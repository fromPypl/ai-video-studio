import { NextResponse, type NextRequest } from "next/server";
import { updateProjectSchema } from "@ai-video-studio/schemas";
import { createClient } from "@/lib/supabase/server";
import { getProject, softDeleteProject, updateProject } from "@/lib/projects/queries";
import { apiError, notFound, unauthorized } from "@/lib/api/response";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return unauthorized();

  const project = await getProject(supabase, id);
  if (!project) return notFound();

  return NextResponse.json({ project });
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return unauthorized();

  const body = await request.json().catch(() => null);
  const parsed = updateProjectSchema.safeParse(body);

  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "入力内容を確認してください",
    );
  }

  const project = await updateProject(supabase, id, parsed.data);
  if (!project) return notFound();

  return NextResponse.json({ project });
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return unauthorized();

  const deleted = await softDeleteProject(supabase, id);
  if (!deleted) return notFound();

  return new NextResponse(null, { status: 204 });
}
