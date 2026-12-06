import { eq, inArray, notInArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { loadAndValidateReviewedDataset } from "@/lib/research/validate";
import { SEED_DATA_SOURCES } from "./data/sources";

export interface SeedResult {
  dryRun: boolean;
  startupsTotal: number;
  startupsInserted: number;
  startupsUpdated: number;
  foundersTotal: number;
  foundersInserted: number;
  foundersUpdated: number;
  emailVerificationsWritten: number;
  researchSourcesWritten: number;
  rejectedCount: number;
}

export async function runCuratedSeed(options?: { dryRun?: boolean }): Promise<SeedResult> {
  const dryRun = Boolean(options?.dryRun);
  const { dataset, errors } = loadAndValidateReviewedDataset();

  if (errors.length > 0) {
    throw new Error(`Staged dataset validation failed:\n${errors.join("\n")}`);
  }

  const db = getDb();
  const now = new Date();

  const activeStartups = dataset.startups.filter((s) => s.verificationStatus !== "rejected");
  const rejectedCount = dataset.startups.length - activeStartups.length;

  const existingStartups = await db
    .select({ slug: schema.startups.slug })
    .from(schema.startups);
  const existingStartupSlugs = new Set(existingStartups.map((s) => s.slug));

  const existingFounders = await db
    .select({ slug: schema.founders.slug })
    .from(schema.founders);
  const existingFounderSlugs = new Set(existingFounders.map((f) => f.slug));

  let startupsInserted = 0;
  let startupsUpdated = 0;
  for (const s of activeStartups) {
    if (existingStartupSlugs.has(s.slug)) startupsUpdated++;
    else startupsInserted++;
  }

  const allFounders = activeStartups.flatMap((s) =>
    s.founders.map((f) => ({ startup: s, founder: f }))
  );
  let foundersInserted = 0;
  let foundersUpdated = 0;
  for (const { founder } of allFounders) {
    if (existingFounderSlugs.has(founder.slug)) foundersUpdated++;
    else foundersInserted++;
  }

  const emailVerificationsPlanned = allFounders.reduce(
    (acc, { founder }) => acc + Math.max(1, founder.emails.length),
    0
  );
  const researchSourcesPlanned = activeStartups.reduce((acc, s) => acc + s.sources.length, 0);

  if (dryRun) {
    return {
      dryRun: true,
      startupsTotal: activeStartups.length,
      startupsInserted,
      startupsUpdated,
      foundersTotal: allFounders.length,
      foundersInserted,
      foundersUpdated,
      emailVerificationsWritten: emailVerificationsPlanned,
      researchSourcesWritten: researchSourcesPlanned,
      rejectedCount,
    };
  }

  await db
    .insert(schema.dataSources)
    .values(
      SEED_DATA_SOURCES.map((src) => ({
        name: src.name,
        sourceType: src.sourceType,
        baseUrl: src.baseUrl,
        termsChecked: src.termsChecked,
        notes: src.notes,
      }))
    )
    .onConflictDoNothing({ target: schema.dataSources.name });

  const officialSource = await db.query.dataSources.findFirst({
    where: eq(schema.dataSources.name, "Official Company Websites & About Pages"),
  });
  const officialSourceId = officialSource?.id ?? null;

  const startupRows = await db
    .insert(schema.startups)
    .values(
      activeStartups.map((item) => ({
        slug: item.slug,
        name: item.name,
        website: item.website,
        canonicalDomain: item.canonicalDomain,
        logoUrl: null,
        description: item.description,
        productDescription: item.productDescription ?? item.description,
        problemSolved: item.problemSolved ?? null,
        targetCustomers: item.targetCustomers ?? null,
        businessModel: item.businessModel ?? null,
        industry: item.industry,
        subIndustry: item.subIndustry ?? null,
        headquarters: item.headquarters,
        headquartersState: item.headquartersState ?? null,
        country: item.country,
        foundedYear: item.foundedYear ?? null,
        companySize: item.companySize ?? null,
        fundingStage: item.fundingStage ?? null,
        fundingSummary: item.fundingSummary ?? null,
        totalFunding: item.totalFunding ?? null,
        latestFundingDate: item.latestFundingDate ?? null,
        investors: item.investors,
        techStack: item.techStack,
        linkedinUrl: item.linkedinUrl ?? null,
        careersUrl: item.careersUrl ?? null,
        hiringStatus: item.hiringStatus ?? null,
        sourceConfidence: item.sourceConfidence,
        verificationStatus: item.verificationStatus,
        dataSourceId: officialSourceId,
        sourceUrl: item.sourceUrl,
        lastVerifiedAt: item.lastVerifiedAt ? new Date(item.lastVerifiedAt) : now,
      }))
    )
    .onConflictDoUpdate({
      target: schema.startups.slug,
      set: {
        name: sql`excluded.name`,
        website: sql`excluded.website`,
        canonicalDomain: sql`excluded.canonical_domain`,
        description: sql`excluded.description`,
        productDescription: sql`excluded.product_description`,
        problemSolved: sql`excluded.problem_solved`,
        targetCustomers: sql`excluded.target_customers`,
        businessModel: sql`excluded.business_model`,
        industry: sql`excluded.industry`,
        subIndustry: sql`excluded.sub_industry`,
        headquarters: sql`excluded.headquarters`,
        headquartersState: sql`excluded.headquarters_state`,
        country: sql`excluded.country`,
        foundedYear: sql`excluded.founded_year`,
        companySize: sql`excluded.company_size`,
        fundingStage: sql`excluded.funding_stage`,
        fundingSummary: sql`excluded.funding_summary`,
        totalFunding: sql`excluded.total_funding`,
        latestFundingDate: sql`excluded.latest_funding_date`,
        investors: sql`excluded.investors`,
        techStack: sql`excluded.tech_stack`,
        linkedinUrl: sql`excluded.linkedin_url`,
        careersUrl: sql`excluded.careers_url`,
        hiringStatus: sql`excluded.hiring_status`,
        sourceConfidence: sql`excluded.source_confidence`,
        verificationStatus: sql`excluded.verification_status`,
        dataSourceId: sql`excluded.data_source_id`,
        sourceUrl: sql`excluded.source_url`,
        lastVerifiedAt: now,
        updatedAt: now,
      },
    })
    .returning();

  const startupIdBySlug = new Map(startupRows.map((s) => [s.slug, s.id]));

  const founderValues = activeStartups.flatMap((startup) => {
    const startupId = startupIdBySlug.get(startup.slug);
    if (!startupId) return [];
    return startup.founders.map((f) => ({
      slug: f.slug,
      startupId,
      fullName: f.fullName,
      role: f.role,
      founderType: f.founderType,
      bio: f.bio,
      previousCompanies: f.previousCompanies,
      education: f.education,
      relevantExperience: f.relevantExperience ?? f.role,
      achievements: f.achievements,
      profileImageUrl: null,
      linkedinUrl: f.linkedinUrl ?? null,
      personalWebsite: f.personalWebsite ?? null,
      twitterUrl: f.twitterUrl ?? null,
      publicEmail: f.publicEmail ?? null,
      emailVerificationStatus: f.emailVerificationStatus,
      emailSource:
        f.emailSource ??
        (f.emails[0]?.sourceUrl || "Official site checked; direct founder email not publicly listed"),
      sourceConfidence: f.sourceConfidence,
      verificationStatus: f.verificationStatus,
      dataSourceId: officialSourceId,
      sourceUrl: f.sourceUrl,
      lastVerifiedAt: now,
    }));
  });

  const founderRows = await db
    .insert(schema.founders)
    .values(founderValues)
    .onConflictDoUpdate({
      target: schema.founders.slug,
      set: {
        startupId: sql`excluded.startup_id`,
        fullName: sql`excluded.full_name`,
        role: sql`excluded.role`,
        founderType: sql`excluded.founder_type`,
        bio: sql`excluded.bio`,
        previousCompanies: sql`excluded.previous_companies`,
        education: sql`excluded.education`,
        relevantExperience: sql`excluded.relevant_experience`,
        achievements: sql`excluded.achievements`,
        linkedinUrl: sql`excluded.linkedin_url`,
        personalWebsite: sql`excluded.personal_website`,
        twitterUrl: sql`excluded.twitter_url`,
        publicEmail: sql`excluded.public_email`,
        emailVerificationStatus: sql`excluded.email_verification_status`,
        emailSource: sql`excluded.email_source`,
        sourceConfidence: sql`excluded.source_confidence`,
        verificationStatus: sql`excluded.verification_status`,
        dataSourceId: sql`excluded.data_source_id`,
        sourceUrl: sql`excluded.source_url`,
        lastVerifiedAt: now,
        updatedAt: now,
      },
    })
    .returning();

  const founderInputBySlug = new Map(
    activeStartups.flatMap((s) => s.founders.map((f) => [f.slug, f]))
  );

  // Refresh email verification records ONLY for founders in this batch (never delete other records)
  const importedFounderIds = founderRows.map((f) => f.id);
  if (importedFounderIds.length > 0) {
    await db
      .delete(schema.founderEmailVerifications)
      .where(inArray(schema.founderEmailVerifications.founderId, importedFounderIds));
  }

  const emailVerificationRows: (typeof schema.founderEmailVerifications.$inferInsert)[] = [];
  for (const f of founderRows) {
    const meta = founderInputBySlug.get(f.slug);
    if (meta && meta.emails.length > 0) {
      for (const em of meta.emails) {
        emailVerificationRows.push({
          founderId: f.id,
          emailAddress: em.emailAddress,
          emailType: em.emailType,
          emailStatusDetail: em.emailStatusDetail,
          source: em.sourceUrl,
          sourceDescription: em.sourceDescription,
          evidenceStrength: em.evidenceStrength,
          verificationProvider:
            em.emailType === "founder_direct" ? "public_source_verified" : "official_website_probe",
          verificationStatus: em.verificationStatus,
          discoveredAt: em.discoveredAt ? new Date(em.discoveredAt) : now,
          lastCheckedAt: now,
          notes: em.notes ?? null,
        });
      }
    } else {
      emailVerificationRows.push({
        founderId: f.id,
        emailAddress: null,
        emailType: "unknown",
        emailStatusDetail: "unknown",
        source: f.sourceUrl,
        sourceDescription: "Official company website checked; no personal founder email publicly listed.",
        evidenceStrength: "medium",
        verificationProvider: "manual_official_check",
        verificationStatus: "unknown",
        discoveredAt: now,
        lastCheckedAt: now,
        notes: "Retained as NULL/unknown without fabrication.",
      });
    }
  }

  if (emailVerificationRows.length > 0) {
    await db.insert(schema.founderEmailVerifications).values(emailVerificationRows);
  }

  // Refresh research_sources ONLY for startups in this batch
  const importedStartupIds = startupRows.map((s) => s.id);
  if (importedStartupIds.length > 0) {
    await db
      .delete(schema.researchSources)
      .where(inArray(schema.researchSources.startupId, importedStartupIds));
  }

type DbSourceType =
  | "official_website"
  | "public_directory"
  | "press_release"
  | "regulator_filing"
  | "manual_research";

function mapSourceType(raw: string): DbSourceType {
  if (raw === "official_website") return "official_website";
  if (raw === "accelerator_directory" || raw === "government_directory" || raw === "public_directory") {
    return "public_directory";
  }
  if (raw === "institutional_disclosure" || raw === "regulator_filing") return "regulator_filing";
  if (raw === "news_media" || raw === "press_release") return "press_release";
  return "manual_research";
}

  const researchSourceRows: (typeof schema.researchSources.$inferInsert)[] = [];
  for (const s of activeStartups) {
    const startupId = startupIdBySlug.get(s.slug);
    if (!startupId) continue;
    for (const src of s.sources) {
      researchSourceRows.push({
        startupId,
        founderId: null,
        sourceUrl: src.sourceUrl,
        sourceType: mapSourceType(src.sourceType),
        sourceTitle: src.sourceTitle,
        fieldsSupported: src.fieldsSupported,
        accessedAt: src.accessedAt ? new Date(src.accessedAt) : now,
        confidence: src.confidence,
        notes: src.notes ?? null,
      });
    }
  }

  if (researchSourceRows.length > 0) {
    await db.insert(schema.researchSources).values(researchSourceRows);
  }

  // Enforce Section 8: production DB must ONLY contain startups with at least one verified founder email
  const compliantSlugs = activeStartups.map((s) => s.slug);
  if (compliantSlugs.length > 0) {
    await db.delete(schema.startups).where(notInArray(schema.startups.slug, compliantSlugs));
  }

  return {
    dryRun: false,
    startupsTotal: startupRows.length,
    startupsInserted,
    startupsUpdated,
    foundersTotal: founderRows.length,
    foundersInserted,
    foundersUpdated,
    emailVerificationsWritten: emailVerificationRows.length,
    researchSourcesWritten: researchSourceRows.length,
    rejectedCount,
  };
}
