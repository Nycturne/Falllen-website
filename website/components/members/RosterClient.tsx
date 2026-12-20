"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import type { ClanRank, MemberRecord } from "@shared/types";
import { Avatar, EmptyState, RankBadge } from "@/components/ui/Primitives";
import { formatDate, formatWinRate } from "@/lib/format";

export function RosterClient({ members, ranks }: { members: MemberRecord[]; ranks: ClanRank[] }) {
  const [query, setQuery] = useState("");
  const [rankFilter, setRankFilter] = useState("all");
  const [activityFilter, setActivityFilter] = useState<"all" | "active" | "inactive">("all");
  const [sortBy, setSortBy] = useState<"points" | "wins" | "losses" | "winrate" | "name" | "rank">("points");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = members.filter((m) => {
      if (q && !m.username.toLowerCase().includes(q) && !(m.displayName ?? "").toLowerCase().includes(q) && !m.discordId.includes(q)) return false;
      if (rankFilter !== "all" && m.rankId !== rankFilter) return false;
      if (activityFilter === "active" && !m.isActive) return false;
      if (activityFilter === "inactive" && m.isActive) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "wins": return b.wins - a.wins || b.points - a.points;
        case "losses": return b.losses - a.losses || b.points - a.points;
        case "winrate": return b.winRate - a.winRate || b.wins - a.wins;
        case "name": return (a.displayName || a.username).localeCompare(b.displayName || b.username);
        case "rank": return a.rankPosition - b.rankPosition || b.points - a.points;
        default: return b.points - a.points || b.wins - a.wins;
      }
    });
  }, [members, query, rankFilter, activityFilter, sortBy]);

  return (
    <div className="space-y-5">
      <div className="fallen-panel grid grid-cols-1 gap-3 rounded-xl p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search username or Discord ID..." className="w-full rounded-lg border border-white/10 bg-black/40 py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-crimson/60 focus:outline-none" />
        </div>
        <select value={rankFilter} onChange={(e) => setRankFilter(e.target.value)} className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-zinc-100 focus:border-crimson/60 focus:outline-none">
          <option value="all">All Ranks</option>
          {ranks.map((r) => (<option key={r.rankId} value={r.rankId}>{r.name}</option>))}
        </select>
        <select value={activityFilter} onChange={(e) => setActivityFilter(e.target.value as "all" | "active" | "inactive")} className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-zinc-100 focus:border-crimson/60 focus:outline-none">
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value as "points" | "wins" | "losses" | "winrate" | "name" | "rank")} className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-zinc-100 focus:border-crimson/60 focus:outline-none">
          <option value="points">Sort: Points</option>
          <option value="wins">Sort: Wins</option>
          <option value="losses">Sort: Losses</option>
          <option value="winrate">Sort: Win Rate</option>
          <option value="name">Sort: Alphabetical</option>
          <option value="rank">Sort: Clan Rank</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No members match your filters"
          description={members.length === 0 ? "Synchronize Discord members using Creativethefallen or add members via the Bot Owner Control Center." : "Try clearing your search term or selecting a different rank/activity filter."}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => (
            <Link key={m.discordId} href={`/roster/${m.discordId}`} className="fallen-panel fallen-card-hover block rounded-xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar src={m.avatarUrl} name={m.displayName || m.username} size="lg" />
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-white">{m.displayName || m.username}</h3>
                    <p className="truncate text-xs text-zinc-400">@{m.username}</p>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-zinc-600">ID: {m.discordId}</p>
                  </div>
                </div>
                <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider ${m.isActive ? "bg-emerald-500/15 text-emerald-400" : "bg-zinc-700/40 text-zinc-400"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${m.isActive ? "bg-emerald-400" : "bg-zinc-500"}`} />
                  {m.isActive ? "Active" : "Inactive"}
                </span>
              </div>
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                <RankBadge name={m.rankName} color={m.rankColor} />
                <span className="text-[11px] text-zinc-500">Joined {formatDate(m.joinDate)}</span>
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2 border-t border-white/[0.06] pt-3 text-center">
                <div><p className="font-tactical text-sm font-bold text-emerald-400">{m.wins}</p><p className="text-[10px] uppercase text-zinc-500">Wins</p></div>
                <div><p className="font-tactical text-sm font-bold text-rose-400">{m.losses}</p><p className="text-[10px] uppercase text-zinc-500">Losses</p></div>
                <div><p className="font-tactical text-sm font-bold text-white">{formatWinRate(m.winRate)}</p><p className="text-[10px] uppercase text-zinc-500">WR</p></div>
                <div><p className="font-tactical text-sm font-bold text-crimson-bright">{m.points}</p><p className="text-[10px] uppercase text-zinc-500">Pts</p></div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
