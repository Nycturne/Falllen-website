import { ExternalLink, Shield, Swords } from "lucide-react";
import type { ServerConfigRecord } from "@shared/types";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultServerConfig } from "@/lib/defaults";
import { PageHero, Panel } from "@/components/ui/Primitives";

export const dynamic = "force-dynamic";

export default async function ClanInfoPage() {
  const db = getDb();
  const fallback = getDefaultServerConfig();
  const cfg = db
    ? ((await db.collection(COLLECTIONS.serverConfig).doc("default").get()).data() as ServerConfigRecord | undefined) ?? fallback
    : fallback;
  const socials = Object.entries(cfg.socials ?? {});

  return (
    <div className="space-y-6">
      <PageHero eyebrow="Clan Identity" title={cfg.clanName} description={cfg.clanDescription} />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Panel accent>
          <div className="flex items-center gap-2.5 text-crimson-bright">
            <Swords className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold text-white">Clan Overview</h2>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between border-b border-white/[0.06] pb-2"><dt className="text-zinc-400">Clan Name</dt><dd className="font-semibold text-white">{cfg.clanName}</dd></div>
            <div className="flex justify-between border-b border-white/[0.06] pb-2"><dt className="text-zinc-400">Clan Tag</dt><dd className="font-tactical font-bold text-crimson-bright">{cfg.clanTag}</dd></div>
            <div className="flex justify-between border-b border-white/[0.06] pb-2"><dt className="text-zinc-400">Ranking</dt><dd className="font-semibold text-white">{cfg.clanRankingLabel}</dd></div>
            <div className="flex justify-between"><dt className="text-zinc-400">Official Bot</dt><dd className="font-semibold text-white">Creativethefallen</dd></div>
          </dl>
          {cfg.discordInviteUrl && (
            <a href={cfg.discordInviteUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-lg border border-crimson/60 bg-crimson/20 px-4 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-white hover:bg-crimson/35">
              Join Discord Server <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </Panel>
        <Panel>
          <div className="flex items-center gap-2.5 text-crimson-bright">
            <Shield className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold text-white">Socials & Architecture</h2>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-zinc-400">
            The Fallens ecosystem runs on a unified Firebase Cloud Firestore backend bridging this Next.js portal and the Creativethefallen Discord bot. Only the verified Bot Owner holds administrative control.
          </p>
          {socials.length > 0 ? (
            <ul className="mt-4 space-y-2 text-sm">
              {socials.map(([label, url]) => (
                <li key={label} className="flex justify-between border-b border-white/[0.05] pb-1.5"><span className="capitalize text-zinc-400">{label}</span><span className="truncate text-zinc-200">{url}</span></li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-xs text-zinc-500">No social links configured yet. The Bot Owner can add them in Server Configuration.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
