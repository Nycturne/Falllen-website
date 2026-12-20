import { type NextRequest } from "next/server";
import type { MatchRecord, MemberRecord } from "@shared/types";
import { fail, ok } from "@/lib/api-response";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { discordIdSchema } from "@/lib/validation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ discordId: string }> },
) {
  const { discordId } = await context.params;
  const parsedId = discordIdSchema.safeParse(discordId);
  if (!parsedId.success) {
    return fail("Invalid Discord ID.", 400);
  }

  const db = getDb();
  if (!db) {
    return fail("Firebase is not configured yet.", 503);
  }

  const memberSnap = await db.collection(COLLECTIONS.members).doc(parsedId.data).get();
  if (!memberSnap.exists) {
    return fail("Member not found.", 404);
  }

  const member = memberSnap.data() as MemberRecord;
  const matchesSnap = await db
    .collection(COLLECTIONS.matches)
    .where("playerIds", "array-contains", parsedId.data)
    .limit(20)
    .get();

  const recentMatches = matchesSnap.docs
    .map((d) => d.data() as MatchRecord)
    .sort((a, b) => Date.parse(b.matchDate) - Date.parse(a.matchDate));

  return ok({ member, recentMatches });
}
