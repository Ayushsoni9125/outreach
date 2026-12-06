"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, BookmarkX, Mail } from "lucide-react";
import { OUTREACH_STATUS_LABELS, type OutreachStatus } from "@/lib/validation/outreach";
import { formatDate, getInitials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

interface SavedFounderEntry {
  savedId: string;
  savedAt: string | Date;
  founder: {
    id: string;
    slug: string;
    fullName: string;
    role: string;
  };
  startup: {
    id: string;
    name: string;
    industry: string;
    headquarters: string;
  };
  match: {
    score: number;
  };
  latestDraft: {
    id: string;
    subject: string;
    status: string;
  } | null;
  outreachLog: {
    id: string;
    status: string;
  } | null;
}

export function SavedFoundersClient({
  initialItems,
}: {
  initialItems: SavedFounderEntry[];
}) {
  const [items, setItems] = useState(initialItems);
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function handleRemove(founderId: string) {
    setRemovingId(founderId);
    try {
      const res = await fetch(
        `/api/saved?founderId=${encodeURIComponent(founderId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.founder.id !== founderId));
      }
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
          Shortlist
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
          Saved Founders
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Founders you shortlisted for cold outreach, with direct access to
          drafts and status.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-5 w-5" aria-hidden="true" />}
          title="No saved founders yet"
          description="Explore recommended Indian startup founders and save promising targets to build your outreach queue."
          action={
            <Link
              href="/discover"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
            >
              Browse Recommendations
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border bg-surface">
          {items.map((item) => (
            <div
              key={item.savedId}
              className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted font-mono text-xs font-semibold text-ink">
                  {getInitials(item.founder.fullName)}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/founders/${item.founder.slug}`}
                      className="text-base font-semibold text-ink hover:text-accent hover:underline"
                    >
                      {item.founder.fullName}
                    </Link>
                    <Badge variant="accent">{item.match.score} pts</Badge>
                    {item.outreachLog ? (
                      <Badge variant="neutral">
                        {OUTREACH_STATUS_LABELS[
                          item.outreachLog.status as OutreachStatus
                        ] ?? item.outreachLog.status}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-ink-muted">
                    {item.founder.role} at {item.startup.name} &middot;{" "}
                    {item.startup.industry} &middot; {item.startup.headquarters}
                  </p>
                  {item.latestDraft ? (
                    <p className="mt-1 truncate text-xs text-ink">
                      Latest draft: &ldquo;{item.latestDraft.subject}&rdquo;
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-ink-muted">
                      Saved on {formatDate(item.savedAt)} &middot; No draft yet
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={removingId === item.founder.id}
                  onClick={() => void handleRemove(item.founder.id)}
                >
                  <BookmarkX className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </Button>
                <Link
                  href={`/founders/${item.founder.slug}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-medium text-white hover:bg-accent-hover"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.latestDraft ? "Edit Draft" : "Start Email Draft"}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
