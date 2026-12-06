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

export function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  const tryParse = (input: string) => {
    try {
      return JSON.parse(input);
    } catch {
      // Repair unescaped newlines/tabs inside JSON string literals produced by small 3B models
      const repaired = input.replace(/"(?:\\.|[^"\\])*"/g, (match) =>
        match.replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t")
      );
      return JSON.parse(repaired);
    }
  };

  try {
    return tryParse(candidate);
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const sliced = candidate.slice(firstBrace, lastBrace + 1);
      return tryParse(sliced);
    }
    throw new Error("Model output did not contain a valid JSON object.");
  }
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
  const result = await provider.complete({
    system: RESUME_EXTRACTION_SYSTEM_PROMPT,
    prompt: buildResumeExtractionPrompt(truncated),
    jsonMode: true,
    temperature: 0.1,
    maxTokens: 1600,
    timeoutMs: 45000,
  });

  let parsedJson: unknown;
  try {
    parsedJson = extractJsonObject(result.text);
  } catch {
    throw new AiProviderError(
      "AI model output was not valid JSON during resume extraction.",
      result.provider,
      "INVALID_RESPONSE"
    );
  }

  const validated = extractedResumeSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiProviderError(
      `AI extraction failed schema validation: ${validated.error.issues[0]?.message || "invalid structure"}`,
      result.provider,
      "INVALID_RESPONSE"
    );
  }

  return {
    data: validated.data,
    provider: result.provider,
    model: result.model,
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
