import { type NextRequest } from "next/server";
import { requireBotOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultRanks, getDefaultServerConfig } from "@/lib/defaults";
import { enqueueBotCommand } from "@/lib/commands";
import { writeAdminLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  const batch = db.batch();
  const ranks = getDefaultRanks();
  const validRankIds = new Set(ranks.map((r) => r.rankId));
  const existingRanksSnap = await db.collection(COLLECTIONS.ranks).get();
  for (const doc of existingRanksSnap.docs) {
    if (!validRankIds.has(doc.id)) {
      batch.delete(doc.ref);
    }
  }
  for (const rank of ranks) {
    const ref = db.collection(COLLECTIONS.ranks).doc(rank.rankId);
    batch.set(ref, rank, { merge: true });
  }

  const cfgRef = db.collection(COLLECTIONS.serverConfig).doc("default");
  const cfgSnap = await cfgRef.get();
  if (!cfgSnap.exists) {
    batch.set(cfgRef, getDefaultServerConfig());
  }

  await batch.commit();

  const syncCmd = await enqueueBotCommand({
    requestedBy: auth.user.discordId,
    actionType: "SYNC_MEMBERS",
    payload: { reason: "manual_sync_from_control_center" },
  });

  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "FIREBASE_SCHEMA_INITIALIZED_AND_SYNC_QUEUED",
    target: "default",
    newValue: { ranksSeeded: ranks.length, syncCommandId: syncCmd.requestId },
  });

  return ok({
    ranksInitialized: ranks.length,
    syncCommandId: syncCmd.requestId,
  });
}
