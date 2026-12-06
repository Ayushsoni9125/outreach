import { describe, expect, it } from "vitest";
import {
  scoreFounderMatch,
  type CandidateMatchProfile,
  type FounderMatchTarget,
  type StartupMatchTarget,
} from "@/lib/matching/matching.engine";

const razorpayStartup: StartupMatchTarget = {
  id: "s-1",
  slug: "razorpay",
  name: "Razorpay",
  industry: "Fintech",
  subIndustry: "Payments & Business Banking",
  headquarters: "Bengaluru",
  fundingStage: "Series C+",
  techStack: ["Go", "TypeScript", "React", "PostgreSQL", "Kubernetes"],
  description: "Payments and business banking infrastructure for India.",
};

const harshilFounder: FounderMatchTarget = {
  id: "f-1",
  slug: "harshil-mathur",
  fullName: "Harshil Mathur",
  role: "Co-founder & CEO",
  bio: "Co-founded Razorpay in 2014.",
  previousCompanies: ["Schlumberger"],
  education: ["IIT Roorkee"],
  relevantExperience: "Fintech infrastructure, payment gateways",
};

describe("Deterministic Founder Matching Engine", () => {
  it("scores strong multi-dimension overlap transparently without inventing connections", () => {
    const candidate: CandidateMatchProfile = {
      institution: "Indian Institute of Technology Roorkee",
      educations: [{ institution: "IIT Roorkee", degree: "B.Tech" }],
      previousCompanies: [],
      experiences: [
        {
          company: "PayTech Labs",
          role: "Software Engineering Intern",
          description: "Built payment gateway webhooks in TypeScript",
          skillsUsed: ["ts", "postgres"],
        },
      ],
      projects: [
        {
          title: "UPI Checkout Kit",
          techStack: ["React", "TypeScript"],
        },
      ],
      technicalSkills: ["TypeScript", "React", "PostgreSQL"],
      nonTechnicalSkills: [],
      interests: ["Fintech APIs"],
      preferredIndustries: ["Fintech"],
      preferredRoles: ["Full-Stack Engineer"],
      preferredStages: ["Series C+"],
      preferredLocations: ["Bengaluru"],
    };

    const result = scoreFounderMatch(candidate, harshilFounder, razorpayStartup);

    expect(result.score).toBeGreaterThanOrEqual(85);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.breakdown.skills).toBe(30);
    expect(result.breakdown.industry).toBe(25);
    expect(result.breakdown.stage).toBe(10);
    expect(result.breakdown.location).toBe(10);
    expect(result.breakdown.education).toBe(5);
    expect(result.reasons.some((r) => r.dimension === "education")).toBe(true);
  });

  it("does not fabricate education or company overlap when none exists", () => {
    const candidate: CandidateMatchProfile = {
      institution: "Delhi Technological University",
      educations: [{ institution: "DTU", degree: "B.Tech" }],
      previousCompanies: ["Infosys"],
      experiences: [],
      projects: [],
      technicalSkills: ["Ruby"],
      nonTechnicalSkills: [],
      interests: [],
      preferredIndustries: ["Agritech & Climate"],
      preferredRoles: [],
      preferredStages: ["Seed"],
      preferredLocations: ["Pune"],
    };

    const result = scoreFounderMatch(candidate, harshilFounder, razorpayStartup);

    expect(result.score).toBe(0);
    expect(result.reasons).toHaveLength(0);
  });
});
