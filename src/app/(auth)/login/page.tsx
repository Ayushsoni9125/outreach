import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getAuthenticatedContext, sanitizeRedirectPath } from "@/lib/auth/session";
import { LoginCard } from "@/components/auth/login-card";

export const metadata = {
  title: "Sign In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; reason?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getAuthenticatedContext();
  if (ctx) {
    redirect(ctx.appUser.onboardingCompleted ? "/dashboard" : "/onboarding");
  }

  const nextPath = sanitizeRedirectPath(params.next);

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="border-b border-border bg-surface/80 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-ink"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent font-serif text-base font-semibold text-white">
              O
            </span>
            <span>Outreach</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to overview
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <LoginCard
          nextPath={nextPath}
          initialError={params.error ?? null}
          reason={params.reason ?? null}
        />
      </main>
    </div>
  );
}
