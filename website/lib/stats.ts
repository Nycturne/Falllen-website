import type { MatchRecord, MatchResult, MemberRecord } from "@shared/types";

/**
 * Win Rate = (Wins / Total Matches) * 100
 * Correctly returns 0 when totalMatches === 0 (avoids NaN/Infinity).
 */
export function computeWinRate(wins: number, totalMatches: number): number {
  if (!Number.isFinite(wins) || !Number.isFinite(totalMatches) || totalMatches <= 0) {
    return 0;
  }
  const safeWins = Math.max(0, Math.min(wins, totalMatches));
  return Math.round((safeWins / totalMatches) * 10000) / 100;
}

export interface MatchStatDelta {
  result: MatchResult;
  pointsAwarded: number;
  matchDateIso: string;
}

function isWithinDays(iso: string, days: number, now = Date.now()): boolean {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return false;
  return now - ts <= days * 24 * 60 * 60 * 1000;
}

/**
 * Immutable helper that returns a new member stat patch after applying a match result.
 */
export function applyMatchResultToMember(
  member: Pick<
    MemberRecord,
    | "totalMatches"
    | "wins"
    | "losses"
    | "draws"
    | "points"
    | "currentStreak"
    | "bestStreak"
    | "weeklyWins"
    | "weeklyLosses"
    | "weeklyPoints"
    | "monthlyWins"
    | "monthlyLosses"
    | "monthlyPoints"
  >,
  delta: MatchStatDelta,
  now = Date.now(),
) {
  const totalMatches = member.totalMatches + 1;
  const wins = member.wins + (delta.result === "win" ? 1 : 0);
  const losses = member.losses + (delta.result === "loss" ? 1 : 0);
  const draws = member.draws + (delta.result === "draw" ? 1 : 0);
  const points = Math.max(0, member.points + delta.pointsAwarded);
  const currentStreak = delta.result === "win" ? member.currentStreak + 1 : 0;
  const bestStreak = Math.max(member.bestStreak, currentStreak);
  const inWeek = isWithinDays(delta.matchDateIso, 7, now);
  const inMonth = isWithinDays(delta.matchDateIso, 30, now);

  return {
    totalMatches,
    wins,
    losses,
    draws,
    winRate: computeWinRate(wins, totalMatches),
    points,
    currentStreak,
    bestStreak,
    weeklyWins: member.weeklyWins + (inWeek && delta.result === "win" ? 1 : 0),
    weeklyLosses: member.weeklyLosses + (inWeek && delta.result === "loss" ? 1 : 0),
    weeklyPoints: Math.max(0, member.weeklyPoints + (inWeek ? delta.pointsAwarded : 0)),
    monthlyWins: member.monthlyWins + (inMonth && delta.result === "win" ? 1 : 0),
    monthlyLosses: member.monthlyLosses + (inMonth && delta.result === "loss" ? 1 : 0),
    monthlyPoints: Math.max(0, member.monthlyPoints + (inMonth ? delta.pointsAwarded : 0)),
  };
}

/**
 * Recomputes clan-wide totals strictly from verified Firebase records.
 */
export function computeClanAggregates(
  members: MemberRecord[],
  matches: MatchRecord[],
) {
  const verifiedMatches = matches.filter((m) => m.verificationStatus === "verified");
  const totalWins = verifiedMatches.filter((m) => m.result === "win").length;
  const totalLosses = verifiedMatches.filter((m) => m.result === "loss").length;
  const totalDraws = verifiedMatches.filter((m) => m.result === "draw").length;
  const totalMatches = totalWins + totalLosses + totalDraws;
  const activeMembers = members.filter((m) => m.isActive).length;

  return {
    totalMembers: members.length,
    activeMembers,
    totalMatches,
    totalWins,
    totalLosses,
    totalDraws,
    overallWinRate: computeWinRate(totalWins, totalMatches),
  };
}

export type LeaderboardPeriod = "all_time" | "monthly" | "weekly";

export interface LeaderboardEntry {
  position: number;
  discordId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  rankName: string;
  rankColor: string;
  wins: number;
  losses: number;
  totalMatches: number;
  winRate: number;
  points: number;
  isActive: boolean;
}

export function buildLeaderboard(
  members: MemberRecord[],
  period: LeaderboardPeriod,
): LeaderboardEntry[] {
  const projected = members.map((m) => {
    const wins =
      period === "weekly" ? m.weeklyWins : period === "monthly" ? m.monthlyWins : m.wins;
    const losses =
      period === "weekly" ? m.weeklyLosses : period === "monthly" ? m.monthlyLosses : m.losses;
    const points =
      period === "weekly" ? m.weeklyPoints : period === "monthly" ? m.monthlyPoints : m.points;
    const totalMatches = wins + losses + (period === "all_time" ? m.draws : 0);

    return {
      discordId: m.discordId,
      username: m.username,
      displayName: m.displayName || m.username,
      avatarUrl: m.avatarUrl,
      rankName: m.rankName,
      rankColor: m.rankColor,
      wins,
      losses,
      totalMatches,
      winRate: computeWinRate(wins, totalMatches),
      points,
      isActive: m.isActive,
    };
  });

  projected.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.winRate !== a.winRate) return b.winRate - a.winRate;
    return a.username.localeCompare(b.username);
  });

  return projected.map((entry, idx) => ({
    position: idx + 1,
    ...entry,
  }));
}
