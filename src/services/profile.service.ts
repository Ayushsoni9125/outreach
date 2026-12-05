import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import type {
  ApplyExtractionInput,
  ProfileUpdateInput,
} from "@/lib/validation/profile";

export function dedupeStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

export function computeProfileCompletion(params: {
  fullName?: string | null;
  email?: string | null;
  degree?: string | null;
  institution?: string | null;
  technicalSkills?: string[];
  preferredIndustries?: string[];
  preferredRoles?: string[];
  preferredLocations?: string[];
  preferredStages?: string[];
  educationsCount: number;
  experiencesCount: number;
  projectsCount: number;
}): number {
  let score = 0;
  if (params.fullName?.trim()) score += 10;
  if (params.email?.trim()) score += 10;
  if (params.degree?.trim() || params.educationsCount > 0) score += 15;
  if (params.institution?.trim() || params.educationsCount > 0) score += 10;
  if ((params.technicalSkills?.length ?? 0) >= 2) score += 15;
  if (params.experiencesCount > 0) score += 15;
  if (params.projectsCount > 0) score += 10;
  if ((params.preferredIndustries?.length ?? 0) > 0) score += 5;
  if ((params.preferredRoles?.length ?? 0) > 0) score += 5;
  if (
    (params.preferredLocations?.length ?? 0) > 0 ||
    (params.preferredStages?.length ?? 0) > 0
  ) {
    score += 5;
  }
  return Math.min(100, score);
}

export async function getFullUserProfile(userId: string) {
  const db = getDb();

  const [userRow, profileRow, educations, experiences, projects, resumes, latestExtraction] =
    await Promise.all([
      db.query.users.findFirst({ where: eq(schema.users.id, userId) }),
      db.query.userProfiles.findFirst({
        where: eq(schema.userProfiles.userId, userId),
      }),
      db
        .select()
        .from(schema.profileEducations)
        .where(eq(schema.profileEducations.userId, userId))
        .orderBy(desc(schema.profileEducations.endYear)),
      db
        .select()
        .from(schema.profileExperiences)
        .where(eq(schema.profileExperiences.userId, userId))
        .orderBy(desc(schema.profileExperiences.createdAt)),
      db
        .select()
        .from(schema.profileProjects)
        .where(eq(schema.profileProjects.userId, userId))
        .orderBy(desc(schema.profileProjects.createdAt)),
      db
        .select()
        .from(schema.resumeFiles)
        .where(eq(schema.resumeFiles.userId, userId))
        .orderBy(desc(schema.resumeFiles.createdAt))
        .limit(5),
      db.query.resumeExtractions.findFirst({
        where: eq(schema.resumeExtractions.userId, userId),
        orderBy: [desc(schema.resumeExtractions.createdAt)],
      }),
    ]);

  return {
    user: userRow ?? null,
    profile: profileRow ?? null,
    educations,
    experiences,
    projects,
    resumes,
    latestExtraction: latestExtraction ?? null,
  };
}

export async function saveFullUserProfile(
  userId: string,
  input: ProfileUpdateInput
) {
  const db = getDb();

  const technicalSkills = dedupeStrings(input.technicalSkills);
  const nonTechnicalSkills = dedupeStrings(input.nonTechnicalSkills);
  const interests = dedupeStrings(input.interests);
  const preferredIndustries = dedupeStrings(input.preferredIndustries);
  const preferredRoles = dedupeStrings(input.preferredRoles);
  const preferredStages = dedupeStrings(input.preferredStages);
  const preferredLocations = dedupeStrings(input.preferredLocations);

  const expCompanies = (input.experiences ?? []).map((e) => e.company);
  const previousCompanies = dedupeStrings([
    ...input.previousCompanies,
    ...expCompanies,
  ]);

  if (input.educations) {
    await db
      .delete(schema.profileEducations)
      .where(eq(schema.profileEducations.userId, userId));
    if (input.educations.length > 0) {
      await db.insert(schema.profileEducations).values(
        input.educations.map((ed) => ({
          userId,
          institution: ed.institution,
          degree: ed.degree,
          fieldOfStudy: ed.fieldOfStudy ?? null,
          startYear: ed.startYear ?? null,
          endYear: ed.endYear ?? null,
          highlights: ed.highlights ?? null,
          source: ed.source ?? "manual",
        }))
      );
    }
  }

  if (input.experiences) {
    await db
      .delete(schema.profileExperiences)
      .where(eq(schema.profileExperiences.userId, userId));
    if (input.experiences.length > 0) {
      await db.insert(schema.profileExperiences).values(
        input.experiences.map((ex) => ({
          userId,
          company: ex.company,
          role: ex.role,
          location: ex.location ?? null,
          startDate: ex.startDate ?? null,
          endDate: ex.endDate ?? null,
          isCurrent: ex.isCurrent ?? false,
          description: ex.description ?? null,
          skillsUsed: dedupeStrings(ex.skillsUsed ?? []),
          source: ex.source ?? "manual",
        }))
      );
    }
  }

  if (input.projects) {
    await db
      .delete(schema.profileProjects)
      .where(eq(schema.profileProjects.userId, userId));
    if (input.projects.length > 0) {
      await db.insert(schema.profileProjects).values(
        input.projects.map((p) => ({
          userId,
          title: p.title,
          description: p.description ?? null,
          techStack: dedupeStrings(p.techStack ?? []),
          url: p.url ?? null,
          source: p.source ?? "manual",
        }))
      );
    }
  }

  const [edRows, exRows, projRows] = await Promise.all([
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

  const primaryEd = edRows[0];
  const degree = input.degree?.trim() || primaryEd?.degree || null;
  const institution = input.institution?.trim() || primaryEd?.institution || null;
  const graduationYear = input.graduationYear ?? primaryEd?.endYear ?? null;

  const completionPercentage = computeProfileCompletion({
    fullName: input.fullName,
    email: input.email,
    degree,
    institution,
    technicalSkills,
    preferredIndustries,
    preferredRoles,
    preferredLocations,
    preferredStages,
    educationsCount: edRows.length,
    experiencesCount: exRows.length,
    projectsCount: projRows.length,
  });

  await db
    .insert(schema.userProfiles)
    .values({
      userId,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone ?? null,
      headline: input.headline ?? null,
      bio: input.bio ?? null,
      degree,
      institution,
      graduationYear,
      previousCompanies,
      technicalSkills,
      nonTechnicalSkills,
      interests,
      preferredIndustries,
      preferredRoles,
      preferredStages,
      preferredLocations,
      linkedinUrl: input.linkedinUrl ?? null,
      githubUrl: input.githubUrl ?? null,
      portfolioUrl: input.portfolioUrl ?? null,
      completionPercentage,
    })
    .onConflictDoUpdate({
      target: schema.userProfiles.userId,
      set: {
        fullName: input.fullName,
        email: input.email,
        phone: input.phone ?? null,
        headline: input.headline ?? null,
        bio: input.bio ?? null,
        degree,
        institution,
        graduationYear,
        previousCompanies,
        technicalSkills,
        nonTechnicalSkills,
        interests,
        preferredIndustries,
        preferredRoles,
        preferredStages,
        preferredLocations,
        linkedinUrl: input.linkedinUrl ?? null,
        githubUrl: input.githubUrl ?? null,
        portfolioUrl: input.portfolioUrl ?? null,
        completionPercentage,
        updatedAt: new Date(),
      },
    });

  await db
    .update(schema.users)
    .set({
      fullName: input.fullName,
      ...(input.markOnboardingComplete ? { onboardingCompleted: true } : {}),
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, userId));

  return getFullUserProfile(userId);
}

export async function applyReviewedResumeExtraction(
  userId: string,
  input: ApplyExtractionInput
) {
  const db = getDb();

  const extraction = await db.query.resumeExtractions.findFirst({
    where: eq(schema.resumeExtractions.id, input.extractionId),
  });

  if (!extraction || extraction.userId !== userId) {
    throw new Error("Resume extraction record not found.");
  }

  const current = await getFullUserProfile(userId);
  const existingProfile = current.profile;

  const mergedTechSkills = dedupeStrings([
    ...(existingProfile?.technicalSkills ?? []),
    ...input.technicalSkills,
  ]);
  const mergedNonTechSkills = dedupeStrings([
    ...(existingProfile?.nonTechnicalSkills ?? []),
    ...input.nonTechnicalSkills,
  ]);
  const mergedInterests = dedupeStrings([
    ...(existingProfile?.interests ?? []),
    ...input.interests,
  ]);

  const existingEduKeys = new Set(
    current.educations.map(
      (e) => `${e.institution.toLowerCase()}::${e.degree.toLowerCase()}`
    )
  );
  const newEducations = input.educations.filter(
    (e) =>
      !existingEduKeys.has(
        `${e.institution.toLowerCase()}::${e.degree.toLowerCase()}`
      )
  );
  if (newEducations.length > 0) {
    await db.insert(schema.profileEducations).values(
      newEducations.map((ed) => ({
        userId,
        institution: ed.institution,
        degree: ed.degree,
        fieldOfStudy: ed.fieldOfStudy ?? null,
        startYear: ed.startYear ?? null,
        endYear: ed.endYear ?? null,
        highlights: ed.highlights ?? null,
        source: "resume" as const,
      }))
    );
  }

  const existingExpKeys = new Set(
    current.experiences.map(
      (e) => `${e.company.toLowerCase()}::${e.role.toLowerCase()}`
    )
  );
  const newExperiences = input.experiences.filter(
    (e) =>
      !existingExpKeys.has(`${e.company.toLowerCase()}::${e.role.toLowerCase()}`)
  );
  if (newExperiences.length > 0) {
    await db.insert(schema.profileExperiences).values(
      newExperiences.map((ex) => ({
        userId,
        company: ex.company,
        role: ex.role,
        location: ex.location ?? null,
        startDate: ex.startDate ?? null,
        endDate: ex.endDate ?? null,
        isCurrent: ex.isCurrent ?? false,
        description: ex.description ?? null,
        skillsUsed: dedupeStrings(ex.skillsUsed ?? []),
        source: "resume" as const,
      }))
    );
  }

  const existingProjectKeys = new Set(
    current.projects.map((p) => p.title.toLowerCase())
  );
  const newProjects = input.projects.filter(
    (p) => !existingProjectKeys.has(p.title.toLowerCase())
  );
  if (newProjects.length > 0) {
    await db.insert(schema.profileProjects).values(
      newProjects.map((p) => ({
        userId,
        title: p.title,
        description: p.description ?? null,
        techStack: dedupeStrings(p.techStack ?? []),
        url: p.url ?? null,
        source: "resume" as const,
      }))
    );
  }

  const fullName =
    input.fullName?.trim() || existingProfile?.fullName || current.user?.fullName || "";
  const email = existingProfile?.email || current.user?.email || "";
  const phone = input.phone?.trim() || existingProfile?.phone || null;
  const headline = input.headline?.trim() || existingProfile?.headline || null;
  const bio = input.bio?.trim() || existingProfile?.bio || null;

  const [edRows, exRows, projRows] = await Promise.all([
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

  const primaryEd = edRows[0];
  const degree = existingProfile?.degree || primaryEd?.degree || null;
  const institution =
    existingProfile?.institution || primaryEd?.institution || null;
  const graduationYear =
    existingProfile?.graduationYear || primaryEd?.endYear || null;
  const previousCompanies = dedupeStrings([
    ...(existingProfile?.previousCompanies ?? []),
    ...exRows.map((e) => e.company),
  ]);

  const completionPercentage = computeProfileCompletion({
    fullName,
    email,
    degree,
    institution,
    technicalSkills: mergedTechSkills,
    preferredIndustries: existingProfile?.preferredIndustries ?? [],
    preferredRoles: existingProfile?.preferredRoles ?? [],
    preferredLocations: existingProfile?.preferredLocations ?? [],
    preferredStages: existingProfile?.preferredStages ?? [],
    educationsCount: edRows.length,
    experiencesCount: exRows.length,
    projectsCount: projRows.length,
  });

  await db
    .update(schema.userProfiles)
    .set({
      fullName,
      phone,
      headline,
      bio,
      degree,
      institution,
      graduationYear,
      previousCompanies,
      technicalSkills: mergedTechSkills,
      nonTechnicalSkills: mergedNonTechSkills,
      interests: mergedInterests,
      completionPercentage,
      updatedAt: new Date(),
    })
    .where(eq(schema.userProfiles.userId, userId));

  await db
    .update(schema.resumeExtractions)
    .set({
      status: "applied",
      appliedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(schema.resumeExtractions.id, extraction.id));

  return getFullUserProfile(userId);
}
