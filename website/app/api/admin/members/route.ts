import { type NextRequest } from "next/server";
import type { ClanRank, MemberRecord } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { createMemberSchema } from "@/lib/validation";
import { getDefaultRanks } from "@/lib/defaults";
import { writeActivityEvent, writeAdminLog } from "@/lib/audit";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;

  const db = getDb();
  if (!db) return ok([]);

  const snap = await db.collection(COLLECTIONS.members).orderBy("points", "desc").limit(500).get();
  return ok(snap.docs.map((d) => d.data() as MemberRecord));
}

export async function POST(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const rl = checkRateLimit(getClientKey(req.headers, "admin_members_create", auth.user.discordId), 30, 60_000);
  if (!rl.allowed) return fail("Rate limit exceeded.", 429);

  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON payload.", 400);
  }

  const parsed = createMemberSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Validation failed.", 400);
  }

  const existing = await db.collection(COLLECTIONS.members).doc(parsed.data.discordId).get();
  if (existing.exists) {
    return fail("Member with this Discord ID already exists.", 409);
  }

  const rankSnap = await db.collection(COLLECTIONS.ranks).doc(parsed.data.rankId).get();
  const rank = rankSnap.exists
    ? (rankSnap.data() as ClanRank)
    : getDefaultRanks().find((r) => r.rankId === parsed.data.rankId) ??
      getDefaultRanks()[getDefaultRanks().length - 1];

  const now = new Date().toISOString();
  const member: MemberRecord = {
    discordId: parsed.data.discordId,
    username: parsed.data.username,
    displayName: parsed.data.displayName || parsed.data.username,
    avatarUrl: null,
    rankId: rank.rankId,
    rankName: rank.name,
    rankColor: rank.color,
    rankPosition: rank.position,
    discordRoleIds: [],
    joinDate: now,
    leftAt: null,
    verified: parsed.data.verified,
    isActive: parsed.data.isActive,
    totalMatches: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winRate: 0,
    points: 0,
    currentStreak: 0,
    bestStreak: 0,
    weeklyWins: 0,
    weeklyLosses: 0,
    weeklyPoints: 0,
    monthlyWins: 0,
    monthlyLosses: 0,
    monthlyPoints: 0,
    warningCount: 0,
    achievements: [],
    messageCount: 0,
    voiceMinutes: 0,
    lastActiveAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.members).doc(member.discordId).set(member);
  await Promise.all([
    writeAdminLog({
      actorDiscordId: auth.user.discordId,
      action: "MEMBER_CREATED",
      target: member.discordId,
      newValue: { username: member.username, rankName: member.rankName },
    }),
    writeActivityEvent({
      type: "member_join",
      actorDiscordId: auth.user.discordId,
      actorName: auth.user.displayName,
      targetDiscordId: member.discordId,
      summary: `${member.displayName} was added to The Fallens as ${member.rankName}.`,
    }),
  ]);

  return ok(member, undefined, 201);
}
