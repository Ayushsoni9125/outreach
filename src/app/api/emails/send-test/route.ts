import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/auth/admin";
import { requireAuthenticatedApi } from "@/lib/auth/session";
import { TestRecipientPolicyError } from "@/lib/email/resend.service";
import { sendTestEmailSchema } from "@/lib/validation/outreach";
import { sendTestEmailForDraft } from "@/services/email-draft.service";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedApi();
  if (!auth.ok) return auth.response;

  if (!isAdminEmail(auth.context.appUser.email)) {
    return NextResponse.json(
      { error: "Forbidden: test email delivery is restricted to the workspace admin." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = sendTestEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid test email request.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const result = await sendTestEmailForDraft({
      userId: auth.context.appUser.id,
      draftId: parsed.data.draftId,
      requestedRecipient: parsed.data.requestedRecipient,
    });

    return NextResponse.json({
      ok: true,
      event: result.event,
      draft: result.draft,
      message: "Test email sent strictly to your verified test inbox.",
    });
  } catch (err) {
    if (err instanceof TestRecipientPolicyError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Test email delivery failed.",
      },
      { status: 502 }
    );
  }
}
