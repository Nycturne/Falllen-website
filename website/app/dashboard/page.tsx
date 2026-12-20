import { redirect } from "next/navigation";
import type {
  ActivityRecord,
  AnnouncementRecord,
  BotStatusRecord,
  MatchRecord,
  MemberRecord,
  ServerConfigRecord,
} from "@shared/types";
import { getServerSession } from "@/lib/auth";
import { canManageAnnouncementsAndRecruitment } from "@/lib/permissions";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultServerConfig } from "@/lib/defaults";
import { buildLeaderboard, computeClanAggregates } from "@/lib/stats";
import { DashboardView, type DashboardData } from "@/components/dashboard/DashboardView";
import { Avatar, Panel, RankBadge } from "@/components/ui/Primitives";
import { formatWinRate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AuthenticatedDashboardPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  const canManageLeadership = canManageAnnouncementsAndRecruitment(session);

  const db = getDb();
  let personalRecord: MemberRecord | null = null;
  let data: DashboardData = {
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
  };

  if (db) {
    try {
      const [membersSnap, matchesSnap, annSnap, actSnap, cfgSnap, botSnap, meSnap] =
        await Promise.all([
          db.collection(COLLECTIONS.members).limit(250).get(),
          db.collection(COLLECTIONS.matches).orderBy("matchDate", "desc").limit(100).get(),
          db.collection(COLLECTIONS.announcements).orderBy("createdAt", "desc").limit(5).get(),
          db.collection(COLLECTIONS.activity).orderBy("timestamp", "desc").limit(10).get(),
          db.collection(COLLECTIONS.serverConfig).doc("default").get(),
          db.collection(COLLECTIONS.botStatus).doc("runtime").get(),
          db.collection(COLLECTIONS.members).doc(session.discordId).get(),
        ]);

      const members = membersSnap.docs.map((d) => d.data() as MemberRecord);
      const matches = matchesSnap.docs.map((d) => d.data() as MatchRecord);
      const announcements = annSnap.docs.map((d) => d.data() as AnnouncementRecord);
      const activity = actSnap.docs.map((d) => d.data() as ActivityRecord);
      const config = cfgSnap.exists ? (cfgSnap.data() as ServerConfigRecord) : getDefaultServerConfig();
      const botStatus = botSnap.exists ? (botSnap.data() as BotStatusRecord) : null;
      personalRecord = meSnap.exists ? (meSnap.data() as MemberRecord) : null;

      const aggregates = computeClanAggregates(members, matches);
      const leaderboard = buildLeaderboard(members, "all_time");

      data = {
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
      };
    } catch (err) {
      console.error("[dashboard] Firestore error:", err instanceof Error ? err.message : "unknown");
    }
  }

  return (
    <div className="space-y-6">
      <Panel accent className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-4">
          <Avatar src={session.avatarUrl} name={session.displayName} size="lg" />
          <div>
            <p className="font-tactical text-[11px] font-bold uppercase tracking-[0.24em] text-crimson-bright">
              Welcome back, {session.isBotOwner ? "Bot Owner" : "Warrior"}
            </p>
            <h2 className="font-display text-xl font-bold text-white">{session.displayName}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <RankBadge name={session.clanRankName} color={session.clanRankColor} />
              <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 font-tactical text-[10px] uppercase tracking-wider text-zinc-300">
                {session.isBotOwner
                  ? "Full Technical Access"
                  : canManageLeadership
                    ? "Announcements & Recruitment Access"
                    : "View-Only Access"}
              </span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-5 text-center font-tactical">
          <div><p className="text-lg font-bold text-emerald-400">{personalRecord?.wins ?? 0}</p><p className="text-[10px] uppercase text-zinc-500">Wins</p></div>
          <div><p className="text-lg font-bold text-rose-400">{personalRecord?.losses ?? 0}</p><p className="text-[10px] uppercase text-zinc-500">Losses</p></div>
          <div><p className="text-lg font-bold text-white">{formatWinRate(personalRecord?.winRate ?? 0)}</p><p className="text-[10px] uppercase text-zinc-500">WR</p></div>
          <div><p className="text-lg font-bold text-crimson-bright">{personalRecord?.points ?? 0}</p><p className="text-[10px] uppercase text-zinc-500">Pts</p></div>
        </div>
      </Panel>
      <DashboardView data={data} canManageLeadership={canManageLeadership} />
    </div>
  );
}
