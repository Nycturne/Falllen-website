import { type NextRequest } from "next/server";
import { canViewModerationHistory } from "@/lib/permissions";
import { getRequestSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";

export async function GET(req: NextRequest) {
  const user = getRequestSession(req);
  if (!user) return fail("Authentication required.", 401);
  if (!canViewModerationHistory(user)) {
    return fail("Moderation history is restricted to clan staff and the Bot Owner.", 403);
  }

  const db = getDb();
  if (!db) return ok([]);

  const target = (req.nextUrl.searchParams.get("target") ?? "").trim();
  const baseQuery = target
    ? db
        .collection(COLLECTIONS.moderation)
        .where("targetDiscordId", "==", target)
        .orderBy("timestamp", "desc")
        .limit(100)
    : db.collection(COLLECTIONS.moderation).orderBy("timestamp", "desc").limit(100);

  const snap = await baseQuery.get();
  return ok(snap.docs.map((d) => d.data()));
}
