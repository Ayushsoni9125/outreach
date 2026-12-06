import { requireAuthenticatedPage } from "@/lib/auth/session";
import { getOutreachTrackerForUser } from "@/services/outreach.service";
import { AppShell } from "@/components/layout/app-shell";
import { OutreachTrackerClient } from "@/components/outreach/outreach-tracker-client";

export const metadata = {
  title: "Outreach Tracker",
};

export const dynamic = "force-dynamic";

export default async function OutreachPage() {
  const { appUser } = await requireAuthenticatedPage();
  const data = await getOutreachTrackerForUser(appUser.id);

  return (
    <AppShell user={appUser}>
      <OutreachTrackerClient
        initialItems={data.items}
        initialStats={data.stats}
      />
    </AppShell>
  );
}
