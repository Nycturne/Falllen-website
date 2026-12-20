import crypto from "crypto";
import type { CommandActionType, SystemCommandRecord } from "@shared/types";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { isBotOwnerDiscordId } from "@/lib/permissions";
import { writeAdminLog } from "@/lib/audit";

export async function enqueueBotCommand(input: {
  requestedBy: string;
  actionType: CommandActionType;
  payload: Record<string, unknown>;
  requestId?: string;
}): Promise<SystemCommandRecord> {
  if (!isBotOwnerDiscordId(input.requestedBy)) {
    throw new Error("Only the verified Bot Owner can enqueue Discord bot commands.");
  }

  const db = getDb();
  if (!db) {
    throw new Error("Firebase database is not configured.");
  }

  const requestId = input.requestId || crypto.randomUUID();
  const ref = db.collection(COLLECTIONS.systemCommands).doc(requestId);
  const now = new Date().toISOString();

  // Duplicate-action protection: return existing record if requestId already queued.
  const result = await db.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) {
      return existing.data() as SystemCommandRecord;
    }

    const command: SystemCommandRecord = {
      requestId,
      actionType: input.actionType,
      payload: input.payload,
      requestedBy: input.requestedBy,
      status: "pending",
      attempts: 0,
      maxAttempts: 3,
      result: null,
      error: null,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    };

    tx.set(ref, command);
    return command;
  });

  await writeAdminLog({
    actorDiscordId: input.requestedBy,
    action: `BOT_COMMAND_QUEUED:${input.actionType}`,
    target: requestId,
    newValue: input.payload,
    source: "website",
  });

  return result;
}
