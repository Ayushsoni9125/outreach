import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Circle,
  Compass,
  Mail,
  Send,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { requireAuthenticatedPage } from "@/lib/auth/session";
import { getDashboardDataForUser } from "@/services/dashboard.service";
import { OUTREACH_STATUS_LABELS, type OutreachStatus } from "@/lib/validation/outreach";
import { formatRelativeDate, getInitials } from "@/lib/utils";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/ui/motion";

export const metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { appUser } = await requireAuthenticatedPage();
  const data = await getDashboardDataForUser(appUser.id);
  const { metrics, topRecommendations, recentActivities, nextSteps } = data;

  const statCards = [
    {
      label: "Profile Completion",
      value: `${metrics.profileCompletion}%`,
      href: "/profile",
      icon: UserCheck,
      sub: metrics.profileCompletion >= 80 ? "Strong signal" : "Add skills & prefs",
    },
    {
      label: "Curated Founders",
      value: String(metrics.totalRecommendations),
      href: "/discover",
      icon: Compass,
      sub: "Verified Indian startups",
    },
    {
      label: "Saved Founders",
      value: String(metrics.savedFounders),
      href: "/saved",
      icon: Bookmark,
      sub: "Shortlisted targets",
    },
    {
      label: "Email Drafts",
      value: String(metrics.generatedDrafts),
      href: "/emails",
      icon: Mail,
      sub: "Ready to copy & send",
    },
  ];

  return (
    <AppShell user={appUser}>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
              Workspace Overview
            </p>
            <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
              Welcome back{appUser.fullName ? `, ${appUser.fullName.split(" ")[0]}` : ""}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Track your profile readiness, top founder matches, and personalized outreach.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/discover"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white shadow-[0_1px_2px_rgba(20,83,45,0.22),inset_0_1px_0_rgba(255,255,255,0.14)] transition-all duration-150 hover:bg-accent-hover active:scale-[0.985]"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              Discover Founders
            </Link>
          </div>
        </div>

        {/* Metrics Grid */}
        <StaggerContainer className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <StaggerItem key={card.label}>
                <Link
                  href={card.href}
                  className="group block rounded-2xl border border-border/90 bg-surface p-5 shadow-[0_1px_3px_rgba(22,24,26,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[0_6px_18px_-10px_rgba(22,24,26,0.12)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-ink-muted">
                      {card.label}
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-muted text-ink-muted transition-colors group-hover:bg-accent-soft group-hover:text-accent">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-3 font-mono text-2xl font-semibold text-ink">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">{card.sub}</p>
                </Link>
              </StaggerItem>
            );
          })}
        </StaggerContainer>

        <FadeIn delay={0.08} className="grid gap-6 lg:grid-cols-12">
          {/* Top Recommendations */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                    Top Founder Matches
                  </CardTitle>
                  <CardDescription>
                    Ranked deterministically from your profile overlap.
                  </CardDescription>
                </div>
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                >
                  View all
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {topRecommendations.length === 0 ? (
                <div className="p-6 text-sm text-ink-muted">
                  No startup records available yet.
                </div>
              ) : (
                topRecommendations.map((item) => (
                  <div
                    key={item.founder.id}
                    className="flex items-start justify-between gap-4 px-5 py-4"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted font-mono text-xs font-semibold text-ink">
                        {getInitials(item.founder.fullName)}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/founders/${item.founder.slug}`}
                          className="text-sm font-semibold text-ink hover:text-accent hover:underline"
                        >
                          {item.founder.fullName}
                        </Link>
                        <p className="text-xs text-ink-muted">
                          {item.founder.role} at{" "}
                          <span className="font-medium text-ink">
                            {item.startup.name}
                          </span>{" "}
                          &middot; {item.startup.industry}
                        </p>
                        {item.matchReasons[0] ? (
                          <p className="mt-1.5 text-xs text-ink-muted">
                            {item.matchReasons[0].evidence}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-xs text-ink-muted">
                            Complete skills &amp; industry preferences to unlock
                            detailed match reasons.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <Badge variant={item.matchScore >= 50 ? "accent" : "neutral"}>
                        {item.matchScore} pts
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Recommended Next Steps */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Recommended Next Steps</CardTitle>
              <CardDescription>
                Complete these milestones for high-conversion outreach.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {nextSteps.map((step) => (
                <Link
                  key={step.title}
                  href={step.href}
                  className="flex items-start gap-3 rounded-lg border border-border bg-canvas p-3.5 transition-colors hover:border-border-strong"
                >
                  {step.done ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink">{step.title}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {step.description}
                    </p>
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
        </FadeIn>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-accent" aria-hidden="true" />
                  Recent Outreach Activity
                </CardTitle>
                <CardDescription>
                  Live log of email drafts and outreach updates.
                </CardDescription>
              </div>
              <Link
                href="/outreach"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                Open tracker
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {recentActivities.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No outreach activity recorded yet. Open a founder profile to generate
                your first personalized cold email draft.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {recentActivities.map(({ log, founder, startup }) => (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/founders/${founder.slug}`}
                        className="font-medium text-ink hover:text-accent hover:underline"
                      >
                        {founder.fullName}
                      </Link>
                      <span className="text-ink-muted"> &middot; {startup.name}</span>
                      {log.emailSubject ? (
                        <p className="truncate text-xs text-ink-muted">
                          Subject: {log.emailSubject}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Badge
                        variant={
                          log.status === "replied"
                            ? "accent"
                            : log.status === "test_sent"
                              ? "amber"
                              : "neutral"
                        }
                      >
                        {OUTREACH_STATUS_LABELS[log.status as OutreachStatus] ??
                          log.status}
                      </Badge>
                      <span className="font-mono text-xs text-ink-muted">
                        {formatRelativeDate(log.lastActivityAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
