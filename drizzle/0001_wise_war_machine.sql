CREATE TYPE "public"."email_status_detail" AS ENUM('publicly_published', 'official_website', 'founder_published', 'directory_listed', 'historical', 'mailbox_verified', 'invalid', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."email_type" AS ENUM('founder_direct', 'public_company', 'shared_inbox', 'historical', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."record_verification_status" AS ENUM('verified', 'pending_review', 'flagged', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."source_confidence" AS ENUM('high', 'medium', 'low');--> statement-breakpoint
CREATE TABLE "research_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"startup_id" uuid NOT NULL,
	"founder_id" uuid,
	"source_url" text NOT NULL,
	"source_type" "data_source_type" NOT NULL,
	"source_title" text NOT NULL,
	"fields_supported" text[] DEFAULT '{}' NOT NULL,
	"accessed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"confidence" "source_confidence" DEFAULT 'high' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "founder_email_verifications" ADD COLUMN "email_type" "email_type" DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
ALTER TABLE "founder_email_verifications" ADD COLUMN "email_status_detail" "email_status_detail" DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
ALTER TABLE "founder_email_verifications" ADD COLUMN "source_description" text;--> statement-breakpoint
ALTER TABLE "founder_email_verifications" ADD COLUMN "evidence_strength" "source_confidence" DEFAULT 'medium' NOT NULL;--> statement-breakpoint
ALTER TABLE "founder_email_verifications" ADD COLUMN "discovered_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "founders" ADD COLUMN "founder_type" text DEFAULT 'co_founder' NOT NULL;--> statement-breakpoint
ALTER TABLE "founders" ADD COLUMN "personal_website" text;--> statement-breakpoint
ALTER TABLE "founders" ADD COLUMN "source_confidence" "source_confidence" DEFAULT 'high' NOT NULL;--> statement-breakpoint
ALTER TABLE "founders" ADD COLUMN "verification_status" "record_verification_status" DEFAULT 'verified' NOT NULL;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "canonical_domain" text;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "product_description" text;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "problem_solved" text;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "target_customers" text;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "business_model" text;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "headquarters_state" text;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "country" text DEFAULT 'India' NOT NULL;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "total_funding" text;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "latest_funding_date" text;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "investors" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "careers_url" text;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "hiring_status" text;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "source_confidence" "source_confidence" DEFAULT 'high' NOT NULL;--> statement-breakpoint
ALTER TABLE "startups" ADD COLUMN "verification_status" "record_verification_status" DEFAULT 'verified' NOT NULL;--> statement-breakpoint
ALTER TABLE "research_sources" ADD CONSTRAINT "research_sources_startup_id_startups_id_fk" FOREIGN KEY ("startup_id") REFERENCES "public"."startups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_sources" ADD CONSTRAINT "research_sources_founder_id_founders_id_fk" FOREIGN KEY ("founder_id") REFERENCES "public"."founders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "research_sources_startup_idx" ON "research_sources" USING btree ("startup_id");--> statement-breakpoint
CREATE INDEX "research_sources_founder_idx" ON "research_sources" USING btree ("founder_id");--> statement-breakpoint
CREATE INDEX "founders_record_status_idx" ON "founders" USING btree ("verification_status");--> statement-breakpoint
CREATE INDEX "startups_domain_idx" ON "startups" USING btree ("canonical_domain");--> statement-breakpoint
CREATE INDEX "startups_verification_status_idx" ON "startups" USING btree ("verification_status");