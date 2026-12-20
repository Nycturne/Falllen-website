import { type NextRequest } from "next/server";
import type { ClanRank, MemberRecord } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { discordIdSchema, updateMemberSchema } from "@/lib/validation";
import { computeWinRate } from "@/lib/stats";
import { getDefaultRanks } from "@/lib/defaults";
import { writeActivityEvent, writeAdminLog } from "@/lib/audit";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ discordId: string }> },
) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const { discordId } = await context.params;
  const idParsed = discordIdSchema.safeParse(discordId);
  if (!idParsed.success) return fail("Invalid Discord ID.", 400);

  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON payload.", 400);
  }

  const parsed = updateMemberSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Validation failed.", 400);
  }

  const ref = db.collection(COLLECTIONS.members).doc(idParsed.data);
  const snap = await ref.get();
  if (!snap.exists) return fail("Member not found.", 404);

  const prev = snap.data() as MemberRecord;
  const input = parsed.data;
  const now = new Date().toISOString();

  let rankPatch: Partial<MemberRecord> = {};
  let newRankIsStaff = false;
  if (input.rankId && input.rankId !== prev.rankId) {
    const rankSnap = await db.collection(COLLECTIONS.ranks).doc(input.rankId).get();
    const rank: ClanRank | undefined = rankSnap.exists
      ? (rankSnap.data() as ClanRank)
      : getDefaultRanks().find((r) => r.rankId === input.rankId);
    if (!rank) return fail("Selected rank does not exist.", 400);

    rankPatch = {
      rankId: rank.rankId,
      rankName: rank.name,
      rankColor: rank.color,
      rankPosition: rank.position,
    };
    newRankIsStaff = Boolean(rank.isStaffTitle) || rank.position <= 6;
  }

  const wins = input.wins ?? prev.wins;
  const losses = input.losses ?? prev.losses;
  const draws = input.draws ?? prev.draws;
  const totalMatches = wins + losses + draws;
  const joinDate =
    input.joinDate && !Number.isNaN(Date.parse(input.joinDate))
      ? new Date(input.joinDate).toISOString()
      : prev.joinDate;

  const updated: MemberRecord = {
    ...prev,
    ...(input.username !== undefined ? { username: input.username } : {}),
    ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
    ...(input.verified !== undefined ? { verified: input.verified } : {}),
    ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    ...(input.points !== undefined ? { points: input.points } : {}),
    ...(input.currentStreak !== undefined ? { currentStreak: input.currentStreak } : {}),
    ...(input.bestStreak !== undefined ? { bestStreak: input.bestStreak } : {}),
    ...(input.weeklyWins !== undefined ? { weeklyWins: input.weeklyWins } : {}),
    ...(input.weeklyLosses !== undefined ? { weeklyLosses: input.weeklyLosses } : {}),
    ...(input.weeklyPoints !== undefined ? { weeklyPoints: input.weeklyPoints } : {}),
    ...(input.monthlyWins !== undefined ? { monthlyWins: input.monthlyWins } : {}),
    ...(input.monthlyLosses !== undefined ? { monthlyLosses: input.monthlyLosses } : {}),
    ...(input.monthlyPoints !== undefined ? { monthlyPoints: input.monthlyPoints } : {}),
    ...(input.warningCount !== undefined ? { warningCount: input.warningCount } : {}),
    ...(input.messageCount !== undefined ? { messageCount: input.messageCount } : {}),
    ...(input.voiceMinutes !== undefined ? { voiceMinutes: input.voiceMinutes } : {}),
    ...(input.achievements !== undefined ? { achievements: input.achievements } : {}),
    ...rankPatch,
    joinDate,
    wins,
    losses,
    draws,
    totalMatches,
    winRate: computeWinRate(wins, totalMatches),
    updatedAt: now,
  };

  await ref.set(
    {
      ...updated,
      clan_rank: updated.rankName,
    },
    { merge: true },
  );

  // Keep `staff` collection synchronized when rank enters or leaves staff tier
  if (rankPatch.rankId) {
    const staffRef = db.collection(COLLECTIONS.staff).doc(updated.discordId);
    if (newRankIsStaff) {
      await staffRef.set(
        {
          discordId: updated.discordId,
          username: updated.displayName || updated.username,
          avatarUrl: updated.avatarUrl,
          rankId: updated.rankId,
          rankName: updated.rankName,
          rankColor: updated.rankColor,
          rankPosition: updated.rankPosition,
          roleSummary: "View-Only Website Access",
          lastActiveAt: updated.lastActiveAt,
          updatedAt: now,
        },
        { merge: true },
      );
    } else {
      await staffRef.delete().catch(() => undefined);
    }

    // MANUAL-ONLY ROLE POLICY: Role changes on the website update Firebase directly.
    // The Discord bot is NEVER instructed to automatically add or remove Discord roles.
    await writeActivityEvent({
      type: "rank_change",
      actorDiscordId: auth.user.discordId,
      actorName: auth.user.displayName,
      targetDiscordId: updated.discordId,
      summary: `${updated.displayName} role manually changed from ${prev.rankName} to ${updated.rankName}.`,
    });
  }

  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "MEMBER_UPDATED",
    target: updated.discordId,
    previousValue: {
      rankName: prev.rankName,
      wins: prev.wins,
      losses: prev.losses,
      points: prev.points,
      verified: prev.verified,
      isActive: prev.isActive,
    },
    newValue: {
      rankName: updated.rankName,
      wins: updated.wins,
      losses: updated.losses,
      points: updated.points,
      verified: updated.verified,
      isActive: updated.isActive,
    },
  });

  return ok(updated);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ discordId: string }> },
) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const { discordId } = await context.params;
  const idParsed = discordIdSchema.safeParse(discordId);
  if (!idParsed.success) return fail("Invalid Discord ID.", 400);

  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  const ref = db.collection(COLLECTIONS.members).doc(idParsed.data);
  const snap = await ref.get();
  if (!snap.exists) return fail("Member not found.", 404);

  const prev = snap.data() as MemberRecord;
  await ref.delete();
  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "MEMBER_DELETED",
    target: idParsed.data,
    previousValue: { username: prev.username, rankName: prev.rankName },
  });

  return ok({ deleted: true, discordId: idParsed.data });
}
