import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";

export async function GET() {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const db = getDb();
  const rows = await db
    .select()
    .from(schema.startups)
    .orderBy(asc(schema.startups.name));

  return NextResponse.json({ startups: rows, total: rows.length });
}
