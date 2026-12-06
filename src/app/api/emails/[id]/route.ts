import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { getDb, schema } from "@/lib/db";
import { updateDraftSchema } from "@/lib/validation/outreach";
import { updateEmailDraftForUser } from "@/services/email-draft.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = updateDraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Draft validation failed.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const updated = await updateEmailDraftForUser({
      userId: auth.context.appUser.id,
      draftId: id,
      ...parsed.data,
    });
    return NextResponse.json({ draft: updated });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Unable to update draft.",
      },
      { status: 404 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = getDb();

  await db
    .delete(schema.emailDrafts)
    .where(
      and(
        eq(schema.emailDrafts.id, id),
        eq(schema.emailDrafts.userId, auth.context.appUser.id)
      )
    );

  return NextResponse.json({ ok: true });
}
