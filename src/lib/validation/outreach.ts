import { z } from "zod";

export const EMAIL_TONES = ["professional", "warm", "direct"] as const;
export const EMAIL_LENGTHS = ["short", "concise", "detailed"] as const;

export const DRAFT_STATUSES = [
  "draft",
  "ready_for_review",
  "test_sent",
  "archived",
] as const;

export const OUTREACH_STATUSES = [
  "draft",
  "ready_for_review",
  "test_sent",
  "planned_outreach",
  "contacted_manually",
  "replied",
  "follow_up",
  "not_interested",
  "archived",
] as const;

export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

export const OUTREACH_STATUS_LABELS: Record<OutreachStatus, string> = {
  draft: "Draft",
  ready_for_review: "Ready for review",
  test_sent: "Test sent",
  planned_outreach: "Planned outreach",
  contacted_manually: "Contacted manually",
  replied: "Replied",
  follow_up: "Follow-up",
  not_interested: "Not interested",
  archived: "Archived",
};

export const generateDraftSchema = z.object({
  founderId: z.string().uuid("Valid founderId is required"),
  tone: z.enum(EMAIL_TONES).default("professional"),
  length: z.enum(EMAIL_LENGTHS).default("concise"),
});

export const updateDraftSchema = z.object({
  subject: z.string().trim().min(3, "Subject is required").max(180),
  body: z.string().trim().min(20, "Email body is too short").max(4000),
  status: z.enum(DRAFT_STATUSES).optional(),
  tone: z.enum(EMAIL_TONES).optional(),
  length: z.enum(EMAIL_LENGTHS).optional(),
});

export const sendTestEmailSchema = z.object({
  draftId: z.string().uuid("Valid draftId is required"),
  requestedRecipient: z.string().trim().email().optional(),
});

export const updateOutreachSchema = z.object({
  status: z.enum(OUTREACH_STATUSES).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  followUpDate: z.string().datetime({ offset: true }).nullable().optional().or(z.literal("").transform(() => null)),
});
