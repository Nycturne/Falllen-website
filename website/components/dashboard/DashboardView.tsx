"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  Award,
  Crown,
  Megaphone,
  ScrollText,
  Swords,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import type {
  ActivityRecord,
  AnnouncementRecord,
  BotStatusRecord,
  MatchRecord,
} from "@shared/types";
import type { LeaderboardEntry } from "@/lib/stats";
import {
  Avatar,
  EmptyState,
  Panel,
  RankBadge,
  SectionHeader,
  StatCard,
} from "@/components/ui/Primitives";
import { formatDate, formatDateTime, formatWinRate } from "@/lib/format";

export interface DashboardData {
  configured: boolean;
  stats: {
    totalMembers: number;
    activeMembers: number;
    totalMatches: number;
    totalWins: number;
    totalLosses: number;
    totalDraws: number;
    overallWinRate: number;
    clanRankingLabel: string;
  };
  topPlayers: LeaderboardEntry[];
  leaderboardPreview: LeaderboardEntry[];
  latestAnnouncements: AnnouncementRecord[];
  recentMatches: MatchRecord[];
  recentActivity: ActivityRecord[];
  botStatus: BotStatusRecord | null;
}

const PODIUM_STYLES = [
  "border-amber-400/50 bg-gradient-to-b from-amber-500/15 to-transparent text-amber-300",
  "border-zinc-300/45 bg-gradient-to-b from-zinc-400/12 to-transparent text-zinc-200",
  "border-orange-500/45 bg-gradient-to-b from-orange-700/15 to-transparent text-orange-300",
];

export function DashboardView({
  data,
  canManageLeadership = false,
}: {
  data: DashboardData;
  canManageLeadership?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="space-y-6"
    >
      <section className="fallen-panel-crimson relative overflow-hidden rounded-2xl p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-crimson/20 blur-[90px]" />
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-crimson/70 to-transparent" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="font-tactical text-xs font-semibold uppercase tracking-[0.3em] text-crimson-bright">
              Crimson Moon Command Portal
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-[0.12em] text-white sm:text-4xl">
              THE FALLENS
            </h1>
            <p className="mt-2 max-w-xl text-sm text-zinc-300">
              Live clan telemetry synchronized from Firebase Cloud Firestore and the{" "}
              <span className="font-semibold text-white">Creativethefallen</span> Discord bot. Every
              number below reflects verified clan records.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/roster"
              className="rounded-lg border border-crimson/60 bg-crimson/20 px-4 py-2.5 font-tactical text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:bg-crimson/35"
            >
              View Roster
            </Link>
            <Link
              href="/matches"
              className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 font-tactical text-xs font-bold uppercase tracking-[0.18em] text-zinc-200 transition hover:border-crimson/45 hover:text-white"
            >
              Match History
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total Members" value={data.stats.totalMembers} sublabel={`${data.stats.activeMembers} active`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Total Wins" value={data.stats.totalWins} sublabel={`${data.stats.totalMatches} verified matches`} icon={<TrendingUp className="h-5 w-5" />} highlight />
        <StatCard label="Total Losses" value={data.stats.totalLosses} sublabel={`${data.stats.totalDraws} draws`} icon={<TrendingDown className="h-5 w-5" />} />
        <StatCard label="Overall Win Rate" value={formatWinRate(data.stats.overallWinRate)} sublabel="Wins ÷ Total Matches" icon={<Swords className="h-5 w-5" />} />
        <StatCard label="Clan Ranking" value={data.stats.clanRankingLabel} sublabel={data.botStatus?.online ? "Bot Online" : "Bot Standby"} icon={<Crown className="h-5 w-5" />} />
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" accent>
          <SectionHeader
            title="Top 3 Players"
            subtitle="Highest-ranked The Fallens warriors by competitive points"
            action={
              <Link href="/leaderboard" className="font-tactical text-xs font-semibold uppercase tracking-wider text-crimson-bright hover:text-white">
                Full Leaderboard →
              </Link>
            }
          />
          {data.topPlayers.length === 0 ? (
            <EmptyState
              icon={<Trophy className="h-5 w-5" />}
              title="No ranked players recorded yet"
              description="Once members sync from Discord and verified matches are recorded in Firebase, the top 3 podium appears here automatically."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {data.topPlayers.map((player, idx) => (
                <Link key={player.discordId} href={`/roster/${player.discordId}`} className={`fallen-card-hover rounded-xl border p-4 ${PODIUM_STYLES[idx] ?? PODIUM_STYLES[2]}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-lg font-bold">#{idx + 1}</span>
                    <RankBadge name={player.rankName} color={player.rankColor} />
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <Avatar src={player.avatarUrl} name={player.displayName} size="lg" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{player.displayName}</p>
                      <p className="truncate text-xs text-zinc-400">@{player.username}</p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
                    <div>
                      <p className="font-tactical text-sm font-bold text-white">{player.wins}-{player.losses}</p>
                      <p className="text-[10px] uppercase text-zinc-400">W-L</p>
                    </div>
                    <div>
                      <p className="font-tactical text-sm font-bold text-white">{formatWinRate(player.winRate)}</p>
                      <p className="text-[10px] uppercase text-zinc-400">WR</p>
                    </div>
                    <div>
                      <p className="font-tactical text-sm font-bold text-crimson-bright">{player.points}</p>
                      <p className="text-[10px] uppercase text-zinc-400">PTS</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <SectionHeader title="Quick Actions" subtitle="Navigate core The Fallens systems" />
          <div className="grid grid-cols-2 gap-3">
            {[
              { href: "/roster", label: "View Roster", icon: Users },
              { href: "/ranks", label: "View Ranks", icon: Award },
              { href: "/matches", label: "Match History", icon: Swords },
              { href: "/rules", label: "Clan Rules", icon: ScrollText },
              ...(canManageLeadership
                ? [
                    { href: "/announcements", label: "Announcements", icon: Megaphone },
                    { href: "/recruitment", label: "Recruitment", icon: UserCheck },
                  ]
                : []),
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} className="fallen-card-hover flex flex-col items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-crimson/30 bg-crimson/10 text-crimson-bright">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="font-tactical text-sm font-semibold uppercase tracking-wider text-zinc-100">{item.label}</span>
                </Link>
              );
            })}
          </div>
          <div className="fallen-divider my-5" />
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Creativethefallen Status</span>
            <span className={`inline-flex items-center gap-1.5 font-tactical font-semibold uppercase tracking-wider ${data.botStatus?.online ? "text-emerald-400" : "text-zinc-400"}`}>
              <span className={`h-2 w-2 rounded-full ${data.botStatus?.online ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-zinc-500"}`} />
              {data.botStatus?.online ? `Online • ${data.botStatus.latencyMs}ms` : "Awaiting Heartbeat"}
            </span>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel>
          <SectionHeader
            title="Leaderboard Preview"
            subtitle="Top five standings (All-Time)"
            action={
              <Link href="/leaderboard" className="font-tactical text-xs font-semibold uppercase tracking-wider text-crimson-bright hover:text-white">
                See All →
              </Link>
            }
          />
          {data.leaderboardPreview.length === 0 ? (
            <EmptyState icon={<Trophy className="h-5 w-5" />} title="Leaderboard is empty" description="Standings populate automatically from Firestore member records and verified matches." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.07] font-tactical text-[11px] uppercase tracking-wider text-zinc-400">
                    <th className="pb-2.5 pr-3">#</th>
                    <th className="pb-2.5 pr-3">Player</th>
                    <th className="pb-2.5 pr-3">Rank</th>
                    <th className="pb-2.5 pr-3 text-right">W/L</th>
                    <th className="pb-2.5 pr-3 text-right">WR</th>
                    <th className="pb-2.5 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.leaderboardPreview.map((row) => (
                    <tr key={row.discordId} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-3 font-tactical font-bold text-zinc-300">{row.position}</td>
                      <td className="py-3 pr-3">
                        <Link href={`/roster/${row.discordId}`} className="flex items-center gap-2.5 font-medium text-white hover:text-crimson-bright">
                          <Avatar src={row.avatarUrl} name={row.displayName} size="sm" />
                          <span className="truncate">{row.displayName}</span>
                        </Link>
                      </td>
                      <td className="py-3 pr-3"><RankBadge name={row.rankName} color={row.rankColor} /></td>
                      <td className="py-3 pr-3 text-right font-tactical text-zinc-300">{row.wins}/{row.losses}</td>
                      <td className="py-3 pr-3 text-right font-tactical text-zinc-300">{formatWinRate(row.winRate)}</td>
                      <td className="py-3 text-right font-tactical font-bold text-crimson-bright">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel>
          <SectionHeader
            title="Latest Announcements"
            subtitle="Official dispatches from The Fallens & Creativethefallen"
            action={
              <Link href="/announcements" className="font-tactical text-xs font-semibold uppercase tracking-wider text-crimson-bright hover:text-white">
                View All →
              </Link>
            }
          />
          {data.latestAnnouncements.length === 0 ? (
            <EmptyState icon={<Megaphone className="h-5 w-5" />} title="No announcements published" description="Announcements published by the Bot Owner, Founder, Leader, or Co Leader appear here." />
          ) : (
            <div className="space-y-3">
              {data.latestAnnouncements.map((ann) => (
                <article key={ann.announcementId} className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-crimson/15 px-2 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider text-crimson-bright">{ann.category}</span>
                    <span className="text-[11px] text-zinc-500">{formatDate(ann.createdAt)}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-white">{ann.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{ann.description}</p>
                  <p className="mt-2 text-[11px] text-zinc-500">By {ann.authorName}</p>
                </article>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel>
          <SectionHeader
            title="Recent Matches"
            subtitle="Verified competitive results"
            action={
              <Link href="/matches" className="font-tactical text-xs font-semibold uppercase tracking-wider text-crimson-bright hover:text-white">
                All Matches →
              </Link>
            }
          />
          {data.recentMatches.length === 0 ? (
            <EmptyState icon={<Swords className="h-5 w-5" />} title="No matches recorded" description="Verified clan wars, scrims, and tournament results recorded by the Bot Owner appear here." />
          ) : (
            <div className="space-y-2.5">
              {data.recentMatches.map((m) => (
                <div key={m.matchId} className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">The Fallens vs {m.opponent}</p>
                    <p className="text-xs text-zinc-500">{m.matchType} • {formatDate(m.matchDate)}</p>
                  </div>
                  <div className="text-right">
                    <span className={`inline-block rounded px-2 py-0.5 font-tactical text-xs font-bold uppercase tracking-wider ${m.result === "win" ? "bg-emerald-500/15 text-emerald-400" : m.result === "loss" ? "bg-crimson/20 text-crimson-bright" : "bg-zinc-500/20 text-zinc-300"}`}>
                      {m.result}
                    </span>
                    <p className="mt-1 font-tactical text-xs font-semibold text-zinc-300">{m.finalScore}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <SectionHeader title="Clan Activity" subtitle="Joins, rank updates, match results, and dispatches" />
          {data.recentActivity.length === 0 ? (
            <EmptyState icon={<Activity className="h-5 w-5" />} title="No recent activity" description="Live events from Discord and the website portal stream into this feed once connected." />
          ) : (
            <div className="space-y-3">
              {data.recentActivity.map((ev) => (
                <div key={ev.activityId} className="flex items-start gap-3 border-l-2 border-crimson/40 pl-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-zinc-200">{ev.summary}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">{formatDateTime(ev.timestamp)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </motion.div>
  );
}
