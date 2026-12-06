"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type { MatchReason } from "@/lib/db/schema/outreach";
import { formatRelativeDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";

export interface EmailDraftRecord {
  id: string;
  founderId: string;
  startupId: string;
  intendedRecipientEmail: string | null;
  subject: string;
  body: string;
  tone: string;
  length: string;
  matchScore: number;
  matchReasons: MatchReason[];
  evidenceUsed: string[];
  status: "draft" | "ready_for_review" | "test_sent" | "archived";
  aiProvider: string;
  aiModel: string;
  revisionCount: number;
  lastTestSentAt: string | Date | null;
  updatedAt: string | Date;
}

export interface EmailTestEventRecord {
  id: string;
  status: "sent" | "failed" | "rejected";
  actualTestRecipient: string;
  providerMessageId: string | null;
  errorMessage: string | null;
  sentAt: string | Date | null;
  createdAt: string | Date;
}

interface EmailDraftPanelProps {
  founderId: string;
  founderName: string;
  startupName: string;
  intendedRecipientEmail: string | null;
  matchReasons: MatchReason[];
  initialDraft: EmailDraftRecord | null;
  initialTestEvents?: EmailTestEventRecord[];
  onDraftUpdated?: (draft: EmailDraftRecord) => void;
}

export function EmailDraftPanel({
  founderId,
  founderName,
  startupName,
  intendedRecipientEmail,
  matchReasons,
  initialDraft,
  initialTestEvents = [],
  onDraftUpdated,
}: EmailDraftPanelProps) {
  const [draft, setDraft] = useState<EmailDraftRecord | null>(initialDraft);
  const [subject, setSubject] = useState(initialDraft?.subject ?? "");
  const [body, setBody] = useState(initialDraft?.body ?? "");
  const [tone, setTone] = useState<"professional" | "warm" | "direct">(
    (initialDraft?.tone as "professional" | "warm" | "direct") ?? "professional"
  );
  const [length, setLength] = useState<"short" | "concise" | "detailed">(
    (initialDraft?.length as "short" | "concise" | "detailed") ?? "concise"
  );
  const [testEvents, setTestEvents] =
    useState<EmailTestEventRecord[]>(initialTestEvents);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const previewDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setDraft(initialDraft);
    setSubject(initialDraft?.subject ?? "");
    setBody(initialDraft?.body ?? "");
    setTone(
      (initialDraft?.tone as "professional" | "warm" | "direct") ??
        "professional"
    );
    setLength(
      (initialDraft?.length as "short" | "concise" | "detailed") ?? "concise"
    );
    setIsDirty(false);
  }, [initialDraft]);

  // Debounced autosave when user edits subject/body
  useEffect(() => {
    if (!draft || !isDirty) return;
    if (subject.trim().length < 3 || body.trim().length < 20) return;

    const timer = setTimeout(() => {
      void saveDraftChanges();
    }, 1400);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, body, isDirty]);

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ founderId, tone, length }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate cold email.");
        return;
      }
      setDraft(data.draft);
      setSubject(data.draft.subject);
      setBody(data.draft.body);
      setIsDirty(false);
      if (onDraftUpdated) onDraftUpdated(data.draft);

      if (data.warning) {
        setNotice(data.warning);
      } else {
        setNotice(
          "Draft generated from your verified profile and startup overlap."
        );
      }
    } catch {
      setError("Network error while generating email draft.");
    } finally {
      setGenerating(false);
    }
  }

  async function saveDraftChanges(
    statusOverride?: "draft" | "ready_for_review" | "test_sent" | "archived"
  ) {
    if (!draft) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/emails/${draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          body,
          tone,
          length,
          ...(statusOverride ? { status: statusOverride } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save draft changes.");
        return;
      }
      setDraft(data.draft);
      setIsDirty(false);
      if (onDraftUpdated) onDraftUpdated(data.draft);
      if (statusOverride === "ready_for_review") {
        setNotice("Draft marked as ready for review.");
      }
    } catch {
      setError("Network error while saving draft.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSendTestEmail() {
    if (!draft) return;
    setSendingTest(true);
    setError(null);
    setNotice(null);

    if (isDirty) {
      await saveDraftChanges();
    }

    try {
      const res = await fetch("/api/emails/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftId: draft.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send test email.");
        if (data.event) {
          setTestEvents((prev) => [data.event, ...prev]);
        }
        return;
      }
      setDraft(data.draft);
      if (data.event) {
        setTestEvents((prev) => [data.event, ...prev]);
      }
      if (onDraftUpdated) onDraftUpdated(data.draft);
      setNotice(
        "Test email sent strictly to your own verification inbox. Founder was NOT marked as contacted."
      );
    } catch {
      setError("Network error while sending test email.");
    } finally {
      setSendingTest(false);
    }
  }

  async function handleCopy() {
    const fullText = `Subject: ${subject}\n\n${body}`;
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const latestTestEvent = testEvents[0] ?? null;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
              Personalized Cold Email Studio
            </CardTitle>
            <CardDescription>
              Drafted for {founderName} ({startupName}) strictly from verified
              profile and company evidence.
            </CardDescription>
          </div>

          {draft ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">Rev #{draft.revisionCount}</Badge>
              <Badge
                variant={
                  draft.status === "test_sent"
                    ? "accent"
                    : draft.status === "ready_for_review"
                      ? "amber"
                      : "neutral"
                }
              >
                {draft.status.replace(/_/g, " ")}
              </Badge>
            </div>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Tone & Length Controls + Generate */}
        <div className="grid gap-3 rounded-xl border border-border bg-canvas p-4 sm:grid-cols-3 sm:items-end">
          <div className="space-y-1.5">
            <label htmlFor={`tone-${founderId}`} className="block text-xs font-medium text-ink">
              Tone
            </label>
            <Select
              id={`tone-${founderId}`}
              value={tone}
              onChange={(e) =>
                setTone(e.target.value as "professional" | "warm" | "direct")
              }
            >
              <option value="professional">Professional</option>
              <option value="warm">Warm &amp; Conversational</option>
              <option value="direct">Direct Builder-to-Builder</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`length-${founderId}`} className="block text-xs font-medium text-ink">
              Length
            </label>
            <Select
              id={`length-${founderId}`}
              value={length}
              onChange={(e) =>
                setLength(e.target.value as "short" | "concise" | "detailed")
              }
            >
              <option value="short">Short (70–100 words)</option>
              <option value="concise">Concise (110–150 words)</option>
              <option value="detailed">Detailed (160–210 words)</option>
            </Select>
          </div>

          <Button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating}
            className="w-full"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Generating...</span>
              </>
            ) : draft ? (
              <>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Regenerate Draft</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Generate Cold Email</span>
              </>
            )}
          </Button>
        </div>

        {/* Supporting Evidence Box */}
        <div className="rounded-lg border border-border bg-surface-muted/50 p-3.5">
          <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
            Verified Personalization Evidence
          </p>
          {matchReasons.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {matchReasons.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-ink">
                  <CheckCircle2
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <span>{r.evidence}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-xs text-ink-muted">
              No specific profile overlap detected yet. Complete your profile
              skills and preferences for stronger personalization evidence.
            </p>
          )}
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {notice ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-accent-soft px-3.5 py-2.5 text-xs text-accent-ink"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        ) : null}

        {draft ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <span>
                Intended recipient metadata:{" "}
                <strong className="text-ink">
                  {intendedRecipientEmail || "Not publicly listed (unknown)"}
                </strong>
              </span>
              <span className="font-mono">
                {saving
                  ? "Autosaving..."
                  : isDirty
                    ? "Unsaved edits"
                    : `Saved ${formatRelativeDate(draft.updatedAt)}`}
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`subj-${draft.id}`}
                className="block text-xs font-medium text-ink"
              >
                Subject Line
              </label>
              <Input
                id={`subj-${draft.id}`}
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setIsDirty(true);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`body-${draft.id}`}
                className="block text-xs font-medium text-ink"
              >
                Email Body
              </label>
              <Textarea
                id={`body-${draft.id}`}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  setIsDirty(true);
                }}
                className="min-h-[220px] font-sans leading-relaxed"
              />
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => void saveDraftChanges()}
                >
                  Save Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void saveDraftChanges("ready_for_review")}
                >
                  Mark Ready for Testing
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => void handleCopy()}
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => previewDialogRef.current?.showModal()}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Preview</span>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {latestTestEvent?.status === "failed" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={sendingTest}
                    onClick={() => void handleSendTestEmail()}
                  >
                    Retry Test Send
                  </Button>
                ) : null}
                <Button
                  type="button"
                  className="w-full sm:w-auto"
                  disabled={sendingTest}
                  onClick={() => void handleSendTestEmail()}
                >
                  {sendingTest ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Sending test...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>Send Test Email</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Test-Only Safety Notice */}
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-accent-soft/70 px-3.5 py-2.5 text-xs text-accent-ink">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  Test email — sent only to your own inbox.
                </p>
                <p className="mt-0.5 opacity-90">
                  Real founders are never emailed by this application. Sending a
                  test email logs a test-send event and does not mark the founder
                  as contacted.
                </p>
              </div>
            </div>

            {/* Test Send Log */}
            {testEvents.length > 0 ? (
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                  Recent Test Deliveries
                </p>
                <ul className="divide-y divide-border rounded-lg border border-border bg-canvas text-xs">
                  {testEvents.slice(0, 4).map((ev) => (
                    <li
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="text-ink">
                        {ev.status === "sent"
                          ? "Delivered to your verified test inbox"
                          : ev.errorMessage || "Delivery failed"}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            ev.status === "sent"
                              ? "accent"
                              : ev.status === "rejected"
                                ? "amber"
                                : "danger"
                          }
                        >
                          {ev.status}
                        </Badge>
                        <span className="font-mono text-[11px] text-ink-muted">
                          {formatRelativeDate(ev.sentAt ?? ev.createdAt)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-ink-muted">
            Click <strong>Generate Cold Email</strong> above to create an
            editable, evidence-backed draft for {founderName}.
          </p>
        )}
      </CardContent>

      {/* Native Accessible Email Preview Modal */}
      <dialog
        ref={previewDialogRef}
        aria-labelledby={`preview-title-${founderId}`}
        className="m-auto w-[92vw] max-w-2xl rounded-2xl border border-border bg-surface p-0 text-ink shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h1
            id={`preview-title-${founderId}`}
            className="text-base font-semibold text-ink"
          >
            Email Preview — {founderName} ({startupName})
          </h1>
          <button
            type="button"
            onClick={() => previewDialogRef.current?.close()}
            aria-label="Close preview"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-4 p-6">
          <div className="rounded-lg border border-border bg-canvas px-4 py-3 text-xs">
            <p>
              <span className="font-medium text-ink-muted">Test Recipient:</span>{" "}
              Your verified test inbox only
            </p>
            <p className="mt-1">
              <span className="font-medium text-ink-muted">
                Intended Founder Metadata:
              </span>{" "}
              {intendedRecipientEmail || "Not publicly listed (unknown)"}
            </p>
            <p className="mt-1">
              <span className="font-medium text-ink-muted">Subject:</span>{" "}
              <strong className="text-ink">{subject}</strong>
            </p>
          </div>
          <div className="whitespace-pre-wrap rounded-lg border border-border bg-surface p-5 text-sm leading-relaxed text-ink">
            {body}
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
          <Button
            type="button"
            variant="secondary"
            onClick={() => previewDialogRef.current?.close()}
          >
            Close
          </Button>
        </div>
      </dialog>
    </Card>
  );
}
