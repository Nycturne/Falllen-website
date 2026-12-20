import crypto from "crypto";
import type { ActivityRecord, AdminLogRecord } from "@shared/types";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";

export async function writeAdminLog(input: {
  actorDiscordId: string;
  action: string;
  target: string;
  previousValue?: Record<string, unknown> | string | null;
  newValue?: Record<string, unknown> | string | null;
  source?: "website" | "discord_bot";
}): Promise<void> {
  const db = getDb();
  if (!db) return;

  const logId = `log_${crypto.randomUUID()}`;
  const doc: AdminLogRecord = {
    logId,
    actorDiscordId: input.actorDiscordId,
    action: input.action,
    target: input.target,
    previousValue: input.previousValue ?? null,
    newValue: input.newValue ?? null,
    source: input.source ?? "website",
    timestamp: new Date().toISOString(),
  };

  await db.collection(COLLECTIONS.adminLogs).doc(logId).set(doc);
}

export async function writeActivityEvent(input: {
  type: ActivityRecord["type"];
  actorDiscordId?: string | null;
  actorName?: string | null;
  summary: string;
  targetDiscordId?: string | null;
  metadata?: ActivityRecord["metadata"];
}): Promise<void> {
  const db = getDb();
  if (!db) return;

  const activityId = `act_${crypto.randomUUID()}`;
  const doc: ActivityRecord = {
    activityId,
    type: input.type,
    actorDiscordId: input.actorDiscordId ?? null,
    actorName: input.actorName ?? null,
    summary: input.summary,
    targetDiscordId: input.targetDiscordId ?? null,
    metadata: input.metadata,
    timestamp: new Date().toISOString(),
  };

  await db.collection(COLLECTIONS.activity).doc(activityId).set(doc);
}
