import crypto from "crypto";
import { type NextRequest } from "next/server";
import type { MatchRecord, MemberRecord } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { createMatchSchema } from "@/lib/validation";
import { applyMatchResultToMember } from "@/lib/stats";
import { writeActivityEvent, writeAdminLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;

  const db = getDb();
  if (!db) return ok([]);

  const snap = await db.collection(COLLECTIONS.matches).orderBy("matchDate", "desc").limit(200).get();
  return ok(snap.docs.map((d) => d.data() as MatchRecord));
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

  const parsed = createMatchSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Validation failed.", 400);
  }

  const input = parsed.data;
  if (input.idempotencyKey) {
    const dupSnap = await db
      .collection(COLLECTIONS.matches)
      .where("idempotencyKey", "==", input.idempotencyKey)
      .limit(1)
      .get();
    if (!dupSnap.empty) {
      return fail("Duplicate match submission detected.", 409);
    }
  }

  const matchId = `match_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  const normalizedDate = Number.isNaN(Date.parse(input.matchDate))
    ? now
    : new Date(input.matchDate).toISOString();

  const matchRef = db.collection(COLLECTIONS.matches).doc(matchId);

  const match = await db.runTransaction(async (tx) => {
    const uniquePlayers = Array.from(new Set(input.playerIds));
    const playerSnapshots: Array<{ discordId: string; username: string; avatarUrl: string | null }> = [];
    const memberRefs = uniquePlayers.map((id) => db.collection(COLLECTIONS.members).doc(id));
    const memberDocs = memberRefs.length > 0 ? await tx.getAll(...memberRefs) : [];

    for (let i = 0; i < memberDocs.length; i++) {
      const mDoc = memberDocs[i];
      if (!mDoc.exists) continue;
      const member = mDoc.data() as MemberRecord;
      playerSnapshots.push({
        discordId: member.discordId,
        username: member.displayName || member.username,
        avatarUrl: member.avatarUrl,
      });

      if (input.verificationStatus === "verified") {
        const patch = applyMatchResultToMember(member, {
          result: input.result,
          pointsAwarded: input.pointsAwarded,
          matchDateIso: normalizedDate,
        });
        tx.set(memberRefs[i], { ...patch, updatedAt: now }, { merge: true });
      }
    }

    const doc: MatchRecord = {
      matchId,
      matchDate: normalizedDate,
      opponent: input.opponent,
      playerIds: uniquePlayers,
      playerSnapshots,
      matchType: input.matchType,
      finalScore: input.finalScore,
      result: input.result,
      pointsAwarded: input.pointsAwarded,
      notes: input.notes,
      recordedBy: auth.user.discordId,
      verificationStatus: input.verificationStatus,
      ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
      createdAt: now,
      updatedAt: now,
    };

    tx.set(matchRef, doc);
    return doc;
  });

  await Promise.all([
    writeAdminLog({
      actorDiscordId: auth.user.discordId,
      action: "MATCH_CREATED",
      target: match.matchId,
      newValue: {
        opponent: match.opponent,
        result: match.result,
        finalScore: match.finalScore,
        verificationStatus: match.verificationStatus,
      },
    }),
    writeActivityEvent({
      type: "match_result",
      actorDiscordId: auth.user.discordId,
      actorName: auth.user.displayName,
      summary: `${match.matchType} vs ${match.opponent}: ${match.result.toUpperCase()} (${match.finalScore})`,
      metadata: { matchId: match.matchId, result: match.result },
    }),
  ]);

  return ok(match, undefined, 201);
}
