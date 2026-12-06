import type { EmailClass, ExtractedEmailEvidence, FounderCandidate } from "../types";

const GENERIC_PREFIXES = [
  "info@",
  "support@",
  "careers@",
  "sales@",
  "hello@",
  "contact@",
  "admin@",
  "team@",
  "office@",
  "hr@",
  "press@",
  "media@",
  "feedback@",
  "customercare@",
  "legal@",
  "dpo@",
];

const FREE_PERSONAL_DOMAINS = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com"];

export function isGenericCompanyPrefix(email: string): boolean {
  const lower = email.trim().toLowerCase();
  return GENERIC_PREFIXES.some((p) => lower.startsWith(p));
}

export function isFreePersonalDomain(email: string): boolean {
  const domain = email.split("@")[1]?.toLowerCase() || "";
  return FREE_PERSONAL_DOMAINS.includes(domain);
}

export function classifyEmailEvidence(params: {
  evidence: ExtractedEmailEvidence;
  founder: FounderCandidate;
  startupCanonicalDomain: string;
  explicitlyFounderPublished?: boolean;
}): {
  emailClass: EmailClass;
  eligible: boolean;
  rejectionReason: string | null;
} {
  const { evidence, founder, startupCanonicalDomain, explicitlyFounderPublished } = params;
  const email = evidence.email.trim().toLowerCase();
  const domain = email.split("@")[1] || "";
  const ctx = evidence.surroundingText.toLowerCase();

  // 1. Generic company prefixes are excluded unless explicitly identified as founder's own contact
  if (isGenericCompanyPrefix(email)) {
    const founderTokens = founder.fullName
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    const explicitlyLinkedToFounder =
      Boolean(explicitlyFounderPublished) &&
      founderTokens.some((t) => ctx.includes(t)) &&
      (ctx.includes("reach founder") || ctx.includes("founder contact") || ctx.includes("write to me"));

    if (explicitlyLinkedToFounder) {
      return { emailClass: "company_founder_contact", eligible: true, rejectionReason: null };
    }
    return {
      emailClass: "company_general",
      eligible: false,
      rejectionReason: `Generic company inbox (${email}) excluded under strict founder-email policy`,
    };
  }

  // 2. Free personal webmail (Gmail/Yahoo) excluded unless founder personally published it for business inquiries
  if (isFreePersonalDomain(email)) {
    if (explicitlyFounderPublished && evidence.sourceType === "official_website") {
      return { emailClass: "founder_personal_public", eligible: true, rejectionReason: null };
    }
    return {
      emailClass: "unknown",
      eligible: false,
      rejectionReason: `Personal webmail (${email}) excluded unless explicitly published by founder for business contact`,
    };
  }

  // 3. Historical domain detection
  const cleanStartupDomain = startupCanonicalDomain.replace(/^www\./, "").toLowerCase();
  const isSameDomain =
    domain === cleanStartupDomain ||
    domain.endsWith(`.${cleanStartupDomain}`) ||
    cleanStartupDomain.endsWith(`.${domain}`);

  if (!isSameDomain) {
    // Check if it's the founder's own personal domain (e.g. mail@kshitijkhandelwal.com)
    const nameJoined = founder.fullName.toLowerCase().replace(/[^a-z]/g, "");
    if (nameJoined.length >= 5 && domain.replace(/[^a-z]/g, "").includes(nameJoined.slice(0, 6))) {
      return { emailClass: "founder_personal_public", eligible: true, rejectionReason: null };
    }
    // Otherwise check if historical / legacy domain (e.g. pixxel.co.in vs pixxel.space, myspinny.com vs spinny.com)
    const brandToken = cleanStartupDomain.split(".")[0] || "";
    if (brandToken.length >= 4 && domain.includes(brandToken)) {
      return {
        emailClass: "historical",
        eligible: true,
        rejectionReason: null,
      };
    }
  }

  return {
    emailClass: "founder_direct",
    eligible: true,
    rejectionReason: null,
  };
}
