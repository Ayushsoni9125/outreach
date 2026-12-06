import {
  boolean,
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
  dataSourceTypeEnum,
  emailStatusDetailEnum,
  emailTypeEnum,
  emailVerificationStatusEnum,
  recordVerificationStatusEnum,
  researchJobStatusEnum,
  researchResultStatusEnum,
  sourceConfidenceEnum,
} from "./enums";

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
    canonicalDomain: text("canonical_domain"),
    logoUrl: text("logo_url"),
    description: text("description").notNull(),
    productDescription: text("product_description"),
    problemSolved: text("problem_solved"),
    targetCustomers: text("target_customers"),
    businessModel: text("business_model"),
    industry: text("industry").notNull(),
    subIndustry: text("sub_industry"),
    headquarters: text("headquarters").notNull(),
    headquartersState: text("headquarters_state"),
    country: text("country").notNull().default("India"),
    foundedYear: integer("founded_year"),
    companySize: text("company_size"),
    fundingStage: text("funding_stage"),
    fundingSummary: text("funding_summary"),
    totalFunding: text("total_funding"),
    latestFundingDate: text("latest_funding_date"),
    investors: text("investors").array().notNull().default([]),
    techStack: text("tech_stack").array().notNull().default([]),
    linkedinUrl: text("linkedin_url"),
    careersUrl: text("careers_url"),
    hiringStatus: text("hiring_status"),
    sourceConfidence: sourceConfidenceEnum("source_confidence")
      .notNull()
      .default("high"),
    verificationStatus: recordVerificationStatusEnum("verification_status")
      .notNull()
      .default("verified"),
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
    index("startups_domain_idx").on(table.canonicalDomain),
    index("startups_industry_idx").on(table.industry),
    index("startups_hq_idx").on(table.headquarters),
    index("startups_stage_idx").on(table.fundingStage),
    index("startups_verification_status_idx").on(table.verificationStatus),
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
    founderType: text("founder_type").notNull().default("co_founder"),
    bio: text("bio").notNull(),
    previousCompanies: text("previous_companies").array().notNull().default([]),
    education: text("education").array().notNull().default([]),
    relevantExperience: text("relevant_experience").notNull(),
    achievements: text("achievements").array().notNull().default([]),
    profileImageUrl: text("profile_image_url"),
    linkedinUrl: text("linkedin_url"),
    personalWebsite: text("personal_website"),
    twitterUrl: text("twitter_url"),
    publicEmail: text("public_email"),
    emailVerificationStatus: emailVerificationStatusEnum("email_verification_status")
      .notNull()
      .default("unknown"),
    emailSource: text("email_source"),
    sourceConfidence: sourceConfidenceEnum("source_confidence")
      .notNull()
      .default("high"),
    verificationStatus: recordVerificationStatusEnum("verification_status")
      .notNull()
      .default("verified"),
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
    index("founders_record_status_idx").on(table.verificationStatus),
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
    emailType: emailTypeEnum("email_type").notNull().default("unknown"),
    emailStatusDetail: emailStatusDetailEnum("email_status_detail")
      .notNull()
      .default("unknown"),
    source: text("source").notNull(),
    sourceDescription: text("source_description"),
    supportingEvidence: text("supporting_evidence"),
    evidenceStrength: sourceConfidenceEnum("evidence_strength")
      .notNull()
      .default("medium"),
    verificationProvider: text("verification_provider").notNull(),
    verificationStatus: emailVerificationStatusEnum("verification_status")
      .notNull()
      .default("unknown"),
    discoveredAt: timestamp("discovered_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("founder_email_verifications_founder_idx").on(table.founderId)]
);

export const researchSources = pgTable(
  "research_sources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    startupId: uuid("startup_id")
      .notNull()
      .references(() => startups.id, { onDelete: "cascade" }),
    founderId: uuid("founder_id").references(() => founders.id, {
      onDelete: "cascade",
    }),
    sourceUrl: text("source_url").notNull(),
    sourceType: dataSourceTypeEnum("source_type").notNull(),
    sourceTitle: text("source_title").notNull(),
    fieldsSupported: text("fields_supported").array().notNull().default([]),
    accessedAt: timestamp("accessed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    confidence: sourceConfidenceEnum("confidence").notNull().default("high"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("research_sources_startup_idx").on(table.startupId),
    index("research_sources_founder_idx").on(table.founderId),
  ]
);

export const researchJobs = pgTable("research_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  sourceName: text("source_name").notNull(),
  status: researchJobStatusEnum("status").notNull().default("running"),
  candidatesDiscovered: integer("candidates_discovered").notNull().default(0),
  foundersIdentified: integer("founders_identified").notNull().default(0),
  emailsExtracted: integer("emails_extracted").notNull().default(0),
  eligibleMatches: integer("eligible_matches").notNull().default(0),
  rejectedCount: integer("rejected_count").notNull().default(0),
  duplicatesSkipped: integer("duplicates_skipped").notNull().default(0),
  sourcesSearched: integer("sources_searched").notNull().default(0),
  failedRequests: integer("failed_requests").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  errorMessage: text("error_message"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
});

export const researchResults = pgTable(
  "research_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => researchJobs.id, { onDelete: "cascade" }),
    startupSlug: text("startup_slug").notNull(),
    startupName: text("startup_name").notNull(),
    website: text("website").notNull(),
    canonicalDomain: text("canonical_domain").notNull(),
    industry: text("industry").notNull(),
    headquarters: text("headquarters").notNull(),
    founderName: text("founder_name").notNull(),
    founderDesignation: text("founder_designation").notNull(),
    founderEmail: text("founder_email"),
    emailType: emailTypeEnum("email_type").notNull().default("unknown"),
    emailStatus: emailStatusDetailEnum("email_status").notNull().default("unknown"),
    emailSourceUrl: text("email_source_url"),
    founderSourceUrl: text("founder_source_url").notNull(),
    supportingEvidence: text("supporting_evidence"),
    sourceType: dataSourceTypeEnum("source_type").notNull().default("manual_research"),
    confidence: sourceConfidenceEnum("confidence").notNull().default("medium"),
    mxValid: boolean("mx_valid").notNull().default(false),
    resultStatus: researchResultStatusEnum("result_status")
      .notNull()
      .default("pending_review"),
    rejectionReason: text("rejection_reason"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("research_results_job_idx").on(table.jobId),
    index("research_results_status_idx").on(table.resultStatus),
  ]
);

export const researchLogs = pgTable(
  "research_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => researchJobs.id, { onDelete: "cascade" }),
    level: text("level").notNull().default("info"),
    sourceAdapter: text("source_adapter").notNull(),
    targetUrl: text("target_url"),
    httpStatus: integer("http_status"),
    message: text("message").notNull(),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("research_logs_job_idx").on(table.jobId)]
);
