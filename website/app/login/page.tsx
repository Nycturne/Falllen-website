import Link from "next/link";
import { AlertCircle, LogIn, ShieldCheck } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { getEnvStatus } from "@/lib/env";
import { FallenCrest, Panel } from "@/components/ui/Primitives";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  oauth_not_configured:
    "Discord OAuth2 credentials are not configured yet in website/.env.local (DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, SESSION_SECRET).",
  invalid_state: "Your login session expired or failed CSRF verification. Please try again.",
  not_guild_member:
    "Access restricted: Your Discord account is not a member of the configured The Fallens Discord server.",
  session_secret_missing:
    "Server SESSION_SECRET is missing or too short (minimum 32 characters).",
  oauth_failed: "Discord authentication failed. Please confirm your Redirect URI matches the Discord Developer Portal.",
  rate_limited: "Too many login attempts. Please wait a minute and try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getServerSession();
  if (session) {
    redirect(session.isBotOwner ? "/bot-owner-control" : "/dashboard");
  }

  const sp = await searchParams;
  const errMsg = ERROR_MESSAGES[sp.error ?? ""] ?? null;
  const envStatus = getEnvStatus();

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg items-center justify-center">
      <Panel accent className="w-full p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-crimson/40 bg-crimson/10">
          <FallenCrest className="h-10 w-10 text-crimson" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold tracking-[0.16em] text-white">THE FALLENS PORTAL</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Authenticate securely with Discord to verify clan membership and view your competitive profile.
        </p>

        {errMsg && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-crimson/45 bg-crimson/10 p-3.5 text-left text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-crimson-bright" />
            <span>{errMsg}</span>
          </div>
        )}

        <div className="mt-6">
          <Link
            href="/api/auth/login"
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-crimson/70 bg-crimson/25 px-5 py-3 font-tactical text-sm font-bold uppercase tracking-[0.2em] text-white shadow-[0_0_24px_-8px_rgba(220,20,60,0.9)] transition hover:bg-crimson/40"
          >
            <LogIn className="h-4 w-4" />
            Continue with Discord
          </Link>
        </div>

        <div className="mt-6 rounded-lg border border-white/[0.06] bg-black/30 p-3.5 text-left text-xs text-zinc-400">
          <div className="flex items-center gap-2 font-semibold text-zinc-200">
            <ShieldCheck className="h-4 w-4 text-crimson-bright" />
            Strict Permission Separation
          </div>
          <p className="mt-1.5 leading-relaxed">
            Administrative editing and the Bot Owner Control Center are locked exclusively to the permanent server-side{" "}
            <code className="rounded bg-white/5 px-1 text-zinc-200">BOT_OWNER_DISCORD_ID</code>.
            Clan Founder, Leader, Admins, and Moderators retain their clan titles with view-only website access.
          </p>
        </div>

        {!envStatus.discordOAuthConfigured && (
          <p className="mt-4 text-[11px] text-amber-300">
            Missing env vars: {envStatus.missingVars.join(", ")}
          </p>
        )}
      </Panel>
    </div>
  );
}
