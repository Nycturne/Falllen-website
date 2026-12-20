import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { PageHero } from "@/components/ui/Primitives";
import { AccountSettingsClient } from "@/components/settings/AccountSettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <div>
      <PageHero
        eyebrow="Account"
        title="Account Settings"
        description="Manage your authenticated Discord session, view your permission tier, and replay the 3D samurai cinematic."
      />
      <AccountSettingsClient user={session} />
    </div>
  );
}
