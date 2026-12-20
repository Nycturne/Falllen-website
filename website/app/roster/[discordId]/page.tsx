import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Award, Flame, ShieldCheck, Swords, Trophy } from "lucide-react";
import type { ClanRank, MatchRecord, MemberRecord } from "@shared/types";
import { getServerSession } from "@/lib/auth";
import { canAccessAdmin } from "@/lib/permissions";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultRanks } from "@/lib/defaults";
import { discordIdSchema } from "@/lib/validation";
import { MemberProfileAdminBar } from "@/components/admin/MemberProfileAdminBar";
import { Avatar, EmptyState, Panel, RankBadge, SectionHeader, StatCard } from "@/components/ui/Primitives";
import { formatDate, formatWinRate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MemberProfilePage({ params }: { params: Promise<{ discordId: string }> }) {
  const session = await getServerSession();
  if (!session) redirect("/login");

  const { discordId } = await params;
  const parsedId = discordIdSchema.safeParse(discordId);
  const db = getDb();

  if (!parsedId.success || !db) {
    return (
      <Panel>
        <EmptyState icon={<Swords className="h-5 w-5" />} title={!db ? "Firebase not configured" : "Invalid member ID"} description="Unable to load member profile." action={<Link href="/roster" className="text-xs text-crimson-bright hover:underline">← Back to Roster</Link>} />
      </Panel>
    );
  }

  const snap = await db.collection(COLLECTIONS.members).doc(parsedId.data).get();
  if (!snap.exists) {
    return (
      <Panel>
        <EmptyState icon={<Swords className="h-5 w-5" />} title="Member not found" description="This Discord ID is not registered in the FALLEN roster." action={<Link href="/roster" className="text-xs text-crimson-bright hover:underline">← Back to Roster</Link>} />
      </Panel>
    );
  }

  const member = snap.data() as MemberRecord;
  const isOwner = canAccessAdmin(session);
  const [matchSnap, ranksSnap] = await Promise.all([
    db.collection(COLLECTIONS.matches).where("playerIds", "array-contains", member.discordId).limit(20).get(),
    isOwner ? db.collection(COLLECTIONS.ranks).orderBy("position", "asc").get() : Promise.resolve(null),
  ]);
  const ranks: ClanRank[] =
    ranksSnap && !ranksSnap.empty
      ? ranksSnap.docs.map((d) => d.data() as ClanRank)
      : getDefaultRanks();
  const recentMatches = matchSnap.docs.map((d) => d.data() as MatchRecord).sort((a, b) => Date.parse(b.matchDate) - Date.parse(a.matchDate));

  return (
    <div className="space-y-6">
      <Link href="/roster" className="inline-flex items-center gap-1.5 font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:text-white">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Roster
      </Link>

      {isOwner && <MemberProfileAdminBar member={member} ranks={ranks} />}

      <Panel accent className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-6">
          <Avatar src={member.avatarUrl} name={member.displayName || member.username} size="xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">{member.displayName || member.username}</h1>
              {member.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-tactical text-xs font-semibold uppercase text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> Verified
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-zinc-400">@{member.username}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
              <RankBadge name={member.rankName} color={member.rankColor} />
              <span className="font-mono text-zinc-500">ID: {member.discordId}</span>
              <span>Joined {formatDate(member.joinDate)}</span>
              <span className={member.isActive ? "text-emerald-400" : "text-zinc-500"}>{member.isActive ? "Active Member" : "Inactive"}</span>
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Points" value={member.points} highlight icon={<Trophy className="h-5 w-5" />} />
        <StatCard label="Wins" value={member.wins} sublabel={`${member.totalMatches} matches`} icon={<Swords className="h-5 w-5" />} />
        <StatCard label="Losses" value={member.losses} sublabel={`${member.draws} draws`} icon={<Swords className="h-5 w-5" />} />
        <StatCard label="Win Rate" value={formatWinRate(member.winRate)} icon={<Award className="h-5 w-5" />} />
        <StatCard label="Win Streak" value={member.currentStreak} sublabel={`Best: ${member.bestStreak}`} icon={<Flame className="h-5 w-5" />} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <SectionHeader title="Recent Matches" subtitle="Verified matches involving this member" />
          {recentMatches.length === 0 ? (
            <EmptyState icon={<Swords className="h-5 w-5" />} title="No match history" description="No verified matches have been recorded for this member yet." />
          ) : (
            <div className="space-y-2.5">
              {recentMatches.map((m) => (
                <div key={m.matchId} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-white">FALLEN vs {m.opponent}</p>
                    <p className="text-xs text-zinc-500">{m.matchType} • {formatDate(m.matchDate)}</p>
                  </div>
                  <div className="text-right">
                    <span className={`rounded px-2 py-0.5 font-tactical text-xs font-bold uppercase ${m.result === "win" ? "bg-emerald-500/15 text-emerald-400" : m.result === "loss" ? "bg-crimson/20 text-crimson-bright" : "bg-zinc-600/30 text-zinc-300"}`}>{m.result}</span>
                    <p className="mt-1 font-tactical text-xs text-zinc-300">{m.finalScore}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
        <Panel>
          <SectionHeader title="Achievements" subtitle="Earned honors & milestones" />
          {member.achievements.length === 0 ? (
            <p className="text-xs text-zinc-500">No achievements assigned yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {member.achievements.map((ach) => (
                <span key={ach} className="rounded-md border border-crimson/35 bg-crimson/10 px-2.5 py-1 font-tactical text-xs font-semibold text-rose-200">{ach}</span>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
