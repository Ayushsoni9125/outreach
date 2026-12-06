import { getDb, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { classifyEmailEvidence } from "../email/email-classifier";
import { checkDomainMx, derivePublicationStatusAndConfidence } from "../email/email-verifier";
import { matchEmailToFounder } from "../email/founder-matcher";
import { deduplicateStartups, mergeDuplicateEmailMatches } from "./deduplication";
import { discoverFromAimSdg } from "../sources/aim-sdg";
import { discoverFromBharatInnovates } from "../sources/bharat-innovates";
import { crawlOfficialStartupWebsite } from "../sources/official-websites";
import type { ClassifiedEmailMatch, ResearchLogEntry, StartupCandidate } from "../types";

export interface ResearchPipelineSummary {
  jobId: string;
  dryRun: boolean;
  candidatesDiscovered: number;
  foundersIdentified: number;
  emailsExtracted: number;
  eligibleMatches: number;
  rejectedCount: number;
  duplicatesSkipped: number;
  sourcesSearched: number;
  failedRequests: number;
  matches: ClassifiedEmailMatch[];
}

export async function evaluateCandidateStartup(
  candidate: StartupCandidate,
  options?: { checkMx?: boolean }
): Promise<{
  eligibleMatches: ClassifiedEmailMatch[];
  rejectedMatches: ClassifiedEmailMatch[];
}> {
  const eligibleMatches: ClassifiedEmailMatch[] = [];
  const rejectedMatches: ClassifiedEmailMatch[] = [];
  const now = new Date().toISOString();

  if (candidate.founders.length === 0) {
    return { eligibleMatches, rejectedMatches };
  }

  for (const evidence of candidate.extractedEmails) {
    const match = matchEmailToFounder(evidence, candidate.founders);
    if (!match.matched || !match.founder) {
      rejectedMatches.push({
        email: evidence.email,
        founderName: candidate.founders[0]?.fullName || "Unmatched",
        founderDesignation: candidate.founders[0]?.designation || "Unknown",
        startupName: candidate.name,
        startupSlug: candidate.slug,
        emailClass: "unknown",
        emailStatus: "unknown",
        confidence: "low",
        eligible: false,
        rejectionReason: match.reason,
        supportingEvidence: evidence.surroundingText,
        sourceUrls: [evidence.sourceUrl],
        primarySourceUrl: evidence.sourceUrl,
        sourceType: evidence.sourceType,
        mxValid: false,
        discoveredAt: now,
      });
      continue;
    }

    const classified = classifyEmailEvidence({
      evidence,
      founder: match.founder,
      startupCanonicalDomain: candidate.canonicalDomain,
      explicitlyFounderPublished: evidence.sourceType === "official_website",
    });

    const domain = evidence.email.split("@")[1] || "";
    const mxValid = options?.checkMx ? await checkDomainMx(domain) : false;

    const { emailStatus, confidence } = derivePublicationStatusAndConfidence({
      emailClass: classified.emailClass,
      sourceType: evidence.sourceType,
      corroboratedBySecondSource: candidate.sourceUrl !== evidence.sourceUrl,
    });

    const record: ClassifiedEmailMatch = {
      email: evidence.email,
      founderName: match.founder.fullName,
      founderDesignation: match.founder.designation,
      startupName: candidate.name,
      startupSlug: candidate.slug,
      emailClass: classified.emailClass,
      emailStatus,
      confidence,
      eligible: classified.eligible && confidence !== "low",
      rejectionReason:
        classified.rejectionReason ||
        (confidence === "low" ? "Low confidence record excluded" : null),
      supportingEvidence: evidence.surroundingText,
      sourceUrls: [evidence.sourceUrl],
      primarySourceUrl: evidence.sourceUrl,
      sourceType: evidence.sourceType,
      mxValid,
      discoveredAt: now,
    };

    if (record.eligible) eligibleMatches.push(record);
    else rejectedMatches.push(record);
  }

  return { eligibleMatches, rejectedMatches };
}

export async function runLiveResearchPipeline(options?: {
  dryRun?: boolean;
  crawlLimit?: number;
  checkMx?: boolean;
}): Promise<ResearchPipelineSummary> {
  const dryRun = Boolean(options?.dryRun);
  const crawlLimit = options?.crawlLimit ?? 25;
  const checkMx = options?.checkMx ?? true;
  const db = getDb();

  const [job] = await db
    .insert(schema.researchJobs)
    .values({
      sourceName: "multi-source-discovery (bharat-innovates + aim-sdg + official-websites)",
      status: "running",
    })
    .returning();

  const allLogs: ResearchLogEntry[] = [];
  let sourcesSearched = 0;
  let failedRequests = 0;

  try {
    const [bi, aim] = await Promise.all([
      discoverFromBharatInnovates(),
      discoverFromAimSdg(),
    ]);

    allLogs.push(...bi.logs, ...aim.logs);
    sourcesSearched += bi.sourcesSearched + aim.sourcesSearched;
    failedRequests += bi.failedRequests + aim.failedRequests;

    const { unique, duplicatesSkipped } = deduplicateStartups([
      ...bi.candidates,
      ...aim.candidates,
    ]);

    // Crawl official websites for the top N candidates to corroborate & discover official-site emails
    const toCrawl = unique.slice(0, crawlLimit);
    for (const c of toCrawl) {
      const site = await crawlOfficialStartupWebsite(c.website, {
        paths: ["", "/contact", "/about"],
      });
      sourcesSearched += site.sourcesChecked;
      failedRequests += site.failedRequests;
      allLogs.push(...site.logs);
      if (site.description) c.description = site.description;
      if (site.emails.length > 0) c.extractedEmails.push(...site.emails);
    }

    let foundersIdentified = 0;
    let emailsExtracted = 0;
    const rawEligible: ClassifiedEmailMatch[] = [];
    const rawRejected: ClassifiedEmailMatch[] = [];

    for (const candidate of unique) {
      foundersIdentified += candidate.founders.length;
      emailsExtracted += candidate.extractedEmails.length;
      const evaluated = await evaluateCandidateStartup(candidate, { checkMx });
      rawEligible.push(...evaluated.eligibleMatches);
      rawRejected.push(...evaluated.rejectedMatches);
    }

    const { merged: eligibleMatches } = mergeDuplicateEmailMatches(rawEligible);

    if (!dryRun) {
      if (allLogs.length > 0) {
        await db.insert(schema.researchLogs).values(
          allLogs.slice(0, 300).map((l) => ({
            jobId: job.id,
            level: l.level,
            sourceAdapter: l.sourceAdapter,
            targetUrl: l.targetUrl ?? null,
            httpStatus: l.httpStatus ?? null,
            message: l.message,
            details: l.details ?? {},
          }))
        );
      }

      const stageRows = [
        ...eligibleMatches.map((m) => ({
          jobId: job.id,
          startupSlug: m.startupSlug,
          startupName: m.startupName,
          website: unique.find((u) => u.slug === m.startupSlug)?.website || "",
          canonicalDomain: unique.find((u) => u.slug === m.startupSlug)?.canonicalDomain || "",
          industry: unique.find((u) => u.slug === m.startupSlug)?.industry || "Deeptech",
          headquarters: unique.find((u) => u.slug === m.startupSlug)?.headquarters || "India",
          founderName: m.founderName,
          founderDesignation: m.founderDesignation,
          founderEmail: m.email,
          emailType: m.emailClass,
          emailStatus: m.emailStatus,
          emailSourceUrl: m.primarySourceUrl,
          founderSourceUrl: m.primarySourceUrl,
          supportingEvidence: m.supportingEvidence,
          sourceType: m.sourceType,
          confidence: m.confidence,
          mxValid: m.mxValid,
          resultStatus: "approved" as const,
          rejectionReason: null,
          payload: { sourceUrls: m.sourceUrls },
        })),
        ...rawRejected.slice(0, 100).map((m) => ({
          jobId: job.id,
          startupSlug: m.startupSlug,
          startupName: m.startupName,
          website: unique.find((u) => u.slug === m.startupSlug)?.website || "",
          canonicalDomain: unique.find((u) => u.slug === m.startupSlug)?.canonicalDomain || "",
          industry: unique.find((u) => u.slug === m.startupSlug)?.industry || "Deeptech",
          headquarters: unique.find((u) => u.slug === m.startupSlug)?.headquarters || "India",
          founderName: m.founderName,
          founderDesignation: m.founderDesignation,
          founderEmail: m.email,
          emailType: m.emailClass,
          emailStatus: m.emailStatus,
          emailSourceUrl: m.primarySourceUrl,
          founderSourceUrl: m.primarySourceUrl,
          supportingEvidence: m.supportingEvidence,
          sourceType: m.sourceType,
          confidence: m.confidence,
          mxValid: m.mxValid,
          resultStatus: "rejected" as const,
          rejectionReason: m.rejectionReason,
          payload: { sourceUrls: m.sourceUrls },
        })),
      ];

      if (stageRows.length > 0) {
        await db.insert(schema.researchResults).values(stageRows);
      }
    }

    await db
      .update(schema.researchJobs)
      .set({
        status: "completed",
        candidatesDiscovered: unique.length,
        foundersIdentified,
        emailsExtracted,
        eligibleMatches: eligibleMatches.length,
        rejectedCount: rawRejected.length,
        duplicatesSkipped,
        sourcesSearched,
        failedRequests,
        endedAt: new Date(),
      })
      .where(eq(schema.researchJobs.id, job.id));

    return {
      jobId: job.id,
      dryRun,
      candidatesDiscovered: unique.length,
      foundersIdentified,
      emailsExtracted,
      eligibleMatches: eligibleMatches.length,
      rejectedCount: rawRejected.length,
      duplicatesSkipped,
      sourcesSearched,
      failedRequests,
      matches: eligibleMatches,
    };
  } catch (err) {
    await db
      .update(schema.researchJobs)
      .set({
        status: "failed",
        errorMessage: err instanceof Error ? err.message : String(err),
        endedAt: new Date(),
      })
      .where(eq(schema.researchJobs.id, job.id));
    throw err;
  }
}
