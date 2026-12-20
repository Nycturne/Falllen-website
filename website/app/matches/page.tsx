import { redirect } from "next/navigation";
import type { MatchRecord } from "@shared/types";
import { getServerSession } from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { PageHero } from "@/components/ui/Primitives";
import { MatchesClient } from "@/components/matches/MatchesClient";

export const dynamic = "force-dynamic";

export default async function MatchesPage() {
  const session = await getServerSession();
  if (!session) redirect("/login");

  const db = getDb();
  const matches = db
    ? (await db.collection(COLLECTIONS.matches).orderBy("matchDate", "desc").limit(200).get()).docs.map((d) => d.data() as MatchRecord)
    : [];

  return (
    <div>
      <PageHero eyebrow="Competitive History" title="Matches" description="Verified clan wars, scrims, and tournament records synchronized with member stats and leaderboards." />
      <MatchesClient matches={matches} />
    </div>
  );
}
