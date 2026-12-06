import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { getRecommendedFounders } from "@/services/discovery.service";

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const sortParam = searchParams.get("sort");
  const sort =
    sortParam === "name" || sortParam === "recent" ? sortParam : "score";

  const data = await getRecommendedFounders(auth.context.appUser.id, {
    search: searchParams.get("search") ?? undefined,
    industry: searchParams.get("industry") ?? undefined,
    location: searchParams.get("location") ?? undefined,
    stage: searchParams.get("stage") ?? undefined,
    sort,
    page: Number(searchParams.get("page") || "1") || 1,
    pageSize: Number(searchParams.get("pageSize") || "12") || 12,
  });

  return NextResponse.json(data);
}
