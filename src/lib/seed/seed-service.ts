import { eq, inArray, notInArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { SEED_DATA_SOURCES } from "./data/sources";
import { STARTUPS_FINTECH_SAAS } from "./data/startups-fintech-saas";
import { STARTUPS_CONSUMER_DEEPTECH } from "./data/startups-consumer-deep";

export const ALL_SEED_STARTUPS = [
  ...STARTUPS_FINTECH_SAAS,
  ...STARTUPS_CONSUMER_DEEPTECH,
];

export async function runCuratedSeed() {
  const db = getDb();
  const now = new Date();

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
    where: eq(
      schema.dataSources.name,
      "Official Company Websites & About Pages"
    ),
  });
  const officialSourceId = officialSource?.id ?? null;

  const startupRows = await db
    .insert(schema.startups)
    .values(
      ALL_SEED_STARTUPS.map((item) => ({
        slug: item.slug,
        name: item.name,
        website: item.website,
        logoUrl: null,
        description: item.description,
        industry: item.industry,
        subIndustry: item.subIndustry,
        headquarters: item.headquarters,
        foundedYear: item.foundedYear,
        companySize: item.companySize,
        fundingStage: item.fundingStage,
        fundingSummary: item.fundingSummary,
        techStack: item.techStack,
        linkedinUrl: item.linkedinUrl,
        dataSourceId: officialSourceId,
        sourceUrl: item.sourceUrl,
        lastVerifiedAt: now,
      }))
    )
    .onConflictDoUpdate({
      target: schema.startups.slug,
      set: {
        name: sql`excluded.name`,
        website: sql`excluded.website`,
        description: sql`excluded.description`,
        industry: sql`excluded.industry`,
        subIndustry: sql`excluded.sub_industry`,
        headquarters: sql`excluded.headquarters`,
        foundedYear: sql`excluded.founded_year`,
        companySize: sql`excluded.company_size`,
        fundingStage: sql`excluded.funding_stage`,
        fundingSummary: sql`excluded.funding_summary`,
        techStack: sql`excluded.tech_stack`,
        linkedinUrl: sql`excluded.linkedin_url`,
        dataSourceId: sql`excluded.data_source_id`,
        sourceUrl: sql`excluded.source_url`,
        lastVerifiedAt: now,
        updatedAt: now,
      },
    })
    .returning();

  const startupIdBySlug = new Map(startupRows.map((s) => [s.slug, s.id]));

  const founderValues = ALL_SEED_STARTUPS.flatMap((startup) => {
    const startupId = startupIdBySlug.get(startup.slug);
    if (!startupId) return [];
    return startup.founders.map((f) => ({
      slug: f.slug,
      startupId,
      fullName: f.fullName,
      role: f.role,
      bio: f.bio,
      previousCompanies: f.previousCompanies,
      education: f.education,
      relevantExperience: f.relevantExperience,
      achievements: f.achievements,
      profileImageUrl: null,
      linkedinUrl: f.linkedinUrl,
      twitterUrl: f.twitterUrl,
      publicEmail: f.publicEmail ?? null,
      emailVerificationStatus: f.emailVerificationStatus ?? ("unknown" as const),
      emailSource:
        f.emailSource ??
        "Official site checked; personal email not publicly listed",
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
        bio: sql`excluded.bio`,
        previousCompanies: sql`excluded.previous_companies`,
        education: sql`excluded.education`,
        relevantExperience: sql`excluded.relevant_experience`,
        achievements: sql`excluded.achievements`,
        linkedinUrl: sql`excluded.linkedin_url`,
        twitterUrl: sql`excluded.twitter_url`,
        publicEmail: sql`excluded.public_email`,
        emailVerificationStatus: sql`excluded.email_verification_status`,
        emailSource: sql`excluded.email_source`,
        dataSourceId: sql`excluded.data_source_id`,
        sourceUrl: sql`excluded.source_url`,
        lastVerifiedAt: now,
        updatedAt: now,
      },
    })
    .returning();

  const founderInputBySlug = new Map(
    ALL_SEED_STARTUPS.flatMap((s) => s.founders.map((f) => [f.slug, f]))
  );

  await db
    .delete(schema.founderEmailVerifications)
    .where(
      inArray(
        schema.founderEmailVerifications.founderId,
        founderRows.map((f) => f.id)
      )
    );

  await db.insert(schema.founderEmailVerifications).values(
    founderRows.map((f) => {
      const seedMeta = founderInputBySlug.get(f.slug);
      const hasPublicEmail = Boolean(f.publicEmail);
      return {
        founderId: f.id,
        emailAddress: f.publicEmail,
        source: seedMeta?.emailSource ?? f.sourceUrl,
        verificationProvider: hasPublicEmail
          ? "public_source_verified"
          : "manual_official_check",
        verificationStatus: f.emailVerificationStatus,
        lastCheckedAt: now,
        notes:
          seedMeta?.emailNotes ??
          "Retained as unknown without fabrication because personal founder email is not publicly published on the official company page.",
      };
    })
  );

  const seedSlugs = ALL_SEED_STARTUPS.map((s) => s.slug);
  if (seedSlugs.length > 0) {
    await db
      .delete(schema.startups)
      .where(notInArray(schema.startups.slug, seedSlugs));
  }

  return {
    startupsUpserted: startupRows.length,
    foundersUpserted: founderRows.length,
  };
}
