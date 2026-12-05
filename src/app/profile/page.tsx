import { requireAuthenticatedPage } from "@/lib/auth/session";
import { getFullUserProfile } from "@/services/profile.service";
import { AppShell } from "@/components/layout/app-shell";
import { ProfileEditor } from "@/components/profile/profile-editor";

export const metadata = {
  title: "Profile & Resume",
};

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const { appUser } = await requireAuthenticatedPage();
  const data = await getFullUserProfile(appUser.id);

  return (
    <AppShell user={appUser}>
      <ProfileEditor initialData={data} />
    </AppShell>
  );
}
