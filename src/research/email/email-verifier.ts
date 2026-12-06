import dns from "node:dns/promises";
import type { EmailClass, EmailStatus, ConfidenceLevel } from "../types";

const mxCache = new Map<string, boolean>();

export async function checkDomainMx(domain: string): Promise<boolean> {
  const clean = domain.trim().toLowerCase();
  if (!clean) return false;
  if (mxCache.has(clean)) return mxCache.get(clean)!;

  try {
    const records = await dns.resolveMx(clean);
    const valid = Array.isArray(records) && records.length > 0;
    mxCache.set(clean, valid);
    return valid;
  } catch {
    mxCache.set(clean, false);
    return false;
  }
}

export function derivePublicationStatusAndConfidence(params: {
  emailClass: EmailClass;
  sourceType: "official_website" | "public_directory" | "press_release" | "regulator_filing" | "manual_research";
  corroboratedBySecondSource: boolean;
}): {
  emailStatus: EmailStatus;
  confidence: ConfidenceLevel;
} {
  const { emailClass, sourceType, corroboratedBySecondSource } = params;

  if (emailClass === "historical") {
    return {
      emailStatus: "historical",
      confidence: corroboratedBySecondSource ? "medium" : "low",
    };
  }

  if (emailClass === "company_general" || emailClass === "unknown") {
    return {
      emailStatus: "unknown",
      confidence: "low",
    };
  }

  if (sourceType === "official_website") {
    return {
      emailStatus: emailClass === "founder_personal_public" ? "founder_published" : "official_website",
      confidence: "high",
    };
  }

  if (sourceType === "public_directory" || sourceType === "regulator_filing") {
    return {
      emailStatus: "directory_listed",
      confidence: corroboratedBySecondSource ? "high" : "medium",
    };
  }

  return {
    emailStatus: "publicly_published",
    confidence: corroboratedBySecondSource ? "high" : "medium",
  };
}
