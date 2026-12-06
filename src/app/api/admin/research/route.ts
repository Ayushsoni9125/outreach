import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { isAdminEmail } from "@/lib/auth/admin";
import { getDb, schema } from "@/lib/db";
import { runLiveResearchPipeline } from "@/research/pipeline/research-runner";

const PatchSchema = z.object({
  entityType: z.enum(["startup", "founder", "research_result"]),
  id: z.string().uuid(),
  verificationStatus: z.enum([
    "verified",
    "pending_review",
    "flagged",
    "rejected",
    "approved",
    "imported",
  ]),
});

const PostSchema = z.object({
  action: z.enum(["start_research"]),
  dryRun: z.boolean().optional(),
});

export async function GET(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  if (!isAdminEmail(auth.context.appUser.email)) {
    return NextResponse.json({ error: "Forbidden: admin access only" }, { status: 403 });
  }

  const url = new URL(request.url);
  const db = getDb();

  const startups = await db.query.startups.findMany({
    orderBy: [asc(schema.startups.name)],
    with: {
      founders: {
        orderBy: [asc(schema.founders.fullName)],
        with: {
          emailVerifications: true,
        },
      },
      researchSources: true,
    },
  });

  if (url.searchParams.get("format") === "csv") {
    const headers = [
      "startup_name",
      "startup_website",
      "industry",
      "headquarters",
      "founder_name",
      "founder_designation",
      "founder_email",
      "email_type",
      "email_status",
      "email_source_url",
      "founder_source_url",
      "supporting_evidence",
      "source_type",
      "confidence",
      "last_verified_at",
    ];
    const esc = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [headers.join(",")];
    for (const s of startups) {
      for (const f of s.founders) {
        if (!f.publicEmail) continue;
        const em = f.emailVerifications[0];
        lines.push(
          [
            s.name,
            s.website,
            s.industry,
            s.headquarters,
            f.fullName,
            f.role,
            f.publicEmail,
            em?.emailType || "founder_direct",
            em?.emailStatusDetail || "directory_listed",
            em?.source || f.emailSource || "",
            f.sourceUrl || "",
            em?.supportingEvidence || em?.sourceDescription || "",
            s.researchSources[0]?.sourceType || "public_directory",
            f.sourceConfidence || s.sourceConfidence,
            (f.lastVerifiedAt || s.lastVerifiedAt || new Date()).toISOString(),
          ]
            .map(esc)
            .join(",")
        );
      }
    }
    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="indian-startups-export.csv"',
      },
    });
  }

  const jobs = await db
    .select()
    .from(schema.researchJobs)
    .orderBy(desc(schema.researchJobs.startedAt))
    .limit(10);

  const stagedResults = await db
    .select()
    .from(schema.researchResults)
    .orderBy(desc(schema.researchResults.createdAt))
    .limit(100);

  return NextResponse.json({ startups, jobs, stagedResults });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  if (!isAdminEmail(auth.context.appUser.email)) {
    return NextResponse.json({ error: "Forbidden: admin access only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = PostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const summary = await runLiveResearchPipeline({
    dryRun: Boolean(parsed.data.dryRun),
    crawlLimit: 10,
    checkMx: true,
  });

  return NextResponse.json({ summary });
}

export async function PATCH(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  if (!isAdminEmail(auth.context.appUser.email)) {
    return NextResponse.json({ error: "Forbidden: admin access only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = getDb();
  const now = new Date();

  if (parsed.data.entityType === "research_result") {
    const status =
      parsed.data.verificationStatus === "approved" ||
      parsed.data.verificationStatus === "rejected" ||
      parsed.data.verificationStatus === "imported"
        ? parsed.data.verificationStatus
        : "pending_review";
    const [updated] = await db
      .update(schema.researchResults)
      .set({ resultStatus: status, updatedAt: now })
      .where(eq(schema.researchResults.id, parsed.data.id))
      .returning();
    if (!updated) {
      return NextResponse.json({ error: "Research result not found" }, { status: 404 });
    }
    return NextResponse.json({ researchResult: updated });
  }

  const recordStatus =
    parsed.data.verificationStatus === "verified" ||
    parsed.data.verificationStatus === "flagged" ||
    parsed.data.verificationStatus === "rejected"
      ? parsed.data.verificationStatus
      : "pending_review";

  if (parsed.data.entityType === "startup") {
    const [updated] = await db
      .update(schema.startups)
      .set({
        verificationStatus: recordStatus,
        lastVerifiedAt: now,
        updatedAt: now,
      })
      .where(eq(schema.startups.id, parsed.data.id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Startup not found" }, { status: 404 });
    }
    return NextResponse.json({ startup: updated });
  }

  const [updated] = await db
    .update(schema.founders)
    .set({
      verificationStatus: recordStatus,
      lastVerifiedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.founders.id, parsed.data.id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Founder not found" }, { status: 404 });
  }
  return NextResponse.json({ founder: updated });
}
