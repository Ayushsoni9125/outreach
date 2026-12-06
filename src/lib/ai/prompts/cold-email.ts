import type { MatchReason } from "@/lib/db/schema/outreach";

export type EmailTone = "professional" | "warm" | "direct";
export type EmailLength = "short" | "concise" | "detailed";

export interface ColdEmailPromptInput {
  candidate: {
    fullName: string;
    headline?: string | null;
    institution?: string | null;
    degree?: string | null;
    technicalSkills: string[];
    experiences: Array<{ company: string; role: string; description?: string | null }>;
    projects: Array<{ title: string; description?: string | null; techStack?: string[] }>;
    preferredRoles: string[];
  };
  founder: {
    fullName: string;
    role: string;
    bio: string;
    previousCompanies: string[];
    relevantExperience: string;
  };
  startup: {
    name: string;
    industry: string;
    headquarters: string;
    description: string;
    fundingStage?: string | null;
    techStack: string[];
  };
  matchReasons: MatchReason[];
  tone: EmailTone;
  length: EmailLength;
}

export const COLD_EMAIL_SYSTEM_PROMPT = `You write high-signal, truthful cold outreach emails from candidates to Indian startup founders.

STRICT TRUTHFULNESS & QUALITY RULES:
1. Use ONLY the verified candidate facts, startup facts, founder facts, and overlap reasons provided.
2. NEVER fabricate personal connections, referrals, shared alumni ties unless explicitly listed in match reasons, unverified metrics, or fake hiring claims.
3. Avoid generic AI flattery ("I hope this email finds you well", "I am deeply inspired by your revolutionary disruption", "game-changing").
4. Keep the tone natural, respectful, specific, and human.
5. Include: a crisp subject line, polite greeting, specific opening tied to the startup/founder, verified common ground & short value proposition from candidate's real projects/experience, clear low-friction ask (e.g., 10-minute chat or sharing portfolio), and professional sign-off using the candidate's name.
6. Return ONLY valid JSON with exact keys: { "subject": string, "body": string }. No markdown code fences.`;

const LENGTH_GUIDANCE: Record<EmailLength, string> = {
  short: "Keep the email body very tight: 70–100 words, 2–3 short paragraphs.",
  concise: "Keep the email body crisp and scannable: 110–150 words, 3–4 short paragraphs.",
  detailed: "Write a thoughtful yet focused note: 160–210 words with concrete project/experience detail.",
};

const TONE_GUIDANCE: Record<EmailTone, string> = {
  professional: "Polite, crisp, thoughtful, and understated.",
  warm: "Personable, collegial, and curious without excessive enthusiasm.",
  direct: "Straight-to-the-point, practical, builder-to-builder tone.",
};

export function buildColdEmailPrompt(input: ColdEmailPromptInput): string {
  const overlapText =
    input.matchReasons.length > 0
      ? input.matchReasons
          .map((r) => `- [${r.dimension}] ${r.label}: ${r.evidence}`)
          .join("\n")
      : "- Candidate expressed interest in this industry and role.";

  const expText =
    input.candidate.experiences.length > 0
      ? input.candidate.experiences
          .slice(0, 3)
          .map((e) => `- ${e.role} at ${e.company}${e.description ? `: ${e.description}` : ""}`)
          .join("\n")
      : "None listed";

  const projText =
    input.candidate.projects.length > 0
      ? input.candidate.projects
          .slice(0, 3)
          .map(
            (p) =>
              `- ${p.title}${p.techStack?.length ? ` (${p.techStack.join(", ")})` : ""}${
                p.description ? `: ${p.description}` : ""
              }`
          )
          .join("\n")
      : "None listed";

  return `Write a cold email FROM ${input.candidate.fullName} TO ${input.founder.fullName} (${input.founder.role} at ${input.startup.name}).
IMPORTANT: Address the greeting to ${input.founder.fullName.split(/\s+/)[0]} and sign the closing with ${input.candidate.fullName}. Do not use placeholders like [Your Name].

STYLE CONTROLS:
- Tone: ${input.tone} (${TONE_GUIDANCE[input.tone]})
- Length: ${input.length} (${LENGTH_GUIDANCE[input.length]})

SENDER (the candidate writing this email):
- Name: ${input.candidate.fullName}
- Headline: ${input.candidate.headline || "Not specified"}
- Education: ${
    [input.candidate.degree, input.candidate.institution].filter(Boolean).join(", ") ||
    "Not specified"
  }
- Technical Skills: ${input.candidate.technicalSkills.slice(0, 12).join(", ") || "Not specified"}
- Target Roles: ${input.candidate.preferredRoles.join(", ") || "Not specified"}
- Experience:\n${expText}
- Projects:\n${projText}

RECIPIENT (the founder receiving this email):
- Name: ${input.founder.fullName}
- Role: ${input.founder.role} at ${input.startup.name}
- Startup: ${input.startup.name} (${input.startup.industry}, ${input.startup.headquarters}${
    input.startup.fundingStage ? `, ${input.startup.fundingStage}` : ""
  })
- Startup Description: ${input.startup.description}
- Startup Tech Stack: ${input.startup.techStack.join(", ") || "Not specified"}
- Founder Bio: ${input.founder.bio}
- Founder Experience: ${input.founder.relevantExperience}

VERIFIED OVERLAP REASONS (use these truthfully):
${overlapText}

Return JSON only: {"subject": "...", "body": "..."}`;
}
