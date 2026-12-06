import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { sanitizeRedirectPath, syncAuthUserRecord } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextPath = sanitizeRedirectPath(searchParams.get("next"));
  const errorParam =
    searchParams.get("error_description") || searchParams.get("error");

  if (errorParam) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(errorParam)}`
    );
  }

  const supabase = await createSupabaseServerClient();
  let authUser = null;

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(
          error?.message || "Unable to complete sign-in."
        )}`
      );
    }
    authUser = data.user;
  } else if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (error || !data.user) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(
          error?.message || "Unable to verify email confirmation link."
        )}`
      );
    }
    authUser = data.user;
  } else {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(
        "Missing authorization code or verification token."
      )}`
    );
  }

  try {
    const appUser = await syncAuthUserRecord(authUser);
    const destination = appUser.onboardingCompleted ? nextPath : "/onboarding";
    return NextResponse.redirect(`${origin}${destination}`);
  } catch (err) {
    console.error("Failed syncing user after auth callback:", err);
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(
        "Signed in, but failed to initialize your application profile."
      )}`
    );
  }
}
