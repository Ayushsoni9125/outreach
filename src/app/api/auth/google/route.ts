import { NextResponse, type NextRequest } from "next/server";
import { sanitizeRedirectPath } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const nextPath = sanitizeRedirectPath(searchParams.get("next"));

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/callback?next=${encodeURIComponent(nextPath)}`,
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error || !data?.url) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(
        error?.message || "Failed to initiate Google sign-in."
      )}`
    );
  }

  return NextResponse.redirect(data.url);
}
