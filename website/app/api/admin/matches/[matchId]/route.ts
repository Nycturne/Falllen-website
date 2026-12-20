import { type NextRequest } from "next/server";
import type { MatchRecord } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { updateMatchSchema } from "@/lib/validation";
import { writeAdminLog } from "@/lib/audit";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ matchId: string }> },
) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const { matchId } = await context.params;
  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON payload.", 400);
  }

  const parsed = updateMatchSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Validation failed.", 400);
  }

  const ref = db.collection(COLLECTIONS.matches).doc(matchId);
  const snap = await ref.get();
  if (!snap.exists) return fail("Match not found.", 404);

  const prev = snap.data() as MatchRecord;
  const updated: MatchRecord = {
    ...prev,
    ...parsed.data,
    matchId: prev.matchId,
    updatedAt: new Date().toISOString(),
  };

  await ref.set(updated);
  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "MATCH_UPDATED",
    target: matchId,
    previousValue: { result: prev.result, finalScore: prev.finalScore, status: prev.verificationStatus },
    newValue: { result: updated.result, finalScore: updated.finalScore, status: updated.verificationStatus },
  });

  return ok(updated);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ matchId: string }> },
) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const { matchId } = await context.params;
  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  const ref = db.collection(COLLECTIONS.matches).doc(matchId);
  const snap = await ref.get();
  if (!snap.exists) return fail("Match not found.", 404);

  const prev = snap.data() as MatchRecord;
  await ref.delete();
  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "MATCH_DELETED",
    target: matchId,
    previousValue: { opponent: prev.opponent, finalScore: prev.finalScore, result: prev.result },
  });

  return ok({ deleted: true, matchId });
}
