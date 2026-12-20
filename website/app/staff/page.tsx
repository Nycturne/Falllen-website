import { redirect } from "next/navigation";
import { Shield, ShieldAlert } from "lucide-react";
import type { StaffRecord } from "@shared/types";
import { getServerSession } from "@/lib/auth";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { Avatar, EmptyState, PageHero, Panel, RankBadge } from "@/components/ui/Primitives";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const session = await getServerSession();
  if (!session) redirect("/login");

  const db = getDb();
  const staff: StaffRecord[] = db
    ? (await db.collection(COLLECTIONS.staff).orderBy("rankPosition", "asc").limit(100).get()).docs.map((d) => d.data() as StaffRecord)
    : [];

  return (
    <div className="space-y-6">
      <PageHero eyebrow="Leadership" title="Clan Staff" description="Official The Fallens clan leadership roster synced from Discord." />
      <Panel accent className="flex items-start gap-3 p-4 text-xs text-zinc-200">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-crimson-bright" />
        <p>
          <strong>Important:</strong> Clan Founder, Leader, Co-Leader, Head Admin, Admin, and Moderator titles are preserved accurately here. On this website, all clan staff accounts operate in <strong>View-Only</strong> mode. Only the Bot Owner retains full technical and administrative control.
        </p>
      </Panel>
      {staff.length === 0 ? (
        <EmptyState icon={<Shield className="h-5 w-5" />} title="No staff records synced yet" description="Once Creativethefallen synchronizes clan leadership roles from Discord, they will appear here." />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {staff.map((member) => (
            <Panel key={member.discordId} className="fallen-card-hover">
              <div className="flex items-center gap-3.5">
                <Avatar src={member.avatarUrl} name={member.username} size="lg" />
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-white">{member.username}</h3>
                  <div className="mt-1"><RankBadge name={member.rankName} color={member.rankColor} /></div>
                </div>
              </div>
              <p className="mt-3 text-xs text-zinc-400">{member.roleSummary || "View-Only Website Access"}</p>
              <div className="mt-3 flex justify-between border-t border-white/[0.06] pt-2.5 text-[11px] text-zinc-500">
                <span>Actions logged: {member.actionsLogged}</span>
                <span>{formatDateTime(member.lastActiveAt)}</span>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
