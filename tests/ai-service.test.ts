import { describe, expect, it } from "vitest";
import {
  extractJsonObject,
  extractStructuredResumeWithAi,
  generateColdEmailWithAi,
} from "@/lib/ai/ai.service";
import { AiProviderError, type AiProvider } from "@/lib/ai/ai.types";

describe("AI Service Abstraction & Error Handling", () => {
  it("parses raw JSON, fenced JSON, and JSON embedded in prose", () => {
    expect(extractJsonObject('{"subject":"Hi","body":"Test body"}')).toEqual({
      subject: "Hi",
      body: "Test body",
    });

    expect(
      extractJsonObject('```json\n{"fullName":"Ayush"}\n```')
    ).toEqual({ fullName: "Ayush" });

    expect(
      extractJsonObject('Here is the JSON:\n{"ok":true}\nThank you.')
    ).toEqual({ ok: true });

    expect(
      extractJsonObject('{"subject":"Hi","body":"Line 1\nLine 2"}')
    ).toEqual({ subject: "Hi", body: "Line 1\nLine 2" });
  });

  it("extracts and validates structured resume output using a mock provider", async () => {
    const mockProvider: AiProvider = {
      name: "ollama",
      model: "qwen2.5:3b",
      async complete() {
        return {
          provider: "ollama",
          model: "qwen2.5:3b",
          text: JSON.stringify({
            fullName: "Ayush Soni",
            email: "ayush@example.com",
            phone: null,
            headline: "Full-Stack Developer",
            bio: "Built Next.js and PostgreSQL applications.",
            technicalSkills: ["TypeScript", "Next.js", "PostgreSQL"],
            nonTechnicalSkills: ["Technical Writing"],
            interests: ["Fintech"],
            achievements: [],
            educations: [
              {
                institution: "IIIT",
                degree: "B.Tech",
                endYear: 2026,
              },
            ],
            experiences: [],
            projects: [
              {
                title: "Outreach",
                techStack: ["Next.js", "Drizzle"],
              },
            ],
          }),
        };
      },
    };

    const result = await extractStructuredResumeWithAi(
      "Ayush Soni - Full-Stack Developer skilled in TypeScript, Next.js, PostgreSQL at IIIT.",
      mockProvider
    );

    expect(result.data.fullName).toBe("Ayush Soni");
    expect(result.data.technicalSkills).toContain("TypeScript");
    expect(result.provider).toBe("ollama");
  });

  it("throws structured AiProviderError on too-short resume text and falls back cleanly when AI output is malformed", async () => {
    await expect(extractStructuredResumeWithAi("short")).rejects.toThrow(
      AiProviderError
    );

    const malformedProvider: AiProvider = {
      name: "cloudflare",
      model: "@cf/meta/llama-3.2-3b-instruct",
      async complete() {
        return {
          text: "Here is your resume: { invalid json without closing",
          provider: "cloudflare",
          model: "@cf/meta/llama-3.2-3b-instruct",
        };
      },
    };

    const fallback = await extractStructuredResumeWithAi(
      "Ayush Soni  +91-9125327144# soniayush9125@gmail.comïlinkedin.com/in/ayushsoni2005§ github.com/Ayushsoni9125\nSummary\nInformation Technology undergraduate with hands-on experience in full-stack development.\nEducation\nIIIT Lucknow B.Tech IT 2023 2027\nSkills\nTypeScript, React, Next.js, PostgreSQL",
      malformedProvider
    );
    expect(fallback.provider).toBe("deterministic_fallback");
    expect(fallback.data.fullName).toBe("Ayush Soni");
    expect(fallback.data.email).toBe("soniayush9125@gmail.com");
    expect(fallback.data.bio).toContain("Information Technology undergraduate");
    expect(fallback.data.bio).not.toContain("#");
    expect(fallback.data.bio).not.toContain("ï");
    expect(fallback.data.educations).toHaveLength(1);
    expect(fallback.data.technicalSkills).toContain("TypeScript");
    expect(fallback.data.technicalSkills).toContain("PostgreSQL");
  });

  it("coerces common 3B AI JSON type quirks (string years, null degree, comma skills)", async () => {
    const quirkyProvider: AiProvider = {
      name: "cloudflare",
      model: "@cf/meta/llama-3.2-3b-instruct",
      async complete() {
        return {
          text: JSON.stringify({
            fullName: "Ayush Soni",
            email: "soniayush9125@gmail.com",
            phone: null,
            headline: "Full-Stack Developer",
            bio: "Building full-stack web apps.",
            technicalSkills: "TypeScript, React, Next.js",
            nonTechnicalSkills: null,
            interests: null,
            achievements: [],
            educations: [
              {
                institution: "IIIT",
                degree: null,
                startYear: "2023",
                endYear: "2027",
              },
            ],
            experiences: [],
            projects: [],
          }),
          provider: "cloudflare",
          model: "@cf/meta/llama-3.2-3b-instruct",
        };
      },
    };

    const res = await extractStructuredResumeWithAi(
      "Ayush Soni full-stack developer TypeScript React Next.js IIIT 2023-2027",
      quirkyProvider
    );
    expect(res.provider).toBe("cloudflare");
    expect(res.data.technicalSkills).toEqual(["TypeScript", "React", "Next.js"]);
    expect(res.data.educations[0]?.startYear).toBe(2023);
    expect(res.data.educations[0]?.degree).toBe("Degree / Program");
  });

  it("gracefully falls back to grounded deterministic template if AI is unavailable during email generation", async () => {
    const offlineProvider: AiProvider = {
      name: "ollama",
      model: "qwen2.5:3b",
      async complete() {
        throw new AiProviderError("Connection refused", "ollama", "UNAVAILABLE");
      },
    };

    const result = await generateColdEmailWithAi(
      {
        candidate: {
          fullName: "Ayush Soni",
          technicalSkills: ["TypeScript", "React", "PostgreSQL"],
          experiences: [],
          projects: [
            {
              title: "Payments Ledger",
              techStack: ["TypeScript", "PostgreSQL"],
            },
          ],
          preferredRoles: ["Full-Stack Engineer"],
        },
        founder: {
          fullName: "Harshil Mathur",
          role: "Co-founder & CEO",
          bio: "Co-founded Razorpay.",
          previousCompanies: ["Schlumberger"],
          relevantExperience: "Payment gateways",
        },
        startup: {
          name: "Razorpay",
          industry: "Fintech",
          headquarters: "Bengaluru",
          description: "Payments infrastructure.",
          techStack: ["TypeScript", "React", "PostgreSQL"],
        },
        matchReasons: [
          {
            dimension: "skills",
            label: "Technical stack overlap",
            evidence: "Razorpay builds with TypeScript and PostgreSQL.",
            points: 30,
          },
        ],
        tone: "professional",
        length: "concise",
      },
      offlineProvider
    );

    expect(result.usedFallback).toBe(true);
    expect(result.provider).toBe("deterministic_fallback");
    expect(result.email.subject).toContain("Razorpay");
    expect(result.email.body).toContain("Hi Harshil");
  });
});
