import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  canAccessAdmin,
  canManageAnnouncementsAndRecruitment,
  canViewModerationHistory,
  isBotOwnerDiscordId,
  resolvePermissionTier,
} from "@/lib/permissions";
import { createSessionToken, verifySessionToken } from "@/lib/auth";
import { applyMatchResultToMember, buildLeaderboard, computeWinRate } from "@/lib/stats";
import { createMatchSchema, upsertRankSchema } from "@/lib/validation";
import type { MemberRecord } from "@shared/types";

const OWNER_ID = "998877665544332211";
const FOUNDER_ID = "112233445566778899";
const LEADER_ID = "223344556677889900";
const MOD_ID = "334455667788990011";
const MEMBER_ID = "445566778899001122";
const TEST_SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("Bot Owner Permission Separation", () => {
  const originalOwner = process.env.BOT_OWNER_DISCORD_ID;
  const originalSecret = process.env.SESSION_SECRET;

  beforeEach(() => {
    process.env.BOT_OWNER_DISCORD_ID = OWNER_ID;
    process.env.SESSION_SECRET = TEST_SECRET;
  });

  afterEach(() => {
    process.env.BOT_OWNER_DISCORD_ID = originalOwner;
    process.env.SESSION_SECRET = originalSecret;
  });

  it("grants full access exclusively to BOT_OWNER_DISCORD_ID", () => {
    expect(isBotOwnerDiscordId(OWNER_ID)).toBe(true);
    expect(resolvePermissionTier(OWNER_ID, "Member", true)).toBe("bot_owner");
    expect(resolvePermissionTier(OWNER_ID, "Recruit", false)).toBe("bot_owner");
  });

  it("denies admin access to Clan Founder, Leader, Co-Leader, Head Admin, Admin, and Moderator", () => {
    const titles = [
      "Founder",
      "Co-Founder",
      "Leader",
      "Co-Leader",
      "Head Admin",
      "Admin",
      "Moderator",
      "Trial Moderator",
    ];
    for (const title of titles) {
      expect(isBotOwnerDiscordId(FOUNDER_ID)).toBe(false);
      expect(resolvePermissionTier(FOUNDER_ID, title, true)).toBe("staff_view_only");
      const token = createSessionToken({
        discordId: LEADER_ID,
        username: "clan_leader",
        displayName: title,
        avatarUrl: null,
        isGuildMember: true,
        guildRoleIds: ["999"],
        clanRankName: title,
        clanRankColor: "#DC2626",
      });
      const verified = verifySessionToken(token);
      expect(verified).not.toBeNull();
      expect(verified?.isBotOwner).toBe(false);
      expect(canAccessAdmin(verified)).toBe(false);
      expect(canViewModerationHistory(verified)).toBe(true);
    }
  });

  it("gives regular members member_view_only tier without admin or mod history access", () => {
    const token = createSessionToken({
      discordId: MEMBER_ID,
      username: "player",
      displayName: "Player",
      avatarUrl: null,
      isGuildMember: true,
      guildRoleIds: [],
      clanRankName: "Member",
      clanRankColor: "#CBD5E1",
    });
    const session = verifySessionToken(token);
    expect(session?.permissionTier).toBe("member_view_only");
    expect(canAccessAdmin(session)).toBe(false);
    expect(canViewModerationHistory(session)).toBe(false);
  });

  it("fails closed when BOT_OWNER_DISCORD_ID is missing or placeholder", () => {
    process.env.BOT_OWNER_DISCORD_ID = "";
    expect(isBotOwnerDiscordId(OWNER_ID)).toBe(false);
    process.env.BOT_OWNER_DISCORD_ID = "123456789012345678";
    expect(isBotOwnerDiscordId("123456789012345678")).toBe(false);
  });

  it("rejects tampered HMAC session tokens", () => {
    const token = createSessionToken({
      discordId: MOD_ID,
      username: "mod",
      displayName: "Mod",
      avatarUrl: null,
      isGuildMember: true,
      guildRoleIds: [],
      clanRankName: "Moderator",
      clanRankColor: "#A855F7",
    })!;
    const [payload, sig] = token.split(".");
    const tampered = `${payload}.${sig.slice(0, -1)}${sig.endsWith("A") ? "B" : "A"}`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it("grants scoped announcements & recruitment access ONLY to Bot Owner, Founder, Leader, and Co Leader", () => {
    const allowedTitles = [
      { title: "Founder", roleId: "1583876876030451843" },
      { title: "Leader", roleId: "1573830013374046299" },
      { title: "Co Leader", roleId: "1573833692114321459" },
    ];
    for (const { title, roleId } of allowedTitles) {
      const token = createSessionToken({
        discordId: LEADER_ID,
        username: "leader",
        displayName: title,
        avatarUrl: null,
        isGuildMember: true,
        guildRoleIds: [roleId],
        clanRankName: title,
        clanRankColor: "#DC2626",
      });
      const user = verifySessionToken(token);
      expect(canManageAnnouncementsAndRecruitment(user)).toBe(true);
      expect(canAccessAdmin(user)).toBe(false); // Still NO Control Center access!
    }

    const deniedTitles = ["Head Moderator", "Moderator", "Trial Mod", "Seraph", "Ascendant", "Wanderer"];
    for (const title of deniedTitles) {
      const token = createSessionToken({
        discordId: MOD_ID,
        username: "staff_or_member",
        displayName: title,
        avatarUrl: null,
        isGuildMember: true,
        guildRoleIds: [],
        clanRankName: title,
        clanRankColor: "#A855F7",
      });
      const user = verifySessionToken(token);
      expect(canManageAnnouncementsAndRecruitment(user)).toBe(false);
      expect(canAccessAdmin(user)).toBe(false);
    }
  });

  it("re-derives isBotOwner from env even if cookie is valid after owner ID changes", () => {
    const token = createSessionToken({
      discordId: OWNER_ID,
      username: "owner",
      displayName: "Owner",
      avatarUrl: null,
      isGuildMember: true,
      guildRoleIds: [],
      clanRankName: "Member",
      clanRankColor: "#CBD5E1",
    });
    process.env.BOT_OWNER_DISCORD_ID = "555555555555555555";
    const verified = verifySessionToken(token);
    expect(verified?.isBotOwner).toBe(false);
    expect(canAccessAdmin(verified)).toBe(false);
  });
});

describe("Win Rate & Competitive Stats", () => {
  it("handles zero-match players without NaN or Infinity", () => {
    expect(computeWinRate(0, 0)).toBe(0);
    expect(computeWinRate(3, 0)).toBe(0);
  });

  it("calculates (Wins / Total Matches) * 100 accurately", () => {
    expect(computeWinRate(3, 4)).toBe(75);
    expect(computeWinRate(2, 3)).toBe(66.67);
    expect(computeWinRate(5, 5)).toBe(100);
  });

  it("updates member stats immutably on match win and loss", () => {
    const base = {
      totalMatches: 2,
      wins: 1,
      losses: 1,
      draws: 0,
      points: 50,
      currentStreak: 1,
      bestStreak: 1,
      weeklyWins: 1,
      weeklyLosses: 1,
      weeklyPoints: 50,
      monthlyWins: 1,
      monthlyLosses: 1,
      monthlyPoints: 50,
    };
    const nowIso = new Date().toISOString();
    const afterWin = applyMatchResultToMember(base, {
      result: "win",
      pointsAwarded: 25,
      matchDateIso: nowIso,
    });
    expect(base.wins).toBe(1);
    expect(afterWin.wins).toBe(2);
    expect(afterWin.totalMatches).toBe(3);
    expect(afterWin.winRate).toBe(66.67);
    expect(afterWin.currentStreak).toBe(2);
    expect(afterWin.bestStreak).toBe(2);
    expect(afterWin.points).toBe(75);
  });

  it("sorts leaderboard by points, then wins, then win rate", () => {
    const mk = (id: string, name: string, pts: number, wins: number, losses: number): MemberRecord => ({
      discordId: id,
      username: name,
      displayName: name,
      avatarUrl: null,
      rankId: "member",
      rankName: "Member",
      rankColor: "#CBD5E1",
      rankPosition: 10,
      discordRoleIds: [],
      joinDate: "2026-01-01T00:00:00.000Z",
      leftAt: null,
      verified: true,
      isActive: true,
      totalMatches: wins + losses,
      wins,
      losses,
      draws: 0,
      winRate: computeWinRate(wins, wins + losses),
      points: pts,
      currentStreak: 0,
      bestStreak: 0,
      weeklyWins: wins,
      weeklyLosses: losses,
      weeklyPoints: pts,
      monthlyWins: wins,
      monthlyLosses: losses,
      monthlyPoints: pts,
      warningCount: 0,
      achievements: [],
      messageCount: 0,
      voiceMinutes: 0,
      lastActiveAt: null,
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const board = buildLeaderboard(
      [mk("1", "b", 100, 4, 1), mk("2", "a", 150, 6, 0), mk("3", "c", 100, 5, 2)],
      "all_time",
    );
    expect(board.map((e) => e.discordId)).toEqual(["2", "3", "1"]);
    expect(board[0].position).toBe(1);
  });
});

describe("Input Validation Schemas", () => {
  it("accepts valid match payloads and rejects bad Discord IDs", () => {
    expect(
      createMatchSchema.safeParse({
        matchDate: new Date().toISOString(),
        opponent: "TestOpponent",
        playerIds: [OWNER_ID],
        matchType: "Clan War",
        finalScore: "13-7",
        result: "win",
        pointsAwarded: 25,
      }).success,
    ).toBe(true);

    expect(
      createMatchSchema.safeParse({
        matchDate: new Date().toISOString(),
        opponent: "TestOpponent",
        playerIds: ["not-a-snowflake"],
        matchType: "Clan War",
        finalScore: "13-7",
        result: "win",
      }).success,
    ).toBe(false);
  });

  it("validates rank hex color format", () => {
    expect(
      upsertRankSchema.safeParse({
        rankId: "elite",
        name: "Elite",
        color: "#DC2626",
        position: 8,
        discordRoleId: null,
      }).success,
    ).toBe(true);
    expect(
      upsertRankSchema.safeParse({
        rankId: "elite",
        name: "Elite",
        color: "red",
        position: 8,
      }).success,
    ).toBe(false);
  });
});
