import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getRevision } from "@/lib/revisions/queries";
import { apiError, unauthorized } from "@/lib/api/response";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return unauthorized();

  // RLS scopes revisions through project ownership, so another user's
  // revision id (or a typo) simply comes back null here — same
  // not-found-not-forbidden pattern as everywhere else (AT-09).
  const revision = await getRevision(supabase, id);
  if (!revision) {
    return apiError(404, "REVISION_NOT_FOUND", "指定されたrevisionが見つかりません");
  }

  return NextResponse.json({ revision });
}
