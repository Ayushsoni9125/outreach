import { requireAuthenticatedPage } from "@/lib/auth/session";
import { getUserDraftsWithContext } from "@/services/email-draft.service";
import { AppShell } from "@/components/layout/app-shell";
import { EmailsWorkspace } from "@/components/emails/emails-workspace";

export const metadata = {
  title: "Email Drafts",
};

export const dynamic = "force-dynamic";

export default async function EmailsPage() {
  const { appUser } = await requireAuthenticatedPage();
  const drafts = await getUserDraftsWithContext(appUser.id);

  return (
    <AppShell user={appUser}>
      <EmailsWorkspace initialDrafts={drafts} />
    </AppShell>
  );
}
