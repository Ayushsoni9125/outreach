import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { resumeExtractionStatusEnum, resumeParseStatusEnum } from "./enums";
import { users } from "./users";

export interface ExtractedResumePayload {
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  headline?: string | null;
  bio?: string | null;
  technicalSkills: string[];
  nonTechnicalSkills: string[];
  interests: string[];
  achievements: string[];
  educations: Array<{
    institution: string;
    degree: string;
    fieldOfStudy?: string | null;
    startYear?: number | null;
    endYear?: number | null;
    highlights?: string | null;
  }>;
  experiences: Array<{
    company: string;
    role: string;
    location?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    isCurrent?: boolean;
    description?: string | null;
    skillsUsed?: string[];
  }>;
  projects: Array<{
    title: string;
    description?: string | null;
    techStack?: string[];
    url?: string | null;
  }>;
}

export const resumeFiles = pgTable(
  "resume_files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    storageBucket: text("storage_bucket").notNull(),
    storagePath: text("storage_path").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    extractedText: text("extracted_text"),
    parseStatus: resumeParseStatusEnum("parse_status").notNull().default("uploaded"),
    parseError: text("parse_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("resume_files_user_id_idx").on(table.userId),
    index("resume_files_user_created_idx").on(table.userId, table.createdAt),
  ]
);

export const resumeExtractions = pgTable(
  "resume_extractions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    resumeFileId: uuid("resume_file_id")
      .notNull()
      .references(() => resumeFiles.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    extractedData: jsonb("extracted_data").$type<ExtractedResumePayload>(),
    status: resumeExtractionStatusEnum("status")
      .notNull()
      .default("pending_review"),
    errorMessage: text("error_message"),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("resume_extractions_user_id_idx").on(table.userId),
    index("resume_extractions_file_id_idx").on(table.resumeFileId),
  ]
);
