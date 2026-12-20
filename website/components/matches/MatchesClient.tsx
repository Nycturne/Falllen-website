"use client";

import { useMemo, useState } from "react";
import { Search, Swords } from "lucide-react";
import type { MatchRecord } from "@shared/types";
import { EmptyState } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

export function MatchesClient({ matches }: { matches: MatchRecord[] }) {
  const [query, setQuery] = useState("");
  const [resultFilter, setResultFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (resultFilter !== "all" && m.result !== resultFilter) return false;
      if (typeFilter !== "all" && m.matchType !== typeFilter) return false;
      if (q && !m.opponent.toLowerCase().includes(q) && !m.matchId.toLowerCase().includes(q) && !m.finalScore.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [matches, query, resultFilter, typeFilter]);

  return (
    <div className="space-y-5">
      <div className="fallen-panel grid grid-cols-1 gap-3 rounded-xl p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search opponent, score, match ID..." className="w-full rounded-lg border border-white/10 bg-black/40 py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-crimson/60 focus:outline-none" />
        </div>
        <select value={resultFilter} onChange={(e) => setResultFilter(e.target.value)} className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-zinc-100 focus:border-crimson/60 focus:outline-none">
          <option value="all">All Results</option>
          <option value="win">Victories</option>
          <option value="loss">Defeats</option>
          <option value="draw">Draws</option>
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-zinc-100 focus:border-crimson/60 focus:outline-none">
          <option value="all">All Match Types</option>
          <option value="Clan War">Clan War</option>
          <option value="Scrim">Scrim</option>
          <option value="Tournament">Tournament</option>
          <option value="Ranked">Ranked</option>
          <option value="Exhibition">Exhibition</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Swords className="h-5 w-5" />} title="No matches recorded" description="Only the verified Bot Owner can record, edit, verify, or delete competitive match results." />
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => (
            <article key={m.matchId} className="fallen-panel rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-2 py-0.5 font-tactical text-xs font-bold uppercase tracking-wider ${m.result === "win" ? "bg-emerald-500/15 text-emerald-400" : m.result === "loss" ? "bg-crimson/20 text-crimson-bright" : "bg-zinc-600/30 text-zinc-300"}`}>{m.result}</span>
                    <span className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5 font-tactical text-[11px] uppercase text-zinc-300">{m.matchType}</span>
                    <span className="rounded border border-white/10 px-2 py-0.5 font-tactical text-[10px] uppercase text-zinc-400">{m.verificationStatus}</span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-white">The Fallens vs {m.opponent}</h3>
                  <p className="mt-0.5 text-xs text-zinc-500">{formatDate(m.matchDate)} • ID: <span className="font-mono">{m.matchId}</span></p>
                </div>
                <div className="text-right">
                  <p className="font-tactical text-2xl font-bold text-white">{m.finalScore}</p>
                  <p className="text-xs text-crimson-bright">{m.pointsAwarded >= 0 ? `+${m.pointsAwarded}` : m.pointsAwarded} pts</p>
                </div>
              </div>
              {m.notes && <p className="mt-3 text-xs text-zinc-400">{m.notes}</p>}
              {m.playerSnapshots && m.playerSnapshots.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-3">
                  {m.playerSnapshots.map((p) => (<span key={p.discordId} className="rounded-md bg-white/[0.05] px-2 py-0.5 text-xs text-zinc-300">{p.username}</span>))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
