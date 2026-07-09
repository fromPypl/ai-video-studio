import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProject } from "@/lib/projects/queries";
import { listRevisions } from "@/lib/revisions/queries";
import { notFound, unauthorized } from "@/lib/api/response";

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

  const revisions = await listRevisions(supabase, id);
  return NextResponse.json({ revisions });
}
