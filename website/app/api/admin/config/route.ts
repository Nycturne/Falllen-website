import { type NextRequest } from "next/server";
import type { ServerConfigRecord } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultServerConfig } from "@/lib/defaults";
import { updateServerConfigSchema } from "@/lib/validation";
import { writeAdminLog } from "@/lib/audit";
import { enqueueBotCommand } from "@/lib/commands";

export async function GET(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;

  const db = getDb();
  if (!db) return ok(getDefaultServerConfig());

  const snap = await db.collection(COLLECTIONS.serverConfig).doc("default").get();
  return ok(snap.exists ? (snap.data() as ServerConfigRecord) : getDefaultServerConfig());
}

export async function PATCH(req: NextRequest) {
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

  const parsed = updateServerConfigSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Validation failed.", 400);
  }

  const ref = db.collection(COLLECTIONS.serverConfig).doc("default");
  const snap = await ref.get();
  const base = snap.exists ? (snap.data() as ServerConfigRecord) : getDefaultServerConfig();

  const updated: ServerConfigRecord = {
    ...base,
    ...parsed.data,
    configId: "default",
    autoMod: parsed.data.autoMod ?? base.autoMod,
    modules: parsed.data.modules ?? base.modules,
    updatedBy: auth.user.discordId,
    updatedAt: new Date().toISOString(),
  };

  await ref.set(updated);
  await enqueueBotCommand({
    requestedBy: auth.user.discordId,
    actionType: "UPDATE_CONFIG",
    payload: { updatedAt: updated.updatedAt },
  });
  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "SERVER_CONFIG_UPDATED",
    target: "default",
    newValue: { keys: Object.keys(parsed.data) },
  });

  return ok(updated);
}
