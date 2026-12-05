"use client";

import { useState } from "react";
import { ShieldCheck, AlertCircle, ArrowRight } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

interface LoginCardProps {
  nextPath: string;
  initialError?: string | null;
  reason?: string | null;
}

const REASON_MESSAGES: Record<string, string> = {
  auth_required: "Please sign in with Google to access your Outreach workspace.",
  session_expired: "Your session expired. Please sign in again to continue.",
  signed_out: "You have signed out cleanly.",
};

export function LoginCard({ nextPath, initialError, reason }: LoginCardProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  const infoMessage = reason ? REASON_MESSAGES[reason] ?? null : null;

  async function handleGoogleSignIn() {
    try {
      setLoading(true);
      setError(null);
      const supabase = createSupabaseBrowserClient();
      const origin = window.location.origin;
      const redirectTo = `${origin}/callback?next=${encodeURIComponent(nextPath)}`;

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (oauthError) {
        setError(oauthError.message);
        setLoading(false);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start Google sign-in."
      );
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-sm">
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-ink">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Supabase Auth &amp; Private RLS
        </span>
        <h1 className="mt-4 font-serif text-3xl font-medium tracking-tight text-ink">
          Sign in to Outreach
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Connect your Google account to build your profile, match with Indian
          startup founders, and draft verified cold outreach.
        </p>
      </div>

      {infoMessage ? (
        <div
          role="status"
          className="mb-4 rounded-lg border border-border bg-surface-muted px-3.5 py-2.5 text-xs text-ink"
        >
          {infoMessage}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <Button
        onClick={handleGoogleSignIn}
        disabled={loading}
        size="lg"
        className="w-full justify-between"
      >
        <span className="flex items-center gap-2.5">
          <svg
            aria-hidden="true"
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
          </svg>
          {loading ? "Redirecting to Google..." : "Continue with Google"}
        </span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>

      <div className="mt-6 border-t border-border pt-5 text-xs leading-relaxed text-ink-muted">
        <p>
          Your uploaded resume and email drafts remain private to your account.
          Test emails are strictly sandboxed to the configured verification
          inbox—Outreach never sends unsolicited mail to founders.
        </p>
      </div>
    </div>
  );
}
