import { requireAuthenticatedPage } from "@/lib/auth/session";
import { getSavedFoundersForUser } from "@/services/discovery.service";
import { AppShell } from "@/components/layout/app-shell";
import { SavedFoundersClient } from "@/components/founders/saved-founders-client";

export const metadata = {
  title: "Saved Founders",
};

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const { appUser } = await requireAuthenticatedPage();
  const items = await getSavedFoundersForUser(appUser.id);

  return (
    <AppShell user={appUser}>
      <SavedFoundersClient initialItems={items} />
    </AppShell>
  );
}
