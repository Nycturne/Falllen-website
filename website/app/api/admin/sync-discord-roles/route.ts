import { type NextRequest } from "next/server";
import type { ClanRank, MemberRecord } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultRanks } from "@/lib/defaults";
import { getDiscordAvatarUrl } from "@/lib/discord";
import { writeAdminLog } from "@/lib/audit";

interface DiscordGuildMemberApi {
  nick?: string | null;
  roles: string[];
  joined_at?: string;
  user?: {
    id: string;
    username: string;
    global_name?: string | null;
    avatar?: string | null;
    bot?: boolean;
  };
}

/**
 * STRICTLY ONE-WAY, READ-ONLY DISCORD -> WEBSITE SYNC.
 * Reads guild members and roles via HTTP GET only — NEVER adds or removes Discord roles.
 * Preserves all existing member wins, losses, draws, points, streaks, and achievements.
 */
export async function POST(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const botToken = process.env.DISCORD_BOT_TOKEN?.trim() ?? "";
  const guildId = process.env.DISCORD_GUILD_ID?.trim() ?? "";
  if (!botToken || !guildId) {
    return fail("DISCORD_BOT_TOKEN or DISCORD_GUILD_ID is missing on the server.", 503);
  }

  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  const allEntries: DiscordGuildMemberApi[] = [];
  let after = "0";
  while (true) {
    const res = await fetch(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members?limit=1000&after=${encodeURIComponent(after)}`,
      {
        headers: {
          Authorization: `Bot ${botToken}`,
          "User-Agent": "Creativethefallen/1.0 (read-only role sync)",
        },
        cache: "no-store",
      },
    );
    if (!res.ok) {
      return fail(`Discord API read failed (${res.status}).`, 502);
    }
    const page = (await res.json()) as DiscordGuildMemberApi[];
    if (!page.length) break;
    allEntries.push(...page);
    if (page.length < 1000) break;
    const lastId = page[page.length - 1]?.user?.id;
    if (!lastId) break;
    after = lastId;
  }

  const [ranksSnap, membersSnap, staffSnap] = await Promise.all([
    db.collection(COLLECTIONS.ranks).orderBy("position", "asc").get(),
    db.collection(COLLECTIONS.members).get(),
    db.collection(COLLECTIONS.staff).get(),
  ]);

  const ranks: ClanRank[] = ranksSnap.empty
    ? getDefaultRanks()
    : ranksSnap.docs.map((d) => d.data() as ClanRank);
  const defaultRank = ranks.find((r) => r.rankId === "wanderer") ?? ranks[ranks.length - 1];
  const existingIds = new Set(membersSnap.docs.map((d) => d.id));
  const existingStaffIds = new Set(staffSnap.docs.map((d) => d.id));

  const now = new Date().toISOString();
  let batch = db.batch();
  let opCount = 0;
  let synced = 0;
  let botsSkipped = 0;
  let staffSynced = 0;
  const roleBreakdown: Record<string, number> = {};

  const flushIfNeeded = async () => {
    if (opCount >= 400) {
      await batch.commit();
      batch = db.batch();
      opCount = 0;
    }
  };

  for (const entry of allEntries) {
    const user = entry.user;
    if (!user || !user.id) continue;
    if (user.bot) {
      botsSkipped++;
      continue;
    }

    const roleIds = (entry.roles ?? []).map(String);
    const chosen =
      ranks.find((r) => r.discordRoleId && roleIds.includes(r.discordRoleId)) ??
      defaultRank;

    const displayName = entry.nick || user.global_name || user.username;
    const avatarUrl = getDiscordAvatarUrl(user.id, user.avatar);
    roleBreakdown[chosen.name] = (roleBreakdown[chosen.name] ?? 0) + 1;

    const memberRef = db.collection(COLLECTIONS.members).doc(user.id);
    if (existingIds.has(user.id)) {
      batch.set(
        memberRef,
        {
          username: user.username,
          displayName,
          avatarUrl,
          discordRoleIds: roleIds,
          rankId: chosen.rankId,
          rankName: chosen.name,
          clan_rank: chosen.name,
          rankColor: chosen.color,
          rankPosition: chosen.position,
          isActive: true,
          updatedAt: now,
        },
        { merge: true },
      );
    } else {
      const fresh: MemberRecord = {
        discordId: user.id,
        username: user.username,
        displayName,
        avatarUrl,
        rankId: chosen.rankId,
        rankName: chosen.name,
        rankColor: chosen.color,
        rankPosition: chosen.position,
        discordRoleIds: roleIds,
        joinDate: entry.joined_at ?? now,
        leftAt: null,
        verified: false,
        isActive: true,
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
      batch.set(memberRef, { ...fresh, clan_rank: chosen.name }, { merge: true });
    }
    opCount++;
    synced++;
    await flushIfNeeded();

    const staffRef = db.collection(COLLECTIONS.staff).doc(user.id);
    if (chosen.isStaffTitle || chosen.position <= 6) {
      batch.set(
        staffRef,
        {
          discordId: user.id,
          username: displayName,
          avatarUrl,
          rankId: chosen.rankId,
          rankName: chosen.name,
          clan_rank: chosen.name,
          rankColor: chosen.color,
          rankPosition: chosen.position,
          roleSummary: "View-Only Website Access",
          lastActiveAt: now,
          updatedAt: now,
        },
        { merge: true },
      );
      staffSynced++;
      opCount++;
      await flushIfNeeded();
    } else if (existingStaffIds.has(user.id)) {
      batch.delete(staffRef);
      opCount++;
      await flushIfNeeded();
    }
  }

  if (opCount > 0) {
    await batch.commit();
  }

  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "DISCORD_ROLES_PULLED_TO_WEBSITE",
    target: guildId,
    newValue: { synced, botsSkipped, staffSynced, roleBreakdown },
  });

  return ok({ synced, botsSkipped, staffSynced, roleBreakdown });
}
