import type { MemberRecord } from "@shared/types";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { PageHero } from "@/components/ui/Primitives";
import { LeaderboardClient } from "@/components/members/LeaderboardClient";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const db = getDb();
  const members = db
    ? (await db.collection(COLLECTIONS.members).limit(500).get()).docs.map((d) => d.data() as MemberRecord)
    : [];

  return (
    <div>
      <PageHero eyebrow="Competitive Standings" title="Leaderboard" description="Gold, Silver, and Bronze rankings computed from verified wins, losses, and points (Win Rate = Wins ÷ Total Matches × 100)." />
      <LeaderboardClient members={members} />
    </div>
  );
}
