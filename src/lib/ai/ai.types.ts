import { z } from "zod";

export type AiProviderName = "ollama" | "cloudflare";

export interface AiCompletionRequest {
  system: string;
  prompt: string;
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface AiCompletionResult {
  text: string;
  provider: AiProviderName;
  model: string;
}

export interface AiProvider {
  readonly name: AiProviderName;
  readonly model: string;
  complete(request: AiCompletionRequest): Promise<AiCompletionResult>;
}

export class AiProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: string,
    public readonly code:
      | "UNAVAILABLE"
      | "TIMEOUT"
      | "INVALID_RESPONSE"
      | "INPUT_TOO_LARGE"
      | "CONFIG_ERROR"
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}

const clampedString = (max: number) =>
  z
    .string()
    .trim()
    .transform((val) => (val.length > max ? val.slice(0, max) : val));

const clampedTag = (max = 80) =>
  z
    .string()
    .trim()
    .min(1)
    .transform((val) => (val.length > max ? val.slice(0, max) : val));

const optionalYear = z
  .union([z.number(), z.string()])
  .nullable()
  .optional()
  .transform((val) => {
    if (val === null || val === undefined || val === "") return null;
    const n = typeof val === "number" ? val : Number(String(val).trim());
    if (!Number.isInteger(n) || n < 1960 || n > 2035) return null;
    return n;
  });

export const extractedResumeSchema = z.object({
  fullName: clampedString(120).nullable().optional(),
  email: z
    .string()
    .trim()
    .email()
    .nullable()
    .optional()
    .catch(null),
  phone: clampedString(40).nullable().optional(),
  headline: clampedString(240).nullable().optional(),
  bio: clampedString(2000).nullable().optional(),
  technicalSkills: z.array(clampedTag(80)).max(50).default([]),
  nonTechnicalSkills: z.array(clampedTag(80)).max(40).default([]),
  interests: z.array(clampedTag(80)).max(30).default([]),
  achievements: z.array(clampedTag(300)).max(25).default([]),
  educations: z
    .array(
      z.object({
        institution: clampedString(200).pipe(z.string().min(1)),
        degree: clampedString(200).pipe(z.string().min(1)),
        fieldOfStudy: clampedString(160).nullable().optional(),
        startYear: optionalYear,
        endYear: optionalYear,
        highlights: clampedString(600).nullable().optional(),
      })
    )
    .max(12)
    .default([]),
  experiences: z
    .array(
      z.object({
        company: clampedString(200).pipe(z.string().min(1)),
        role: clampedString(200).pipe(z.string().min(1)),
        location: clampedString(160).nullable().optional(),
        startDate: clampedString(60).nullable().optional(),
        endDate: clampedString(60).nullable().optional(),
        isCurrent: z.boolean().optional().default(false),
        description: clampedString(1500).nullable().optional(),
        skillsUsed: z.array(clampedTag(80)).max(25).optional().default([]),
      })
    )
    .max(20)
    .default([]),
  projects: z
    .array(
      z.object({
        title: clampedString(200).pipe(z.string().min(1)),
        description: clampedString(1500).nullable().optional(),
        techStack: z.array(clampedTag(80)).max(20).optional().default([]),
        url: clampedString(400).nullable().optional(),
      })
    )
    .max(20)
    .default([]),
});

export type ExtractedResumeOutput = z.infer<typeof extractedResumeSchema>;

export const generatedEmailSchema = z.object({
  subject: z.string().trim().min(5).max(160),
  body: z.string().trim().min(40).max(2500),
});

export type GeneratedEmailOutput = z.infer<typeof generatedEmailSchema>;
