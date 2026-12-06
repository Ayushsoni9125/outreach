import { requireAuthenticatedPage } from "@/lib/auth/session";
import { getRecommendedFounders } from "@/services/discovery.service";
import { AppShell } from "@/components/layout/app-shell";
import { DiscoveryClient } from "@/components/founders/discovery-client";

export const metadata = {
  title: "Discover Founders",
};

export const dynamic = "force-dynamic";

export default async function DiscoverPage() {
  const { appUser } = await requireAuthenticatedPage();
  const initialData = await getRecommendedFounders(appUser.id, {
    page: 1,
    pageSize: 12,
    sort: "score",
  });

  return (
    <AppShell user={appUser}>
      <DiscoveryClient initialData={initialData} />
    </AppShell>
  );
}
