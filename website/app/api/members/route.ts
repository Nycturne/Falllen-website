import { type NextRequest } from "next/server";
import type { MemberRecord } from "@shared/types";
import { fail, ok } from "@/lib/api-response";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(getClientKey(req.headers, "members"), 60, 60_000);
  if (!rl.allowed) return fail("Rate limit exceeded.", 429);

  const db = getDb();
  if (!db) {
    return ok([], { total: 0, page: 1, limit: 24, hasMore: false });
  }

  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim().toLowerCase();
  const rank = (sp.get("rank") ?? "").trim().toLowerCase();
  const activityFilter = (sp.get("activity") ?? "all").trim().toLowerCase();
  const sort = (sp.get("sort") ?? "points").trim().toLowerCase();
  const page = Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(sp.get("limit") ?? "24", 10) || 24));

  const snap = await db.collection(COLLECTIONS.members).limit(500).get();
  let members = snap.docs.map((d) => d.data() as MemberRecord);

  if (q) {
    members = members.filter(
      (m) =>
        m.username.toLowerCase().includes(q) ||
        (m.displayName ?? "").toLowerCase().includes(q) ||
        m.discordId.includes(q),
    );
  }
  if (rank && rank !== "all") {
    members = members.filter(
      (m) => m.rankId.toLowerCase() === rank || m.rankName.toLowerCase() === rank,
    );
  }
  if (activityFilter === "active") {
    members = members.filter((m) => m.isActive);
  } else if (activityFilter === "inactive") {
    members = members.filter((m) => !m.isActive);
  }

  members.sort((a, b) => {
    switch (sort) {
      case "wins":
        return b.wins - a.wins || b.points - a.points;
      case "losses":
        return b.losses - a.losses || b.points - a.points;
      case "winrate":
        return b.winRate - a.winRate || b.wins - a.wins;
      case "name":
        return a.username.localeCompare(b.username);
      case "rank":
        return a.rankPosition - b.rankPosition || b.points - a.points;
      default:
        return b.points - a.points || b.wins - a.wins;
    }
  });

  const total = members.length;
  const start = (page - 1) * limit;
  const paged = members.slice(start, start + limit);

  return ok(paged, {
    total,
    page,
    limit,
    hasMore: start + limit < total,
  });
}
