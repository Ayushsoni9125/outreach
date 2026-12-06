"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Mail, Plus } from "lucide-react";
import { formatRelativeDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  EmailDraftPanel,
  type EmailDraftRecord,
  type EmailTestEventRecord,
} from "./email-draft-panel";

interface DraftWithContext {
  draft: EmailDraftRecord;
  founder: {
    id: string;
    slug: string;
    fullName: string;
    role: string;
    publicEmail: string | null;
  };
  startup: {
    id: string;
    name: string;
    industry: string;
  };
  testEvents: EmailTestEventRecord[];
}

export function EmailsWorkspace({
  initialDrafts,
}: {
  initialDrafts: DraftWithContext[];
}) {
  const [drafts, setDrafts] = useState(initialDrafts);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialDrafts[0]?.draft.id ?? null
  );

  const selected = drafts.find((d) => d.draft.id === selectedId) ?? drafts[0] ?? null;

  function handleDraftUpdated(updated: EmailDraftRecord) {
    setDrafts((prev) =>
      prev.map((item) =>
        item.draft.id === updated.id ? { ...item, draft: updated } : item
      )
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
            Cold Email Studio
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
            Email Drafts &amp; Test Inbox
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Refine personalized drafts, review personalization evidence, and
            send sandboxed test emails to your own inbox.
          </p>
        </div>
        <Link
          href="/discover"
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Draft from Discover
        </Link>
      </div>

      {drafts.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-5 w-5" aria-hidden="true" />}
          title="No email drafts yet"
          description="Open any Indian startup founder from Discover Recommendations to generate an evidence-backed cold email."
          action={
            <Link
              href="/discover"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
            >
              Discover Founders
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="space-y-2 lg:col-span-4">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Saved Drafts ({drafts.length})
            </p>
            <div className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface lg:max-h-none">
              {drafts.map((item) => {
                const isSelected = selected?.draft.id === item.draft.id;
                return (
                  <button
                    key={item.draft.id}
                    type="button"
                    onClick={() => setSelectedId(item.draft.id)}
                    className={`w-full p-4 text-left transition-colors cursor-pointer ${
                      isSelected ? "bg-accent-soft/60" : "hover:bg-surface-muted"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-ink">
                        {item.founder.fullName}
                      </p>
                      <Badge
                        variant={
                          item.draft.status === "test_sent"
                            ? "accent"
                            : item.draft.status === "ready_for_review"
                              ? "amber"
                              : "neutral"
                        }
                      >
                        {item.draft.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-ink-muted">
                      {item.startup.name} &middot; {item.startup.industry}
                    </p>
                    <p className="mt-1.5 truncate text-xs text-ink">
                      {item.draft.subject}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-ink-muted">
                      Updated {formatRelativeDate(item.draft.updatedAt)}
                    </p>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="lg:col-span-8">
            {selected ? (
              <EmailDraftPanel
                founderId={selected.founder.id}
                founderName={selected.founder.fullName}
                startupName={selected.startup.name}
                intendedRecipientEmail={selected.founder.publicEmail}
                matchReasons={selected.draft.matchReasons ?? []}
                initialDraft={selected.draft}
                initialTestEvents={selected.testEvents}
                onDraftUpdated={handleDraftUpdated}
              />
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
