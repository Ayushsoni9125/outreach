import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

export const ResearchEmailSchema = z.object({
  emailAddress: z.string().email(),
  emailType: z.enum(["founder_direct", "public_company", "shared_inbox", "historical", "unknown"]),
  emailStatusDetail: z.enum([
    "publicly_published",
    "official_website",
    "founder_published",
    "directory_listed",
    "historical",
    "mailbox_verified",
    "invalid",
    "unknown",
  ]),
  sourceUrl: z.string().url(),
  sourceDescription: z.string().min(3),
  evidenceStrength: z.enum(["high", "medium", "low"]).default("medium"),
  verificationStatus: z.enum(["verified", "invalid", "risky", "catch_all", "unknown"]),
  discoveredAt: z.string().optional(),
  notes: z.string().optional(),
});

export const ResearchSourceSchema = z.object({
  sourceUrl: z.string().url(),
  sourceType: z.string().min(2),
  sourceTitle: z.string().min(2),
  fieldsSupported: z.array(z.string()).min(1),
  accessedAt: z.string().optional(),
  confidence: z.enum(["high", "medium", "low"]),
  notes: z.string().optional(),
});

export const ResearchFounderSchema = z.object({
  slug: z.string().min(2),
  fullName: z.string().min(2),
  role: z.string().min(2),
  founderType: z.enum(["founder", "co_founder"]),
  bio: z.string().min(10),
  previousCompanies: z.array(z.string()).default([]),
  education: z.array(z.string()).default([]),
  relevantExperience: z.string().optional(),
  achievements: z.array(z.string()).default([]),
  linkedinUrl: z.string().url().nullable().optional(),
  personalWebsite: z.string().url().nullable().optional(),
  twitterUrl: z.string().url().nullable().optional(),
  publicEmail: z.string().email().nullable().optional(),
  emailVerificationStatus: z.enum(["verified", "invalid", "risky", "catch_all", "unknown"]).default("unknown"),
  emailSource: z.string().url().nullable().optional(),
  sourceConfidence: z.enum(["high", "medium", "low"]).default("high"),
  verificationStatus: z.enum(["verified", "pending_review", "flagged", "rejected"]).default("verified"),
  sourceUrl: z.string().url(),
  emails: z.array(ResearchEmailSchema).default([]),
});

export const ResearchStartupSchema = z.object({
  slug: z.string().min(2),
  name: z.string().min(1),
  website: z.string().url(),
  canonicalDomain: z.string().min(3),
  description: z.string().min(15),
  productDescription: z.string().nullable().optional(),
  problemSolved: z.string().nullable().optional(),
  targetCustomers: z.string().nullable().optional(),
  businessModel: z.string().nullable().optional(),
  industry: z.string().min(2),
  subIndustry: z.string().nullable().optional(),
  headquarters: z.string().min(2),
  headquartersState: z.string().nullable().optional(),
  country: z.string().default("India"),
  foundedYear: z.number().int().min(1990).max(2027).nullable().optional(),
  companySize: z.string().nullable().optional(),
  fundingStage: z.string().nullable().optional(),
  fundingSummary: z.string().nullable().optional(),
  totalFunding: z.string().nullable().optional(),
  latestFundingDate: z.string().nullable().optional(),
  investors: z.array(z.string()).default([]),
  techStack: z.array(z.string()).default([]),
  linkedinUrl: z.string().url().nullable().optional(),
  careersUrl: z.string().url().nullable().optional(),
  hiringStatus: z.string().nullable().optional(),
  sourceConfidence: z.enum(["high", "medium", "low"]).default("high"),
  verificationStatus: z.enum(["verified", "pending_review", "flagged", "rejected"]).default("verified"),
  sourceUrl: z.string().url(),
  lastVerifiedAt: z.string().optional(),
  sources: z.array(ResearchSourceSchema).min(1),
  founders: z.array(ResearchFounderSchema).min(1),
});

export const ReviewedDatasetSchema = z.object({
  generatedAt: z.string(),
  startups: z.array(ResearchStartupSchema).min(1),
});

export type ReviewedDataset = z.infer<typeof ReviewedDatasetSchema>;
export type ReviewedStartup = z.infer<typeof ResearchStartupSchema>;

const GENERIC_INBOX_PREFIXES = [
  "info@",
  "support@",
  "careers@",
  "hello@",
  "contact@",
  "sales@",
  "admin@",
  "team@",
  "office@",
  "hr@",
];

export function isGenericInboxEmail(email: string): boolean {
  const lower = email.trim().toLowerCase();
  return GENERIC_INBOX_PREFIXES.some((p) => lower.startsWith(p));
}

export function loadAndValidateReviewedDataset(
  filePath = path.join(process.cwd(), "data/research/verified-founder-startups.json")
) {
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const parsed = ReviewedDatasetSchema.parse(raw);

  const seenDomains = new Set<string>();
  const seenSlugs = new Set<string>();
  const seenFounderKeys = new Set<string>();
  const errors: string[] = [];
  const rejected: { slug: string; name: string; reason: string }[] = [];

  for (const s of parsed.startups) {
    if (seenSlugs.has(s.slug)) errors.push(`Duplicate startup slug: ${s.slug}`);
    seenSlugs.add(s.slug);

    if (seenDomains.has(s.canonicalDomain)) {
      errors.push(`Duplicate canonical domain: ${s.canonicalDomain} (${s.slug})`);
    }
    seenDomains.add(s.canonicalDomain);

    if (s.sourceConfidence === "low") {
      rejected.push({ slug: s.slug, name: s.name, reason: "LOW confidence record excluded" });
      errors.push(`Startup ${s.name} (${s.slug}) has LOW confidence`);
    }

    const foundersWithEmail = s.founders.filter((f) => Boolean(f.publicEmail && f.emailSource));
    if (foundersWithEmail.length === 0) {
      rejected.push({
        slug: s.slug,
        name: s.name,
        reason: "No founder has a publicly documented email + source URL",
      });
      errors.push(`Startup ${s.name} (${s.slug}) violates strict inclusion rule: 0 founder emails`);
    }

    for (const f of s.founders) {
      const fKey = `${s.slug}::${f.fullName.toLowerCase().trim()}`;
      if (seenFounderKeys.has(fKey)) {
        errors.push(`Duplicate founder in ${s.slug}: ${f.fullName}`);
      }
      seenFounderKeys.add(fKey);

      if (f.publicEmail && !f.emailSource) {
        errors.push(`Founder ${f.fullName} (${s.slug}) has publicEmail without emailSource`);
      }
      if (f.publicEmail && isGenericInboxEmail(f.publicEmail)) {
        errors.push(
          `Founder ${f.fullName} (${s.slug}) uses disallowed generic email ${f.publicEmail}`
        );
      }
      for (const em of f.emails) {
        if (!em.sourceUrl) {
          errors.push(`Email ${em.emailAddress} for ${f.fullName} is missing sourceUrl`);
        }
        if (isGenericInboxEmail(em.emailAddress)) {
          errors.push(
            `Generic company inbox ${em.emailAddress} not allowed for ${f.fullName} (${s.slug})`
          );
        }
      }
    }
  }

  return { dataset: parsed, errors, rejected };
}
