import { describe, expect, it } from "vitest";
import {
  assertTestRecipientAllowed,
  formatTestEmailHtml,
  TestRecipientPolicyError,
} from "@/lib/email/resend.service";

describe("Strict Test-Only Email Delivery Guard", () => {
  const ALLOWED = "verified-student@example.com";

  it("allows omitting requestedRecipient and routes to configured test recipient", () => {
    expect(assertTestRecipientAllowed(undefined, ALLOWED)).toBe(ALLOWED);
    expect(assertTestRecipientAllowed(null, ALLOWED)).toBe(ALLOWED);
  });

  it("allows exact case-insensitive match with EMAIL_TEST_RECIPIENT", () => {
    expect(assertTestRecipientAllowed("  Verified-Student@Example.COM ", ALLOWED)).toBe(
      ALLOWED
    );
  });

  it("rejects any attempt to send to a real founder or external email", () => {
    expect(() =>
      assertTestRecipientAllowed("founder@startup.in", ALLOWED)
    ).toThrow(TestRecipientPolicyError);

    expect(() =>
      assertTestRecipientAllowed("attacker@gmail.com", ALLOWED)
    ).toThrow(/Forbidden/);
  });

  it("throws when EMAIL_TEST_RECIPIENT is empty", () => {
    expect(() => assertTestRecipientAllowed(undefined, "   ")).toThrow(
      TestRecipientPolicyError
    );
  });

  it("formats test email banner with escaped body and unknown recipient notice", () => {
    const html = formatTestEmailHtml({
      subject: "Hello",
      body: "Hi <script>alert(1)</script>\nLine 2",
      founderName: "Harshil Mathur",
      startupName: "Razorpay",
      intendedRecipientEmail: null,
    });

    expect(html).toContain("Outreach Test Email");
    expect(html).toContain("Not publicly listed (status: unknown)");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });
});
