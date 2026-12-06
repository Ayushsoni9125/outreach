import { Resend } from "resend";
import { getServerEnv } from "@/lib/env";

export class TestRecipientPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TestRecipientPolicyError";
  }
}

export interface SendTestEmailParams {
  requestedRecipient?: string | null;
  subject: string;
  body: string;
  founderName: string;
  startupName: string;
  intendedRecipientEmail: string | null;
}

export interface SendTestEmailResult {
  allowedRecipient: string;
  providerMessageId: string;
}

export function assertTestRecipientAllowed(
  requestedRecipient: string | null | undefined,
  configuredTestRecipient: string
): string {
  const normalizedAllowed = configuredTestRecipient.trim().toLowerCase();
  if (!normalizedAllowed) {
    throw new TestRecipientPolicyError(
      "EMAIL_TEST_RECIPIENT is not configured on the server."
    );
  }

  if (requestedRecipient && requestedRecipient.trim() !== "") {
    const normalizedRequested = requestedRecipient.trim().toLowerCase();
    if (normalizedRequested !== normalizedAllowed) {
      throw new TestRecipientPolicyError(
        "Forbidden: Test sending is strictly restricted to the configured EMAIL_TEST_RECIPIENT inbox. Sending to real founders or external addresses is blocked."
      );
    }
  }

  return normalizedAllowed;
}

export function formatTestEmailHtml(params: {
  subject: string;
  body: string;
  founderName: string;
  startupName: string;
  intendedRecipientEmail: string | null;
}): string {
  const escapedBody = params.body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br />");

  const intendedMeta = params.intendedRecipientEmail
    ? params.intendedRecipientEmail
    : "Not publicly listed (status: unknown)";

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #16181a; max-width: 640px; margin: 0 auto; padding: 24px;">
      <div style="background: #ecf5ef; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; font-size: 13px; color: #14532d;">
        <strong>Outreach Test Email</strong> — Sent exclusively to your own verification inbox.<br />
        <span>Intended Founder: ${params.founderName} (${params.startupName}) &middot; Draft Recipient Metadata: ${intendedMeta}</span>
      </div>
      <div style="background: #ffffff; border: 1px solid #e5e2d9; border-radius: 8px; padding: 20px; font-size: 15px; line-height: 1.6;">
        ${escapedBody}
      </div>
    </div>
  `;
}

export async function sendSandboxedTestEmail(
  params: SendTestEmailParams
): Promise<SendTestEmailResult> {
  const env = getServerEnv();
  const allowedRecipient = assertTestRecipientAllowed(
    params.requestedRecipient,
    env.EMAIL_TEST_RECIPIENT
  );

  const resend = new Resend(env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: [allowedRecipient],
    subject: `[TEST · ${params.startupName}] ${params.subject}`,
    text: [
      `[Outreach Test Email — sent only to your own inbox]`,
      `Intended founder: ${params.founderName} (${params.startupName})`,
      `Intended recipient metadata: ${params.intendedRecipientEmail || "Not publicly listed (unknown)"}`,
      `------------------------------------------------------------`,
      "",
      params.body,
    ].join("\n"),
    html: formatTestEmailHtml(params),
  });

  if (error || !data?.id) {
    throw new Error(
      error?.message || "Resend failed to accept the test email."
    );
  }

  return {
    allowedRecipient,
    providerMessageId: data.id,
  };
}
