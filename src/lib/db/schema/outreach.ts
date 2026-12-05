import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  emailDraftStatusEnum,
  emailTestEventStatusEnum,
  outreachStatusEnum,
} from "./enums";
import { founders, startups } from "./startups";
import { users } from "./users";

export interface MatchReason {
  dimension:
    | "skills"
    | "industry"
    | "experience"
    | "education"
    | "role"
    | "stage"
    | "location";
  label: string;
  evidence: string;
  points: number;
}

export interface OutreachActivityEntry {
  id: string;
  type:
    | "draft_created"
    | "draft_updated"
    | "test_email_sent"
    | "test_email_failed"
    | "status_changed"
    | "note_updated"
    | "follow_up_set";
  label: string;
  detail?: string;
  timestamp: string;
}

export const savedFounders = pgTable(
  "saved_founders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    founderId: uuid("founder_id")
      .notNull()
      .references(() => founders.id, { onDelete: "cascade" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("saved_founders_user_founder_idx").on(table.userId, table.founderId),
    index("saved_founders_user_idx").on(table.userId),
  ]
);

export const emailDrafts = pgTable(
  "email_drafts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    founderId: uuid("founder_id")
      .notNull()
      .references(() => founders.id, { onDelete: "cascade" }),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id, { onDelete: "cascade" }),
    intendedRecipientEmail: text("intended_recipient_email"),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    tone: text("tone").notNull().default("professional"),
    length: text("length").notNull().default("concise"),
    matchScore: integer("match_score").notNull().default(0),
    matchReasons: jsonb("match_reasons").$type<MatchReason[]>().notNull().default([]),
    evidenceUsed: jsonb("evidence_used").$type<string[]>().notNull().default([]),
    status: emailDraftStatusEnum("status").notNull().default("draft"),
    aiProvider: text("ai_provider").notNull().default("template"),
    aiModel: text("ai_model").notNull().default("deterministic"),
    revisionCount: integer("revision_count").notNull().default(1),
    lastTestSentAt: timestamp("last_test_sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("email_drafts_user_id_idx").on(table.userId),
    index("email_drafts_user_founder_idx").on(table.userId, table.founderId),
    index("email_drafts_status_idx").on(table.userId, table.status),
  ]
);

export const emailTestEvents = pgTable(
  "email_test_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    draftId: uuid("draft_id")
      .notNull()
      .references(() => emailDrafts.id, { onDelete: "cascade" }),
    founderId: uuid("founder_id")
      .notNull()
      .references(() => founders.id, { onDelete: "cascade" }),
    intendedRecipientEmail: text("intended_recipient_email"),
    actualTestRecipient: text("actual_test_recipient").notNull(),
    subjectSnapshot: text("subject_snapshot").notNull(),
    status: emailTestEventStatusEnum("status").notNull(),
    providerMessageId: text("provider_message_id"),
    errorMessage: text("error_message"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("email_test_events_user_id_idx").on(table.userId),
    index("email_test_events_draft_id_idx").on(table.draftId),
  ]
);

export const outreachLogs = pgTable(
  "outreach_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    founderId: uuid("founder_id")
      .notNull()
      .references(() => founders.id, { onDelete: "cascade" }),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id, { onDelete: "cascade" }),
    draftId: uuid("draft_id").references(() => emailDrafts.id, {
      onDelete: "set null",
    }),
    intendedRecipient: text("intended_recipient"),
    emailSubject: text("email_subject"),
    status: outreachStatusEnum("status").notNull().default("draft"),
    testSendStatus: text("test_send_status"),
    testSentAt: timestamp("test_sent_at", { withTimezone: true }),
    followUpDate: timestamp("follow_up_date", { withTimezone: true }),
    notes: text("notes"),
    activityHistory: jsonb("activity_history")
      .$type<OutreachActivityEntry[]>()
      .notNull()
      .default([]),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("outreach_logs_user_founder_idx").on(table.userId, table.founderId),
    index("outreach_logs_user_status_idx").on(table.userId, table.status),
    index("outreach_logs_last_activity_idx").on(table.userId, table.lastActivityAt),
  ]
);
