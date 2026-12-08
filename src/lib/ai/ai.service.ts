import { getServerEnv } from "@/lib/env";
import {
  AiProviderError,
  extractedResumeSchema,
  generatedEmailSchema,
  type AiProvider,
  type ExtractedResumeOutput,
  type GeneratedEmailOutput,
} from "./ai.types";
import { CloudflareGatewayProvider } from "./cloudflare.provider";
import { OllamaProvider } from "./ollama.provider";
import {
  buildColdEmailPrompt,
  COLD_EMAIL_SYSTEM_PROMPT,
  type ColdEmailPromptInput,
} from "./prompts/cold-email";
import {
  buildResumeExtractionPrompt,
  RESUME_EXTRACTION_SYSTEM_PROMPT,
} from "./prompts/resume-extraction";

const MAX_RESUME_TEXT_CHARS = 18000;

export function getConfiguredAiProvider(): AiProvider {
  const env = getServerEnv();
  if (env.AI_PROVIDER === "cloudflare") {
    if (!env.AI_GATEWAY_URL || !env.AI_GATEWAY_SECRET) {
      throw new AiProviderError(
        "Cloudflare AI gateway credentials are missing.",
        "cloudflare",
        "CONFIG_ERROR"
      );
    }
    return new CloudflareGatewayProvider(
      env.AI_GATEWAY_URL,
      env.AI_GATEWAY_SECRET
    );
  }
  return new OllamaProvider(env.OLLAMA_URL, env.OLLAMA_MODEL);
}

function repairTruncatedJson(input: string): string {
  // Remove trailing commas before closing brackets/braces
  let s = input.replace(/,\s*([}\]])/g, "$1").trim();

  // Track open braces/brackets outside of string literals
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if (ch === "}" || ch === "]") {
      if (stack.length > 0 && stack[stack.length - 1] === ch) {
        stack.pop();
      }
    }
  }

  if (inString) s += '"';
  // Remove trailing comma after closing any truncated string
  s = s.replace(/,\s*$/, "");
  while (stack.length > 0) {
    s += stack.pop();
  }
  return s.replace(/,\s*([}\]])/g, "$1");
}

export function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  const tryParse = (input: string) => {
    try {
      return JSON.parse(input);
    } catch {
      // Repair unescaped newlines/tabs inside JSON string literals and trailing commas
      const repaired = input
        .replace(/"(?:\\.|[^"\\])*"/g, (match) =>
          match.replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t")
        )
        .replace(/,\s*([}\]])/g, "$1");
      try {
        return JSON.parse(repaired);
      } catch {
        return JSON.parse(repairTruncatedJson(repaired));
      }
    }
  };

  try {
    return tryParse(candidate);
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace !== -1) {
      const sliced =
        lastBrace > firstBrace
          ? candidate.slice(firstBrace, lastBrace + 1)
          : candidate.slice(firstBrace);
      return tryParse(sliced);
    }
    throw new Error("Model output did not contain a valid JSON object.");
  }
}

const KNOWN_SKILLS = [
  "TypeScript", "JavaScript", "Python", "Go", "Java", "C++", "C", "Rust", "SQL",
  "React", "Next.js", "Node.js", "Express", "FastAPI", "Django", "PostgreSQL",
  "MongoDB", "MySQL", "Redis", "Docker", "Kubernetes", "AWS", "GCP", "Azure",
  "Tailwind CSS", "HTML", "CSS", "GraphQL", "REST", "Git", "Linux", "Drizzle",
  "Prisma", "PyTorch", "TensorFlow", "LLMs", "LangChain", "Supabase", "Firebase",
  "Vercel", "Cloudflare",
];

function cleanResumeArtifacts(raw: string): string {
  return raw
    .replace(/[ï§#•●▪▫◦◆◇►▶★☆✓✔]/g, " ")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ");
}

function toStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val
      .map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim()))
      .filter(Boolean);
  }
  if (typeof val === "string") {
    return val
      .split(/[,;|]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function toYearOrNull(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) {
    const y = Math.trunc(val);
    return y >= 1950 && y <= 2035 ? y : null;
  }
  if (typeof val === "string") {
    const m = val.match(/\b(19\d{2}|20\d{2})\b/);
    if (m) return Number(m[1]);
  }
  return null;
}

function toDescriptionString(val: unknown): string | null {
  if (typeof val === "string") return val.trim() || null;
  if (Array.isArray(val)) {
    const joined = val
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean)
      .join(" ");
    return joined || null;
  }
  return null;
}

export function normalizeAiResumePayload(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const obj = raw as Record<string, unknown>;

  const rawEdus = Array.isArray(obj.educations)
    ? obj.educations
    : Array.isArray(obj.education)
      ? obj.education
      : [];
  const educations = rawEdus
    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === "object"))
    .map((e) => ({
      institution:
        typeof e.institution === "string"
          ? e.institution.trim()
          : typeof e.school === "string"
            ? e.school.trim()
            : "",
      degree:
        typeof e.degree === "string" && e.degree.trim()
          ? e.degree.trim()
          : "Degree / Program",
      fieldOfStudy: typeof e.fieldOfStudy === "string" ? e.fieldOfStudy.trim() || null : null,
      startYear: toYearOrNull(e.startYear),
      endYear: toYearOrNull(e.endYear),
      highlights: typeof e.highlights === "string" ? e.highlights.trim() || null : null,
    }))
    .filter((e) => e.institution.length > 0);

  const rawExps = Array.isArray(obj.experiences)
    ? obj.experiences
    : Array.isArray(obj.experience)
      ? obj.experience
      : [];
  const experiences = rawExps
    .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === "object"))
    .map((e) => ({
      company: typeof e.company === "string" ? e.company.trim() : "",
      role:
        typeof e.role === "string" && e.role.trim()
          ? e.role.trim()
          : typeof e.title === "string" && e.title.trim()
            ? e.title.trim()
            : "Role",
      location: typeof e.location === "string" ? e.location.trim() || null : null,
      startDate: typeof e.startDate === "string" ? e.startDate.trim() || null : null,
      endDate: typeof e.endDate === "string" ? e.endDate.trim() || null : null,
      isCurrent: Boolean(e.isCurrent),
      description: toDescriptionString(e.description ?? e.bullets ?? e.details ?? e.summary ?? e.highlights),
      skillsUsed: toStringArray(e.skillsUsed ?? e.technologies ?? e.techStack),
    }))
    .filter((e) => e.company.length > 0);

  const rawProjects = Array.isArray(obj.projects) ? obj.projects : [];
  const projects = rawProjects
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
    .map((p) => ({
      title:
        typeof p.title === "string"
          ? p.title.trim()
          : typeof p.name === "string"
            ? p.name.trim()
            : "",
      description: toDescriptionString(p.description ?? p.bullets ?? p.details ?? p.summary ?? p.highlights),
      techStack: toStringArray(p.techStack ?? p.technologies ?? p.skills),
      url: typeof p.url === "string" && /^https?:\/\//i.test(p.url.trim()) ? p.url.trim() : null,
    }))
    .filter((p) => p.title.length > 0);

  return {
    fullName:
      typeof obj.fullName === "string"
        ? obj.fullName.trim() || null
        : typeof obj.name === "string"
          ? obj.name.trim() || null
          : null,
    email: typeof obj.email === "string" ? obj.email.trim() || null : null,
    phone: typeof obj.phone === "string" ? obj.phone.trim() || null : null,
    headline: typeof obj.headline === "string" ? obj.headline.trim() || null : null,
    bio:
      typeof obj.bio === "string"
        ? obj.bio.trim() || null
        : typeof obj.summary === "string"
          ? obj.summary.trim() || null
          : null,
    technicalSkills: toStringArray(obj.technicalSkills ?? obj.skills),
    nonTechnicalSkills: toStringArray(obj.nonTechnicalSkills),
    interests: toStringArray(obj.interests),
    achievements: toStringArray(obj.achievements),
    educations,
    experiences,
    projects,
  };
}

export function buildDeterministicResumeFallback(
  rawText: string
): ExtractedResumeOutput {
  const cleaned = cleanResumeArtifacts(rawText);
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const email =
    cleaned.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] || null;
  const phone =
    cleaned.match(/(?:\+?\d{1,3}[-.\s]?)?\d{10}/)?.[0]?.trim() || null;

  // Extract clean name from header (strip phone, email, URLs if on same line)
  let fullName: string | null = null;
  for (const line of lines.slice(0, 5)) {
    const stripped = line
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "")
      .replace(/(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com|github\.com)\/[^\s]+/gi, "")
      .replace(/(?:\+?\d{1,3}[-.\s]?)?\d{10}/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (
      stripped.length >= 3 &&
      stripped.length <= 50 &&
      !/^(summary|profile|education|experience|skills|projects)$/i.test(stripped)
    ) {
      fullName = stripped;
      break;
    }
  }

  // Split into sections by common resume headings (exact or inline)
  const sectionHeaderRe =
    /^(summary|professional summary|about me|about|profile|objective|career objective|education|academic background|experience|work experience|internship experience|internships|projects|personal projects|key projects|skills|technical skills|core competencies|achievements|awards|honors|certifications)\b[:\s|-]*$/i;
  const inlineHeaderRe =
    /^(summary|professional summary|profile|objective|education|experience|work experience|internships|projects|skills|technical skills|achievements|certifications)\s+(.{12,})$/i;

  const normalizeSectionKey = (rawKey: string) => {
    const k = rawKey.toLowerCase().replace(/[:\s|-]+$/, "");
    if (k.includes("summary") || k === "profile" || k === "about" || k === "about me" || k.includes("objective")) {
      return "summary";
    }
    if (k.includes("education") || k.includes("academic")) return "education";
    if (k.includes("experience") || k.includes("internship")) return "experience";
    if (k.includes("project")) return "projects";
    if (k.includes("skill") || k.includes("competenc")) return "skills";
    if (k.includes("achiev") || k.includes("award") || k.includes("honor") || k.includes("certif")) {
      return "achievements";
    }
    return k;
  };

  const sections = new Map<string, string[]>();
  let currentSection = "header";
  sections.set(currentSection, []);

  for (const line of lines) {
    if (sectionHeaderRe.test(line)) {
      currentSection = normalizeSectionKey(line);
      if (!sections.has(currentSection)) sections.set(currentSection, []);
      continue;
    }

    const inlineMatch = line.match(inlineHeaderRe);
    if (inlineMatch) {
      currentSection = normalizeSectionKey(inlineMatch[1]);
      if (!sections.has(currentSection)) sections.set(currentSection, []);
      sections.get(currentSection)!.push(inlineMatch[2].trim());
      continue;
    }

    sections.get(currentSection)!.push(line);
  }

  const summaryLines = sections.get("summary") || [];

  const bio =
    summaryLines.length > 0
      ? summaryLines.join(" ").replace(/\s+/g, " ").trim().slice(0, 600)
      : lines
          .slice(1, 5)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 400) || null;

  const lower = cleaned.toLowerCase();
  const technicalSkills = KNOWN_SKILLS.filter((skill) => {
    if (skill === "C") return /\bC\b/.test(cleaned);
    return lower.includes(skill.toLowerCase());
  });

  const eduLines =
    sections.get("education") ||
    lines.filter((l) =>
      /\b(b\.?tech|b\.?e\.?|m\.?tech|mba|b\.?sc|m\.?sc|iit|nit|iiit|bits|university|college|institute)\b/i.test(
        l
      )
    );
  const educations = eduLines.slice(0, 4).map((line) => {
    const years = [...line.matchAll(/\b(19\d{2}|20\d{2})\b/g)].map((m) => Number(m[1]));
    return {
      institution: line.slice(0, 120),
      degree:
        line.match(/\b(B\.?Tech|B\.?E\.?|M\.?Tech|MBA|B\.?Sc|M\.?Sc|Bachelor[^,|]*|Master[^,|]*)\b/i)?.[0] ||
        "Degree / Program",
      fieldOfStudy: null,
      startYear: years[0] ?? null,
      endYear: years[1] ?? null,
      highlights: null,
    };
  });

  const expLines = sections.get("experience") || [];
  const experiences =
    expLines.length > 0
      ? [
          {
            company: expLines[0].slice(0, 100),
            role: expLines[1]?.slice(0, 100) || "Experience",
            location: null,
            startDate: null,
            endDate: null,
            isCurrent: /present|current/i.test(expLines.slice(0, 2).join(" ")),
            description: expLines.slice(1, 5).join(" ").slice(0, 500) || null,
            skillsUsed: [],
          },
        ]
      : [];

  const projLines = sections.get("projects") || [];
  const projects =
    projLines.length > 0
      ? [
          {
            title: projLines[0].slice(0, 120),
            description: projLines.slice(1, 5).join(" ").slice(0, 500) || null,
            techStack: technicalSkills.slice(0, 6),
            url: null,
          },
        ]
      : [];

  const achievementLines = sections.get("achievements") || [];

  return extractedResumeSchema.parse({
    fullName,
    email,
    phone,
    headline: bio ? bio.split(".")[0]?.slice(0, 140) || null : null,
    bio,
    technicalSkills,
    nonTechnicalSkills: [],
    interests: [],
    achievements: achievementLines.slice(0, 6),
    educations,
    experiences,
    projects,
  });
}

export async function extractStructuredResumeWithAi(
  rawResumeText: string,
  providerOverride?: AiProvider
): Promise<{
  data: ExtractedResumeOutput;
  provider: string;
  model: string;
}> {
  const cleaned = cleanResumeArtifacts(rawResumeText).trim();
  if (cleaned.length < 40) {
    throw new AiProviderError(
      "Extracted PDF text is too short to parse reliably. Please enter your profile manually.",
      "parser",
      "INVALID_RESPONSE"
    );
  }

  const truncated =
    cleaned.length > MAX_RESUME_TEXT_CHARS
      ? cleaned.slice(0, MAX_RESUME_TEXT_CHARS)
      : cleaned;

  let provider: AiProvider | null = null;
  try {
    provider = providerOverride ?? getConfiguredAiProvider();
  } catch {
    provider = null;
  }

  if (provider) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await provider.complete({
          system: RESUME_EXTRACTION_SYSTEM_PROMPT,
          prompt:
            attempt === 0
              ? buildResumeExtractionPrompt(truncated)
              : `${buildResumeExtractionPrompt(truncated.slice(0, 9000))}\n\nIMPORTANT: Return ONLY a single valid minified JSON object. Do not include markdown or trailing text.`,
          jsonMode: true,
          temperature: attempt === 0 ? 0.1 : 0,
          maxTokens: 2500,
          timeoutMs: provider.name === "cloudflare" ? 18000 : 35000,
        });

        const parsedJson = extractJsonObject(result.text);
        const normalized = normalizeAiResumePayload(parsedJson);
        const validated = extractedResumeSchema.safeParse(normalized);
        if (validated.success) {
          return {
            data: validated.data,
            provider: result.provider,
            model: result.model,
          };
        }
      } catch {
        // Retry once, then fall back to deterministic parser if AI output is malformed
      }
    }
  }

  return {
    data: buildDeterministicResumeFallback(cleaned),
    provider: "deterministic_fallback",
    model: "deterministic-resume-parser",
  };
}

export function buildDeterministicEmailFallback(
  input: ColdEmailPromptInput
): GeneratedEmailOutput {
  const firstName = input.founder.fullName.split(/\s+/)[0] || input.founder.fullName;
  const topReasons = input.matchReasons.slice(0, 2);
  const overlapSentence =
    topReasons.length > 0
      ? topReasons.map((r) => r.evidence).join(" ")
      : `I have been following ${input.startup.name}'s work in ${input.startup.industry} in ${input.startup.headquarters}.`;

  const topProject = input.candidate.projects[0];
  const topExp = input.candidate.experiences[0];
  const proofPoint = topExp
    ? `Most recently, I worked as ${topExp.role} at ${topExp.company}.`
    : topProject
      ? `Recently, I built ${topProject.title}${
          topProject.techStack?.length
            ? ` using ${topProject.techStack.slice(0, 3).join(", ")}`
            : ""
        }.`
      : input.candidate.technicalSkills.length > 0
        ? `My core technical background spans ${input.candidate.technicalSkills
            .slice(0, 4)
            .join(", ")}.`
        : "";

  const targetRole = input.candidate.preferredRoles[0] || "product & engineering";

  const subject = `${input.candidate.fullName} — ${targetRole} & ${input.startup.name}`;
  const body = [
    `Hi ${firstName},`,
    "",
    `I've been following ${input.startup.name}'s work in ${input.startup.industry} from ${input.startup.headquarters}. ${overlapSentence}`,
    "",
    `${proofPoint} I am exploring ${targetRole} opportunities where I can contribute directly to teams solving practical problems in this space.`,
    "",
    `Would you be open to a brief 10-minute chat or letting me share a concise note on how I could contribute to ${input.startup.name}?`,
    "",
    `Best regards,`,
    input.candidate.fullName,
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n");

  return { subject: subject.slice(0, 150), body };
}

export type FormalizeField = "headline" | "bio" | "experience" | "project";

export function deterministicFormalizeFallback(text: string): string {
  const cleaned = text
    .replace(/\b(kinda|sorta|pretty much|basically|literally|honestly|tbh|lol)\b/gi, "")
    .replace(/\bwanna\b/gi, "want to")
    .replace(/\bgonna\b/gi, "going to")
    .replace(/\bstuff\b/gi, "work")
    .replace(/\bthings\b/gi, "initiatives")
    .replace(/\bi\b/g, "I")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";
  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

export async function formalizeProfileTextWithAi(
  rawText: string,
  field: FormalizeField,
  providerOverride?: AiProvider
): Promise<{
  formalizedText: string;
  provider: string;
  model: string;
}> {
  const trimmed = rawText.trim().slice(0, 2000);
  if (trimmed.length < 3) {
    return {
      formalizedText: trimmed,
      provider: "deterministic_fallback",
      model: "deterministic-formalizer",
    };
  }

  let provider: AiProvider | null = null;
  try {
    provider = providerOverride ?? getConfiguredAiProvider();
  } catch {
    provider = null;
  }

  if (provider) {
    try {
      const lengthHint =
        field === "headline"
          ? "one crisp, professional 6-14 word headline without trailing period"
          : "1-3 concise, formal, recruiter- and founder-ready sentences";

      const result = await provider.complete({
        system:
          'You rewrite informal candidate profile notes into crisp, formal, professional language. STRICT RULE: Preserve ALL original facts, technologies, company names, metrics, and main keywords exactly—never invent new skills, companies, or claims. Return ONLY valid JSON: {"text": "..."} with no markdown or preamble.',
        prompt: `Rewrite this informal ${field} text into ${lengthHint}, keeping all main keywords and facts. Return ONLY {"text":"..."}:\n\n${trimmed}`,
        jsonMode: true,
        temperature: 0.2,
        maxTokens: 350,
        timeoutMs: provider.name === "cloudflare" ? 15000 : 25000,
      });

      let out = result.text;
      try {
        const parsed = extractJsonObject(result.text) as { text?: unknown };
        if (typeof parsed?.text === "string" && parsed.text.trim()) {
          out = parsed.text;
        }
      } catch {
        // Fallback to stripping any chatty preamble lines
      }

      out = out
        .replace(/^(?:here(?:'s| is)|sure[,!]?\s*here(?:'s| is)|below is)[^\n:]*:\s*/i, "")
        .replace(/^["'`]+|["'`]+$/g, "")
        .replace(/^(Rewritten|Formal|Output)\s*:\s*/i, "")
        .trim();

      if (out.length >= 3) {
        return {
          formalizedText: out,
          provider: result.provider,
          model: result.model,
        };
      }
    } catch {
      // Fall back cleanly to deterministic formalizer
    }
  }

  return {
    formalizedText: deterministicFormalizeFallback(trimmed),
    provider: "deterministic_fallback",
    model: "deterministic-formalizer",
  };
}

export async function generateColdEmailWithAi(
  input: ColdEmailPromptInput,
  providerOverride?: AiProvider
): Promise<{
  email: GeneratedEmailOutput;
  provider: string;
  model: string;
  usedFallback: boolean;
  warning?: string;
}> {
  try {
    const provider = providerOverride ?? getConfiguredAiProvider();
    const result = await provider.complete({
      system: COLD_EMAIL_SYSTEM_PROMPT,
      prompt: buildColdEmailPrompt(input),
      jsonMode: true,
      temperature: 0.35,
      maxTokens: 700,
      timeoutMs: 35000,
    });

    const parsedJson = extractJsonObject(result.text);
    const validated = generatedEmailSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AiProviderError(
        "Generated email failed structural validation.",
        result.provider,
        "INVALID_RESPONSE"
      );
    }

    return {
      email: validated.data,
      provider: result.provider,
      model: result.model,
      usedFallback: false,
    };
  } catch (err) {
    const fallback = buildDeterministicEmailFallback(input);
    const message =
      err instanceof Error ? err.message : "AI provider unavailable";
    return {
      email: fallback,
      provider: "deterministic_fallback",
      model: "grounded-template-v1",
      usedFallback: true,
      warning: `AI provider unavailable (${message}). Generated a grounded template draft from your verified overlap instead.`,
    };
  }
}
