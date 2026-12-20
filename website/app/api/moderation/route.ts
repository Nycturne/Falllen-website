import { type NextRequest } from "next/server";
import { canViewModerationHistory } from "@/lib/permissions";
import { getRequestSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { normalizeModerationDoc } from "@/lib/normalize";
import type { ModerationRecord } from "@shared/types";

export async function GET(req: NextRequest) {
  const user = getRequestSession(req);
  if (!user) return fail("Authentication required.", 401);
  if (!canViewModerationHistory(user)) {
    return fail("Moderation history is restricted to clan staff and the Bot Owner.", 403);
  }

  const db = getDb();
  if (!db) return ok([]);

  const target = (req.nextUrl.searchParams.get("target") ?? "").trim();
  const snap = await db.collection(COLLECTIONS.moderation).limit(300).get();
  const items = snap.docs
    .map((d) => normalizeModerationDoc(d.id, d.data() as Record<string, unknown>))
    .filter((x): x is ModerationRecord => x !== null)
    .filter((x) => !target || x.targetDiscordId === target)
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, 100);

  return ok(items);
}
