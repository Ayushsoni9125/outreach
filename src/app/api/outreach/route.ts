import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { getOutreachTrackerForUser } from "@/services/outreach.service";

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const data = await getOutreachTrackerForUser(auth.context.appUser.id, {
    search: searchParams.get("search") ?? undefined,
    status: searchParams.get("status") ?? undefined,
  });

  return NextResponse.json(data);
}
