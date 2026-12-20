"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Crown, Search, Trophy } from "lucide-react";
import type { MemberRecord } from "@shared/types";
import { buildLeaderboard, type LeaderboardPeriod } from "@/lib/stats";
import { Avatar, EmptyState, RankBadge } from "@/components/ui/Primitives";
import { formatWinRate } from "@/lib/format";

export function LeaderboardClient({ members }: { members: MemberRecord[] }) {
  const [period, setPeriod] = useState<LeaderboardPeriod>("all_time");
  const [query, setQuery] = useState("");

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return buildLeaderboard(members, period).filter(
      (e) =>
        !q ||
        e.username.toLowerCase().includes(q) ||
        e.displayName.toLowerCase().includes(q) ||
        e.discordId.includes(q),
    );
  }, [members, period, query]);

  const badgeClass = (pos: number) => {
    if (pos === 1) return "border-amber-400/60 bg-amber-500/20 text-amber-300";
    if (pos === 2) return "border-zinc-300/50 bg-zinc-400/15 text-zinc-200";
    if (pos === 3) return "border-orange-500/50 bg-orange-700/20 text-orange-300";
    return "border-white/10 bg-white/[0.04] text-zinc-400";
  };

  return (
    <div className="space-y-5">
      <div className="fallen-panel flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "all_time", label: "All-Time" },
              { id: "monthly", label: "Monthly" },
              { id: "weekly", label: "Weekly" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`rounded-lg px-4 py-2 font-tactical text-xs font-bold uppercase tracking-[0.16em] transition ${
                period === tab.id
                  ? "border border-crimson/60 bg-crimson/25 text-white"
                  : "border border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search player..."
            className="w-full rounded-lg border border-white/10 bg-black/40 py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-crimson/60 focus:outline-none"
          />
        </div>
      </div>

      {entries.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-5 w-5" />}
          title="No leaderboard entries yet"
          description="Competitive standings update automatically when the Bot Owner records verified match results in Firebase."
        />
      ) : (
        <div className="fallen-panel overflow-x-auto rounded-xl">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] font-tactical text-xs uppercase tracking-wider text-zinc-400">
                <th className="px-5 py-3.5">Rank #</th>
                <th className="px-5 py-3.5">Player</th>
                <th className="px-5 py-3.5">Clan Rank</th>
                <th className="px-5 py-3.5 text-right">Wins</th>
                <th className="px-5 py-3.5 text-right">Losses</th>
                <th className="px-5 py-3.5 text-right">Win Rate</th>
                <th className="px-5 py-3.5 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {entries.map((row) => (
                <tr key={row.discordId} className="transition hover:bg-white/[0.025]">
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-md border px-2 font-tactical text-xs font-bold ${badgeClass(row.position)}`}
                    >
                      {row.position <= 3 && <Crown className="h-3 w-3" />}
                      {row.position}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/roster/${row.discordId}`}
                      className="flex items-center gap-3 font-semibold text-white hover:text-crimson-bright"
                    >
                      <Avatar src={row.avatarUrl} name={row.displayName} size="sm" />
                      <div>
                        <p>{row.displayName}</p>
                        <p className="text-xs font-normal text-zinc-500">@{row.username}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-5 py-3.5">
                    <RankBadge name={row.rankName} color={row.rankColor} />
                  </td>
                  <td className="px-5 py-3.5 text-right font-tactical font-semibold text-emerald-400">
                    {row.wins}
                  </td>
                  <td className="px-5 py-3.5 text-right font-tactical font-semibold text-rose-400">
                    {row.losses}
                  </td>
                  <td className="px-5 py-3.5 text-right font-tactical text-zinc-200">
                    {formatWinRate(row.winRate)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-tactical text-base font-bold text-crimson-bright">
                    {row.points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
