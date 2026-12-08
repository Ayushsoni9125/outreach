"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { TagInput } from "./tag-input";
import {
  ResumeUploadPanel,
  type ResumeExtractionSummary,
  type ResumeFileSummary,
} from "./resume-upload-panel";
import {
  buildProfileFormState,
  serializeProfileForm,
  SUGGESTED_INDUSTRIES,
  SUGGESTED_LOCATIONS,
  SUGGESTED_NON_TECH_SKILLS,
  SUGGESTED_ROLES,
  SUGGESTED_STAGES,
  SUGGESTED_TECH_SKILLS,
  type ProfileFormState,
} from "./profile-form-shared";

interface ProfileEditorProps {
  initialData: Parameters<typeof buildProfileFormState>[0] & {
    profile: (Parameters<typeof buildProfileFormState>[0]["profile"] & {
      completionPercentage: number;
    }) | null;
    resumes: ResumeFileSummary[];
    latestExtraction: ResumeExtractionSummary | null;
  };
}

export function ProfileEditor({ initialData }: ProfileEditorProps) {
  const [form, setForm] = useState<ProfileFormState>(() =>
    buildProfileFormState(initialData)
  );
  const [formalizingField, setFormalizingField] = useState<"headline" | "bio" | null>(null);

  async function handleFormalize(field: "headline" | "bio") {
    const raw = form[field].trim();
    if (raw.length < 3) return;
    setFormalizingField(field);
    try {
      const res = await fetch("/api/ai/formalize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: raw, field }),
      });
      const data = await res.json();
      if (res.ok && data.formalizedText) {
        setForm((prev) => ({ ...prev, [field]: data.formalizedText }));
      }
    } finally {
      setFormalizingField(null);
    }
  }
  const [completion, setCompletion] = useState<number>(
    initialData.profile?.completionPercentage ?? 0
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function refreshFromServer() {
    const res = await fetch("/api/profile");
    if (res.ok) {
      const fresh = await res.json();
      setForm(buildProfileFormState(fresh));
      setCompletion(fresh.profile?.completionPercentage ?? 0);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(serializeProfileForm(form, true)),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update profile.");
        return;
      }
      setForm(buildProfileFormState(data));
      setCompletion(data.profile?.completionPercentage ?? 0);
      setSavedMsg("Profile saved. Founder match scores have updated automatically.");
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
            Candidate Profile
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
            Profile &amp; Resume
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Keep your resume, skills, and startup preferences accurate for
            high-signal recommendations.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2">
          <span className="text-xs font-medium text-ink-muted">Completion</span>
          <Badge variant={completion >= 80 ? "accent" : "amber"}>
            {completion}%
          </Badge>
        </div>
      </div>

      <ResumeUploadPanel
        initialResumes={initialData.resumes}
        initialExtraction={initialData.latestExtraction}
        onApplied={() => void refreshFromServer()}
      />

      <form onSubmit={handleSave} className="space-y-6">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-danger-soft px-4 py-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {savedMsg ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-accent-soft px-4 py-3 text-sm text-accent-ink"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{savedMsg}</span>
          </div>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Identity &amp; Links</CardTitle>
            <CardDescription>
              Basic information and public portfolio links.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="prof-name" className="block text-sm font-medium text-ink">
                Full Name *
              </label>
              <Input
                id="prof-name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="prof-email" className="block text-sm font-medium text-ink">
                Email *
              </label>
              <Input
                id="prof-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="prof-phone" className="block text-sm font-medium text-ink">
                Phone
              </label>
              <Input
                id="prof-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="prof-headline" className="block text-sm font-medium text-ink">
                  Headline
                </label>
                <button
                  type="button"
                  disabled={formalizingField === "headline" || form.headline.trim().length < 3}
                  onClick={() => void handleFormalize("headline")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline disabled:opacity-40 cursor-pointer"
                >
                  {formalizingField === "headline" ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                  )}
                  Formalize with AI
                </button>
              </div>
              <Input
                id="prof-headline"
                value={form.headline}
                onChange={(e) => setForm({ ...form, headline: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="prof-bio" className="block text-sm font-medium text-ink">
                  Bio
                </label>
                <button
                  type="button"
                  disabled={formalizingField === "bio" || form.bio.trim().length < 3}
                  onClick={() => void handleFormalize("bio")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline disabled:opacity-40 cursor-pointer"
                >
                  {formalizingField === "bio" ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                  )}
                  Formalize with AI
                </button>
              </div>
              <Textarea
                id="prof-bio"
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="prof-linkedin" className="block text-sm font-medium text-ink">
                LinkedIn URL
              </label>
              <Input
                id="prof-linkedin"
                type="url"
                value={form.linkedinUrl}
                onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="prof-github" className="block text-sm font-medium text-ink">
                GitHub URL
              </label>
              <Input
                id="prof-github"
                type="url"
                value={form.githubUrl}
                onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Education</CardTitle>
                <CardDescription>Degree, institution, and academic background.</CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setForm({
                    ...form,
                    educations: [
                      ...form.educations,
                      { institution: "", degree: "", fieldOfStudy: "", endYear: null },
                    ],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Education
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="prof-degree" className="block text-sm font-medium text-ink">
                  Primary Degree
                </label>
                <Input
                  id="prof-degree"
                  value={form.degree}
                  onChange={(e) => setForm({ ...form, degree: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prof-inst" className="block text-sm font-medium text-ink">
                  Primary Institution
                </label>
                <Input
                  id="prof-inst"
                  value={form.institution}
                  onChange={(e) => setForm({ ...form, institution: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prof-grad" className="block text-sm font-medium text-ink">
                  Graduation Year
                </label>
                <Input
                  id="prof-grad"
                  inputMode="numeric"
                  value={form.graduationYear}
                  onChange={(e) =>
                    setForm({ ...form, graduationYear: e.target.value })
                  }
                />
              </div>
            </div>

            {form.educations.map((ed, idx) => (
              <div
                key={idx}
                className="grid gap-3 rounded-lg border border-border bg-canvas p-3.5 sm:grid-cols-3"
              >
                <Input
                  value={ed.institution}
                  placeholder="Institution"
                  onChange={(e) => {
                    const next = [...form.educations];
                    next[idx] = { ...ed, institution: e.target.value };
                    setForm({ ...form, educations: next });
                  }}
                />
                <Input
                  value={ed.degree}
                  placeholder="Degree"
                  onChange={(e) => {
                    const next = [...form.educations];
                    next[idx] = { ...ed, degree: e.target.value };
                    setForm({ ...form, educations: next });
                  }}
                />
                <div className="flex gap-2">
                  <Input
                    inputMode="numeric"
                    value={ed.endYear ?? ""}
                    placeholder="Year"
                    onChange={(e) => {
                      const next = [...form.educations];
                      const val = e.target.value.trim();
                      next[idx] = {
                        ...ed,
                        endYear: val ? Number(val) || null : null,
                      };
                      setForm({ ...form, educations: next });
                    }}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Remove education"
                    onClick={() =>
                      setForm({
                        ...form,
                        educations: form.educations.filter((_, i) => i !== idx),
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Experience &amp; Projects</CardTitle>
                <CardDescription>
                  Roles and projects referenced during founder outreach.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setForm({
                      ...form,
                      experiences: [
                        ...form.experiences,
                        { company: "", role: "", description: "", skillsUsed: [] },
                      ],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Role
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setForm({
                      ...form,
                      projects: [
                        ...form.projects,
                        { title: "", description: "", techStack: [] },
                      ],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Project
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <TagInput
              label="Previous Companies"
              values={form.previousCompanies}
              onChange={(next) => setForm({ ...form, previousCompanies: next })}
            />

            {form.experiences.map((exp, idx) => (
              <div
                key={`exp-${idx}`}
                className="space-y-2.5 rounded-lg border border-border bg-canvas p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-ink-muted">
                    Experience #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        experiences: form.experiences.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-xs text-ink-muted hover:text-danger cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Input
                    value={exp.company}
                    placeholder="Company"
                    onChange={(e) => {
                      const next = [...form.experiences];
                      next[idx] = { ...exp, company: e.target.value };
                      setForm({ ...form, experiences: next });
                    }}
                  />
                  <Input
                    value={exp.role}
                    placeholder="Role"
                    onChange={(e) => {
                      const next = [...form.experiences];
                      next[idx] = { ...exp, role: e.target.value };
                      setForm({ ...form, experiences: next });
                    }}
                  />
                </div>
                <Textarea
                  value={exp.description ?? ""}
                  placeholder="Summary of responsibilities & impact"
                  className="min-h-[68px]"
                  onChange={(e) => {
                    const next = [...form.experiences];
                    next[idx] = { ...exp, description: e.target.value };
                    setForm({ ...form, experiences: next });
                  }}
                />
              </div>
            ))}

            {form.projects.map((proj, idx) => (
              <div
                key={`proj-${idx}`}
                className="space-y-2.5 rounded-lg border border-border bg-canvas p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-ink-muted">
                    Project #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        projects: form.projects.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-xs text-ink-muted hover:text-danger cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Input
                    value={proj.title}
                    placeholder="Project title"
                    onChange={(e) => {
                      const next = [...form.projects];
                      next[idx] = { ...proj, title: e.target.value };
                      setForm({ ...form, projects: next });
                    }}
                  />
                  <Input
                    value={proj.url ?? ""}
                    placeholder="URL (optional)"
                    onChange={(e) => {
                      const next = [...form.projects];
                      next[idx] = { ...proj, url: e.target.value };
                      setForm({ ...form, projects: next });
                    }}
                  />
                </div>
                <Textarea
                  value={proj.description ?? ""}
                  placeholder="What you built and technologies used"
                  className="min-h-[68px]"
                  onChange={(e) => {
                    const next = [...form.projects];
                    next[idx] = { ...proj, description: e.target.value };
                    setForm({ ...form, projects: next });
                  }}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Skills &amp; Startup Preferences</CardTitle>
            <CardDescription>
              Direct inputs to the founder matching algorithm.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <TagInput
              label="Technical Skills"
              values={form.technicalSkills}
              onChange={(next) => setForm({ ...form, technicalSkills: next })}
              suggestions={SUGGESTED_TECH_SKILLS}
            />
            <TagInput
              label="Non-Technical Skills"
              values={form.nonTechnicalSkills}
              onChange={(next) => setForm({ ...form, nonTechnicalSkills: next })}
              suggestions={SUGGESTED_NON_TECH_SKILLS}
            />
            <TagInput
              label="Interests"
              values={form.interests}
              onChange={(next) => setForm({ ...form, interests: next })}
            />
            <TagInput
              label="Preferred Industries"
              values={form.preferredIndustries}
              onChange={(next) =>
                setForm({ ...form, preferredIndustries: next })
              }
              suggestions={SUGGESTED_INDUSTRIES}
            />
            <TagInput
              label="Preferred Job Roles"
              values={form.preferredRoles}
              onChange={(next) => setForm({ ...form, preferredRoles: next })}
              suggestions={SUGGESTED_ROLES}
            />
            <TagInput
              label="Preferred Startup Stages"
              values={form.preferredStages}
              onChange={(next) => setForm({ ...form, preferredStages: next })}
              suggestions={SUGGESTED_STAGES}
            />
            <TagInput
              label="Preferred Work Locations"
              values={form.preferredLocations}
              onChange={(next) => setForm({ ...form, preferredLocations: next })}
              suggestions={SUGGESTED_LOCATIONS}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={saving}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? "Saving changes..." : "Save Profile"}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
