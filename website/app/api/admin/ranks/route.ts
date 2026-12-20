import { type NextRequest } from "next/server";
import type { ClanRank } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { upsertRankSchema } from "@/lib/validation";
import { writeAdminLog } from "@/lib/audit";
import { getDefaultRanks } from "@/lib/defaults";

export async function GET(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;

  const db = getDb();
  if (!db) return ok(getDefaultRanks());

  const snap = await db.collection(COLLECTIONS.ranks).orderBy("position", "asc").get();
  return ok(snap.empty ? getDefaultRanks() : snap.docs.map((d) => d.data() as ClanRank));
}

export async function POST(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON payload.", 400);
  }

  const parsed = upsertRankSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Validation failed.", 400);
  }

  const now = new Date().toISOString();
  const rank: ClanRank = {
    ...parsed.data,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.ranks).doc(rank.rankId).set(rank, { merge: true });
  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "RANK_UPSERTED",
    target: rank.rankId,
    newValue: rank as unknown as Record<string, unknown>,
  });

  return ok(rank);
}

export async function DELETE(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const rankId = (req.nextUrl.searchParams.get("rankId") ?? "").trim();
  if (!rankId) return fail("rankId query parameter is required.", 400);

  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  await db.collection(COLLECTIONS.ranks).doc(rankId).delete();
  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "RANK_DELETED",
    target: rankId,
  });

  return ok({ deleted: true, rankId });
}
