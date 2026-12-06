import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  GraduationCap,
  HelpCircle,
  Mail,
  MapPin,
  ShieldAlert,
} from "lucide-react";
import { requireAuthenticatedPage } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";
import { getFounderDetailForUser } from "@/services/discovery.service";
import { formatDate, getInitials } from "@/lib/utils";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SaveFounderButton } from "@/components/founders/save-founder-button";
import { EmailDraftPanel } from "@/components/emails/email-draft-panel";

export const dynamic = "force-dynamic";

export default async function FounderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { appUser } = await requireAuthenticatedPage();
  const { id } = await params;

  const detail = await getFounderDetailForUser(appUser.id, id);
  if (!detail) {
    notFound();
  }

  const { founder, startup, coFounders, match, isSaved, drafts, verifications } =
    detail;

  const latestDraft = drafts[0] ?? null;
  const db = getDb();
  const testEvents = latestDraft
    ? await db
        .select()
        .from(schema.emailTestEvents)
        .where(eq(schema.emailTestEvents.draftId, latestDraft.id))
    : [];

  return (
    <AppShell user={appUser}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/discover"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Recommendations
          </Link>
          <SaveFounderButton founderId={founder.id} initialSaved={isSaved} />
        </div>

        {/* Founder Header Card */}
        <section className="rounded-2xl border border-border bg-surface p-4 shadow-2xs sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start sm:gap-5">
            <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted font-mono text-sm font-semibold text-ink sm:h-14 sm:w-14 sm:text-base">
                {getInitials(founder.fullName)}
              </div>
              <div className="min-w-0">
                <h1 className="break-words font-serif text-2xl font-medium tracking-tight text-ink sm:text-3xl">
                  {founder.fullName}
                </h1>
                <p className="mt-0.5 text-sm text-ink-muted">
                  {founder.role} at{" "}
                  <strong className="font-semibold text-ink">
                    {startup.name}
                  </strong>
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <Badge variant="neutral">{startup.industry}</Badge>
                  {startup.fundingStage ? (
                    <Badge variant="outline">{startup.fundingStage}</Badge>
                  ) : null}
                  <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {startup.headquarters}
                  </span>
                </div>
              </div>
            </div>

            <div className="shrink-0 self-start rounded-xl border border-emerald-200 bg-accent-soft px-4 py-2.5 text-center sm:self-auto">
              <span className="block font-mono text-2xl font-semibold leading-none text-accent">
                {match.score}
              </span>
              <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-accent-ink">
                Match Score
              </span>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-ink">{founder.bio}</p>

          <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-border pt-4 text-xs">
            <a
              href={startup.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              Company Website
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            {founder.linkedinUrl ? (
              <a
                href={founder.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-ink hover:text-accent hover:underline"
              >
                Professional Profile
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
            <a
              href={founder.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-ink-muted hover:text-ink hover:underline"
            >
              Source Attribution ({formatDate(founder.lastVerifiedAt)})
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* Background + Company Dossier Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle>Match Explanation</CardTitle>
                <CardDescription>
                  Transparent breakdown across 7 deterministic dimensions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {match.reasons.length > 0 ? (
                  match.reasons.map((r, i) => (
                    <div
                      key={i}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border bg-canvas px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-semibold text-ink">{r.label}</p>
                          <p className="mt-0.5 text-ink-muted">{r.evidence}</p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono font-semibold text-accent">
                        +{r.points}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-ink-muted">
                    Update your skills, industry preferences, or education in{" "}
                    <Link href="/profile" className="text-accent underline">
                      Profile &amp; Resume
                    </Link>{" "}
                    to compute detailed overlap.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Founder Background</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div>
                  <p className="font-semibold text-ink-muted uppercase tracking-wider text-[10px]">
                    Relevant Focus
                  </p>
                  <p className="mt-1 text-sm text-ink">
                    {founder.relevantExperience}
                  </p>
                </div>

                {founder.previousCompanies.length > 0 ? (
                  <div>
                    <p className="font-semibold text-ink-muted uppercase tracking-wider text-[10px]">
                      Previous Companies
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {founder.previousCompanies.map((c) => (
                        <Badge key={c} variant="neutral">
                          <Building2 className="h-3 w-3" aria-hidden="true" />
                          {c}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}

                {founder.education.length > 0 ? (
                  <div>
                    <p className="font-semibold text-ink-muted uppercase tracking-wider text-[10px]">
                      Education
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {founder.education.map((ed) => (
                        <Badge key={ed} variant="outline">
                          <GraduationCap className="h-3 w-3" aria-hidden="true" />
                          {ed}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}

                {founder.achievements.length > 0 ? (
                  <div>
                    <p className="font-semibold text-ink-muted uppercase tracking-wider text-[10px]">
                      Sourced Highlights
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-ink">
                      {founder.achievements.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-accent" aria-hidden="true" />
                  Startup Dossier: {startup.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <p className="leading-relaxed text-ink">{startup.description}</p>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-canvas p-3">
                  <div>
                    <span className="text-ink-muted">Founded</span>
                    <p className="font-medium text-ink">
                      {startup.foundedYear ?? "Unknown"}
                    </p>
                  </div>
                  <div>
                    <span className="text-ink-muted">Team Size</span>
                    <p className="font-medium text-ink">
                      {startup.companySize ?? "Unknown"}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <span className="text-ink-muted">Funding / Stage</span>
                    <p className="font-medium text-ink">
                      {startup.fundingSummary || startup.fundingStage || "Unknown"}
                    </p>
                  </div>
                </div>
                {startup.techStack.length > 0 ? (
                  <div>
                    <p className="font-semibold text-ink-muted uppercase tracking-wider text-[10px]">
                      Technology &amp; Domain Stack
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {startup.techStack.map((t) => (
                        <Badge key={t} variant="neutral">
                          {t}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-accent" aria-hidden="true" />
                  Contact &amp; Email Verification
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Public Email</span>
                  <span className="font-mono text-ink">
                    {founder.publicEmail || "Not publicly listed"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Verification Status</span>
                  <Badge
                    variant={
                      founder.emailVerificationStatus === "verified"
                        ? "accent"
                        : "amber"
                    }
                  >
                    <HelpCircle className="h-3 w-3" aria-hidden="true" />
                    {founder.emailVerificationStatus}
                  </Badge>
                </div>
                {verifications[0]?.notes ? (
                  <p className="rounded-lg border border-border bg-canvas p-2.5 text-ink-muted">
                    <ShieldAlert className="mr-1 inline h-3.5 w-3.5 text-amber-ink" aria-hidden="true" />
                    {verifications[0].notes}
                  </p>
                ) : null}
                {coFounders.length > 0 ? (
                  <div className="border-t border-border pt-2.5">
                    <span className="text-ink-muted">Co-founders at {startup.name}: </span>
                    {coFounders.map((cf, i) => (
                      <span key={cf.id}>
                        {i > 0 ? ", " : ""}
                        <Link
                          href={`/founders/${cf.slug}`}
                          className="font-medium text-accent hover:underline"
                        >
                          {cf.fullName}
                        </Link>
                      </span>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Personalized Cold Email Studio */}
          <div className="lg:col-span-7">
            <EmailDraftPanel
              founderId={founder.id}
              founderName={founder.fullName}
              startupName={startup.name}
              intendedRecipientEmail={founder.publicEmail}
              matchReasons={match.reasons}
              initialDraft={latestDraft}
              initialTestEvents={testEvents}
            />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
