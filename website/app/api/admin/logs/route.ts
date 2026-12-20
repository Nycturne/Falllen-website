import { type NextRequest } from "next/server";
import type { AdminLogRecord, ModerationRecord } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { ok } from "@/lib/api-response";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";

export async function GET(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;

  const db = getDb();
  if (!db) return ok({ adminLogs: [], moderationLogs: [] });

  const [adminSnap, modSnap] = await Promise.all([
    db.collection(COLLECTIONS.adminLogs).orderBy("timestamp", "desc").limit(100).get(),
    db.collection(COLLECTIONS.moderation).orderBy("timestamp", "desc").limit(100).get(),
  ]);

  return ok({
    adminLogs: adminSnap.docs.map((d) => d.data() as AdminLogRecord),
    moderationLogs: modSnap.docs.map((d) => d.data() as ModerationRecord),
  });
}
