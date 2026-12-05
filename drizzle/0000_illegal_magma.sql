CREATE TYPE "public"."data_source_type" AS ENUM('official_website', 'public_directory', 'press_release', 'regulator_filing', 'manual_research');--> statement-breakpoint
CREATE TYPE "public"."email_draft_status" AS ENUM('draft', 'ready_for_review', 'test_sent', 'archived');--> statement-breakpoint
CREATE TYPE "public"."email_test_event_status" AS ENUM('sent', 'failed', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."email_verification_status" AS ENUM('verified', 'invalid', 'risky', 'catch_all', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."outreach_status" AS ENUM('draft', 'ready_for_review', 'test_sent', 'planned_outreach', 'contacted_manually', 'replied', 'follow_up', 'not_interested', 'archived');--> statement-breakpoint
CREATE TYPE "public"."profile_item_source" AS ENUM('manual', 'resume');--> statement-breakpoint
CREATE TYPE "public"."resume_extraction_status" AS ENUM('pending_review', 'applied', 'discarded', 'failed');--> statement-breakpoint
CREATE TYPE "public"."resume_parse_status" AS ENUM('uploaded', 'parsed', 'failed');--> statement-breakpoint
CREATE TABLE "profile_educations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"institution" text NOT NULL,
	"degree" text NOT NULL,
	"field_of_study" text,
	"start_year" integer,
	"end_year" integer,
	"highlights" text,
	"source" "profile_item_source" DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profile_experiences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"company" text NOT NULL,
	"role" text NOT NULL,
	"location" text,
	"start_date" text,
	"end_date" text,
	"is_current" boolean DEFAULT false NOT NULL,
	"description" text,
	"skills_used" text[] DEFAULT '{}' NOT NULL,
	"source" "profile_item_source" DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profile_projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"tech_stack" text[] DEFAULT '{}' NOT NULL,
	"url" text,
	"source" "profile_item_source" DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"full_name" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text,
	"headline" text,
	"bio" text,
	"degree" text,
	"institution" text,
	"graduation_year" integer,
	"previous_companies" text[] DEFAULT '{}' NOT NULL,
	"technical_skills" text[] DEFAULT '{}' NOT NULL,
	"non_technical_skills" text[] DEFAULT '{}' NOT NULL,
	"interests" text[] DEFAULT '{}' NOT NULL,
	"preferred_industries" text[] DEFAULT '{}' NOT NULL,
	"preferred_roles" text[] DEFAULT '{}' NOT NULL,
	"preferred_stages" text[] DEFAULT '{}' NOT NULL,
	"preferred_locations" text[] DEFAULT '{}' NOT NULL,
	"linkedin_url" text,
	"github_url" text,
	"portfolio_url" text,
	"completion_percentage" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"full_name" text,
	"avatar_url" text,
	"onboarding_completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resume_extractions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"resume_file_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"extracted_data" jsonb,
	"status" "resume_extraction_status" DEFAULT 'pending_review' NOT NULL,
	"error_message" text,
	"applied_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resume_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"file_name" text NOT NULL,
	"storage_bucket" text NOT NULL,
	"storage_path" text NOT NULL,
	"mime_type" text NOT NULL,
	"file_size_bytes" integer NOT NULL,
	"extracted_text" text,
	"parse_status" "resume_parse_status" DEFAULT 'uploaded' NOT NULL,
	"parse_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "data_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"source_type" "data_source_type" NOT NULL,
	"base_url" text NOT NULL,
	"terms_checked" boolean DEFAULT true NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "founder_email_verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"founder_id" uuid NOT NULL,
	"email_address" text,
	"source" text NOT NULL,
	"verification_provider" text NOT NULL,
	"verification_status" "email_verification_status" DEFAULT 'unknown' NOT NULL,
	"last_checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "founders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"startup_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"role" text NOT NULL,
	"bio" text NOT NULL,
	"previous_companies" text[] DEFAULT '{}' NOT NULL,
	"education" text[] DEFAULT '{}' NOT NULL,
	"relevant_experience" text NOT NULL,
	"achievements" text[] DEFAULT '{}' NOT NULL,
	"profile_image_url" text,
	"linkedin_url" text,
	"twitter_url" text,
	"public_email" text,
	"email_verification_status" "email_verification_status" DEFAULT 'unknown' NOT NULL,
	"email_source" text,
	"data_source_id" uuid,
	"source_url" text NOT NULL,
	"last_verified_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "startups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"website" text NOT NULL,
	"logo_url" text,
	"description" text NOT NULL,
	"industry" text NOT NULL,
	"sub_industry" text,
	"headquarters" text NOT NULL,
	"founded_year" integer,
	"company_size" text,
	"funding_stage" text,
	"funding_summary" text,
	"tech_stack" text[] DEFAULT '{}' NOT NULL,
	"linkedin_url" text,
	"data_source_id" uuid,
	"source_url" text NOT NULL,
	"last_verified_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"founder_id" uuid NOT NULL,
	"startup_id" uuid NOT NULL,
	"intended_recipient_email" text,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"tone" text DEFAULT 'professional' NOT NULL,
	"length" text DEFAULT 'concise' NOT NULL,
	"match_score" integer DEFAULT 0 NOT NULL,
	"match_reasons" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"evidence_used" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "email_draft_status" DEFAULT 'draft' NOT NULL,
	"ai_provider" text DEFAULT 'template' NOT NULL,
	"ai_model" text DEFAULT 'deterministic' NOT NULL,
	"revision_count" integer DEFAULT 1 NOT NULL,
	"last_test_sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_test_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"draft_id" uuid NOT NULL,
	"founder_id" uuid NOT NULL,
	"intended_recipient_email" text,
	"actual_test_recipient" text NOT NULL,
	"subject_snapshot" text NOT NULL,
	"status" "email_test_event_status" NOT NULL,
	"provider_message_id" text,
	"error_message" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outreach_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"founder_id" uuid NOT NULL,
	"startup_id" uuid NOT NULL,
	"draft_id" uuid,
	"intended_recipient" text,
	"email_subject" text,
	"status" "outreach_status" DEFAULT 'draft' NOT NULL,
	"test_send_status" text,
	"test_sent_at" timestamp with time zone,
	"follow_up_date" timestamp with time zone,
	"notes" text,
	"activity_history" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_founders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"founder_id" uuid NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profile_educations" ADD CONSTRAINT "profile_educations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_experiences" ADD CONSTRAINT "profile_experiences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_projects" ADD CONSTRAINT "profile_projects_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_extractions" ADD CONSTRAINT "resume_extractions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_extractions" ADD CONSTRAINT "resume_extractions_resume_file_id_resume_files_id_fk" FOREIGN KEY ("resume_file_id") REFERENCES "public"."resume_files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_files" ADD CONSTRAINT "resume_files_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "founder_email_verifications" ADD CONSTRAINT "founder_email_verifications_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "founders" ADD CONSTRAINT "founders_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "founders" ADD CONSTRAINT "founders_data_source_id_data_sources_id_fk" FOREIGN KEY ("data_source_id") REFERENCES "public"."data_sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "startups" ADD CONSTRAINT "startups_data_source_id_data_sources_id_fk" FOREIGN KEY ("data_source_id") REFERENCES "public"."data_sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_drafts" ADD CONSTRAINT "email_drafts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_drafts" ADD CONSTRAINT "email_drafts_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_drafts" ADD CONSTRAINT "email_drafts_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_test_events" ADD CONSTRAINT "email_test_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_test_events" ADD CONSTRAINT "email_test_events_draft_id_email_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."email_drafts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_test_events" ADD CONSTRAINT "email_test_events_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_logs" ADD CONSTRAINT "outreach_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_logs" ADD CONSTRAINT "outreach_logs_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_logs" ADD CONSTRAINT "outreach_logs_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_logs" ADD CONSTRAINT "outreach_logs_draft_id_email_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."email_drafts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_founders" ADD CONSTRAINT "saved_founders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_founders" ADD CONSTRAINT "saved_founders_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "profile_educations_user_id_idx" ON "profile_educations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "profile_experiences_user_id_idx" ON "profile_experiences" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "profile_projects_user_id_idx" ON "profile_projects" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_profiles_user_id_idx" ON "user_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "resume_extractions_user_id_idx" ON "resume_extractions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "resume_extractions_file_id_idx" ON "resume_extractions" USING btree ("resume_file_id");--> statement-breakpoint
CREATE INDEX "resume_files_user_id_idx" ON "resume_files" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "resume_files_user_created_idx" ON "resume_files" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "data_sources_name_idx" ON "data_sources" USING btree ("name");--> statement-breakpoint
CREATE INDEX "founder_email_verifications_founder_idx" ON "founder_email_verifications" USING btree ("founder_id");--> statement-breakpoint
CREATE UNIQUE INDEX "founders_slug_idx" ON "founders" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "founders_startup_id_idx" ON "founders" USING btree ("startup_id");--> statement-breakpoint
CREATE INDEX "founders_verification_status_idx" ON "founders" USING btree ("email_verification_status");--> statement-breakpoint
CREATE UNIQUE INDEX "startups_slug_idx" ON "startups" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "startups_industry_idx" ON "startups" USING btree ("industry");--> statement-breakpoint
CREATE INDEX "startups_hq_idx" ON "startups" USING btree ("headquarters");--> statement-breakpoint
CREATE INDEX "startups_stage_idx" ON "startups" USING btree ("funding_stage");--> statement-breakpoint
CREATE INDEX "email_drafts_user_id_idx" ON "email_drafts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "email_drafts_user_founder_idx" ON "email_drafts" USING btree ("user_id","founder_id");--> statement-breakpoint
CREATE INDEX "email_drafts_status_idx" ON "email_drafts" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "email_test_events_user_id_idx" ON "email_test_events" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "email_test_events_draft_id_idx" ON "email_test_events" USING btree ("draft_id");--> statement-breakpoint
CREATE UNIQUE INDEX "outreach_logs_user_founder_idx" ON "outreach_logs" USING btree ("user_id","founder_id");--> statement-breakpoint
CREATE INDEX "outreach_logs_user_status_idx" ON "outreach_logs" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "outreach_logs_last_activity_idx" ON "outreach_logs" USING btree ("user_id","last_activity_at");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_founders_user_founder_idx" ON "saved_founders" USING btree ("user_id","founder_id");--> statement-breakpoint
CREATE INDEX "saved_founders_user_idx" ON "saved_founders" USING btree ("user_id");