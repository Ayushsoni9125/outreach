"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, Flag, ShieldAlert, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface ResearchEmailRow {
  id: string;
  emailAddress: string | null;
  emailType: string;
  emailStatusDetail: string;
  source: string;
  verificationStatus: string;
}

export interface ResearchFounderRow {
  id: string;
  fullName: string;
  role: string;
  founderType: string;
  publicEmail: string | null;
  sourceConfidence: string;
  verificationStatus: "verified" | "pending_review" | "flagged" | "rejected";
  sourceUrl: string;
  emailVerifications: ResearchEmailRow[];
}

export interface ResearchSourceRow {
  id: string;
  sourceUrl: string;
  sourceType: string;
  sourceTitle: string;
  confidence: string;
}

export interface ResearchStartupRow {
  id: string;
  name: string;
  website: string;
  industry: string;
  headquarters: string;
  fundingStage: string | null;
  sourceConfidence: string;
  verificationStatus: "verified" | "pending_review" | "flagged" | "rejected";
  founders: ResearchFounderRow[];
  researchSources: ResearchSourceRow[];
}

interface Props {
  initialStartups: ResearchStartupRow[];
}

export function ResearchReviewClient({ initialStartups }: Props) {
  const [startups, setStartups] = useState(initialStartups);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    let foundersTotal = 0;
    let directEmails = 0;
    let companyEmails = 0;
    let unknownEmails = 0;
    let verifiedStartups = 0;
    let flaggedOrRejected = 0;

    for (const s of startups) {
      if (s.verificationStatus === "verified") verifiedStartups++;
      if (s.verificationStatus === "flagged" || s.verificationStatus === "rejected") {
        flaggedOrRejected++;
      }
      foundersTotal += s.founders.length;
      for (const f of s.founders) {
        const hasDirect = Boolean(f.publicEmail) || f.emailVerifications.some((e) => e.emailType === "founder_direct");
        const hasCompany = f.emailVerifications.some(
          (e) => e.emailAddress && (e.emailType === "public_company" || e.emailType === "shared_inbox")
        );
        if (hasDirect) directEmails++;
        else if (hasCompany) companyEmails++;
        else unknownEmails++;
      }
    }

    return {
      startupsTotal: startups.length,
      verifiedStartups,
      foundersTotal,
      directEmails,
      companyEmails,
      unknownEmails,
      flaggedOrRejected,
    };
  }, [startups]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return startups.filter((s) => {
      if (statusFilter !== "all" && s.verificationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.industry.toLowerCase().includes(q) ||
        s.headquarters.toLowerCase().includes(q) ||
        s.founders.some((f) => f.fullName.toLowerCase().includes(q))
      );
    });
  }, [startups, statusFilter, query]);

  async function updateStartupStatus(
    id: string,
    verificationStatus: "verified" | "pending_review" | "flagged" | "rejected"
  ) {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/research", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType: "startup", id, verificationStatus }),
      });
      if (res.ok) {
        setStartups((prev) =>
          prev.map((s) => (s.id === id ? { ...s, verificationStatus } : s))
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-ink-muted">
              Startups Collected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-serif text-3xl font-medium text-ink">{metrics.startupsTotal}</p>
            <p className="mt-1 text-xs text-ink-muted">{metrics.verifiedStartups} verified</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-ink-muted">
              Founders Verified
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-serif text-3xl font-medium text-ink">{metrics.foundersTotal}</p>
            <p className="mt-1 text-xs text-ink-muted">Explicitly documented roles</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-ink-muted">
              Documented Emails
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-serif text-3xl font-medium text-ink">
              {metrics.directEmails + metrics.companyEmails}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {metrics.directEmails} founder direct · {metrics.companyEmails} official inbox · {metrics.unknownEmails} NULL
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-ink-muted">
              Flagged / Rejected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-serif text-3xl font-medium text-ink">{metrics.flaggedOrRejected}</p>
            <p className="mt-1 text-xs text-ink-muted">Zero-fabrication audit queue</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search startup, founder, industry, or city..."
          className="h-9 w-full max-w-sm rounded-lg border border-border bg-surface px-3 text-sm text-ink outline-none focus:border-accent"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border border-border bg-surface px-3 text-sm text-ink outline-none focus:border-accent"
        >
          <option value="all">All statuses ({startups.length})</option>
          <option value="verified">Verified</option>
          <option value="pending_review">Pending review</option>
          <option value="flagged">Flagged</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <div className="space-y-3">
        {filtered.map((s) => (
          <Card key={s.id}>
            <CardContent className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-lg font-medium text-ink">{s.name}</h3>
                    <Badge variant="outline">{s.industry}</Badge>
                    <Badge variant="outline">{s.headquarters}</Badge>
                    <Badge
                      variant={
                        s.verificationStatus === "verified"
                          ? "accent"
                          : s.verificationStatus === "flagged"
                            ? "amber"
                            : s.verificationStatus === "rejected"
                              ? "danger"
                              : "outline"
                      }
                    >
                      {s.verificationStatus}
                    </Badge>
                    <Badge variant="outline">confidence: {s.sourceConfidence}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                    <a
                      href={s.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      {s.website} <ExternalLink className="h-3 w-3" />
                    </a>
                    <span>·</span>
                    <span>{s.researchSources.length} source records</span>
                    {s.researchSources.map((src) => (
                      <a
                        key={src.id}
                        href={src.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="underline hover:text-ink"
                      >
                        [{src.sourceType}]
                      </a>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === s.id}
                    onClick={() => updateStartupStatus(s.id, "verified")}
                  >
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Verify
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === s.id}
                    onClick={() => updateStartupStatus(s.id, "flagged")}
                  >
                    <Flag className="mr-1 h-3.5 w-3.5" /> Flag
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === s.id}
                    onClick={() => updateStartupStatus(s.id, "rejected")}
                  >
                    <XCircle className="mr-1 h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </div>

              <div className="mt-3 grid gap-2 border-t border-border pt-3 sm:grid-cols-2 lg:grid-cols-3">
                {s.founders.map((f) => {
                  const primaryEm =
                    f.emailVerifications.find((e) => e.emailType === "founder_direct") ||
                    f.emailVerifications[0];
                  return (
                    <div key={f.id} className="rounded-lg border border-border bg-background/50 p-2.5 text-xs">
                      <div className="font-medium text-ink">
                        {f.fullName} <span className="text-ink-muted">({f.role})</span>
                      </div>
                      <div className="mt-1 text-ink-muted">
                        Email:{" "}
                        {f.publicEmail || primaryEm?.emailAddress ? (
                          <span className="font-mono text-ink">
                            {f.publicEmail || primaryEm?.emailAddress}
                          </span>
                        ) : (
                          <span className="italic">NULL (not publicly listed)</span>
                        )}
                      </div>
                      {primaryEm && (
                        <div className="mt-0.5 text-[11px] text-ink-muted">
                          {primaryEm.emailType} · {primaryEm.emailStatusDetail}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ))}

        {filtered.length === 0 && (
          <Card>
            <CardContent className="flex items-center gap-2 p-6 text-sm text-ink-muted">
              <ShieldAlert className="h-4 w-4" /> No matching research records found.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
