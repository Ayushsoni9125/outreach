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
  "TypeScript", "JavaScript", "Python", "Go", "Java", "C++", "Rust", "SQL",
  "React", "Next.js", "Node.js", "Express", "FastAPI", "Django", "PostgreSQL",
  "MongoDB", "Redis", "Docker", "Kubernetes", "AWS", "GCP", "Azure",
  "Tailwind CSS", "GraphQL", "REST", "Git", "Linux", "Drizzle", "Prisma",
  "PyTorch", "TensorFlow", "LLMs", "LangChain", "Supabase", "Firebase",
];

export function buildDeterministicResumeFallback(
  rawText: string
): ExtractedResumeOutput {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const firstLine = lines.find(
    (l) => l.length >= 2 && l.length <= 60 && !l.includes("@") && !/http/i.test(l)
  );
  const lower = rawText.toLowerCase();
  const technicalSkills = KNOWN_SKILLS.filter((skill) =>
    lower.includes(skill.toLowerCase())
  );

  const educationLines = lines
    .filter((l) =>
      /\b(b\.?tech|b\.?e\.?|m\.?tech|mba|b\.?sc|m\.?sc|iit|nit|iiit|bits|university|college|institute)\b/i.test(
        l
      )
    )
    .slice(0, 3);

  return extractedResumeSchema.parse({
    fullName: firstLine || null,
    email: rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] || null,
    phone: null,
    headline: null,
    bio: lines.slice(0, 4).join(" ").slice(0, 280) || null,
    technicalSkills,
    nonTechnicalSkills: [],
    interests: [],
    achievements: [],
    educations: educationLines.map((inst) => ({
      institution: inst.slice(0, 100),
      degree: "Degree / Program",
      fieldOfStudy: null,
      startYear: null,
      endYear: null,
      highlights: null,
    })),
    experiences: [],
    projects: [],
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
  const cleaned = rawResumeText.trim();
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

  const provider = providerOverride ?? getConfiguredAiProvider();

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
        timeoutMs: 45000,
      });

      const parsedJson = extractJsonObject(result.text);
      const validated = extractedResumeSchema.safeParse(parsedJson);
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
