import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";
import { createPrivateResumeSignedUrl } from "@/lib/supabase/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = getDb();

  const fileRecord = await db.query.resumeFiles.findFirst({
    where: and(
      eq(schema.resumeFiles.id, id),
      eq(schema.resumeFiles.userId, auth.context.appUser.id)
    ),
  });

  if (!fileRecord) {
    return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  }

  try {
    const signedUrl = await createPrivateResumeSignedUrl(
      fileRecord.storageBucket,
      fileRecord.storagePath,
      auth.context.appUser.id
    );
    return NextResponse.json({ signedUrl, fileName: fileRecord.fileName });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to create secure download link.",
      },
      { status: 500 }
    );
  }
}
