import { NextResponse, type NextRequest } from "next/server";
import { createProjectSchema } from "@ai-video-studio/schemas";
import { createClient } from "@/lib/supabase/server";
import { createProject, listProjects } from "@/lib/projects/queries";
import { apiError, unauthorized } from "@/lib/api/response";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return unauthorized();

  const projects = await listProjects(supabase);
  return NextResponse.json({ projects });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return unauthorized();

  const body = await request.json().catch(() => null);
  const parsed = createProjectSchema.safeParse(body);

  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "入力内容を確認してください",
    );
  }

  const project = await createProject(supabase, user.id, parsed.data);
  return NextResponse.json({ project }, { status: 201 });
}
