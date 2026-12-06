"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface LoginCardProps {
  nextPath: string;
  initialError?: string | null;
  reason?: string | null;
}

const REASON_MESSAGES: Record<string, string> = {
  auth_required: "Please sign in to access your Outreach workspace.",
  session_expired: "Your session expired. Please sign in again to continue.",
  signed_out: "You have signed out cleanly.",
};

export function LoginCard({ nextPath, initialError, reason }: LoginCardProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [googleLoading, setGoogleLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const infoMessage = reason ? REASON_MESSAGES[reason] ?? null : null;
  const isBusy = googleLoading || formLoading;

  async function handleGoogleSignIn() {
    try {
      setGoogleLoading(true);
      setError(null);
      setSuccessMsg(null);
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
        setGoogleLoading(false);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start Google sign-in."
      );
      setGoogleLoading(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (mode === "register") {
      if (!fullName.trim()) {
        setError("Please enter your full name.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters long.");
        return;
      }
    }

    setFormLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();

      if (mode === "register") {
        const origin = window.location.origin;
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
            },
            emailRedirectTo: `${origin}/callback?next=${encodeURIComponent("/onboarding")}`,
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          router.push("/onboarding");
          router.refresh();
          return;
        }

        if (data.user) {
          setSuccessMsg(
            "Account created! Check your email inbox for a confirmation link to activate your account."
          );
          setPassword("");
          return;
        }
      } else {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });

        if (signInError) {
          setError(signInError.message);
          return;
        }

        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication request failed. Please try again."
      );
    } finally {
      setFormLoading(false);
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
          {mode === "signin" ? "Sign in to Outreach" : "Create your account"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          {mode === "signin"
            ? "Sign in with Google or your email to manage your profile, founder matches, and outreach."
            : "Register with Google or email and password to start matching with Indian startup founders."}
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

      {successMsg ? (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-accent-soft px-3.5 py-2.5 text-xs text-accent-ink"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      ) : null}

      <Button
        onClick={handleGoogleSignIn}
        disabled={isBusy}
        size="lg"
        variant="secondary"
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
          {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
        </span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
          or with email
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Email authentication mode"
        className="mb-4 grid grid-cols-2 rounded-lg border border-border bg-surface-muted p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          onClick={() => {
            setMode("signin");
            setError(null);
            setSuccessMsg(null);
          }}
          className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            mode === "signin"
              ? "bg-surface text-ink shadow-2xs"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          onClick={() => {
            setMode("register");
            setError(null);
            setSuccessMsg(null);
          }}
          className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            mode === "register"
              ? "bg-surface text-ink shadow-2xs"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          Create account
        </button>
      </div>

      <form onSubmit={handleEmailSubmit} className="space-y-3.5">
        {mode === "register" ? (
          <div className="space-y-1.5">
            <label htmlFor="auth-fullname" className="block text-xs font-medium text-ink">
              Full Name
            </label>
            <Input
              id="auth-fullname"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ayush Soni"
            />
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="auth-email" className="block text-xs font-medium text-ink">
            Email Address
          </label>
          <Input
            id="auth-email"
            name="email"
            type="email"
            autoComplete={mode === "register" ? "email" : "username"}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="auth-password" className="block text-xs font-medium text-ink">
              Password
            </label>
            <button
              type="button"
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer"
            >
              {showPassword ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Hide
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Show
                </>
              )}
            </button>
          </div>
          <Input
            id="auth-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            minLength={mode === "register" ? 8 : undefined}
            aria-describedby={
              mode === "register" ? "auth-password-help" : undefined
            }
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "register" ? "Minimum 8 characters" : "Enter your password"
            }
          />
          {mode === "register" ? (
            <p id="auth-password-help" className="text-[11px] text-ink-muted">
              At least 8 characters. Passwords are hashed and managed securely
              by Supabase Auth.
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={isBusy}
          className="w-full"
        >
          {formLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>
                {mode === "register" ? "Creating account..." : "Signing in..."}
              </span>
            </>
          ) : (
            <span>
              {mode === "register" ? "Register with Email" : "Sign in with Email"}
            </span>
          )}
        </Button>
      </form>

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
