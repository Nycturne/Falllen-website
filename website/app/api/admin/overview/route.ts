import { type NextRequest } from "next/server";
import type { BotStatusRecord, SystemCommandRecord } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { ok } from "@/lib/api-response";
import { getEnvStatus } from "@/lib/env";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";

export async function GET(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;

  const db = getDb();
  const envStatus = getEnvStatus();
  if (!db) {
    return ok({
      envStatus,
      counts: {
        members: 0,
        matches: 0,
        announcements: 0,
        moderation: 0,
        pendingRecruitment: 0,
        pendingCommands: 0,
      },
      botStatus: null,
      recentCommands: [],
    });
  }

  const [
    membersCount,
    matchesCount,
    annCount,
    modCount,
    recCount,
    cmdPendingCount,
    botSnap,
    recentCmdSnap,
  ] = await Promise.all([
    db.collection(COLLECTIONS.members).count().get(),
    db.collection(COLLECTIONS.matches).count().get(),
    db.collection(COLLECTIONS.announcements).count().get(),
    db.collection(COLLECTIONS.moderation).count().get(),
    db.collection(COLLECTIONS.recruitment).where("status", "==", "pending").count().get(),
    db.collection(COLLECTIONS.systemCommands).where("status", "==", "pending").count().get(),
    db.collection(COLLECTIONS.botStatus).doc("runtime").get(),
    db.collection(COLLECTIONS.systemCommands).orderBy("createdAt", "desc").limit(10).get(),
  ]);

  return ok({
    envStatus,
    counts: {
      members: membersCount.data().count,
      matches: matchesCount.data().count,
      announcements: annCount.data().count,
      moderation: modCount.data().count,
      pendingRecruitment: recCount.data().count,
      pendingCommands: cmdPendingCount.data().count,
    },
    botStatus: botSnap.exists ? (botSnap.data() as BotStatusRecord) : null,
    recentCommands: recentCmdSnap.docs.map((d) => d.data() as SystemCommandRecord),
  });
}
