"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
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

interface OnboardingWizardProps {
  initialData: Parameters<typeof buildProfileFormState>[0] & {
    resumes: ResumeFileSummary[];
    latestExtraction: ResumeExtractionSummary | null;
  };
}

const STEPS = [
  { id: 0, title: "Resume & Basics", subtitle: "Upload PDF or enter contact info" },
  { id: 1, title: "Education & Experience", subtitle: "Academic & career history" },
  { id: 2, title: "Skills & Projects", subtitle: "Capabilities & proof of work" },
  { id: 3, title: "Target Startups", subtitle: "Industries, roles, stages & hubs" },
];

export function OnboardingWizard({ initialData }: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<ProfileFormState>(() =>
    buildProfileFormState(initialData)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refreshFromServer() {
    const res = await fetch("/api/profile");
    if (res.ok) {
      const fresh = await res.json();
      setForm(buildProfileFormState(fresh));
    }
  }

  async function persistProfile(markComplete: boolean) {
    setSaving(true);
    setError(null);
    try {
      const payload = serializeProfileForm(form, markComplete);
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save profile.");
        return false;
      }
      setForm(buildProfileFormState(data));
      return true;
    } catch {
      setError("Network error while saving profile.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleNext() {
    if (step === 0 && !form.fullName.trim()) {
      setError("Please enter your full name before continuing.");
      return;
    }
    const saved = await persistProfile(false);
    if (saved) {
      setStep((prev) => Math.min(STEPS.length - 1, prev + 1));
    }
  }

  async function handleFinish() {
    const saved = await persistProfile(true);
    if (saved) {
      router.push("/discover");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
          Guided Setup
        </p>
        <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
          Build your founder-ready profile
        </h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Upload a PDF resume or fill in your background step by step. Your data
          powers transparent founder matching and evidence-backed cold emails.
        </p>
      </div>

      {/* Stepper */}
      <nav aria-label="Onboarding progress">
        <ol className="grid gap-2 sm:grid-cols-4">
          {STEPS.map((item) => {
            const isCurrent = item.id === step;
            const isCompleted = item.id < step;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setStep(item.id)}
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer",
                    isCurrent
                      ? "border-accent bg-accent-soft/60"
                      : isCompleted
                        ? "border-border bg-surface hover:bg-surface-muted"
                        : "border-border bg-surface/60 text-ink-muted hover:bg-surface"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold",
                      isCurrent
                        ? "bg-accent text-white"
                        : isCompleted
                          ? "bg-emerald-700 text-white"
                          : "border border-border-strong bg-surface text-ink-muted"
                    )}
                  >
                    {isCompleted ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : item.id + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-ink-muted">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Step 0: Resume + Basic Details */}
      {step === 0 ? (
        <div className="space-y-6">
          <ResumeUploadPanel
            initialResumes={initialData.resumes}
            initialExtraction={initialData.latestExtraction}
            onApplied={() => void refreshFromServer()}
          />

          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
              <CardDescription>
                Core contact details used in your email sign-offs.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="onb-name" className="block text-sm font-medium text-ink">
                  Full Name *
                </label>
                <Input
                  id="onb-name"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="onb-email" className="block text-sm font-medium text-ink">
                  Email *
                </label>
                <Input
                  id="onb-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="onb-phone" className="block text-sm font-medium text-ink">
                  Phone Number (optional)
                </label>
                <Input
                  id="onb-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98..."
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="onb-headline" className="block text-sm font-medium text-ink">
                  Professional Headline
                </label>
                <Input
                  id="onb-headline"
                  value={form.headline}
                  onChange={(e) => setForm({ ...form, headline: e.target.value })}
                  placeholder="e.g., Final-year CS undergrad · Full-Stack & AI systems"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="onb-bio" className="block text-sm font-medium text-ink">
                  Short Summary
                </label>
                <Textarea
                  id="onb-bio"
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="2–3 factual sentences summarizing what you build and what roles you are targeting."
                />
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Step 1: Education & Work Experience */}
      {step === 1 ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Primary Education</CardTitle>
              <CardDescription>
                Your degree, institution, and graduation year.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="onb-degree" className="block text-sm font-medium text-ink">
                  Degree
                </label>
                <Input
                  id="onb-degree"
                  value={form.degree}
                  onChange={(e) => setForm({ ...form, degree: e.target.value })}
                  placeholder="B.Tech in Computer Science"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="onb-inst" className="block text-sm font-medium text-ink">
                  Institution
                </label>
                <Input
                  id="onb-inst"
                  value={form.institution}
                  onChange={(e) => setForm({ ...form, institution: e.target.value })}
                  placeholder="IIT / NIT / BITS / University"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="onb-grad" className="block text-sm font-medium text-ink">
                  Graduation Year
                </label>
                <Input
                  id="onb-grad"
                  inputMode="numeric"
                  value={form.graduationYear}
                  onChange={(e) =>
                    setForm({ ...form, graduationYear: e.target.value })
                  }
                  placeholder="2026"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>Work Experience</CardTitle>
                  <CardDescription>
                    Internships, full-time roles, and previous companies.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setForm({
                      ...form,
                      experiences: [
                        ...form.experiences,
                        {
                          company: "",
                          role: "",
                          location: "",
                          startDate: "",
                          endDate: "",
                          description: "",
                          skillsUsed: [],
                        },
                      ],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Role
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <TagInput
                label="Previous Companies"
                values={form.previousCompanies}
                onChange={(next) => setForm({ ...form, previousCompanies: next })}
                placeholder="e.g., Swiggy, Postman, Early-stage startup..."
              />

              {form.experiences.map((exp, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-xl border border-border bg-canvas p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-medium text-ink-muted">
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
                      className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      value={exp.company}
                      placeholder="Company name"
                      onChange={(e) => {
                        const next = [...form.experiences];
                        next[idx] = { ...exp, company: e.target.value };
                        setForm({ ...form, experiences: next });
                      }}
                    />
                    <Input
                      value={exp.role}
                      placeholder="Role / Title"
                      onChange={(e) => {
                        const next = [...form.experiences];
                        next[idx] = { ...exp, role: e.target.value };
                        setForm({ ...form, experiences: next });
                      }}
                    />
                    <Input
                      value={exp.startDate ?? ""}
                      placeholder="Start (e.g., May 2025)"
                      onChange={(e) => {
                        const next = [...form.experiences];
                        next[idx] = { ...exp, startDate: e.target.value };
                        setForm({ ...form, experiences: next });
                      }}
                    />
                    <Input
                      value={exp.endDate ?? ""}
                      placeholder="End (e.g., Aug 2025 or Present)"
                      onChange={(e) => {
                        const next = [...form.experiences];
                        next[idx] = { ...exp, endDate: e.target.value };
                        setForm({ ...form, experiences: next });
                      }}
                    />
                  </div>
                  <Textarea
                    value={exp.description ?? ""}
                    placeholder="Concise summary of impact and stack used..."
                    className="min-h-[72px]"
                    onChange={(e) => {
                      const next = [...form.experiences];
                      next[idx] = { ...exp, description: e.target.value };
                      setForm({ ...form, experiences: next });
                    }}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Step 2: Skills, Projects & Interests */}
      {step === 2 ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Skills &amp; Interests</CardTitle>
              <CardDescription>
                Used for deterministic founder matching and truthful email drafting.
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
                onChange={(next) =>
                  setForm({ ...form, nonTechnicalSkills: next })
                }
                suggestions={SUGGESTED_NON_TECH_SKILLS}
              />
              <TagInput
                label="Domain Interests"
                values={form.interests}
                onChange={(next) => setForm({ ...form, interests: next })}
                placeholder="e.g., UPI payments, LLM evaluation, developer infra..."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>Projects</CardTitle>
                  <CardDescription>
                    Concrete things you have built—referenced as real proof in
                    your cold emails.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setForm({
                      ...form,
                      projects: [
                        ...form.projects,
                        { title: "", description: "", techStack: [], url: "" },
                      ],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Project
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {form.projects.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  No projects added yet. Add 1–3 projects so your cold emails
                  reference tangible work.
                </p>
              ) : null}

              {form.projects.map((proj, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-xl border border-border bg-canvas p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-medium text-ink-muted">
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
                      className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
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
                      placeholder="GitHub / Live URL (optional)"
                      onChange={(e) => {
                        const next = [...form.projects];
                        next[idx] = { ...proj, url: e.target.value };
                        setForm({ ...form, projects: next });
                      }}
                    />
                  </div>
                  <Textarea
                    value={proj.description ?? ""}
                    placeholder="What problem does it solve and what did you build?"
                    className="min-h-[72px]"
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
        </div>
      ) : null}

      {/* Step 3: Target Startup Preferences */}
      {step === 3 ? (
        <Card>
          <CardHeader>
            <CardTitle>Startup &amp; Role Preferences</CardTitle>
            <CardDescription>
              Tell Outreach which industries, roles, startup stages, and Indian
              tech hubs you want prioritized.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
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
              onChange={(next) =>
                setForm({ ...form, preferredLocations: next })
              }
              suggestions={SUGGESTED_LOCATIONS}
            />
          </CardContent>
        </Card>
      ) : null}

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        <Button
          type="button"
          variant="outline"
          disabled={step === 0 || saving}
          onClick={() => setStep((prev) => Math.max(0, prev - 1))}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </Button>

        <div className="flex items-center gap-2">
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={() => void handleNext()} disabled={saving}>
              <span>{saving ? "Saving..." : "Save & Continue"}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button type="button" onClick={() => void handleFinish()} disabled={saving}>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? "Completing..." : "Finish & Discover Founders"}</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
