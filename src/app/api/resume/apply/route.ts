import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";
import { applyExtractionSchema } from "@/lib/validation/profile";
import { applyReviewedResumeExtraction } from "@/services/profile.service";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = applyExtractionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Reviewed extraction payload is invalid.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const updated = await applyReviewedResumeExtraction(
      auth.context.appUser.id,
      parsed.data
    );
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to apply extracted profile fields.",
      },
      { status: 404 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const extractionId = searchParams.get("extractionId");
  if (!extractionId) {
    return NextResponse.json(
      { error: "extractionId is required." },
      { status: 400 }
    );
  }

  const db = getDb();
  await db
    .update(schema.resumeExtractions)
    .set({ status: "discarded", updatedAt: new Date() })
    .where(
      and(
        eq(schema.resumeExtractions.id, extractionId),
        eq(schema.resumeExtractions.userId, auth.context.appUser.id)
      )
    );

  return NextResponse.json({ ok: true });
}
