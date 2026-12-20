import type { AnnouncementRecord } from "@shared/types";
import { getServerSession } from "@/lib/auth";
import { canAccessAdmin, canManageAnnouncementsAndRecruitment } from "@/lib/permissions";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { PageHero } from "@/components/ui/Primitives";
import { AnnouncementsClient } from "@/components/matches/AnnouncementsClient";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const session = await getServerSession();
  const db = getDb();
  const announcements = db
    ? (await db.collection(COLLECTIONS.announcements).orderBy("createdAt", "desc").limit(100).get()).docs.map((d) => d.data() as AnnouncementRecord)
    : [];

  return (
    <div>
      <PageHero eyebrow="Dispatches" title="Announcements" description="Official clan news, tournaments, recruitment windows, and important notices synced with Creativethefallen." />
      <AnnouncementsClient
        announcements={announcements}
        canManage={canManageAnnouncementsAndRecruitment(session)}
        isBotOwner={canAccessAdmin(session)}
      />
    </div>
  );
}
