import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { ClanRank, MemberRecord } from "@shared/types";
import {
  applySessionCookie,
  createSessionToken,
  OAUTH_STATE_COOKIE_NAME,
} from "@/lib/auth";
import {
  exchangeCodeForToken,
  fetchDiscordGuildMember,
  fetchDiscordUser,
  getDiscordAvatarUrl,
} from "@/lib/discord";
import { getServerEnv } from "@/lib/env";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultRanks } from "@/lib/defaults";
import { isBotOwnerDiscordId } from "@/lib/permissions";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function GET(req: NextRequest) {
  const env = getServerEnv();
  const rl = checkRateLimit(getClientKey(req.headers, "auth_callback"), 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.redirect(new URL("/login?error=rate_limited", env.appBaseUrl));
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const storedState = req.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;

  const clearState = (res: NextResponse) => {
    res.cookies.set(OAUTH_STATE_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: env.isProduction,
      path: "/",
      maxAge: 0,
    });
    return res;
  };

  if (!code || !state || !storedState || !safeCompareStrings(state, storedState)) {
    return clearState(NextResponse.redirect(new URL("/login?error=invalid_state", env.appBaseUrl)));
  }

  try {
    const accessToken = await exchangeCodeForToken(code);
    const discordUser = await fetchDiscordUser(accessToken);
    const guildMember = env.discordGuildId
      ? await fetchDiscordGuildMember(accessToken, env.discordGuildId)
      : null;

    const isOwner = isBotOwnerDiscordId(discordUser.id);
    const isGuildMember = Boolean(guildMember);
    const guildRoleIds = guildMember?.roles ?? [];

    if (env.requireGuildMembership && !isOwner && env.discordGuildId && !isGuildMember) {
      return clearState(NextResponse.redirect(new URL("/login?error=not_guild_member", env.appBaseUrl)));
    }

    const avatarUrl = getDiscordAvatarUrl(discordUser.id, discordUser.avatar);
    const displayName =
      guildMember?.nick || discordUser.global_name || discordUser.username;

    let clanRankName = isGuildMember ? "Member" : "Visitor";
    let clanRankColor = isGuildMember ? "#CBD5E1" : "#71717A";

    const db = getDb();
    if (db) {
      const ranksSnap = await db.collection(COLLECTIONS.ranks).orderBy("position", "asc").get();
      const ranks: ClanRank[] = ranksSnap.empty
        ? getDefaultRanks()
        : ranksSnap.docs.map((d) => d.data() as ClanRank);

      const matchedRank = ranks.find(
        (r) => r.discordRoleId && guildRoleIds.includes(r.discordRoleId),
      );
      if (matchedRank) {
        clanRankName = matchedRank.name;
        clanRankColor = matchedRank.color;
      }

      const memberRef = db.collection(COLLECTIONS.members).doc(discordUser.id);
      const existingSnap = await memberRef.get();
      const now = new Date().toISOString();

      if (existingSnap.exists) {
        const existing = existingSnap.data() as MemberRecord;
        clanRankName = existing.rankName || clanRankName;
        clanRankColor = existing.rankColor || clanRankColor;
        await memberRef.set(
          {
            username: discordUser.username,
            displayName,
            avatarUrl,
            discordRoleIds: guildRoleIds,
            isActive: isGuildMember ? true : existing.isActive,
            lastActiveAt: now,
            updatedAt: now,
          },
          { merge: true },
        );
      } else if (isGuildMember) {
        const defaultRank = matchedRank ?? ranks.find((r) => r.rankId === "wanderer") ?? ranks[ranks.length - 1];
        const newMember: MemberRecord = {
          discordId: discordUser.id,
          username: discordUser.username,
          displayName,
          avatarUrl,
          rankId: defaultRank.rankId,
          rankName: defaultRank.name,
          rankColor: defaultRank.color,
          rankPosition: defaultRank.position,
          discordRoleIds: guildRoleIds,
          joinDate: guildMember?.joined_at ?? now,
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
        await memberRef.set(newMember);
      }
    }

    const token = createSessionToken({
      discordId: discordUser.id,
      username: discordUser.username,
      displayName,
      avatarUrl,
      isGuildMember,
      guildRoleIds,
      clanRankName,
      clanRankColor,
    });

    if (!token) {
      return clearState(NextResponse.redirect(new URL("/login?error=session_secret_missing", env.appBaseUrl)));
    }

    const redirectTarget = isOwner ? "/bot-owner-control" : "/dashboard";
    const res = NextResponse.redirect(new URL(redirectTarget, env.appBaseUrl));
    applySessionCookie(res, token);
    return clearState(res);
  } catch (err) {
    console.error("[auth/callback] Discord OAuth failed:", err instanceof Error ? err.message : "unknown");
    return clearState(NextResponse.redirect(new URL("/login?error=oauth_failed", env.appBaseUrl)));
  }
}
