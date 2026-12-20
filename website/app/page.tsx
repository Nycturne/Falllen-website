import { redirect } from "next/navigation";
import type {
  AnnouncementRecord,
  MatchRecord,
  MemberRecord,
  ServerConfigRecord,
} from "@shared/types";
import { getServerSession } from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultServerConfig } from "@/lib/defaults";
import { getEnvStatus, getServerEnv } from "@/lib/env";
import { buildLeaderboard, computeClanAggregates } from "@/lib/stats";
import { PublicLanding, type PublicLandingData } from "@/components/landing/PublicLanding";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  // Experience 3: Authenticated members are redirected straight to the member dashboard.
  const session = await getServerSession();
  if (session) {
    redirect(session.isBotOwner ? "/bot-owner-control" : "/dashboard");
  }

  // Experience 2: Public Landing Page (live Firebase data, zero fabricated stats).
  const env = getServerEnv();
  const envStatus = getEnvStatus();
  const fallbackCfg = getDefaultServerConfig();
  const db = getDb();

  let data: PublicLandingData = {
    clanName: fallbackCfg.clanName,
    clanTag: fallbackCfg.clanTag,
    clanDescription: fallbackCfg.clanDescription,
    clanRankingLabel: fallbackCfg.clanRankingLabel,
    discordInviteUrl: env.discordInviteUrl || fallbackCfg.discordInviteUrl,
    firebaseReady: envStatus.firebaseConfigured,
    stats: {
      totalMembers: 0,
      activeMembers: 0,
      totalMatches: 0,
      totalWins: 0,
      totalLosses: 0,
      overallWinRate: 0,
    },
    featuredMembers: [],
    leaderboardPreview: [],
    latestAnnouncements: [],
    rulesPreview: fallbackCfg.rules,
  };

  if (db) {
    try {
      const [membersSnap, matchesSnap, annSnap, cfgSnap] = await Promise.all([
        db.collection(COLLECTIONS.members).limit(250).get(),
        db.collection(COLLECTIONS.matches).orderBy("matchDate", "desc").limit(100).get(),
        db.collection(COLLECTIONS.announcements).orderBy("createdAt", "desc").limit(4).get(),
        db.collection(COLLECTIONS.serverConfig).doc("default").get(),
      ]);

      const members = membersSnap.docs.map((d) => d.data() as MemberRecord);
      const matches = matchesSnap.docs.map((d) => d.data() as MatchRecord);
      const announcements = annSnap.docs.map((d) => d.data() as AnnouncementRecord);
      const cfg = cfgSnap.exists ? (cfgSnap.data() as ServerConfigRecord) : fallbackCfg;

      const aggregates = computeClanAggregates(members, matches);
      const board = buildLeaderboard(members, "all_time");

      data = {
        clanName: cfg.clanName || fallbackCfg.clanName,
        clanTag: cfg.clanTag || fallbackCfg.clanTag,
        clanDescription: cfg.clanDescription || fallbackCfg.clanDescription,
        clanRankingLabel: cfg.clanRankingLabel || "Unranked",
        discordInviteUrl: env.discordInviteUrl || cfg.discordInviteUrl,
        firebaseReady: true,
        stats: aggregates,
        featuredMembers: board.slice(0, 3),
        leaderboardPreview: board.slice(0, 5),
        latestAnnouncements: announcements,
        rulesPreview: cfg.rules?.length ? cfg.rules : fallbackCfg.rules,
      };
    } catch (err) {
      console.error("[landing] Firestore read error:", err instanceof Error ? err.message : "unknown");
    }
  }

  return <PublicLanding data={data} />;
}
