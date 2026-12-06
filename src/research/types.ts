export type EmailClass =
  | "founder_direct"
  | "founder_personal_public"
  | "company_founder_contact"
  | "company_general"
  | "historical"
  | "unknown";

export type EmailStatus =
  | "publicly_published"
  | "founder_published"
  | "official_website"
  | "directory_listed"
  | "historical"
  | "mailbox_verified"
  | "invalid"
  | "unknown";

export type ConfidenceLevel = "high" | "medium" | "low";

export interface ExtractedEmailEvidence {
  email: string;
  sourceUrl: string;
  sourceTitle: string;
  sourceType: "official_website" | "public_directory" | "press_release" | "regulator_filing" | "manual_research";
  surroundingText: string;
  extractionMethod: "html_mailto" | "html_visible" | "pdf_text" | "structured_directory";
}

export interface FounderCandidate {
  fullName: string;
  designation: string;
  founderType: "founder" | "co_founder";
  sourceUrl: string;
  linkedinUrl?: string | null;
  personalWebsite?: string | null;
}

export interface StartupCandidate {
  slug: string;
  name: string;
  website: string;
  canonicalDomain: string;
  description: string;
  industry: string;
  subIndustry?: string | null;
  headquarters: string;
  headquartersState?: string | null;
  foundedYear?: number | null;
  sourceUrl: string;
  sourceType: "official_website" | "public_directory" | "press_release" | "regulator_filing" | "manual_research";
  founders: FounderCandidate[];
  extractedEmails: ExtractedEmailEvidence[];
}

export interface ClassifiedEmailMatch {
  email: string;
  founderName: string;
  founderDesignation: string;
  startupName: string;
  startupSlug: string;
  emailClass: EmailClass;
  emailStatus: EmailStatus;
  confidence: ConfidenceLevel;
  eligible: boolean;
  rejectionReason: string | null;
  supportingEvidence: string;
  sourceUrls: string[];
  primarySourceUrl: string;
  sourceType: "official_website" | "public_directory" | "press_release" | "regulator_filing" | "manual_research";
  mxValid: boolean;
  discoveredAt: string;
}

export interface ResearchLogEntry {
  level: "info" | "warn" | "error";
  sourceAdapter: string;
  targetUrl?: string;
  httpStatus?: number;
  message: string;
  details?: Record<string, unknown>;
}
