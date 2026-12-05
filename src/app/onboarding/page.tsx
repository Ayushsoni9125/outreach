import { requireAuthenticatedPage } from "@/lib/auth/session";
import { getFullUserProfile } from "@/services/profile.service";
import { AppShell } from "@/components/layout/app-shell";
import { OnboardingWizard } from "@/components/profile/onboarding-wizard";

export const metadata = {
  title: "Onboarding",
};

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const { appUser } = await requireAuthenticatedPage();
  const data = await getFullUserProfile(appUser.id);

  return (
    <AppShell user={appUser}>
      <OnboardingWizard initialData={data} />
    </AppShell>
  );
}
