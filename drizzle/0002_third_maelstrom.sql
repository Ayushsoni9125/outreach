CREATE TYPE "public"."research_job_status" AS ENUM('running', 'paused', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."research_result_status" AS ENUM('pending_review', 'approved', 'rejected', 'imported');--> statement-breakpoint
ALTER TYPE "public"."email_type" ADD VALUE 'founder_personal_public' BEFORE 'public_company';--> statement-breakpoint
ALTER TYPE "public"."email_type" ADD VALUE 'company_founder_contact' BEFORE 'public_company';--> statement-breakpoint
ALTER TYPE "public"."email_type" ADD VALUE 'company_general' BEFORE 'public_company';--> statement-breakpoint
CREATE TABLE "research_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_name" text NOT NULL,
	"status" "research_job_status" DEFAULT 'running' NOT NULL,
	"candidates_discovered" integer DEFAULT 0 NOT NULL,
	"founders_identified" integer DEFAULT 0 NOT NULL,
	"emails_extracted" integer DEFAULT 0 NOT NULL,
	"eligible_matches" integer DEFAULT 0 NOT NULL,
	"rejected_count" integer DEFAULT 0 NOT NULL,
	"duplicates_skipped" integer DEFAULT 0 NOT NULL,
	"sources_searched" integer DEFAULT 0 NOT NULL,
	"failed_requests" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"error_message" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"level" text DEFAULT 'info' NOT NULL,
	"source_adapter" text NOT NULL,
	"target_url" text,
	"http_status" integer,
	"message" text NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"startup_slug" text NOT NULL,
	"startup_name" text NOT NULL,
	"website" text NOT NULL,
	"canonical_domain" text NOT NULL,
	"industry" text NOT NULL,
	"headquarters" text NOT NULL,
	"founder_name" text NOT NULL,
	"founder_designation" text NOT NULL,
	"founder_email" text,
	"email_type" "email_type" DEFAULT 'unknown' NOT NULL,
	"email_status" "email_status_detail" DEFAULT 'unknown' NOT NULL,
	"email_source_url" text,
	"founder_source_url" text NOT NULL,
	"supporting_evidence" text,
	"source_type" "data_source_type" DEFAULT 'manual_research' NOT NULL,
	"confidence" "source_confidence" DEFAULT 'medium' NOT NULL,
	"mx_valid" boolean DEFAULT false NOT NULL,
	"result_status" "research_result_status" DEFAULT 'pending_review' NOT NULL,
	"rejection_reason" text,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "founder_email_verifications" ADD COLUMN "supporting_evidence" text;--> statement-breakpoint
ALTER TABLE "research_logs" ADD CONSTRAINT "research_logs_job_id_research_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."research_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_results" ADD CONSTRAINT "research_results_job_id_research_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."research_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "research_logs_job_idx" ON "research_logs" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "research_results_job_idx" ON "research_results" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "research_results_status_idx" ON "research_results" USING btree ("result_status");