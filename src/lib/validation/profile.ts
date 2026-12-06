import { z } from "zod";

const stringTagSchema = z.string().trim().min(1).max(80);

export const educationInputSchema = z.object({
  id: z.string().uuid().optional(),
  institution: z.string().trim().min(1, "Institution is required").max(160),
  degree: z.string().trim().min(1, "Degree is required").max(160),
  fieldOfStudy: z.string().trim().max(120).nullable().optional(),
  startYear: z.number().int().min(1960).max(2035).nullable().optional(),
  endYear: z.number().int().min(1960).max(2035).nullable().optional(),
  highlights: z.string().trim().max(400).nullable().optional(),
  source: z.enum(["manual", "resume"]).optional().default("manual"),
});

export const experienceInputSchema = z.object({
  id: z.string().uuid().optional(),
  company: z.string().trim().min(1, "Company name is required").max(160),
  role: z.string().trim().min(1, "Role is required").max(160),
  location: z.string().trim().max(120).nullable().optional(),
  startDate: z.string().trim().max(40).nullable().optional(),
  endDate: z.string().trim().max(40).nullable().optional(),
  isCurrent: z.boolean().optional().default(false),
  description: z.string().trim().max(1500).nullable().optional(),
  skillsUsed: z.array(stringTagSchema).max(20).optional().default([]),
  source: z.enum(["manual", "resume"]).optional().default("manual"),
});

export const projectInputSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Project title is required").max(160),
  description: z.string().trim().max(1500).nullable().optional(),
  techStack: z.array(stringTagSchema).max(20).optional().default([]),
  url: z.string().trim().max(300).nullable().optional(),
  source: z.enum(["manual", "resume"]).optional().default("manual"),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(120),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().trim().max(40).nullable().optional(),
  headline: z.string().trim().max(180).nullable().optional(),
  bio: z.string().trim().max(1500).nullable().optional(),
  degree: z.string().trim().max(160).nullable().optional(),
  institution: z.string().trim().max(160).nullable().optional(),
  graduationYear: z.number().int().min(1960).max(2035).nullable().optional(),
  previousCompanies: z.array(stringTagSchema).max(30).default([]),
  technicalSkills: z.array(stringTagSchema).max(50).default([]),
  nonTechnicalSkills: z.array(stringTagSchema).max(30).default([]),
  interests: z.array(stringTagSchema).max(30).default([]),
  preferredIndustries: z.array(stringTagSchema).max(20).default([]),
  preferredRoles: z.array(stringTagSchema).max(20).default([]),
  preferredStages: z.array(stringTagSchema).max(15).default([]),
  preferredLocations: z.array(stringTagSchema).max(15).default([]),
  linkedinUrl: z.string().trim().max(300).nullable().optional(),
  githubUrl: z.string().trim().max(300).nullable().optional(),
  portfolioUrl: z.string().trim().max(300).nullable().optional(),
  educations: z.array(educationInputSchema).max(15).optional(),
  experiences: z.array(experienceInputSchema).max(25).optional(),
  projects: z.array(projectInputSchema).max(25).optional(),
  markOnboardingComplete: z.boolean().optional(),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const applyExtractionSchema = z.object({
  extractionId: z.string().uuid(),
  fullName: z.string().trim().max(120).nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal("").transform(() => null)),
  phone: z.string().trim().max(40).nullable().optional(),
  headline: z.string().trim().max(180).nullable().optional(),
  bio: z.string().trim().max(1500).nullable().optional(),
  technicalSkills: z.array(stringTagSchema).max(50).default([]),
  nonTechnicalSkills: z.array(stringTagSchema).max(30).default([]),
  interests: z.array(stringTagSchema).max(30).default([]),
  educations: z.array(educationInputSchema).max(15).default([]),
  experiences: z.array(experienceInputSchema).max(25).default([]),
  projects: z.array(projectInputSchema).max(25).default([]),
});

export type ApplyExtractionInput = z.infer<typeof applyExtractionSchema>;
