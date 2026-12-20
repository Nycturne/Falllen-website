import { Award, ShieldAlert } from "lucide-react";
import type { ClanRank } from "@shared/types";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultRanks } from "@/lib/defaults";
import { PageHero, Panel, RankBadge } from "@/components/ui/Primitives";

export const dynamic = "force-dynamic";

export default async function RanksPage() {
  const db = getDb();
  const ranks: ClanRank[] = db
    ? await db.collection(COLLECTIONS.ranks).orderBy("position", "asc").get().then((snap) => (snap.empty ? getDefaultRanks() : snap.docs.map((d) => d.data() as ClanRank)))
    : getDefaultRanks();

  return (
    <div className="space-y-6">
      <PageHero eyebrow="Clan Hierarchy" title="The Fallens Ranks" description="Official rank ladder mapped to Discord server roles." />
      <Panel accent className="flex items-start gap-3 p-4 text-xs text-rose-100">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-crimson-bright" />
        <div>
          <p className="font-tactical text-sm font-bold uppercase tracking-wider text-white">Clan Rank ≠ Website Admin Access</p>
          <p className="mt-1 text-zinc-300">
            Clan titles (Founder, Co-Founder, Leader, Co-Leader, Head Admin, Admin, Moderator) represent clan identity and leadership on Discord only. Website editing, match recording, and Bot Owner Control Center access are locked exclusively to{" "}
            <code className="rounded bg-black/40 px-1 text-rose-200">BOT_OWNER_DISCORD_ID</code>.
          </p>
        </div>
      </Panel>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ranks.map((rank) => (
          <div key={rank.rankId} className="fallen-panel fallen-card-hover rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border" style={{ borderColor: `${rank.color}55`, backgroundColor: `${rank.color}18`, color: rank.color }}>
                  <Award className="h-4 w-4" />
                </div>
                <span className="font-tactical text-xs font-bold uppercase tracking-wider text-zinc-400">Tier #{rank.position}</span>
              </div>
              <RankBadge name={rank.name} color={rank.color} />
            </div>
            <p className="mt-3 text-sm text-zinc-300">{rank.description}</p>
            <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px] text-zinc-500">
              <span>{rank.isStaffTitle ? "Clan Leadership Title (View-Only Web)" : "Competitive Member Rank"}</span>
              <span className="font-mono">{rank.discordRoleId ? `Role: ${rank.discordRoleId}` : "Role unmapped"}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
