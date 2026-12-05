import { NextResponse } from "next/server";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { profileUpdateSchema } from "@/lib/validation/profile";
import { getFullUserProfile, saveFullUserProfile } from "@/services/profile.service";

export async function GET() {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const data = await getFullUserProfile(auth.context.appUser.id);
  return NextResponse.json(data);
}

export async function PUT(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Profile validation failed.",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }

  const updated = await saveFullUserProfile(auth.context.appUser.id, parsed.data);
  return NextResponse.json(updated);
}
