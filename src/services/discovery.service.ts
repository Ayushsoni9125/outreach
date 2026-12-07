import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import {
  scoreFounderMatch,
  type CandidateMatchProfile,
} from "@/lib/matching/matching.engine";
import type { MatchReason } from "@/lib/db/schema/outreach";

export interface FounderRecommendationItem {
  founder: typeof schema.founders.$inferSelect;
  startup: typeof schema.startups.$inferSelect;
  matchScore: number;
  matchReasons: MatchReason[];
  isSaved: boolean;
  existingDraftId: string | null;
  outreachStatus: string | null;
}

export interface DiscoveryQueryOptions {
  search?: string;
  industry?: string;
  location?: string;
  stage?: string;
  sort?: "score" | "name" | "recent";
  page?: number;
  pageSize?: number;
}

async function getCandidateMatchProfile(
  userId: string
): Promise<CandidateMatchProfile> {
  const db = getDb();
  const [profile, educations, experiences, projects] = await Promise.all([
    db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, userId),
    }),
    db
      .select()
      .from(schema.profileEducations)
      .where(eq(schema.profileEducations.userId, userId)),
    db
      .select()
      .from(schema.profileExperiences)
      .where(eq(schema.profileExperiences.userId, userId)),
    db
      .select()
      .from(schema.profileProjects)
      .where(eq(schema.profileProjects.userId, userId)),
  ]);

  return {
    institution: profile?.institution ?? null,
    educations: educations.map((e) => ({
      institution: e.institution,
      degree: e.degree,
    })),
    previousCompanies: profile?.previousCompanies ?? [],
    experiences: experiences.map((e) => ({
      company: e.company,
      role: e.role,
      description: e.description,
      skillsUsed: e.skillsUsed,
    })),
    projects: projects.map((p) => ({
      title: p.title,
      description: p.description,
      techStack: p.techStack,
    })),
    technicalSkills: profile?.technicalSkills ?? [],
    nonTechnicalSkills: profile?.nonTechnicalSkills ?? [],
    interests: profile?.interests ?? [],
    preferredIndustries: profile?.preferredIndustries ?? [],
    preferredRoles: profile?.preferredRoles ?? [],
    preferredStages: profile?.preferredStages ?? [],
    preferredLocations: profile?.preferredLocations ?? [],
  };
}

const DIRECTORY_CACHE_TTL_MS = 60_000;
let directoryCache: {
  expiresAt: number;
  founders: Array<typeof schema.founders.$inferSelect>;
  startups: Array<typeof schema.startups.$inferSelect>;
} | null = null;

export async function getCachedDirectory() {
  const now = Date.now();
  if (directoryCache && directoryCache.expiresAt > now) {
    return directoryCache;
  }
  const db = getDb();
  const [founders, startups] = await Promise.all([
    db.select().from(schema.founders),
    db.select().from(schema.startups),
  ]);
  directoryCache = {
    expiresAt: now + DIRECTORY_CACHE_TTL_MS,
    founders,
    startups,
  };
  return directoryCache;
}

export async function getRecommendedFounders(
  userId: string,
  options: DiscoveryQueryOptions = {}
) {
  const db = getDb();
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, options.pageSize ?? 12));

  const [candidate, directory, savedRows, draftRows, outreachRows] =
    await Promise.all([
      getCandidateMatchProfile(userId),
      getCachedDirectory(),
      db
        .select()
        .from(schema.savedFounders)
        .where(eq(schema.savedFounders.userId, userId)),
      db
        .select()
        .from(schema.emailDrafts)
        .where(eq(schema.emailDrafts.userId, userId))
        .orderBy(desc(schema.emailDrafts.updatedAt)),
      db
        .select()
        .from(schema.outreachLogs)
        .where(eq(schema.outreachLogs.userId, userId)),
    ]);

  const { founders: allFounders, startups: allStartups } = directory;

  const startupMap = new Map(allStartups.map((s) => [s.id, s]));
  const savedSet = new Set(savedRows.map((r) => r.founderId));
  const draftByFounder = new Map<string, string>();
  for (const d of draftRows) {
    if (!draftByFounder.has(d.founderId)) {
      draftByFounder.set(d.founderId, d.id);
    }
  }
  const outreachByFounder = new Map(
    outreachRows.map((o) => [o.founderId, o.status])
  );

  const industries = Array.from(new Set(allStartups.map((s) => s.industry))).sort();
  const locations = Array.from(
    new Set(allStartups.map((s) => s.headquarters))
  ).sort();
  const stages = Array.from(
    new Set(
      allStartups
        .map((s) => s.fundingStage)
        .filter((s): s is string => Boolean(s))
    )
  ).sort();

  const searchLower = options.search?.trim().toLowerCase() ?? "";

  const scored: FounderRecommendationItem[] = [];
  for (const founder of allFounders) {
    const startup = startupMap.get(founder.startupId);
    if (!startup) continue;

    if (options.industry && startup.industry !== options.industry) continue;
    if (options.location && startup.headquarters !== options.location) continue;
    if (options.stage && startup.fundingStage !== options.stage) continue;

    if (searchLower) {
      const haystack = [
        founder.fullName,
        founder.role,
        founder.relevantExperience,
        startup.name,
        startup.industry,
        startup.subIndustry ?? "",
        startup.headquarters,
        ...startup.techStack,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(searchLower)) continue;
    }

    const match = scoreFounderMatch(candidate, founder, startup);
    scored.push({
      founder,
      startup,
      matchScore: match.score,
      matchReasons: match.reasons,
      isSaved: savedSet.has(founder.id),
      existingDraftId: draftByFounder.get(founder.id) ?? null,
      outreachStatus: outreachByFounder.get(founder.id) ?? null,
    });
  }

  const sortMode = options.sort ?? "score";
  if (sortMode === "name") {
    scored.sort((a, b) => a.founder.fullName.localeCompare(b.founder.fullName));
  } else if (sortMode === "recent") {
    scored.sort(
      (a, b) =>
        new Date(b.founder.lastVerifiedAt).getTime() -
        new Date(a.founder.lastVerifiedAt).getTime()
    );
  } else {
    scored.sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      return a.founder.fullName.localeCompare(b.founder.fullName);
    });
  }

  const total = scored.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const items = scored.slice(start, start + pageSize);

  return {
    items,
    total,
    page: safePage,
    pageSize,
    totalPages,
    facets: {
      industries,
      locations,
      stages,
    },
  };
}

export async function getFounderDetailForUser(
  userId: string,
  founderIdOrSlug: string
) {
  const db = getDb();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      founderIdOrSlug
    );

  const founder = await db.query.founders.findFirst({
    where: isUuid
      ? eq(schema.founders.id, founderIdOrSlug)
      : eq(schema.founders.slug, founderIdOrSlug),
  });

  if (!founder) return null;

  const [
    startup,
    candidate,
    savedRow,
    drafts,
    outreachLog,
    verifications,
    coFounders,
  ] = await Promise.all([
    db.query.startups.findFirst({
      where: eq(schema.startups.id, founder.startupId),
    }),
    getCandidateMatchProfile(userId),
    db.query.savedFounders.findFirst({
      where: and(
        eq(schema.savedFounders.userId, userId),
        eq(schema.savedFounders.founderId, founder.id)
      ),
    }),
    db
      .select()
      .from(schema.emailDrafts)
      .where(
        and(
          eq(schema.emailDrafts.userId, userId),
          eq(schema.emailDrafts.founderId, founder.id)
        )
      )
      .orderBy(desc(schema.emailDrafts.updatedAt)),
    db.query.outreachLogs.findFirst({
      where: and(
        eq(schema.outreachLogs.userId, userId),
        eq(schema.outreachLogs.founderId, founder.id)
      ),
    }),
    db
      .select()
      .from(schema.founderEmailVerifications)
      .where(eq(schema.founderEmailVerifications.founderId, founder.id)),
    db
      .select()
      .from(schema.founders)
      .where(eq(schema.founders.startupId, founder.startupId)),
  ]);

  if (!startup) return null;

  const match = scoreFounderMatch(candidate, founder, startup);

  return {
    founder,
    startup,
    coFounders: coFounders.filter((c) => c.id !== founder.id),
    match,
    isSaved: Boolean(savedRow),
    savedNotes: savedRow?.notes ?? null,
    drafts,
    outreachLog: outreachLog ?? null,
    verifications,
  };
}

export async function getSavedFoundersForUser(userId: string) {
  const db = getDb();
  const savedRows = await db
    .select()
    .from(schema.savedFounders)
    .where(eq(schema.savedFounders.userId, userId))
    .orderBy(desc(schema.savedFounders.createdAt));

  if (savedRows.length === 0) return [];

  const founderIds = savedRows.map((s) => s.founderId);
  const [candidate, founderRows, draftRows, outreachRows] = await Promise.all([
    getCandidateMatchProfile(userId),
    db
      .select()
      .from(schema.founders)
      .where(inArray(schema.founders.id, founderIds)),
    db
      .select()
      .from(schema.emailDrafts)
      .where(
        and(
          eq(schema.emailDrafts.userId, userId),
          inArray(schema.emailDrafts.founderId, founderIds)
        )
      )
      .orderBy(desc(schema.emailDrafts.updatedAt)),
    db
      .select()
      .from(schema.outreachLogs)
      .where(
        and(
          eq(schema.outreachLogs.userId, userId),
          inArray(schema.outreachLogs.founderId, founderIds)
        )
      ),
  ]);

  const startupIds = Array.from(new Set(founderRows.map((f) => f.startupId)));
  const startupRows =
    startupIds.length > 0
      ? await db
          .select()
          .from(schema.startups)
          .where(inArray(schema.startups.id, startupIds))
      : [];

  const founderMap = new Map(founderRows.map((f) => [f.id, f]));
  const startupMap = new Map(startupRows.map((s) => [s.id, s]));
  const draftMap = new Map<string, typeof schema.emailDrafts.$inferSelect>();
  for (const d of draftRows) {
    if (!draftMap.has(d.founderId)) draftMap.set(d.founderId, d);
  }
  const outreachMap = new Map(outreachRows.map((o) => [o.founderId, o]));

  return savedRows
    .map((saved) => {
      const founder = founderMap.get(saved.founderId);
      if (!founder) return null;
      const startup = startupMap.get(founder.startupId);
      if (!startup) return null;
      const match = scoreFounderMatch(candidate, founder, startup);
      return {
        savedId: saved.id,
        savedAt: saved.createdAt,
        founder,
        startup,
        match,
        latestDraft: draftMap.get(founder.id) ?? null,
        outreachLog: outreachMap.get(founder.id) ?? null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}
