import { asc, desc } from "drizzle-orm";
import { ShieldAlert } from "lucide-react";
import { requireAuthenticatedPage } from "@/lib/auth/session";
import { isAdminEmail } from "@/lib/auth/admin";
import { getDb, schema } from "@/lib/db";
import { AppShell } from "@/components/layout/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { ResearchReviewClient } from "@/components/admin/research-review-client";

export const metadata = {
  title: "Admin Research Review",
};

export const dynamic = "force-dynamic";

export default async function AdminResearchPage() {
  const { appUser } = await requireAuthenticatedPage();

  if (!isAdminEmail(appUser.email)) {
    return (
      <AppShell user={appUser}>
        <Card className="mx-auto mt-12 max-w-lg">
          <CardContent className="flex items-start gap-3 p-6">
            <ShieldAlert className="mt-0.5 h-5 w-5 text-red-600" />
            <div>
              <h1 className="font-serif text-xl font-medium text-ink">
                403 — Admin Access Required
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                This internal research verification dashboard is restricted to authorized
                Outreach administrators.
              </p>
            </div>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const db = getDb();
  const [startups, jobs, stagedResults] = await Promise.all([
    db.query.startups.findMany({
      orderBy: [asc(schema.startups.name)],
      with: {
        founders: {
          orderBy: [asc(schema.founders.fullName)],
          with: {
            emailVerifications: true,
          },
        },
        researchSources: true,
      },
    }),
    db
      .select()
      .from(schema.researchJobs)
      .orderBy(desc(schema.researchJobs.startedAt))
      .limit(10),
    db
      .select()
      .from(schema.researchResults)
      .orderBy(desc(schema.researchResults.createdAt))
      .limit(50),
  ]);

  return (
    <AppShell user={appUser}>
      <div className="space-y-6">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
            Internal Audit &amp; Discovery Engine
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
            Founder Email Discovery &amp; Research Review
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Admin-only pipeline dashboard for running multi-source discovery, reviewing
            founder email evidence, and exporting verified records.
          </p>
        </div>

        <ResearchReviewClient
          initialStartups={startups}
          initialJobs={jobs}
          initialStagedResults={stagedResults}
        />
      </div>
    </AppShell>
  );
}
