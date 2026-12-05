import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { dataSourceTypeEnum, emailVerificationStatusEnum } from "./enums";

export const dataSources = pgTable(
  "data_sources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    sourceType: dataSourceTypeEnum("source_type").notNull(),
    baseUrl: text("base_url").notNull(),
    termsChecked: boolean("terms_checked").notNull().default(true),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("data_sources_name_idx").on(table.name)]
);

export const startups = pgTable(
  "startups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    website: text("website").notNull(),
    logoUrl: text("logo_url"),
    description: text("description").notNull(),
    industry: text("industry").notNull(),
    subIndustry: text("sub_industry"),
    headquarters: text("headquarters").notNull(),
    foundedYear: integer("founded_year"),
    companySize: text("company_size"),
    fundingStage: text("funding_stage"),
    fundingSummary: text("funding_summary"),
    techStack: text("tech_stack").array().notNull().default([]),
    linkedinUrl: text("linkedin_url"),
    dataSourceId: uuid("data_source_id").references(() => dataSources.id, {
      onDelete: "set null",
    }),
    sourceUrl: text("source_url").notNull(),
    lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("startups_slug_idx").on(table.slug),
    index("startups_industry_idx").on(table.industry),
    index("startups_hq_idx").on(table.headquarters),
    index("startups_stage_idx").on(table.fundingStage),
  ]
);

export const founders = pgTable(
  "founders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    role: text("role").notNull(),
    bio: text("bio").notNull(),
    previousCompanies: text("previous_companies").array().notNull().default([]),
    education: text("education").array().notNull().default([]),
    relevantExperience: text("relevant_experience").notNull(),
    achievements: text("achievements").array().notNull().default([]),
    profileImageUrl: text("profile_image_url"),
    linkedinUrl: text("linkedin_url"),
    twitterUrl: text("twitter_url"),
    publicEmail: text("public_email"),
    emailVerificationStatus: emailVerificationStatusEnum("email_verification_status")
      .notNull()
      .default("unknown"),
    emailSource: text("email_source"),
    dataSourceId: uuid("data_source_id").references(() => dataSources.id, {
      onDelete: "set null",
    }),
    sourceUrl: text("source_url").notNull(),
    lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("founders_slug_idx").on(table.slug),
    index("founders_startup_id_idx").on(table.startupId),
    index("founders_verification_status_idx").on(table.emailVerificationStatus),
  ]
);

export const founderEmailVerifications = pgTable(
  "founder_email_verifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    founderId: uuid("founder_id")
      .notNull()
      .references(() => founders.id, { onDelete: "cascade" }),
    emailAddress: text("email_address"),
    source: text("source").notNull(),
    verificationProvider: text("verification_provider").notNull(),
    verificationStatus: emailVerificationStatusEnum("verification_status")
      .notNull()
      .default("unknown"),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("founder_email_verifications_founder_idx").on(table.founderId)]
);
