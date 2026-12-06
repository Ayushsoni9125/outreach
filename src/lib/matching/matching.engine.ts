import type { MatchReason } from "@/lib/db/schema/outreach";

export interface CandidateMatchProfile {
  institution?: string | null;
  educations: Array<{ institution: string; degree: string }>;
  previousCompanies: string[];
  experiences: Array<{ company: string; role: string; description?: string | null; skillsUsed?: string[] }>;
  projects: Array<{ title: string; description?: string | null; techStack?: string[] }>;
  technicalSkills: string[];
  nonTechnicalSkills: string[];
  interests: string[];
  preferredIndustries: string[];
  preferredRoles: string[];
  preferredStages: string[];
  preferredLocations: string[];
}

export interface StartupMatchTarget {
  id: string;
  slug: string;
  name: string;
  industry: string;
  subIndustry: string | null;
  headquarters: string;
  fundingStage: string | null;
  techStack: string[];
  description: string;
}

export interface FounderMatchTarget {
  id: string;
  slug: string;
  fullName: string;
  role: string;
  bio: string;
  previousCompanies: string[];
  education: string[];
  relevantExperience: string;
}

export interface MatchResult {
  score: number;
  reasons: MatchReason[];
  breakdown: Record<MatchReason["dimension"], number>;
}

const SKILL_ALIASES: Record<string, string[]> = {
  typescript: ["ts", "typescript"],
  javascript: ["js", "javascript"],
  "node.js": ["nodejs", "node.js", "node"],
  "next.js": ["nextjs", "next.js"],
  react: ["react", "reactjs", "react.js", "react native"],
  postgresql: ["postgres", "postgresql", "sql"],
  python: ["python", "django", "fastapi"],
  go: ["go", "golang"],
  "ai / ml": ["ai", "ml", "machine learning", "pytorch", "tensorflow", "llms", "llm"],
  kubernetes: ["k8s", "kubernetes", "docker"],
};

function normalizeToken(value: string): string {
  return value.toLowerCase().trim();
}

function expandSkillVariants(skill: string): string[] {
  const norm = normalizeToken(skill);
  const variants = new Set<string>([norm]);
  for (const [canonical, list] of Object.entries(SKILL_ALIASES)) {
    if (canonical === norm || list.includes(norm)) {
      variants.add(canonical);
      for (const item of list) variants.add(item);
    }
  }
  return Array.from(variants);
}

function normalizeInstitution(value: string): string {
  return value
    .toLowerCase()
    .replace(/indian institute of technology/g, "iit")
    .replace(/national institute of technology/g, "nit")
    .replace(/birla institute of technology and science/g, "bits")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function scoreFounderMatch(
  candidate: CandidateMatchProfile,
  founder: FounderMatchTarget,
  startup: StartupMatchTarget
): MatchResult {
  const reasons: MatchReason[] = [];
  const breakdown: Record<MatchReason["dimension"], number> = {
    skills: 0,
    industry: 0,
    experience: 0,
    education: 0,
    role: 0,
    stage: 0,
    location: 0,
  };

  // 1. Skills & Tech Stack Overlap (max 30)
  const candidateSkills = new Set<string>();
  const skillDisplayByNorm = new Map<string, string>();
  const rawSkills = [
    ...candidate.technicalSkills,
    ...candidate.nonTechnicalSkills,
    ...candidate.projects.flatMap((p) => p.techStack ?? []),
    ...candidate.experiences.flatMap((e) => e.skillsUsed ?? []),
  ];
  for (const s of rawSkills) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    candidateSkills.add(normalizeToken(trimmed));
    if (!skillDisplayByNorm.has(normalizeToken(trimmed))) {
      skillDisplayByNorm.set(normalizeToken(trimmed), trimmed);
    }
  }

  const startupTechNorms = startup.techStack.map((t) => ({
    raw: t,
    norm: normalizeToken(t),
  }));
  const matchedSkills: string[] = [];

  for (const candNorm of candidateSkills) {
    const variants = expandSkillVariants(candNorm);
    const match = startupTechNorms.find(
      (st) => variants.includes(st.norm) || st.norm.includes(candNorm)
    );
    if (match) {
      matchedSkills.push(skillDisplayByNorm.get(candNorm) ?? match.raw);
    }
  }

  const uniqueMatchedSkills = Array.from(new Set(matchedSkills));
  if (uniqueMatchedSkills.length > 0) {
    const pts =
      uniqueMatchedSkills.length >= 3
        ? 30
        : uniqueMatchedSkills.length === 2
          ? 22
          : 14;
    breakdown.skills = pts;
    reasons.push({
      dimension: "skills",
      label: "Technical stack overlap",
      evidence: `${startup.name} builds with ${uniqueMatchedSkills
        .slice(0, 4)
        .join(", ")}, matching your profile skills.`,
      points: pts,
    });
  }

  // 2. Industry & Domain Interest Overlap (max 25)
  const startupIndustryNorm = normalizeToken(startup.industry);
  const startupSubNorm = normalizeToken(startup.subIndustry ?? "");
  const startupDescNorm = normalizeToken(startup.description);

  const matchedIndustries = candidate.preferredIndustries.filter((ind) => {
    const indNorm = normalizeToken(ind);
    const firstWord = indNorm.split(/[\s&/]+/)[0];
    return (
      startupIndustryNorm === indNorm ||
      startupIndustryNorm.includes(firstWord) ||
      indNorm.includes(startupIndustryNorm.split(/[\s&/]+/)[0]) ||
      startupSubNorm.includes(firstWord)
    );
  });

  const matchedInterests = candidate.interests.filter((interest) => {
    const intNorm = normalizeToken(interest);
    return (
      intNorm.length >= 3 &&
      (startupIndustryNorm.includes(intNorm) ||
        startupSubNorm.includes(intNorm) ||
        startupDescNorm.includes(intNorm))
    );
  });

  if (matchedIndustries.length > 0) {
    breakdown.industry = 25;
    reasons.push({
      dimension: "industry",
      label: "Target industry match",
      evidence: `${startup.name} operates in ${startup.industry}${
        startup.subIndustry ? ` (${startup.subIndustry})` : ""
      }, matching your selected industry preferences.`,
      points: 25,
    });
  } else if (matchedInterests.length > 0) {
    breakdown.industry = 15;
    reasons.push({
      dimension: "industry",
      label: "Domain interest overlap",
      evidence: `Your interest in ${matchedInterests
        .slice(0, 2)
        .join(", ")} aligns with ${startup.name}'s focus area.`,
      points: 15,
    });
  }

  // 3. Role Relevance (max 15)
  if (candidate.preferredRoles.length > 0) {
    const founderText = normalizeToken(
      `${founder.role} ${founder.relevantExperience} ${startup.description}`
    );
    let rolePts = 0;
    let matchedRoleLabel = candidate.preferredRoles[0];

    for (const role of candidate.preferredRoles) {
      const rNorm = normalizeToken(role);
      const isEng =
        rNorm.includes("engineer") ||
        rNorm.includes("developer") ||
        rNorm.includes("ai") ||
        rNorm.includes("ml") ||
        rNorm.includes("data");
      const isProduct = rNorm.includes("product") || rNorm.includes("design");
      const isFounderOffice = rNorm.includes("founder") || rNorm.includes("growth") || rNorm.includes("ops");

      if (
        isEng &&
        (founderText.includes("cto") ||
          founderText.includes("engineering") ||
          startup.techStack.length >= 3)
      ) {
        rolePts = Math.max(rolePts, 15);
        matchedRoleLabel = role;
      } else if (
        isProduct &&
        (founderText.includes("product") || founderText.includes("design") || founderText.includes("ceo"))
      ) {
        rolePts = Math.max(rolePts, 13);
        matchedRoleLabel = role;
      } else if (isFounderOffice) {
        rolePts = Math.max(rolePts, 12);
        matchedRoleLabel = role;
      }
    }

    if (rolePts > 0) {
      breakdown.role = rolePts;
      reasons.push({
        dimension: "role",
        label: "Role & leadership relevance",
        evidence: `${founder.fullName} (${founder.role}) oversees areas aligned with your target ${matchedRoleLabel} role.`,
        points: rolePts,
      });
    }
  }

  // 4. Startup Stage Preference (max 10)
  if (candidate.preferredStages.length > 0 && startup.fundingStage) {
    const stageNorm = normalizeToken(startup.fundingStage);
    const stageMatch = candidate.preferredStages.find((pref) => {
      const pNorm = normalizeToken(pref);
      if (pNorm === stageNorm) return true;
      if (
        (pNorm.includes("series c") || pNorm.includes("growth")) &&
        (stageNorm.includes("series c") || stageNorm.includes("growth"))
      ) {
        return true;
      }
      return false;
    });
    if (stageMatch) {
      breakdown.stage = 10;
      reasons.push({
        dimension: "stage",
        label: "Preferred startup stage",
        evidence: `${startup.name} is at the ${startup.fundingStage} stage, matching your preference.`,
        points: 10,
      });
    }
  }

  // 5. Geographic / Hub Preference (max 10)
  if (candidate.preferredLocations.length > 0) {
    const hqNorm = normalizeToken(startup.headquarters);
    const cityMatch = candidate.preferredLocations.find((loc) => {
      const lNorm = normalizeToken(loc);
      return (
        hqNorm === lNorm ||
        hqNorm.includes(lNorm) ||
        (lNorm.includes("delhi") && (hqNorm.includes("gurugram") || hqNorm.includes("noida"))) ||
        (lNorm.includes("gurugram") && hqNorm.includes("delhi"))
      );
    });

    if (cityMatch) {
      breakdown.location = 10;
      reasons.push({
        dimension: "location",
        label: "Target hub match",
        evidence: `${startup.name} is headquartered in ${startup.headquarters}, matching your ${cityMatch} preference.`,
        points: 10,
      });
    } else if (
      candidate.preferredLocations.some((l) => normalizeToken(l).includes("remote"))
    ) {
      breakdown.location = 4;
    }
  }

  // 6. Prior Experience / Company Overlap (max 5)
  const candCompanies = new Set(
    [
      ...candidate.previousCompanies,
      ...candidate.experiences.map((e) => e.company),
    ]
      .map(normalizeToken)
      .filter((c) => c.length >= 2)
  );
  const sharedCompany = founder.previousCompanies.find((fc) =>
    candCompanies.has(normalizeToken(fc))
  );
  if (sharedCompany) {
    breakdown.experience = 5;
    reasons.push({
      dimension: "experience",
      label: "Shared prior company",
      evidence: `Both you and ${founder.fullName} have prior experience at ${sharedCompany}.`,
      points: 5,
    });
  } else {
    const expKeywords = candidate.experiences
      .flatMap((e) => `${e.role} ${e.description ?? ""}`.toLowerCase().split(/\W+/))
      .filter((w) => w.length >= 5);
    const founderExpNorm = normalizeToken(founder.relevantExperience);
    const sectorWord = expKeywords.find((w) => founderExpNorm.includes(w));
    if (sectorWord) {
      breakdown.experience = 4;
      reasons.push({
        dimension: "experience",
        label: "Sector experience alignment",
        evidence: `Your prior experience touches ${sectorWord}, which intersects with ${founder.fullName}'s background in ${founder.relevantExperience}.`,
        points: 4,
      });
    }
  }

  // 7. Educational Institution Overlap (max 5)
  const candInsts = [
    ...(candidate.institution ? [candidate.institution] : []),
    ...candidate.educations.map((e) => e.institution),
  ]
    .map(normalizeInstitution)
    .filter((i) => i.length >= 3);

  const matchedEdu = founder.education.find((fe) => {
    const normFe = normalizeInstitution(fe);
    return candInsts.some((ci) => ci === normFe || (ci.length >= 5 && normFe.includes(ci)));
  });

  if (matchedEdu) {
    breakdown.education = 5;
    reasons.push({
      dimension: "education",
      label: "Alma mater overlap",
      evidence: `Verifiable educational overlap with ${matchedEdu}.`,
      points: 5,
    });
  }

  const totalScore = Math.min(
    100,
    breakdown.skills +
      breakdown.industry +
      breakdown.role +
      breakdown.stage +
      breakdown.location +
      breakdown.experience +
      breakdown.education
  );

  // Order reasons by highest point contribution
  reasons.sort((a, b) => b.points - a.points);

  return {
    score: totalScore,
    reasons,
    breakdown,
  };
}
