"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Clock,
  KanbanSquare,
  Search,
  StickyNote,
  X,
} from "lucide-react";
import type { OutreachActivityEntry } from "@/lib/db/schema/outreach";
import {
  OUTREACH_STATUSES,
  OUTREACH_STATUS_LABELS,
  type OutreachStatus,
} from "@/lib/validation/outreach";
import { formatDate, formatRelativeDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/input";

interface OutreachItem {
  log: {
    id: string;
    founderId: string;
    startupId: string;
    draftId: string | null;
    intendedRecipient: string | null;
    emailSubject: string | null;
    status: string;
    testSendStatus: string | null;
    testSentAt: string | Date | null;
    followUpDate: string | Date | null;
    notes: string | null;
    activityHistory: OutreachActivityEntry[];
    lastActivityAt: string | Date;
  };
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
  };
}

interface OutreachStats {
  total: number;
  drafts: number;
  testSent: number;
  contactedManually: number;
  followUpsDue: number;
}

export function OutreachTrackerClient({
  initialItems,
  initialStats,
}: {
  initialItems: OutreachItem[];
  initialStats: OutreachStats;
}) {
  const [items, setItems] = useState(initialItems);
  const [stats, setStats] = useState(initialStats);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<OutreachItem | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [followUpDraft, setFollowUpDraft] = useState("");

  const detailDialogRef = useRef<HTMLDialogElement>(null);

  async function refreshTracker(nextSearch = search, nextStatus = statusFilter) {
    const params = new URLSearchParams();
    if (nextSearch.trim()) params.set("search", nextSearch.trim());
    if (nextStatus) params.set("status", nextStatus);
    const res = await fetch(`/api/outreach?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
      setStats(data.stats);
    }
  }

  async function updateRow(
    outreachId: string,
    payload: {
      status?: OutreachStatus;
      notes?: string | null;
      followUpDate?: string | null;
    }
  ) {
    setSavingId(outreachId);
    try {
      const res = await fetch(`/api/outreach/${outreachId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await refreshTracker();
        const data = await res.json();
        if (activeItem && activeItem.log.id === outreachId) {
          setActiveItem({ ...activeItem, log: data.log });
        }
      }
    } finally {
      setSavingId(null);
    }
  }

  function openInspector(item: OutreachItem) {
    setActiveItem(item);
    setNotesDraft(item.log.notes ?? "");
    setFollowUpDraft(
      item.log.followUpDate
        ? new Date(item.log.followUpDate).toISOString().slice(0, 10)
        : ""
    );
    detailDialogRef.current?.showModal();
  }

  const displayedItems = items.filter((item) => {
    if (statusFilter && item.log.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = [
        item.founder.fullName,
        item.startup.name,
        item.log.emailSubject ?? "",
        item.log.notes ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
          Pipeline &amp; Accountability
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
          Outreach Tracker
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Track drafts, verified test sends, manual real-world outreach, and
          follow-up reminders. Test emails never mark a founder as contacted.
        </p>
      </div>

      {/* Stats Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-ink-muted">Total Tracked</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-ink-muted">Draft / Review</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {stats.drafts}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-ink-muted">Test Emails Sent</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-accent">
            {stats.testSent}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-ink-muted">Contacted / Replied</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {stats.contactedManually}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-ink-muted">Follow-ups Due</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-ink">
            {stats.followUpsDue}
          </p>
        </div>
      </div>

      {/* Search & Status Filter */}
      <search className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="tracker-search" className="visually-hidden">
            Search outreach records
          </label>
          <Search
            className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-ink-muted"
            aria-hidden="true"
          />
          <Input
            id="tracker-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by founder, startup, subject, or notes..."
            className="pl-9"
          />
        </div>
        <div className="sm:w-56">
          <label htmlFor="tracker-status" className="visually-hidden">
            Filter by status
          </label>
          <Select
            id="tracker-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {OUTREACH_STATUSES.map((st) => (
              <option key={st} value={st}>
                {OUTREACH_STATUS_LABELS[st]}
              </option>
            ))}
          </Select>
        </div>
      </search>

      {displayedItems.length === 0 ? (
        <EmptyState
          icon={<KanbanSquare className="h-5 w-5" aria-hidden="true" />}
          title="No outreach records match"
          description="Generate a cold email draft for any founder to start tracking your outreach pipeline."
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
        <div>
          {/* Mobile Stacked Cards (< md) */}
          <div className="space-y-3 md:hidden">
            {displayedItems.map((item) => (
              <article
                key={`mobile-${item.log.id}`}
                className="space-y-3 rounded-xl border border-border bg-surface p-4 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/founders/${item.founder.slug}`}
                      className="block truncate text-base font-semibold text-ink hover:text-accent hover:underline"
                    >
                      {item.founder.fullName}
                    </Link>
                    <p className="truncate text-xs text-ink-muted">
                      {item.startup.name} &middot; {item.startup.industry}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                    {formatRelativeDate(item.log.lastActivityAt)}
                  </span>
                </div>

                <div className="rounded-lg border border-border/70 bg-canvas px-3 py-2">
                  <p className="truncate text-xs font-medium text-ink">
                    {item.log.emailSubject || "No subject yet"}
                  </p>
                  <p className="truncate font-mono text-[11px] text-ink-muted">
                    {item.log.intendedRecipient || "Recipient: unknown"}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="block text-[11px] text-ink-muted">
                      Test Send
                    </span>
                    {item.log.testSendStatus ? (
                      <Badge
                        className="mt-1"
                        variant={
                          item.log.testSendStatus === "sent"
                            ? "accent"
                            : item.log.testSendStatus === "rejected"
                              ? "amber"
                              : "danger"
                        }
                      >
                        {item.log.testSendStatus}
                      </Badge>
                    ) : (
                      <span className="mt-1 block text-ink-muted">Not sent</span>
                    )}
                  </div>
                  <div>
                    <span className="block text-[11px] text-ink-muted">
                      Follow-up
                    </span>
                    {item.log.followUpDate ? (
                      <span className="mt-1 inline-flex items-center gap-1 font-mono text-ink">
                        <Calendar className="h-3 w-3 text-accent" aria-hidden="true" />
                        {formatDate(item.log.followUpDate)}
                      </span>
                    ) : (
                      <span className="mt-1 block text-ink-muted">—</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-t border-border/70 pt-3 sm:flex-row sm:items-center">
                  <Select
                    aria-label={`Update status for ${item.founder.fullName}`}
                    value={item.log.status}
                    disabled={savingId === item.log.id}
                    onChange={(e) =>
                      void updateRow(item.log.id, {
                        status: e.target.value as OutreachStatus,
                      })
                    }
                    className="h-10 flex-1 text-xs"
                  >
                    {OUTREACH_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {OUTREACH_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </Select>
                  <Button
                    type="button"
                    size="md"
                    variant="secondary"
                    className="w-full sm:w-auto"
                    onClick={() => openInspector(item)}
                  >
                    <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                    Notes &amp; Log
                  </Button>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop Semantic Table (>= md) */}
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="outreach-table-caption"
            className="table-wrapper hidden rounded-xl border border-border bg-surface shadow-2xs md:block"
          >
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <caption id="outreach-table-caption" className="visually-hidden">
              Outreach tracking table for founder drafts, test sends, and statuses
            </caption>
            <thead className="border-b border-border bg-surface-muted/70 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Founder &amp; Startup
                </th>
                <th scope="col" className="px-4 py-3">
                  Subject &amp; Recipient Meta
                </th>
                <th scope="col" className="px-4 py-3">
                  Outreach Status
                </th>
                <th scope="col" className="px-4 py-3">
                  Test Send
                </th>
                <th scope="col" className="px-4 py-3">
                  Follow-up
                </th>
                <th scope="col" className="px-4 py-3">
                  Last Activity
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {displayedItems.map((item) => (
                <tr key={item.log.id} className="hover:bg-canvas/70">
                  <th scope="row" className="px-4 py-3.5 font-normal">
                    <Link
                      href={`/founders/${item.founder.slug}`}
                      className="font-semibold text-ink hover:text-accent hover:underline"
                    >
                      {item.founder.fullName}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      {item.startup.name} &middot; {item.startup.industry}
                    </p>
                  </th>

                  <td className="max-w-[240px] px-4 py-3.5">
                    <p className="truncate text-xs font-medium text-ink">
                      {item.log.emailSubject || "No subject yet"}
                    </p>
                    <p className="truncate font-mono text-[11px] text-ink-muted">
                      {item.log.intendedRecipient || "Recipient: unknown"}
                    </p>
                  </td>

                  <td className="px-4 py-3.5">
                    <Select
                      aria-label={`Update status for ${item.founder.fullName}`}
                      value={item.log.status}
                      disabled={savingId === item.log.id}
                      onChange={(e) =>
                        void updateRow(item.log.id, {
                          status: e.target.value as OutreachStatus,
                        })
                      }
                      className="h-9 min-w-[165px] text-xs"
                    >
                      {OUTREACH_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {OUTREACH_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </Select>
                  </td>

                  <td className="px-4 py-3.5 text-xs">
                    {item.log.testSendStatus ? (
                      <div>
                        <Badge
                          variant={
                            item.log.testSendStatus === "sent"
                              ? "accent"
                              : item.log.testSendStatus === "rejected"
                                ? "amber"
                                : "danger"
                          }
                        >
                          {item.log.testSendStatus}
                        </Badge>
                        {item.log.testSentAt ? (
                          <p className="mt-1 font-mono text-[11px] text-ink-muted">
                            {formatDate(item.log.testSentAt)}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-ink-muted">Not sent</span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 text-xs">
                    {item.log.followUpDate ? (
                      <span className="inline-flex items-center gap-1 font-mono text-ink">
                        <Calendar className="h-3 w-3 text-accent" aria-hidden="true" />
                        {formatDate(item.log.followUpDate)}
                      </span>
                    ) : (
                      <span className="text-ink-muted">—</span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 font-mono text-xs text-ink-muted">
                    {formatRelativeDate(item.log.lastActivityAt)}
                  </td>

                  <td className="px-4 py-3.5 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => openInspector(item)}
                    >
                      <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                      Notes &amp; Log
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* Notes, Follow-up & Activity Timeline Modal */}
      <dialog
        ref={detailDialogRef}
        aria-labelledby="outreach-modal-title"
        className="m-auto w-[92vw] max-w-xl rounded-2xl border border-border bg-surface p-0 text-ink shadow-xl"
      >
        {activeItem ? (
          <div>
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h1 id="outreach-modal-title" className="text-base font-semibold text-ink">
                  {activeItem.founder.fullName} &middot; {activeItem.startup.name}
                </h1>
                <p className="text-xs text-ink-muted">
                  Notes, follow-up reminder, and activity timeline
                </p>
              </div>
              <button
                type="button"
                onClick={() => detailDialogRef.current?.close()}
                aria-label="Close outreach details"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-5 p-6">
              <div className="space-y-1.5">
                <label
                  htmlFor="modal-followup"
                  className="block text-xs font-medium text-ink"
                >
                  Follow-up Reminder Date
                </label>
                <Input
                  id="modal-followup"
                  type="date"
                  value={followUpDraft}
                  onChange={(e) => setFollowUpDraft(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="modal-notes"
                  className="block text-xs font-medium text-ink"
                >
                  Outreach Notes
                </label>
                <Textarea
                  id="modal-notes"
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Record context, response notes, or next actions..."
                  className="min-h-[100px]"
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="button"
                  disabled={savingId === activeItem.log.id}
                  onClick={() =>
                    void updateRow(activeItem.log.id, {
                      notes: notesDraft,
                      followUpDate: followUpDraft
                        ? `${followUpDraft}T09:00:00.000Z`
                        : null,
                    })
                  }
                >
                  Save Notes &amp; Reminder
                </Button>
              </div>

              <div className="border-t border-border pt-4">
                <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                  Activity Timeline
                </p>
                {activeItem.log.activityHistory.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-muted">
                    No activity events yet.
                  </p>
                ) : (
                  <ul className="mt-2.5 max-h-56 space-y-2.5 overflow-y-auto pr-1">
                    {activeItem.log.activityHistory.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-start justify-between gap-3 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
                      >
                        <div className="flex items-start gap-2">
                          <Clock
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-medium text-ink">{entry.label}</p>
                            {entry.detail ? (
                              <p className="text-ink-muted">{entry.detail}</p>
                            ) : null}
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                          {formatRelativeDate(entry.timestamp)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
