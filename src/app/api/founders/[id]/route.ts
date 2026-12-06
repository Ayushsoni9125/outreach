import { NextResponse } from "next/server";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { getFounderDetailForUser } from "@/services/discovery.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const detail = await getFounderDetailForUser(auth.context.appUser.id, id);
  if (!detail) {
    return NextResponse.json({ error: "Founder not found." }, { status: 404 });
  }
  return NextResponse.json(detail);
}
