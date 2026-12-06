import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { isAdminEmail } from "@/lib/auth/admin";
import { getDb, schema } from "@/lib/db";

const PatchSchema = z.object({
  entityType: z.enum(["startup", "founder"]),
  id: z.string().uuid(),
  verificationStatus: z.enum(["verified", "pending_review", "flagged", "rejected"]),
});

export async function GET() {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  if (!isAdminEmail(auth.context.appUser.email)) {
    return NextResponse.json({ error: "Forbidden: admin access only" }, { status: 403 });
  }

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

  return NextResponse.json({ startups });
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

  if (parsed.data.entityType === "startup") {
    const [updated] = await db
      .update(schema.startups)
      .set({
        verificationStatus: parsed.data.verificationStatus,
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
      verificationStatus: parsed.data.verificationStatus,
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
