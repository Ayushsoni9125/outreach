import { pgEnum } from "drizzle-orm/pg-core";

export const profileItemSourceEnum = pgEnum("profile_item_source", [
  "manual",
  "resume",
]);

export const resumeParseStatusEnum = pgEnum("resume_parse_status", [
  "uploaded",
  "parsed",
  "failed",
]);

export const resumeExtractionStatusEnum = pgEnum("resume_extraction_status", [
  "pending_review",
  "applied",
  "discarded",
  "failed",
]);

export const dataSourceTypeEnum = pgEnum("data_source_type", [
  "official_website",
  "public_directory",
  "press_release",
  "regulator_filing",
  "manual_research",
]);

export const emailVerificationStatusEnum = pgEnum("email_verification_status", [
  "verified",
  "invalid",
  "risky",
  "catch_all",
  "unknown",
]);

export const emailDraftStatusEnum = pgEnum("email_draft_status", [
  "draft",
  "ready_for_review",
  "test_sent",
  "archived",
]);

export const emailTestEventStatusEnum = pgEnum("email_test_event_status", [
  "sent",
  "failed",
  "rejected",
]);

export const outreachStatusEnum = pgEnum("outreach_status", [
  "draft",
  "ready_for_review",
  "test_sent",
  "planned_outreach",
  "contacted_manually",
  "replied",
  "follow_up",
  "not_interested",
  "archived",
]);
