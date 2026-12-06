import { NextResponse } from "next/server";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { generateDraftSchema } from "@/lib/validation/outreach";
import {
  generateOrRegenerateEmailDraft,
  getUserDraftsWithContext,
} from "@/services/email-draft.service";

export async function GET() {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  const drafts = await getUserDraftsWithContext(auth.context.appUser.id);
  return NextResponse.json({ drafts });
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

  const parsed = generateDraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid draft generation parameters.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const result = await generateOrRegenerateEmailDraft({
      userId: auth.context.appUser.id,
      founderId: parsed.data.founderId,
      tone: parsed.data.tone,
      length: parsed.data.length,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate email draft.",
      },
      { status: 404 }
    );
  }
}
