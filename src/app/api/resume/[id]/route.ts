import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";
import { deletePrivateResume } from "@/lib/supabase/storage";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const userId = auth.context.appUser.id;
  const db = getDb();

  const fileRecord = await db.query.resumeFiles.findFirst({
    where: and(
      eq(schema.resumeFiles.id, id),
      eq(schema.resumeFiles.userId, userId)
    ),
  });

  if (!fileRecord) {
    return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  }

  try {
    await deletePrivateResume(
      fileRecord.storageBucket,
      fileRecord.storagePath,
      userId
    );
  } catch {
    // Proceed with DB metadata deletion even if storage object is already absent
  }

  await db
    .delete(schema.resumeFiles)
    .where(
      and(
        eq(schema.resumeFiles.id, id),
        eq(schema.resumeFiles.userId, userId)
      )
    );

  return NextResponse.json({ ok: true, id });
}
