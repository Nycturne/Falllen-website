import { type NextRequest } from "next/server";
import type { MemberRecord } from "@shared/types";
import { fail, ok } from "@/lib/api-response";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { buildLeaderboard, type LeaderboardPeriod } from "@/lib/stats";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(getClientKey(req.headers, "leaderboard"), 60, 60_000);
  if (!rl.allowed) return fail("Rate limit exceeded.", 429);

  const sp = req.nextUrl.searchParams;
  const rawPeriod = (sp.get("period") ?? "all_time").toLowerCase();
  const period: LeaderboardPeriod =
    rawPeriod === "weekly" ? "weekly" : rawPeriod === "monthly" ? "monthly" : "all_time";
  const q = (sp.get("q") ?? "").trim().toLowerCase();
  const rank = (sp.get("rank") ?? "").trim().toLowerCase();

  const db = getDb();
  if (!db) {
    return ok([], { total: 0 });
  }

  const snap = await db.collection(COLLECTIONS.members).limit(500).get();
  const members = snap.docs.map((d) => d.data() as MemberRecord);
  let entries = buildLeaderboard(members, period);

  if (q) {
    entries = entries.filter(
      (e) =>
        e.username.toLowerCase().includes(q) ||
        e.displayName.toLowerCase().includes(q) ||
        e.discordId.includes(q),
    );
  }
  if (rank && rank !== "all") {
    entries = entries.filter((e) => e.rankName.toLowerCase() === rank);
  }

  return ok(entries, { total: entries.length });
}
