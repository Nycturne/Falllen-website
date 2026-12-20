import { type NextRequest } from "next/server";
import type { ActivityRecord } from "@shared/types";
import { fail, ok } from "@/lib/api-response";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(getClientKey(req.headers, "activity"), 60, 60_000);
  if (!rl.allowed) return fail("Rate limit exceeded.", 429);

  const db = getDb();
  if (!db) return ok([]);

  const limit = Math.min(50, Math.max(1, Number.parseInt(req.nextUrl.searchParams.get("limit") ?? "20", 10) || 20));
  const snap = await db.collection(COLLECTIONS.activity).orderBy("timestamp", "desc").limit(limit).get();
  return ok(snap.docs.map((d) => d.data() as ActivityRecord));
}
