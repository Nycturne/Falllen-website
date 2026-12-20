import { ScrollText } from "lucide-react";
import type { ServerConfigRecord } from "@shared/types";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultServerConfig } from "@/lib/defaults";
import { PageHero, Panel } from "@/components/ui/Primitives";

export const dynamic = "force-dynamic";

export default async function RulesPage() {
  const db = getDb();
  const fallback = getDefaultServerConfig();
  const cfg = db
    ? ((await db.collection(COLLECTIONS.serverConfig).doc("default").get()).data() as ServerConfigRecord | undefined) ?? fallback
    : fallback;

  return (
    <div className="space-y-6">
      <PageHero eyebrow="Code of Conduct" title="Clan Rules" description="Official rules enforced across The Fallens Discord server and competitive events by Creativethefallen." />
      <div className="space-y-4">
        {cfg.rules.map((rule, idx) => (
          <Panel key={rule.id} className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-crimson/35 bg-crimson/10 font-display text-sm font-bold text-crimson-bright">{idx + 1}</div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-white">{rule.title}</h2>
                <span className={`rounded px-2 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider ${rule.severity === "critical" ? "bg-crimson/25 text-crimson-bright" : rule.severity === "high" ? "bg-amber-500/20 text-amber-300" : "bg-white/10 text-zinc-300"}`}>{rule.severity}</span>
              </div>
              <p className="mt-1.5 text-sm text-zinc-400">{rule.description}</p>
            </div>
          </Panel>
        ))}
      </div>
      <Panel className="flex items-center gap-3 text-xs text-zinc-400">
        <ScrollText className="h-4 w-4 text-crimson-bright" />
        Auto-moderation rules (anti-spam, anti-raid, anti-invite, malicious links) are actively monitored by Creativethefallen.
      </Panel>
    </div>
  );
}
