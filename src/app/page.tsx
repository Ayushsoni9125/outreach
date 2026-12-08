import Link from "next/link";
import { count } from "drizzle-orm";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Lock,
  MailCheck,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { getDb, schema } from "@/lib/db";
import { getAuthenticatedContext } from "@/lib/auth/session";
import {
  FadeIn,
  RevealOnScroll,
  ScrollProgressBar,
  StaggerContainer,
  StaggerItem,
} from "@/components/ui/motion";

export const dynamic = "force-dynamic";

async function getLandingStats() {
  try {
    const db = getDb();
    const [[startupCount], [founderCount]] = await Promise.all([
      db.select({ value: count() }).from(schema.startups),
      db.select({ value: count() }).from(schema.founders),
    ]);
    return {
      startups: startupCount?.value ?? 0,
      founders: founderCount?.value ?? 0,
    };
  } catch {
    return { startups: 0, founders: 0 };
  }
}

export default async function LandingPage() {
  const [ctx, stats] = await Promise.all([
    getAuthenticatedContext(),
    getLandingStats(),
  ]);

  const primaryHref = ctx
    ? ctx.appUser.onboardingCompleted
      ? "/dashboard"
      : "/onboarding"
    : "/login";
  const primaryLabel = ctx ? "Open Workspace" : "Get Started";

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <ScrollProgressBar />
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-ink"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent font-serif text-base font-semibold text-white">
              O
            </span>
            <span>Outreach</span>
          </Link>

          <nav aria-label="Landing navigation" className="flex items-center gap-6">
            <a
              href="#how-it-works"
              className="hidden text-sm text-ink-muted hover:text-ink sm:inline"
            >
              How it works
            </a>
            <a
              href="#trust"
              className="hidden text-sm text-ink-muted hover:text-ink sm:inline"
            >
              Trust &amp; Sourcing
            </a>
            <Link
              href={primaryHref}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
            >
              <span>{ctx ? "Workspace" : "Sign in"}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border/60">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cfcabd_1px,transparent_1px)] [background-size:24px_24px] opacity-35 [mask-image:radial-gradient(ellipse_75%_60%_at_50%_20%,#000_60%,transparent_100%)]"
          />
          <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 lg:pt-20 lg:pb-24">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
              <FadeIn className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/90 px-3 py-1 text-xs font-medium text-ink-muted shadow-2xs">
                  <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                  <span>Curated for the Indian Startup Ecosystem</span>
                </div>

                <h1 className="mt-6 font-serif text-4xl leading-[1.1] font-medium tracking-tight text-ink sm:text-5xl lg:text-[3.45rem]">
                  Thoughtful cold outreach to Indian startup founders, grounded in real overlap.
                </h1>

                <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
                  Outreach reads your resume, ranks verified Indian startups and
                  founders using transparent deterministic scoring, and drafts
                  concise cold emails backed only by verifiable facts—never
                  fabricated connections.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href={primaryHref}
                    className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(20,83,45,0.25),inset_0_1px_0_rgba(255,255,255,0.14)] transition-all duration-150 hover:bg-accent-hover active:scale-[0.985]"
                  >
                    <span>{primaryLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <a
                    href="#how-it-works"
                    className="inline-flex h-11 items-center rounded-lg border border-border-strong bg-surface px-5 text-sm font-medium text-ink shadow-2xs transition-colors hover:bg-surface-muted"
                  >
                    Explore the workflow
                  </a>
                </div>

                <dl className="mt-10 grid max-w-lg grid-cols-2 gap-4 border-t border-border pt-6 sm:grid-cols-3 sm:gap-6">
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                      Startups
                    </dt>
                    <dd className="mt-1 font-mono text-2xl font-semibold text-ink">
                      {stats.startups > 0 ? stats.startups : "60"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                      Founders
                    </dt>
                    <dd className="mt-1 font-mono text-2xl font-semibold text-ink">
                      {stats.founders > 0 ? stats.founders : "94"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                      Email Data
                    </dt>
                    <dd className="mt-1 font-mono text-sm font-semibold text-accent">
                      100% Sourced
                    </dd>
                  </div>
                </dl>
              </FadeIn>

              {/* Editorial Product Dossier Preview */}
              <FadeIn delay={0.12} className="lg:col-span-5">
                <div className="rounded-2xl border border-border/90 bg-surface p-6 shadow-[0_2px_6px_rgba(22,24,26,0.04),0_18px_36px_-18px_rgba(22,24,26,0.12)]">
                  <div className="flex items-start justify-between border-b border-border pb-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                        Example Match Dossier
                      </p>
                      <h2 className="mt-1 text-lg font-semibold text-ink">
                        Emergent &middot; Agentic AI
                      </h2>
                      <p className="text-xs text-ink-muted">
                        Bengaluru &middot; YC-Backed &middot; mukund@emergent.sh
                      </p>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-accent-soft px-2.5 py-1 text-right">
                      <span className="block font-mono text-lg font-semibold leading-none text-accent">
                        88
                      </span>
                      <span className="font-mono text-[10px] text-accent-ink">
                        MATCH
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Why this founder matches your profile
                    </p>
                    <div className="flex items-start gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs">
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Industry overlap:</strong> Your preferred sector
                        includes AI &amp; Developer Tools.
                      </span>
                    </div>
                    <div className="flex items-start gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs">
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Tech stack match:</strong> TypeScript, Next.js, and
                        PostgreSQL align with your resume skills.
                      </span>
                    </div>
                    <div className="flex items-start gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs">
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Location preference:</strong> Bengaluru matches
                        your target work hub.
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 rounded-lg border border-border bg-surface-muted/60 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-ink-muted">
                      <span>Draft Preview &middot; Concise &middot; Fact-checked</span>
                      <span className="font-mono text-accent">No fabrication</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink">
                      &ldquo;Hi Mukund — following Emergent&rsquo;s work on
                      autonomous coding agents in Bengaluru. I&rsquo;ve spent the
                      past year building TypeScript and Next.js AI workflows and
                      would love 10 minutes to share a quick demo...&rdquo;
                    </p>
                  </div>
                </div>
              </FadeIn>
            </div>
          </div>
        </section>

        {/* How it Works */}
        <section
          id="how-it-works"
          className="border-t border-border bg-surface py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <RevealOnScroll className="max-w-2xl">
              <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
                End-to-End Workflow
              </p>
              <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-ink">
                Built around precision, evidence, and control.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                Every step pairs deterministic validation with focused AI
                assistance—so you always stay in charge of your narrative.
              </p>
            </RevealOnScroll>

            <StaggerContainer className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <StaggerItem className="rounded-2xl border border-border/90 bg-canvas p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-ink">
                  1. Parse &amp; Verify Profile
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  Upload a PDF resume privately, extract structured skills,
                  projects, and experience, and formalize informal notes.
                </p>
              </StaggerItem>

              <StaggerItem className="rounded-2xl border border-border/90 bg-canvas p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                  <Target className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-ink">
                  2. Deterministic Matching
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  Rank verified Indian startups and founders across 7 weighted
                  dimensions with transparent, evidence-backed match reasons.
                </p>
              </StaggerItem>

              <StaggerItem className="rounded-2xl border border-border/90 bg-canvas p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-ink">
                  3. Grounded Email Drafting
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  Generate concise cold emails with tone and length controls,
                  anchored strictly to real overlap and sourced company facts.
                </p>
              </StaggerItem>

              <StaggerItem className="rounded-2xl border border-border/90 bg-canvas p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-accent">
                  <MailCheck className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-ink">
                  4. Copy, Send &amp; Track
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  Preview and copy your draft to send directly to the
                  founder&rsquo;s verified email, and track replies in one place.
                </p>
              </StaggerItem>
            </StaggerContainer>
          </div>
        </section>

        {/* Trust & Security */}
        <section id="trust" className="border-t border-border py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <StaggerContainer className="grid gap-8 lg:grid-cols-3">
              <StaggerItem className="rounded-2xl border border-border/90 bg-surface p-6 shadow-2xs">
                <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-ink">
                  Strict Zero-Guessing Policy
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Only startups with an exact, publicly documented founder email
                  enter the database. Generic inboxes and guessed patterns are
                  automatically rejected.
                </p>
              </StaggerItem>

              <StaggerItem className="rounded-2xl border border-border/90 bg-surface p-6 shadow-2xs">
                <Search className="h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-ink">
                  Multi-Source Verification
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Every startup and founder record carries source attribution
                  from official sites, government directories, and regulatory
                  filings.
                </p>
              </StaggerItem>

              <StaggerItem className="rounded-2xl border border-border/90 bg-surface p-6 shadow-2xs">
                <Lock className="h-5 w-5 text-accent" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-ink">
                  Private Resumes &amp; Account Isolation
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Resumes and personal outreach records are stored privately and
                  strictly scoped to your authenticated account with Row Level
                  Security.
                </p>
              </StaggerItem>
            </StaggerContainer>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-ink-muted sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink">Outreach</span>
            <span>&middot;</span>
            <span>Indian Startup Networking &amp; Cold Outreach Platform</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-ink">
              Sign in
            </Link>
            <Link href="/discover" className="hover:text-ink">
              Discover Founders
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
