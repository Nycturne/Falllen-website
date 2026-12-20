"use client";

import { useRouter } from "next/navigation";
import { LogOut, Play, ShieldCheck, User } from "lucide-react";
import type { SessionUser } from "@shared/types";
import { Avatar, Panel, RankBadge } from "@/components/ui/Primitives";

export function AccountSettingsClient({ user }: { user: SessionUser }) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  function handleReplayIntro() {
    window.dispatchEvent(new Event("fallen:replay-intro"));
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Panel accent>
        <div className="flex items-center gap-4">
          <Avatar src={user.avatarUrl} name={user.displayName} size="xl" />
          <div>
            <h2 className="font-display text-xl font-bold text-white">{user.displayName}</h2>
            <p className="text-xs text-zinc-400">@{user.username}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <RankBadge name={user.clanRankName} color={user.clanRankColor} />
              <span className="rounded border border-crimson/40 bg-crimson/15 px-2 py-0.5 font-tactical text-[10px] font-bold uppercase text-rose-200">
                {user.isBotOwner ? "Bot Owner (Full Access)" : "View-Only"}
              </span>
            </div>
          </div>
        </div>
        <dl className="mt-6 space-y-2.5 border-t border-white/[0.07] pt-4 text-xs">
          <div className="flex justify-between"><dt className="text-zinc-400">Discord ID</dt><dd className="font-mono text-zinc-200">{user.discordId}</dd></div>
          <div className="flex justify-between"><dt className="text-zinc-400">Server Verified</dt><dd className={user.isGuildMember ? "text-emerald-400" : "text-zinc-400"}>{user.isGuildMember ? "Yes" : "No"}</dd></div>
          <div className="flex justify-between"><dt className="text-zinc-400">Permission Tier</dt><dd className="font-mono text-zinc-200">{user.permissionTier}</dd></div>
        </dl>
      </Panel>

      <Panel>
        <div className="flex items-center gap-2 text-crimson-bright">
          <ShieldCheck className="h-5 w-5" />
          <h3 className="font-display text-lg font-bold text-white">Session & Preferences</h3>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-zinc-400">
          Your session uses a cryptographically signed HTTP-only cookie verified server-side. Clan titles never grant website administrative rights.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={handleReplayIntro} className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2.5 font-tactical text-xs font-bold uppercase tracking-wider text-zinc-200 hover:border-crimson/50 hover:text-white">
            <Play className="h-3.5 w-3.5 text-crimson-bright" /> Replay 3D Intro
          </button>
          <button type="button" onClick={handleLogout} className="inline-flex items-center gap-2 rounded-lg border border-crimson/65 bg-crimson/20 px-4 py-2.5 font-tactical text-xs font-bold uppercase tracking-wider text-white hover:bg-crimson/35">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
        <div className="mt-6 flex items-center gap-2 rounded-lg bg-white/[0.02] p-3 text-[11px] text-zinc-500">
          <User className="h-4 w-4 shrink-0 text-zinc-400" />
          Profile avatars, usernames, and clan roles sync automatically from Discord via Creativethefallen.
        </div>
      </Panel>
    </div>
  );
}
