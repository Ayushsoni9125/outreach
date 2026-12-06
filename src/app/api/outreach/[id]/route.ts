import { NextResponse } from "next/server";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { updateOutreachSchema } from "@/lib/validation/outreach";
import { updateOutreachLogForUser } from "@/services/outreach.service";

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

  const parsed = updateOutreachSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Outreach update validation failed.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const updated = await updateOutreachLogForUser({
      userId: auth.context.appUser.id,
      outreachId: id,
      ...parsed.data,
    });
    return NextResponse.json({ log: updated });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update outreach row.",
      },
      { status: 404 }
    );
  }
}
