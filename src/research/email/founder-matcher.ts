import type { ExtractedEmailEvidence, FounderCandidate } from "../types";

const NON_FOUNDER_ROLE_HINTS = [
  "head of sales",
  "sales head",
  "hr manager",
  "human resources",
  "customer support",
  "chief of staff",
  "general manager",
  "vp ",
  "vice president",
  "lead engineer",
  "product manager",
  "advisor",
];

export interface FounderMatchResult {
  matched: boolean;
  founder: FounderCandidate | null;
  reason: string;
}

export function matchEmailToFounder(
  evidence: ExtractedEmailEvidence,
  founders: FounderCandidate[]
): FounderMatchResult {
  const ctx = evidence.surroundingText.toLowerCase();
  const localPart = (evidence.email.split("@")[0] || "").toLowerCase().replace(/[^a-z0-9]/g, "");

  // Reject if surrounding text explicitly attributes this email to a non-founder employee
  if (
    NON_FOUNDER_ROLE_HINTS.some((hint) => ctx.includes(hint)) &&
    !ctx.includes("founder") &&
    !ctx.includes("cofounder")
  ) {
    return {
      matched: false,
      founder: null,
      reason: "Surrounding context indicates a non-founder employee role",
    };
  }

  let bestFounder: FounderCandidate | null = null;
  let bestScore = 0;

  for (const founder of founders) {
    const tokens = founder.fullName
      .toLowerCase()
      .replace(/\b(dr|mr|ms|mrs|prof)\.?\b/g, "")
      .split(/\s+/)
      .filter((t) => t.length >= 3);

    let score = 0;
    const contextHasName = tokens.some((t) => ctx.includes(t));
    if (contextHasName) score += 2;

    const localMatchesName = tokens.some((t) => localPart.includes(t));
    if (localMatchesName) score += 2;

    if (ctx.includes("founder") || ctx.includes("cofounder") || ctx.includes("co-founder")) {
      score += 1;
    }

    if (score > bestScore && contextHasName) {
      bestScore = score;
      bestFounder = founder;
    }
  }

  if (!bestFounder || bestScore < 2) {
    return {
      matched: false,
      founder: null,
      reason: "Insufficient founder-context evidence linking email to an identified founder",
    };
  }

  return {
    matched: true,
    founder: bestFounder,
    reason: `Matched to ${bestFounder.fullName} via source context`,
  };
}
