import type { SessionUser } from "@shared/types";

/**
 * Client-safe constants for FALLEN Leadership roles authorized (alongside the Bot Owner)
 * for ANNOUNCEMENTS and RECRUITMENT management ONLY.
 *
 * Never grants access to Bot Owner Control Center or member/stat/config editing.
 */
export const LEADERSHIP_ROLE_IDS = new Set([
  "1583876876030451843", // Founder
  "1573830013374046299", // Leader
  "1573833692114321459", // Co Leader
]);

export const LEADERSHIP_RANK_NAMES = new Set([
  "founder",
  "leader",
  "co leader",
  "co-leader",
]);

export function hasLeadershipRole(
  guildRoleIds: string[] | undefined | null,
  rankName: string | undefined | null,
): boolean {
  const hasRoleId = (guildRoleIds ?? []).some((id) => LEADERSHIP_ROLE_IDS.has(String(id)));
  const hasRank = LEADERSHIP_RANK_NAMES.has((rankName ?? "").trim().toLowerCase());
  return hasRoleId || hasRank;
}

/**
 * UI-only helper (server endpoints always re-verify via `requireLeadershipOrOwner`).
 */
export function isLeadershipOrOwnerUser(user: SessionUser | null | undefined): boolean {
  if (!user) return false;
  if (user.isBotOwner === true) return true;
  if (!user.isGuildMember) return false;
  return hasLeadershipRole(user.guildRoleIds, user.clanRankName);
}
