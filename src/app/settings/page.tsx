import Link from "next/link";
import { Database, Lock, MailCheck, ShieldCheck, Sparkles } from "lucide-react";
import { requireAuthenticatedPage } from "@/lib/auth/session";
import { getServerEnv } from "@/lib/env";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Settings",
};

export const dynamic = "force-dynamic";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const prefix = local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export default async function SettingsPage() {
  const { appUser } = await requireAuthenticatedPage();
  const env = getServerEnv();

  return (
    <AppShell user={appUser}>
      <div className="space-y-6">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
            Workspace Configuration
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
            Settings &amp; Security Controls
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Inspect active AI provider routing, email test-only safeguards, and
            data privacy controls.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                Account &amp; Privacy
              </CardTitle>
              <CardDescription>
                Authenticated via Supabase Auth (Google OAuth).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-ink-muted">Signed-in account</span>
                <span className="font-medium text-ink">{appUser.email}</span>
              </div>
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-ink-muted">Database Row Level Security</span>
                <Badge variant="accent">Enabled</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Resume Storage Bucket</span>
                <Badge variant="neutral">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Private ({env.SUPABASE_STORAGE_BUCKET})
                </Badge>
              </div>
              <div className="pt-2">
                <Link
                  href="/profile"
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Manage profile &amp; uploaded resumes &rarr;
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MailCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                Test-Only Email Policy
              </CardTitle>
              <CardDescription>
                Enforced server-side inside the Resend delivery service.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-ink-muted">Delivery mode</span>
                <Badge variant="accent">Strict Test-Only</Badge>
              </div>
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-ink-muted">Allowed test inbox</span>
                <span className="font-mono text-xs text-ink">
                  {maskEmail(env.EMAIL_TEST_RECIPIENT)}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-ink-muted">
                All test sends go exclusively to the configured test inbox.
                Attempts to target real founders or arbitrary external addresses
                are rejected with HTTP 403 on the backend.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                AI Provider Routing
              </CardTitle>
              <CardDescription>
                Abstracted inference layer for resume parsing &amp; email drafts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-ink-muted">Active provider</span>
                <Badge variant="neutral">{env.AI_PROVIDER}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Active model</span>
                <span className="font-mono text-xs text-ink">
                  {env.AI_PROVIDER === "cloudflare"
                    ? "@cf/meta/llama-3.2-3b-instruct"
                    : env.OLLAMA_MODEL}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-4 w-4 text-accent" aria-hidden="true" />
                Data Sourcing Standard
              </CardTitle>
              <CardDescription>
                Curated Indian startup &amp; founder dataset transparency.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs leading-relaxed text-ink-muted">
              <p>
                Startup and founder profiles are sourced from official company
                websites and public directories with recorded verification dates.
              </p>
              <p>
                Unavailable personal emails remain explicitly marked{" "}
                <strong className="text-ink">unknown</strong> rather than guessed
                or fabricated.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
