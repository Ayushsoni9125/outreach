import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";
import { getSavedFoundersForUser } from "@/services/discovery.service";

const toggleSaveSchema = z.object({
  founderId: z.string().uuid("Valid founderId is required"),
  notes: z.string().trim().max(500).optional(),
});

export async function GET() {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const items = await getSavedFoundersForUser(auth.context.appUser.id);
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = toggleSaveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid founderId." },
      { status: 400 }
    );
  }

  const db = getDb();
  const founder = await db.query.founders.findFirst({
    where: eq(schema.founders.id, parsed.data.founderId),
  });
  if (!founder) {
    return NextResponse.json({ error: "Founder not found." }, { status: 404 });
  }

  await db
    .insert(schema.savedFounders)
    .values({
      userId: auth.context.appUser.id,
      founderId: parsed.data.founderId,
      notes: parsed.data.notes ?? null,
    })
    .onConflictDoUpdate({
      target: [schema.savedFounders.userId, schema.savedFounders.founderId],
      set: {
        notes: parsed.data.notes ?? null,
      },
    });

  return NextResponse.json({ saved: true, founderId: parsed.data.founderId });
}

export async function DELETE(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const founderId = searchParams.get("founderId");
  if (!founderId) {
    return NextResponse.json(
      { error: "founderId query parameter is required." },
      { status: 400 }
    );
  }

  const db = getDb();
  await db
    .delete(schema.savedFounders)
    .where(
      and(
        eq(schema.savedFounders.userId, auth.context.appUser.id),
        eq(schema.savedFounders.founderId, founderId)
      )
    );

  return NextResponse.json({ saved: false, founderId });
}
