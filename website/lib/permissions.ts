import crypto from "crypto";
import type { PermissionTier, SessionUser } from "@shared/types";
import { getServerEnv, isValidDiscordId } from "@/lib/env";
import { hasLeadershipRole, LEADERSHIP_ROLE_IDS } from "@/lib/leadership";

export { LEADERSHIP_ROLE_IDS };

const STAFF_RANK_NAMES = new Set([
  "founder",
  "co-founder",
  "leader",
  "co-leader",
  "co leader",
  "head admin",
  "head moderator",
  "admin",
  "moderator",
  "trial mod",
  "trial moderator",
]);

/**
 * Constant-time check comparing a candidate Discord User ID strictly against
 * the server-side BOT_OWNER_DISCORD_ID environment variable.
 *
 * CRITICAL SECURITY INVARIANT:
 * - Never grants access based on clan rank (Founder, Leader, Admin, Moderator).
 * - Never grants access based on Discord server ownership or roles.
 * - Fails closed when BOT_OWNER_DISCORD_ID is missing, placeholder, or invalid.
 */
export function isBotOwnerDiscordId(discordId: string | undefined | null): boolean {
  const configured = getServerEnv().botOwnerDiscordId;
  if (
    !isValidDiscordId(configured) ||
    !isValidDiscordId(discordId) ||
    configured.trim() === "123456789012345678"
  ) {
    return false;
  }

  const a = Buffer.from(discordId.trim(), "utf8");
  const b = Buffer.from(configured.trim(), "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Resolves the website permission tier for an authenticated Discord user.
 * Clan titles grant ONLY view-only visibility — never administrative mutation rights.
 */
export function resolvePermissionTier(
  discordId: string,
  clanRankName: string | null | undefined,
  isGuildMember: boolean,
): PermissionTier {
  if (isBotOwnerDiscordId(discordId)) {
    return "bot_owner";
  }

  const normalizedRank = (clanRankName ?? "").trim().toLowerCase();
  if (isGuildMember && STAFF_RANK_NAMES.has(normalizedRank)) {
    return "staff_view_only";
  }

  if (isGuildMember) {
    return "member_view_only";
  }

  return "guest";
}

export function canAccessAdmin(user: SessionUser | null | undefined): user is SessionUser {
  if (!user) return false;
  return user.isBotOwner === true && isBotOwnerDiscordId(user.discordId);
}

/**
 * Grants scoped access to ANNOUNCEMENTS and RECRUITMENT ONLY for:
 * - Verified Bot Owner (`BOT_OWNER_DISCORD_ID`)
 * - Verified FALLEN guild members holding Founder, Leader, or Co Leader role/rank
 *
 * Head Moderator, Moderator, Trial Mod, and regular members return false.
 */
export function canManageAnnouncementsAndRecruitment(
  user: SessionUser | null | undefined,
): user is SessionUser {
  if (!user) return false;
  if (user.isBotOwner === true && isBotOwnerDiscordId(user.discordId)) {
    return true;
  }
  if (!user.isGuildMember) {
    return false;
  }
  return hasLeadershipRole(user.guildRoleIds, user.clanRankName);
}

export function canViewModerationHistory(user: SessionUser | null | undefined): boolean {
  if (!user) return false;
  return (
    (user.isBotOwner === true && isBotOwnerDiscordId(user.discordId)) ||
    user.permissionTier === "staff_view_only"
  );
}

export function isStaffRankName(rankName: string | null | undefined): boolean {
  return STAFF_RANK_NAMES.has((rankName ?? "").trim().toLowerCase());
}
