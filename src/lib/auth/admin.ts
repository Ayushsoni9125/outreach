import { getServerEnv } from "@/lib/env";

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const env = getServerEnv();
  const allowed = new Set<string>([env.EMAIL_TEST_RECIPIENT.trim().toLowerCase()]);

  const extra = process.env.ADMIN_EMAILS;
  if (extra) {
    for (const part of extra.split(",")) {
      const cleaned = part.trim().toLowerCase();
      if (cleaned) allowed.add(cleaned);
    }
  }

  return allowed.has(normalized);
}
