import { type NextRequest } from "next/server";
import type { AnnouncementRecord } from "@shared/types";
import { fail, ok } from "@/lib/api-response";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(getClientKey(req.headers, "announcements"), 60, 60_000);
  if (!rl.allowed) return fail("Rate limit exceeded.", 429);

  const db = getDb();
  if (!db) return ok([], { total: 0 });

  const category = (req.nextUrl.searchParams.get("category") ?? "all").trim();
  const snap = await db.collection(COLLECTIONS.announcements).orderBy("createdAt", "desc").limit(100).get();
  let list = snap.docs.map((d) => d.data() as AnnouncementRecord);

  if (category && category.toLowerCase() !== "all") {
    list = list.filter((a) => a.category.toLowerCase() === category.toLowerCase());
  }

  list.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });

  return ok(list, { total: list.length });
}
