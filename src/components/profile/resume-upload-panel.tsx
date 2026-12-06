"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { ExtractedResumePayload } from "@/lib/db/schema/resumes";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { TagInput } from "./tag-input";

export interface ResumeFileSummary {
  id: string;
  fileName: string;
  fileSizeBytes: number;
  parseStatus: "uploaded" | "parsed" | "failed";
  parseError: string | null;
  createdAt: string | Date;
}

export interface ResumeExtractionSummary {
  id: string;
  resumeFileId?: string;
  provider: string;
  model: string;
  status: "pending_review" | "applied" | "discarded" | "failed";
  errorMessage: string | null;
  extractedData: ExtractedResumePayload | null;
}

interface ResumeUploadPanelProps {
  initialResumes: ResumeFileSummary[];
  initialExtraction: ResumeExtractionSummary | null;
  onApplied?: () => void;
}

export function ResumeUploadPanel({
  initialResumes,
  initialExtraction,
  onApplied,
}: ResumeUploadPanelProps) {
  const [resumes, setResumes] = useState<ResumeFileSummary[]>(initialResumes);
  const [extraction, setExtraction] = useState<ResumeExtractionSummary | null>(
    initialExtraction?.status === "pending_review" ? initialExtraction : null
  );
  const [draftData, setDraftData] = useState<ExtractedResumePayload | null>(
    initialExtraction?.status === "pending_review"
      ? initialExtraction.extractedData
      : null
  );
  const [uploading, setUploading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ResumeFileSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  async function handleFileUpload(file: File | null) {
    if (!file) return;
    setError(null);
    setStatusMessage(null);

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a PDF file (.pdf).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("File exceeds 5 MB maximum size.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/resume/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data.resumeFile) {
        setResumes((prev) => [data.resumeFile, ...prev]);
      }

      if (!res.ok && res.status !== 207) {
        setError(data.error || "Resume upload failed.");
        return;
      }

      if (res.status === 207) {
        setError(
          data.error ||
            "PDF uploaded, but AI extraction was unavailable. You can fill out your profile manually below."
        );
        return;
      }

      if (data.extraction?.extractedData) {
        setExtraction(data.extraction);
        setDraftData(data.extraction.extractedData);
        setStatusMessage(
          "Extracted structured details from your resume. Please review and edit before applying."
        );
      }
    } catch {
      setError("Network error while uploading resume.");
    } finally {
      setUploading(false);
    }
  }

  async function handleApplyExtraction() {
    if (!extraction || !draftData) return;
    setApplying(true);
    setError(null);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/resume/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extractionId: extraction.id,
          fullName: draftData.fullName ?? null,
          email: draftData.email ?? null,
          phone: draftData.phone ?? null,
          headline: draftData.headline ?? null,
          bio: draftData.bio ?? null,
          technicalSkills: draftData.technicalSkills ?? [],
          nonTechnicalSkills: draftData.nonTechnicalSkills ?? [],
          interests: draftData.interests ?? [],
          educations: draftData.educations ?? [],
          experiences: draftData.experiences ?? [],
          projects: draftData.projects ?? [],
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || "Failed to apply extracted profile.");
        return;
      }

      setExtraction(null);
      setDraftData(null);
      setStatusMessage("Extracted fields merged into your profile without duplicates.");
      if (onApplied) {
        onApplied();
      }
    } catch {
      setError("Network error while saving extracted data.");
    } finally {
      setApplying(false);
    }
  }

  async function handleDiscardExtraction() {
    if (!extraction) return;
    await fetch(`/api/resume/apply?extractionId=${encodeURIComponent(extraction.id)}`, {
      method: "DELETE",
    });
    setExtraction(null);
    setDraftData(null);
    setStatusMessage("Pending extraction discarded.");
  }

  async function handleDownload(resumeId: string) {
    try {
      const res = await fetch(`/api/resume/${resumeId}/download`);
      const data = await res.json();
      if (res.ok && data.signedUrl) {
        window.open(data.signedUrl, "_blank", "noopener,noreferrer");
      } else {
        setError(data.error || "Could not open resume download link.");
      }
    } catch {
      setError("Failed to generate secure download link.");
    }
  }

  function promptDeleteResume(resume: ResumeFileSummary) {
    setPendingDelete(resume);
    deleteDialogRef.current?.showModal();
  }

  async function confirmDeleteResume() {
    if (!pendingDelete) return;
    const targetId = pendingDelete.id;
    setDeletingId(targetId);
    setError(null);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/resume/${encodeURIComponent(targetId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Failed to delete resume.");
        return;
      }

      setResumes((prev) => prev.filter((item) => item.id !== targetId));
      if (extraction?.resumeFileId === targetId) {
        setExtraction(null);
        setDraftData(null);
      }
      setStatusMessage(`Removed "${pendingDelete.fileName}".`);
      deleteDialogRef.current?.close();
      setPendingDelete(null);
    } catch {
      setError("Network error while deleting resume.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-accent" aria-hidden="true" />
              Resume Upload &amp; AI Review
            </CardTitle>
            <CardDescription>
              Upload a PDF resume (max 5 MB). Files are stored privately and
              parsed strictly without fabricating details.
            </CardDescription>
          </div>
          <Badge variant="neutral">Private Storage</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-border-strong bg-canvas p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-ink">
              Upload your PDF resume to prefill your profile
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Text-based PDFs work best. You will review and edit every
              extracted item before it touches your profile.
            </p>
          </div>
          <label className="inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover sm:w-auto">
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Parsing PDF...</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Choose PDF</span>
              </>
            )}
            <input
              type="file"
              accept="application/pdf,.pdf"
              disabled={uploading}
              className="visually-hidden"
              onChange={(e) => {
                const selected = e.target.files?.[0] ?? null;
                void handleFileUpload(selected);
                e.target.value = "";
              }}
            />
          </label>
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

        {statusMessage ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-accent-soft px-3.5 py-2.5 text-xs text-accent-ink"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

        {/* Review Extracted Data Panel */}
        {extraction && draftData ? (
          <div className="space-y-4 rounded-xl border border-emerald-200 bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-ink">
                  Review Extracted Resume Data
                </h3>
              </div>
              <Badge variant="accent">Ready for Review</Badge>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="extract-fullname"
                  className="block text-xs font-medium text-ink"
                >
                  Extracted Name
                </label>
                <Input
                  id="extract-fullname"
                  value={draftData.fullName ?? ""}
                  onChange={(e) =>
                    setDraftData({ ...draftData, fullName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="extract-headline"
                  className="block text-xs font-medium text-ink"
                >
                  Extracted Headline
                </label>
                <Input
                  id="extract-headline"
                  value={draftData.headline ?? ""}
                  onChange={(e) =>
                    setDraftData({ ...draftData, headline: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="extract-bio"
                className="block text-xs font-medium text-ink"
              >
                Extracted Summary
              </label>
              <Textarea
                id="extract-bio"
                value={draftData.bio ?? ""}
                onChange={(e) =>
                  setDraftData({ ...draftData, bio: e.target.value })
                }
                className="min-h-[76px]"
              />
            </div>

            <TagInput
              label="Technical Skills"
              values={draftData.technicalSkills ?? []}
              onChange={(next) =>
                setDraftData({ ...draftData, technicalSkills: next })
              }
            />

            <TagInput
              label="Non-Technical Skills"
              values={draftData.nonTechnicalSkills ?? []}
              onChange={(next) =>
                setDraftData({ ...draftData, nonTechnicalSkills: next })
              }
            />

            <TagInput
              label="Interests"
              values={draftData.interests ?? []}
              onChange={(next) =>
                setDraftData({ ...draftData, interests: next })
              }
            />

            {draftData.educations.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Education ({draftData.educations.length})
                </p>
                <div className="space-y-2">
                  {draftData.educations.map((ed, idx) => (
                    <div
                      key={`${ed.institution}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          {ed.degree}
                          {ed.fieldOfStudy ? ` in ${ed.fieldOfStudy}` : ""}
                        </p>
                        <p className="text-ink-muted">
                          {ed.institution}
                          {ed.endYear ? ` · Class of ${ed.endYear}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftData({
                            ...draftData,
                            educations: draftData.educations.filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        aria-label={`Remove ${ed.institution}`}
                        className="text-ink-muted hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {draftData.experiences.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Experience ({draftData.experiences.length})
                </p>
                <div className="space-y-2">
                  {draftData.experiences.map((ex, idx) => (
                    <div
                      key={`${ex.company}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          {ex.role} at {ex.company}
                        </p>
                        <p className="text-ink-muted">
                          {[ex.startDate, ex.isCurrent ? "Present" : ex.endDate]
                            .filter(Boolean)
                            .join(" – ")}
                        </p>
                        {ex.description ? (
                          <p className="mt-1 text-ink-muted">{ex.description}</p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftData({
                            ...draftData,
                            experiences: draftData.experiences.filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        aria-label={`Remove ${ex.company}`}
                        className="text-ink-muted hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {draftData.projects.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Projects ({draftData.projects.length})
                </p>
                <div className="space-y-2">
                  {draftData.projects.map((p, idx) => (
                    <div
                      key={`${p.title}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-ink">{p.title}</p>
                        {p.description ? (
                          <p className="mt-0.5 text-ink-muted">{p.description}</p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftData({
                            ...draftData,
                            projects: draftData.projects.filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        aria-label={`Remove ${p.title}`}
                        className="text-ink-muted hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleDiscardExtraction}
              >
                Discard
              </Button>
              <Button
                type="button"
                onClick={handleApplyExtraction}
                disabled={applying}
              >
                {applying ? "Merging..." : "Apply Reviewed Fields to Profile"}
              </Button>
            </div>
          </div>
        ) : null}

        {/* Uploaded Files History */}
        {resumes.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Uploaded Resumes
            </p>
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
              {resumes.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-col justify-between gap-3 px-3.5 py-3 text-xs sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{r.fileName}</p>
                    <p className="text-ink-muted">
                      {Math.round(r.fileSizeBytes / 1024)} KB &middot; Uploaded{" "}
                      {formatDate(r.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        r.parseStatus === "parsed"
                          ? "accent"
                          : r.parseStatus === "failed"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {r.parseStatus}
                    </Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleDownload(r.id)}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label={`Delete ${r.fileName}`}
                      disabled={deletingId === r.id}
                      onClick={() => promptDeleteResume(r)}
                      className="text-danger hover:border-red-300 hover:bg-danger-soft"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </CardContent>

      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-resume-title"
        onClose={() => setPendingDelete(null)}
        className="m-auto w-[92vw] max-w-md rounded-2xl border border-border bg-surface p-6 text-ink shadow-xl"
      >
        <h1 id="delete-resume-title" className="text-base font-semibold text-ink">
          Delete uploaded resume?
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          {pendingDelete
            ? `This will permanently remove "${pendingDelete.fileName}" from your private storage. Existing saved profile fields will not be erased.`
            : "This will permanently remove the selected resume."}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            autoFocus
            disabled={Boolean(deletingId)}
            onClick={() => {
              deleteDialogRef.current?.close();
              setPendingDelete(null);
            }}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={Boolean(deletingId)}
            onClick={() => void confirmDeleteResume()}
          >
            {deletingId ? "Deleting..." : "Delete Resume"}
          </Button>
        </div>
      </dialog>
    </Card>
  );
}
