import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import type { OutreachActivityEntry } from "@/lib/db/schema/outreach";
import {
  OUTREACH_STATUS_LABELS,
  type OutreachStatus,
} from "@/lib/validation/outreach";

export async function getOutreachTrackerForUser(
  userId: string,
  filters?: { search?: string; status?: string }
) {
  const db = getDb();
  const [logs, founders, startups] = await Promise.all([
    db
      .select()
      .from(schema.outreachLogs)
      .where(eq(schema.outreachLogs.userId, userId))
      .orderBy(desc(schema.outreachLogs.lastActivityAt)),
    db.select().from(schema.founders),
    db.select().from(schema.startups),
  ]);

  const founderMap = new Map(founders.map((f) => [f.id, f]));
  const startupMap = new Map(startups.map((s) => [s.id, s]));

  const allItems = logs
    .map((log) => {
      const founder = founderMap.get(log.founderId);
      const startup = startupMap.get(log.startupId);
      if (!founder || !startup) return null;
      return { log, founder, startup };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const stats = {
    total: allItems.length,
    drafts: allItems.filter(
      (i) => i.log.status === "draft" || i.log.status === "ready_for_review"
    ).length,
    testSent: allItems.filter((i) => i.log.testSendStatus === "sent").length,
    contactedManually: allItems.filter(
      (i) => i.log.status === "contacted_manually" || i.log.status === "replied"
    ).length,
    followUpsDue: allItems.filter(
      (i) =>
        i.log.followUpDate &&
        new Date(i.log.followUpDate).getTime() <=
          Date.now() + 3 * 24 * 60 * 60 * 1000 &&
        i.log.status !== "archived" &&
        i.log.status !== "not_interested"
    ).length,
  };

  const searchLower = filters?.search?.trim().toLowerCase() ?? "";
  const filtered = allItems.filter((item) => {
    if (filters?.status && item.log.status !== filters.status) return false;
    if (searchLower) {
      const hay = [
        item.founder.fullName,
        item.startup.name,
        item.log.emailSubject ?? "",
        item.log.notes ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  return { items: filtered, stats };
}

export async function updateOutreachLogForUser(params: {
  userId: string;
  outreachId: string;
  status?: OutreachStatus;
  notes?: string | null;
  followUpDate?: string | null;
}) {
  const db = getDb();
  const existing = await db.query.outreachLogs.findFirst({
    where: and(
      eq(schema.outreachLogs.id, params.outreachId),
      eq(schema.outreachLogs.userId, params.userId)
    ),
  });

  if (!existing) {
    throw new Error("Outreach log entry not found.");
  }

  const newEntries: OutreachActivityEntry[] = [];
  if (params.status && params.status !== existing.status) {
    newEntries.push({
      id: crypto.randomUUID(),
      type: "status_changed",
      label: `Status changed to ${OUTREACH_STATUS_LABELS[params.status]}`,
      detail: `Previously ${OUTREACH_STATUS_LABELS[existing.status as OutreachStatus] ?? existing.status}`,
      timestamp: new Date().toISOString(),
    });
  }
  if (params.notes !== undefined && params.notes !== existing.notes) {
    newEntries.push({
      id: crypto.randomUUID(),
      type: "note_updated",
      label: "Updated outreach notes",
      timestamp: new Date().toISOString(),
    });
  }
  if (params.followUpDate !== undefined) {
    newEntries.push({
      id: crypto.randomUUID(),
      type: "follow_up_set",
      label: params.followUpDate
        ? `Follow-up scheduled for ${params.followUpDate.slice(0, 10)}`
        : "Cleared follow-up reminder",
      timestamp: new Date().toISOString(),
    });
  }

  const [updated] = await db
    .update(schema.outreachLogs)
    .set({
      ...(params.status ? { status: params.status } : {}),
      ...(params.notes !== undefined ? { notes: params.notes } : {}),
      ...(params.followUpDate !== undefined
        ? {
            followUpDate: params.followUpDate
              ? new Date(params.followUpDate)
              : null,
          }
        : {}),
      activityHistory: [...newEntries, ...existing.activityHistory].slice(0, 30),
      lastActivityAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(schema.outreachLogs.id, existing.id))
    .returning();

  return updated;
}
