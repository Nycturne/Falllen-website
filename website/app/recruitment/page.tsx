import Link from "next/link";
import { ShieldOff } from "lucide-react";
import type { ClanRank, RecruitmentRecord } from "@shared/types";
import { getServerSession } from "@/lib/auth";
import { canAccessAdmin, canManageAnnouncementsAndRecruitment } from "@/lib/permissions";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultRanks } from "@/lib/defaults";
import { normalizeRecruitmentDoc } from "@/lib/normalize";
import { PageHero, Panel } from "@/components/ui/Primitives";
import { LeadershipRecruitmentClient } from "@/components/members/LeadershipRecruitmentClient";

export const dynamic = "force-dynamic";

export default async function RecruitmentReviewPage() {
  const session = await getServerSession();
  const allowed = canManageAnnouncementsAndRecruitment(session);

  if (!allowed) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center">
        <Panel accent className="w-full p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-crimson/50 bg-crimson/15 text-crimson-bright">
            <ShieldOff className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-white">403 — Restricted</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Recruitment review is accessible only to the <strong>Bot Owner</strong>,{" "}
            <strong>Founder</strong>, <strong>Leader</strong>, and <strong>Co Leader</strong>.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/apply" className="rounded-lg border border-crimson/60 bg-crimson/20 px-4 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-white hover:bg-crimson/35">Submit Application</Link>
            <Link href="/" className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-zinc-200">Home</Link>
          </div>
        </Panel>
      </div>
    );
  }

  const db = getDb();
  let applications: RecruitmentRecord[] = [];
  let ranks: ClanRank[] = getDefaultRanks();

  if (db) {
    const [appSnap, rSnap] = await Promise.all([
      db.collection(COLLECTIONS.recruitment).limit(300).get(),
      db.collection(COLLECTIONS.ranks).orderBy("position", "asc").get(),
    ]);
    applications = appSnap.docs
      .map((d) => normalizeRecruitmentDoc(d.id, d.data() as Record<string, unknown>))
      .filter((x): x is RecruitmentRecord => x !== null)
      .sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));
    if (!rSnap.empty) ranks = rSnap.docs.map((d) => d.data() as ClanRank);
  }

  return (
    <div>
      <PageHero
        eyebrow="Leadership Access"
        title="Recruitment Review"
        description="Accept or deny The Fallens clan applications. Changes update the website roster manually without altering Discord roles."
      />
      <LeadershipRecruitmentClient
        initialApplications={applications}
        ranks={ranks}
        isBotOwner={canAccessAdmin(session)}
      />
    </div>
  );
}
