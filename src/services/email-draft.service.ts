import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { generateColdEmailWithAi } from "@/lib/ai/ai.service";
import type { EmailLength, EmailTone } from "@/lib/ai/prompts/cold-email";
import type { OutreachActivityEntry } from "@/lib/db/schema/outreach";
import {
  sendSandboxedTestEmail,
  TestRecipientPolicyError,
} from "@/lib/email/resend.service";
import { getServerEnv } from "@/lib/env";
import { getFounderDetailForUser } from "./discovery.service";
import { getFullUserProfile } from "./profile.service";

function createActivityEntry(
  type: OutreachActivityEntry["type"],
  label: string,
  detail?: string
): OutreachActivityEntry {
  return {
    id: crypto.randomUUID(),
    type,
    label,
    detail,
    timestamp: new Date().toISOString(),
  };
}

export async function generateOrRegenerateEmailDraft(params: {
  userId: string;
  founderId: string;
  tone: EmailTone;
  length: EmailLength;
}) {
  const db = getDb();
  const [founderDetail, fullProfile] = await Promise.all([
    getFounderDetailForUser(params.userId, params.founderId),
    getFullUserProfile(params.userId),
  ]);

  if (!founderDetail) {
    throw new Error("Founder not found.");
  }

  const candidateName =
    fullProfile.profile?.fullName ||
    fullProfile.user?.fullName ||
    fullProfile.user?.email.split("@")[0] ||
    "Candidate";

  const aiOutcome = await generateColdEmailWithAi({
    candidate: {
      fullName: candidateName,
      headline: fullProfile.profile?.headline,
      institution: fullProfile.profile?.institution,
      degree: fullProfile.profile?.degree,
      technicalSkills: fullProfile.profile?.technicalSkills ?? [],
      experiences: fullProfile.experiences.map((e) => ({
        company: e.company,
        role: e.role,
        description: e.description,
      })),
      projects: fullProfile.projects.map((p) => ({
        title: p.title,
        description: p.description,
        techStack: p.techStack,
      })),
      preferredRoles: fullProfile.profile?.preferredRoles ?? [],
    },
    founder: {
      fullName: founderDetail.founder.fullName,
      role: founderDetail.founder.role,
      bio: founderDetail.founder.bio,
      previousCompanies: founderDetail.founder.previousCompanies,
      relevantExperience: founderDetail.founder.relevantExperience,
    },
    startup: {
      name: founderDetail.startup.name,
      industry: founderDetail.startup.industry,
      headquarters: founderDetail.startup.headquarters,
      description: founderDetail.startup.description,
      fundingStage: founderDetail.startup.fundingStage,
      techStack: founderDetail.startup.techStack,
    },
    matchReasons: founderDetail.match.reasons,
    tone: params.tone,
    length: params.length,
  });

  const evidenceUsed = [
    ...founderDetail.match.reasons.map((r) => r.evidence),
    `Startup source: ${founderDetail.startup.sourceUrl}`,
    `Founder source: ${founderDetail.founder.sourceUrl}`,
  ];

  const existingDraft = founderDetail.drafts[0];
  let draftRow: typeof schema.emailDrafts.$inferSelect;

  if (existingDraft) {
    const [updated] = await db
      .update(schema.emailDrafts)
      .set({
        subject: aiOutcome.email.subject,
        body: aiOutcome.email.body,
        tone: params.tone,
        length: params.length,
        matchScore: founderDetail.match.score,
        matchReasons: founderDetail.match.reasons,
        evidenceUsed,
        aiProvider: aiOutcome.provider,
        aiModel: aiOutcome.model,
        revisionCount: existingDraft.revisionCount + 1,
        status:
          existingDraft.status === "test_sent" ? "draft" : existingDraft.status,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.emailDrafts.id, existingDraft.id),
          eq(schema.emailDrafts.userId, params.userId)
        )
      )
      .returning();
    draftRow = updated;
  } else {
    const [inserted] = await db
      .insert(schema.emailDrafts)
      .values({
        userId: params.userId,
        founderId: founderDetail.founder.id,
        startupId: founderDetail.startup.id,
        intendedRecipientEmail: founderDetail.founder.publicEmail,
        subject: aiOutcome.email.subject,
        body: aiOutcome.email.body,
        tone: params.tone,
        length: params.length,
        matchScore: founderDetail.match.score,
        matchReasons: founderDetail.match.reasons,
        evidenceUsed,
        status: "draft",
        aiProvider: aiOutcome.provider,
        aiModel: aiOutcome.model,
      })
      .returning();
    draftRow = inserted;
  }

  // Ensure corresponding outreach tracker row exists
  const existingOutreach = await db.query.outreachLogs.findFirst({
    where: and(
      eq(schema.outreachLogs.userId, params.userId),
      eq(schema.outreachLogs.founderId, founderDetail.founder.id)
    ),
  });

  const entry = createActivityEntry(
    existingDraft ? "draft_updated" : "draft_created",
    existingDraft ? "Regenerated email draft" : "Generated cold email draft",
    `Provider: ${aiOutcome.provider} (${aiOutcome.model})`
  );

  if (existingOutreach) {
    await db
      .update(schema.outreachLogs)
      .set({
        draftId: draftRow.id,
        emailSubject: draftRow.subject,
        intendedRecipient: founderDetail.founder.publicEmail,
        activityHistory: [entry, ...existingOutreach.activityHistory].slice(0, 30),
        lastActivityAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.outreachLogs.id, existingOutreach.id));
  } else {
    await db.insert(schema.outreachLogs).values({
      userId: params.userId,
      founderId: founderDetail.founder.id,
      startupId: founderDetail.startup.id,
      draftId: draftRow.id,
      intendedRecipient: founderDetail.founder.publicEmail,
      emailSubject: draftRow.subject,
      status: "draft",
      activityHistory: [entry],
      lastActivityAt: new Date(),
    });
  }

  return {
    draft: draftRow,
    usedFallback: aiOutcome.usedFallback,
    warning: aiOutcome.warning ?? null,
  };
}

export async function updateEmailDraftForUser(params: {
  userId: string;
  draftId: string;
  subject: string;
  body: string;
  status?: "draft" | "ready_for_review" | "test_sent" | "archived";
  tone?: string;
  length?: string;
}) {
  const db = getDb();
  const existing = await db.query.emailDrafts.findFirst({
    where: and(
      eq(schema.emailDrafts.id, params.draftId),
      eq(schema.emailDrafts.userId, params.userId)
    ),
  });

  if (!existing) {
    throw new Error("Draft not found.");
  }

  const [updated] = await db
    .update(schema.emailDrafts)
    .set({
      subject: params.subject,
      body: params.body,
      ...(params.status ? { status: params.status } : {}),
      ...(params.tone ? { tone: params.tone } : {}),
      ...(params.length ? { length: params.length } : {}),
      revisionCount: existing.revisionCount + 1,
      updatedAt: new Date(),
    })
    .where(eq(schema.emailDrafts.id, existing.id))
    .returning();

  const outreach = await db.query.outreachLogs.findFirst({
    where: and(
      eq(schema.outreachLogs.userId, params.userId),
      eq(schema.outreachLogs.founderId, existing.founderId)
    ),
  });

  if (outreach) {
    const nextStatus =
      params.status === "ready_for_review" && outreach.status === "draft"
        ? "ready_for_review"
        : outreach.status;
    const entry = createActivityEntry(
      "draft_updated",
      "Edited email draft",
      params.status === "ready_for_review"
        ? "Marked ready for test review"
        : undefined
    );
    await db
      .update(schema.outreachLogs)
      .set({
        emailSubject: updated.subject,
        status: nextStatus,
        activityHistory: [entry, ...outreach.activityHistory].slice(0, 30),
        lastActivityAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.outreachLogs.id, outreach.id));
  }

  return updated;
}

export async function sendTestEmailForDraft(params: {
  userId: string;
  draftId: string;
  requestedRecipient?: string | null;
}) {
  const db = getDb();
  const draft = await db.query.emailDrafts.findFirst({
    where: and(
      eq(schema.emailDrafts.id, params.draftId),
      eq(schema.emailDrafts.userId, params.userId)
    ),
  });

  if (!draft) {
    throw new Error("Draft not found.");
  }

  const [founder, startup] = await Promise.all([
    db.query.founders.findFirst({ where: eq(schema.founders.id, draft.founderId) }),
    db.query.startups.findFirst({ where: eq(schema.startups.id, draft.startupId) }),
  ]);

  if (!founder || !startup) {
    throw new Error("Associated founder or startup not found.");
  }

  const env = getServerEnv();

  try {
    const sendResult = await sendSandboxedTestEmail({
      requestedRecipient: params.requestedRecipient,
      subject: draft.subject,
      body: draft.body,
      founderName: founder.fullName,
      startupName: startup.name,
      intendedRecipientEmail: draft.intendedRecipientEmail,
    });

    const now = new Date();
    const [event] = await db
      .insert(schema.emailTestEvents)
      .values({
        userId: params.userId,
        draftId: draft.id,
        founderId: founder.id,
        intendedRecipientEmail: draft.intendedRecipientEmail,
        actualTestRecipient: sendResult.allowedRecipient,
        subjectSnapshot: draft.subject,
        status: "sent",
        providerMessageId: sendResult.providerMessageId,
        sentAt: now,
      })
      .returning();

    const [updatedDraft] = await db
      .update(schema.emailDrafts)
      .set({
        status: "test_sent",
        lastTestSentAt: now,
        updatedAt: now,
      })
      .where(eq(schema.emailDrafts.id, draft.id))
      .returning();

    // Update outreach log to test_sent (NEVER contacted_manually)
    const outreach = await db.query.outreachLogs.findFirst({
      where: and(
        eq(schema.outreachLogs.userId, params.userId),
        eq(schema.outreachLogs.founderId, founder.id)
      ),
    });

    const entry = createActivityEntry(
      "test_email_sent",
      "Sent test email to verified test inbox",
      `Resend ID: ${sendResult.providerMessageId}`
    );

    if (outreach) {
      const preservedRealStatus = [
        "planned_outreach",
        "contacted_manually",
        "replied",
        "follow_up",
        "not_interested",
        "archived",
      ].includes(outreach.status)
        ? outreach.status
        : "test_sent";

      await db
        .update(schema.outreachLogs)
        .set({
          draftId: draft.id,
          emailSubject: draft.subject,
          status: preservedRealStatus,
          testSendStatus: "sent",
          testSentAt: now,
          activityHistory: [entry, ...outreach.activityHistory].slice(0, 30),
          lastActivityAt: now,
          updatedAt: now,
        })
        .where(eq(schema.outreachLogs.id, outreach.id));
    } else {
      await db.insert(schema.outreachLogs).values({
        userId: params.userId,
        founderId: founder.id,
        startupId: startup.id,
        draftId: draft.id,
        intendedRecipient: founder.publicEmail,
        emailSubject: draft.subject,
        status: "test_sent",
        testSendStatus: "sent",
        testSentAt: now,
        activityHistory: [entry],
        lastActivityAt: now,
      });
    }

    return { event, draft: updatedDraft };
  } catch (err) {
    const isPolicyRejection = err instanceof TestRecipientPolicyError;
    const message =
      err instanceof Error ? err.message : "Failed to send test email.";

    const [failedEvent] = await db
      .insert(schema.emailTestEvents)
      .values({
        userId: params.userId,
        draftId: draft.id,
        founderId: founder.id,
        intendedRecipientEmail: draft.intendedRecipientEmail,
        actualTestRecipient: env.EMAIL_TEST_RECIPIENT,
        subjectSnapshot: draft.subject,
        status: isPolicyRejection ? "rejected" : "failed",
        errorMessage: message,
      })
      .returning();

    const outreach = await db.query.outreachLogs.findFirst({
      where: and(
        eq(schema.outreachLogs.userId, params.userId),
        eq(schema.outreachLogs.founderId, founder.id)
      ),
    });

    if (outreach) {
      const entry = createActivityEntry(
        "test_email_failed",
        isPolicyRejection
          ? "Blocked non-test recipient attempt"
          : "Test email send failed",
        message
      );
      await db
        .update(schema.outreachLogs)
        .set({
          testSendStatus: isPolicyRejection ? "rejected" : "failed",
          activityHistory: [entry, ...outreach.activityHistory].slice(0, 30),
          lastActivityAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(schema.outreachLogs.id, outreach.id));
    }

    if (isPolicyRejection) {
      throw err;
    }

    const wrapped = new Error(message) as Error & { event?: typeof failedEvent };
    wrapped.event = failedEvent;
    throw wrapped;
  }
}

export async function getUserDraftsWithContext(userId: string) {
  const db = getDb();
  const drafts = await db
    .select()
    .from(schema.emailDrafts)
    .where(eq(schema.emailDrafts.userId, userId))
    .orderBy(desc(schema.emailDrafts.updatedAt));

  if (drafts.length === 0) return [];

  const [allFounders, allStartups, allEvents] = await Promise.all([
    db.select().from(schema.founders),
    db.select().from(schema.startups),
    db
      .select()
      .from(schema.emailTestEvents)
      .where(eq(schema.emailTestEvents.userId, userId))
      .orderBy(desc(schema.emailTestEvents.createdAt)),
  ]);

  const founderMap = new Map(allFounders.map((f) => [f.id, f]));
  const startupMap = new Map(allStartups.map((s) => [s.id, s]));
  const eventsByDraft = new Map<string, (typeof allEvents)[number][]>();
  for (const ev of allEvents) {
    const arr = eventsByDraft.get(ev.draftId) ?? [];
    arr.push(ev);
    eventsByDraft.set(ev.draftId, arr);
  }

  return drafts
    .map((draft) => {
      const founder = founderMap.get(draft.founderId);
      const startup = startupMap.get(draft.startupId);
      if (!founder || !startup) return null;
      return {
        draft,
        founder,
        startup,
        testEvents: eventsByDraft.get(draft.id) ?? [],
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}
