import { type NextRequest } from "next/server";
import type {
  ActivityRecord,
  AnnouncementRecord,
  BotStatusRecord,
  MatchRecord,
  MemberRecord,
  ServerConfigRecord,
} from "@shared/types";
import { fail, ok } from "@/lib/api-response";
import { getDefaultServerConfig } from "@/lib/defaults";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { buildLeaderboard, computeClanAggregates } from "@/lib/stats";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(getClientKey(req.headers, "dashboard"), 60, 60_000);
  if (!rl.allowed) return fail("Rate limit exceeded.", 429);

  const db = getDb();
  if (!db) {
    return ok({
      configured: false,
      stats: {
        totalMembers: 0,
        activeMembers: 0,
        totalMatches: 0,
        totalWins: 0,
        totalLosses: 0,
        totalDraws: 0,
        overallWinRate: 0,
        clanRankingLabel: "Unranked",
      },
      topPlayers: [],
      leaderboardPreview: [],
      latestAnnouncements: [],
      recentMatches: [],
      recentActivity: [],
      botStatus: null,
    });
  }

  const [membersSnap, matchesSnap, annSnap, actSnap, cfgSnap, botSnap] =
    await Promise.all([
      db.collection(COLLECTIONS.members).limit(250).get(),
      db.collection(COLLECTIONS.matches).orderBy("matchDate", "desc").limit(100).get(),
      db.collection(COLLECTIONS.announcements).orderBy("createdAt", "desc").limit(5).get(),
      db.collection(COLLECTIONS.activity).orderBy("timestamp", "desc").limit(10).get(),
      db.collection(COLLECTIONS.serverConfig).doc("default").get(),
      db.collection(COLLECTIONS.botStatus).doc("runtime").get(),
    ]);

  const members = membersSnap.docs.map((d) => d.data() as MemberRecord);
  const matches = matchesSnap.docs.map((d) => d.data() as MatchRecord);
  const announcements = annSnap.docs.map((d) => d.data() as AnnouncementRecord);
  const activity = actSnap.docs.map((d) => d.data() as ActivityRecord);
  const config = cfgSnap.exists
    ? (cfgSnap.data() as ServerConfigRecord)
    : getDefaultServerConfig();
  const botStatus = botSnap.exists ? (botSnap.data() as BotStatusRecord) : null;

  const aggregates = computeClanAggregates(members, matches);
  const leaderboard = buildLeaderboard(members, "all_time");

  return ok({
    configured: true,
    stats: {
      ...aggregates,
      clanRankingLabel: config.clanRankingLabel || "Unranked",
    },
    topPlayers: leaderboard.slice(0, 3),
    leaderboardPreview: leaderboard.slice(0, 5),
    latestAnnouncements: announcements,
    recentMatches: matches.slice(0, 5),
    recentActivity: activity,
    botStatus,
  });
}
