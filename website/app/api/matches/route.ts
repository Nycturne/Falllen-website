import { type NextRequest } from "next/server";
import type { MatchRecord } from "@shared/types";
import { fail, ok } from "@/lib/api-response";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(getClientKey(req.headers, "matches"), 60, 60_000);
  if (!rl.allowed) return fail("Rate limit exceeded.", 429);

  const db = getDb();
  if (!db) {
    return ok([], { total: 0, page: 1, limit: 25, hasMore: false });
  }

  const sp = req.nextUrl.searchParams;
  const resultFilter = (sp.get("result") ?? "all").toLowerCase();
  const typeFilter = (sp.get("type") ?? "all").toLowerCase();
  const q = (sp.get("q") ?? "").trim().toLowerCase();
  const page = Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(sp.get("limit") ?? "25", 10) || 25));

  const snap = await db.collection(COLLECTIONS.matches).orderBy("matchDate", "desc").limit(200).get();
  let matches = snap.docs.map((d) => d.data() as MatchRecord);

  if (resultFilter !== "all") {
    matches = matches.filter((m) => m.result === resultFilter);
  }
  if (typeFilter !== "all") {
    matches = matches.filter((m) => m.matchType.toLowerCase() === typeFilter);
  }
  if (q) {
    matches = matches.filter(
      (m) =>
        m.opponent.toLowerCase().includes(q) ||
        m.matchId.toLowerCase().includes(q) ||
        m.finalScore.toLowerCase().includes(q),
    );
  }

  const total = matches.length;
  const start = (page - 1) * limit;
  return ok(matches.slice(start, start + limit), {
    total,
    page,
    limit,
    hasMore: start + limit < total,
  });
}
