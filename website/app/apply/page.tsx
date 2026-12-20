import { getServerSession } from "@/lib/auth";
import { PageHero } from "@/components/ui/Primitives";
import { ApplyFormClient } from "@/components/members/ApplyFormClient";

export const dynamic = "force-dynamic";

export default async function ApplyPage() {
  const session = await getServerSession();
  return (
    <div>
      <PageHero
        eyebrow="Recruitment"
        title="Apply to The Fallens"
        description="Submit your clan application directly through the website. The Bot Owner reviews every application inside the Control Center."
      />
      <ApplyFormClient user={session} />
    </div>
  );
}
