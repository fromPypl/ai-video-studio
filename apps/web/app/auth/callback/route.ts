import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Handles Supabase email confirmation / magic-link style redirects.
// Local dev disables email confirmation (see supabase/config.toml), but
// production Supabase projects still send users through this route.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/projects";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login`);
}
