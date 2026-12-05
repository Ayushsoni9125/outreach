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

export const extractedResumeSchema = z.object({
  fullName: z.string().trim().max(120).nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal("").transform(() => null)),
  phone: z.string().trim().max(40).nullable().optional(),
  headline: z.string().trim().max(180).nullable().optional(),
  bio: z.string().trim().max(1200).nullable().optional(),
  technicalSkills: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
  nonTechnicalSkills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  interests: z.array(z.string().trim().min(1).max(60)).max(25).default([]),
  achievements: z.array(z.string().trim().min(1).max(240)).max(20).default([]),
  educations: z
    .array(
      z.object({
        institution: z.string().trim().min(1).max(160),
        degree: z.string().trim().min(1).max(160),
        fieldOfStudy: z.string().trim().max(120).nullable().optional(),
        startYear: z.number().int().min(1960).max(2035).nullable().optional(),
        endYear: z.number().int().min(1960).max(2035).nullable().optional(),
        highlights: z.string().trim().max(300).nullable().optional(),
      })
    )
    .max(10)
    .default([]),
  experiences: z
    .array(
      z.object({
        company: z.string().trim().min(1).max(160),
        role: z.string().trim().min(1).max(160),
        location: z.string().trim().max(120).nullable().optional(),
        startDate: z.string().trim().max(40).nullable().optional(),
        endDate: z.string().trim().max(40).nullable().optional(),
        isCurrent: z.boolean().optional().default(false),
        description: z.string().trim().max(600).nullable().optional(),
        skillsUsed: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
      })
    )
    .max(15)
    .default([]),
  projects: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().max(500).nullable().optional(),
        techStack: z.array(z.string().trim().min(1).max(60)).max(15).optional().default([]),
        url: z.string().trim().max(300).nullable().optional(),
      })
    )
    .max(15)
    .default([]),
});

export type ExtractedResumeOutput = z.infer<typeof extractedResumeSchema>;

export const generatedEmailSchema = z.object({
  subject: z.string().trim().min(5).max(160),
  body: z.string().trim().min(40).max(2500),
});

export type GeneratedEmailOutput = z.infer<typeof generatedEmailSchema>;
