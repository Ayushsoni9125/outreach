import { count, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getRecommendedFounders } from "./discovery.service";

export async function getDashboardDataForUser(userId: string) {
  const db = getDb();

  const [
    profile,
    [savedCount],
    [draftCount],
    [testSentCount],
    [outreachCount],
    [totalFoundersCount],
    recentLogs,
    topRecs,
  ] = await Promise.all([
    db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, userId),
    }),
    db
      .select({ value: count() })
      .from(schema.savedFounders)
      .where(eq(schema.savedFounders.userId, userId)),
    db
      .select({ value: count() })
      .from(schema.emailDrafts)
      .where(eq(schema.emailDrafts.userId, userId)),
    db
      .select({ value: count() })
      .from(schema.emailTestEvents)
      .where(eq(schema.emailTestEvents.userId, userId)),
    db
      .select({ value: count() })
      .from(schema.outreachLogs)
      .where(eq(schema.outreachLogs.userId, userId)),
    db.select({ value: count() }).from(schema.founders),
    db
      .select()
      .from(schema.outreachLogs)
      .where(eq(schema.outreachLogs.userId, userId))
      .orderBy(desc(schema.outreachLogs.lastActivityAt))
      .limit(6),
    getRecommendedFounders(userId, { page: 1, pageSize: 4, sort: "score" }),
  ]);

  const [founders, startups] = await Promise.all([
    db.select().from(schema.founders),
    db.select().from(schema.startups),
  ]);
  const founderMap = new Map(founders.map((f) => [f.id, f]));
  const startupMap = new Map(startups.map((s) => [s.id, s]));

  const recentActivities = recentLogs
    .map((log) => {
      const founder = founderMap.get(log.founderId);
      const startup = startupMap.get(log.startupId);
      if (!founder || !startup) return null;
      return { log, founder, startup };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const completion = profile?.completionPercentage ?? 0;

  const nextSteps: Array<{ title: string; description: string; href: string; done: boolean }> = [
    {
      title: "Complete your candidate profile & resume",
      description:
        "Add your degree, technical skills, projects, and target startup preferences.",
      href: "/profile",
      done: completion >= 75,
    },
    {
      title: "Shortlist relevant Indian startup founders",
      description:
        "Browse ranked recommendations and save founders with genuine overlap.",
      href: "/discover",
      done: (savedCount?.value ?? 0) > 0,
    },
    {
      title: "Generate & refine an evidence-backed email draft",
      description:
        "Draft a concise note grounded in verified skills and startup facts.",
      href: "/emails",
      done: (draftCount?.value ?? 0) > 0,
    },
    {
      title: "Send a sandboxed test email to your inbox",
      description:
        "Verify formatting and tone safely via Resend before real-world outreach.",
      href: "/emails",
      done: (testSentCount?.value ?? 0) > 0,
    },
  ];

  return {
    metrics: {
      profileCompletion: completion,
      totalRecommendations: totalFoundersCount?.value ?? 0,
      savedFounders: savedCount?.value ?? 0,
      generatedDrafts: draftCount?.value ?? 0,
      testEmailsSent: testSentCount?.value ?? 0,
      outreachRecords: outreachCount?.value ?? 0,
    },
    topRecommendations: topRecs.items,
    recentActivities,
    nextSteps,
  };
}
