import Link from "next/link";
import { ShieldOff } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { canAccessAdmin } from "@/lib/permissions";
import { Panel } from "@/components/ui/Primitives";
import { BotOwnerControlClient } from "@/components/admin/BotOwnerControlClient";

export const dynamic = "force-dynamic";

export default async function BotOwnerControlPage() {
  const session = await getServerSession();

  if (!canAccessAdmin(session)) {
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-lg items-center justify-center">
        <Panel accent className="w-full p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-crimson/50 bg-crimson/15 text-crimson-bright">
            <ShieldOff className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-white">
            403 — Access Denied
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            The Bot Owner Control Center is restricted exclusively to the single verified{" "}
            <strong className="text-zinc-200">Bot Owner</strong> Discord account. Clan leadership
            titles (Founder, Leader, Admin, Moderator) have view-only website permissions.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-zinc-200 hover:border-crimson/50 hover:text-white"
            >
              Return to Dashboard
            </Link>
            {!session && (
              <Link
                href="/login"
                className="rounded-lg border border-crimson/60 bg-crimson/20 px-4 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-white hover:bg-crimson/35"
              >
                Discord Login
              </Link>
            )}
          </div>
        </Panel>
      </div>
    );
  }

  return <BotOwnerControlClient ownerId={session.discordId} />;
}
