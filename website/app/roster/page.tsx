import { redirect } from "next/navigation";
import type { ClanRank, MemberRecord } from "@shared/types";
import { getServerSession } from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultRanks } from "@/lib/defaults";
import { PageHero } from "@/components/ui/Primitives";
import { RosterClient } from "@/components/members/RosterClient";

export const dynamic = "force-dynamic";

export default async function RosterPage() {
  const session = await getServerSession();
  if (!session) redirect("/login");

  const db = getDb();
  let members: MemberRecord[] = [];
  let ranks: ClanRank[] = getDefaultRanks();

  if (db) {
    const [mSnap, rSnap] = await Promise.all([
      db.collection(COLLECTIONS.members).limit(500).get(),
      db.collection(COLLECTIONS.ranks).orderBy("position", "asc").get(),
    ]);
    members = mSnap.docs.map((d) => d.data() as MemberRecord);
    if (!rSnap.empty) ranks = rSnap.docs.map((d) => d.data() as ClanRank);
  }

  return (
    <div>
      <PageHero eyebrow="Clan Directory" title="The Fallens Roster" description={`${members.length} registered members synchronized with Discord and Firebase Cloud Firestore.`} />
      <RosterClient members={members} ranks={ranks} />
    </div>
  );
}
