import type { ClanRank } from "@shared/types";
import { ok } from "@/lib/api-response";
import { getDefaultRanks } from "@/lib/defaults";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";

export async function GET() {
  const db = getDb();
  if (!db) {
    return ok(getDefaultRanks());
  }

  const snap = await db.collection(COLLECTIONS.ranks).orderBy("position", "asc").get();
  if (snap.empty) {
    return ok(getDefaultRanks());
  }

  return ok(snap.docs.map((d) => d.data() as ClanRank));
}
