import { NextResponse, type NextRequest } from "next/server";
import { sanitizeRedirectPath, syncAuthUserRecord } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = sanitizeRedirectPath(searchParams.get("next"));
  const errorParam =
    searchParams.get("error_description") || searchParams.get("error");

  if (errorParam) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(errorParam)}`
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(
        "Missing OAuth authorization code."
      )}`
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(
        error?.message || "Unable to complete Google sign-in."
      )}`
    );
  }

  try {
    const appUser = await syncAuthUserRecord(data.user);
    const destination = appUser.onboardingCompleted ? nextPath : "/onboarding";
    return NextResponse.redirect(`${origin}${destination}`);
  } catch (err) {
    console.error("Failed syncing user after OAuth callback:", err);
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(
        "Signed in, but failed to initialize your application profile."
      )}`
    );
  }
}
