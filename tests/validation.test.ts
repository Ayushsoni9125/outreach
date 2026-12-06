import { describe, expect, it } from "vitest";
import { sanitizeRedirectPath } from "@/lib/auth/session";
import { validateResumeFileMeta } from "@/lib/supabase/storage";
import { profileUpdateSchema } from "@/lib/validation/profile";
import {
  generateDraftSchema,
  OUTREACH_STATUSES,
  updateOutreachSchema,
} from "@/lib/validation/outreach";

describe("Validation & Security Helpers", () => {
  it("prevents open redirects in sanitizeRedirectPath", () => {
    expect(sanitizeRedirectPath("/discover")).toBe("/discover");
    expect(sanitizeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath(null)).toBe("/dashboard");
  });

  it("validates PDF resume file type and size limits", () => {
    expect(validateResumeFileMeta("cv.pdf", "application/pdf", 1024)).toBeNull();
    expect(validateResumeFileMeta("cv.docx", "application/pdf", 1024)).toContain(
      "Only PDF files"
    );
    expect(validateResumeFileMeta("cv.pdf", "text/plain", 1024)).toContain(
      "MIME type"
    );
    expect(
      validateResumeFileMeta("cv.pdf", "application/pdf", 6 * 1024 * 1024)
    ).toContain("5 MB");
    expect(validateResumeFileMeta("cv.pdf", "application/pdf", 0)).toContain(
      "empty"
    );
  });

  it("validates profile update payloads", () => {
    const valid = profileUpdateSchema.safeParse({
      fullName: "Ayush Soni",
      email: "ayush@example.com",
      technicalSkills: ["TypeScript", "Next.js"],
      preferredIndustries: ["Fintech"],
    });
    expect(valid.success).toBe(true);

    const invalid = profileUpdateSchema.safeParse({
      fullName: "",
      email: "not-an-email",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates outreach statuses and draft generation schemas", () => {
    expect(OUTREACH_STATUSES).toContain("test_sent");
    expect(OUTREACH_STATUSES).toContain("contacted_manually");

    const badDraft = generateDraftSchema.safeParse({
      founderId: "not-a-uuid",
    });
    expect(badDraft.success).toBe(false);

    const goodOutreach = updateOutreachSchema.safeParse({
      status: "follow_up",
      notes: "Send portfolio link on Monday",
    });
    expect(goodOutreach.success).toBe(true);
  });
});
