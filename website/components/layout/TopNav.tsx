"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ExternalLink,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  ShieldAlert,
  User,
  UserCheck,
} from "lucide-react";
import type { SessionUser } from "@shared/types";
import { isLeadershipOrOwnerUser } from "@/lib/leadership";
import { Avatar, FallenCrest, RankBadge } from "@/components/ui/Primitives";

export function TopNav({
  user,
  discordInviteUrl,
  onOpenMenu,
}: {
  user: SessionUser | null;
  discordInviteUrl: string | null;
  onOpenMenu: () => void;
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const router = useRouter();
  const isLeadership = isLeadershipOrOwnerUser(user);

  async function handleLogout() {
    setDropdownOpen(false);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#07070b]/85 px-4 backdrop-blur-xl sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="rounded-lg border border-white/10 p-2 text-zinc-300 hover:border-crimson/40 hover:text-white lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/" className="flex items-center gap-2 lg:hidden">
          <FallenCrest className="h-7 w-7 text-crimson" />
          <span className="whitespace-nowrap font-display text-sm font-bold tracking-[0.16em] text-white">
            THE FALLENS
          </span>
        </Link>
        <div className="hidden items-center gap-2.5 lg:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-crimson" />
          <span className="font-tactical text-xs font-semibold uppercase tracking-[0.24em] text-zinc-400">
            One Clan. One Ecosystem.
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <Link
          href="/announcements"
          className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-zinc-300 transition hover:border-crimson/40 hover:text-white"
          title="Clan Announcements"
          aria-label="Clan Announcements"
        >
          <Bell className="h-4 w-4" />
        </Link>

        {discordInviteUrl ? (
          <a
            href={discordInviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-200 transition hover:border-crimson/50 hover:bg-crimson/10 sm:inline-flex"
          >
            Discord
            <ExternalLink className="h-3.5 w-3.5 text-crimson-bright" />
          </a>
        ) : (
          <Link
            href="/clan-info"
            className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-400 transition hover:border-crimson/40 hover:text-zinc-200 sm:inline-flex"
          >
            Discord Info
          </Link>
        )}

        {user ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.03] py-1.5 pl-1.5 pr-2.5 transition hover:border-crimson/45"
            >
              <Avatar src={user.avatarUrl} name={user.displayName} size="sm" />
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold leading-none text-white">
                  {user.displayName}
                </p>
                <p className="mt-1 font-tactical text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {user.isBotOwner
                    ? "Bot Owner"
                    : isLeadership
                      ? `${user.clanRankName} • Leadership`
                      : `${user.clanRankName} • View Only`}
                </p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
            </button>

            {dropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setDropdownOpen(false)}
                />
                <div className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-xl border border-white/10 bg-[#0d0d13] shadow-2xl">
                  <div className="border-b border-white/[0.07] p-3.5">
                    <p className="truncate text-sm font-semibold text-white">
                      {user.displayName}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      @{user.username}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <RankBadge
                        name={user.clanRankName}
                        color={user.clanRankColor}
                      />
                      {user.isBotOwner ? (
                        <span className="rounded border border-crimson/50 bg-crimson/20 px-1.5 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider text-rose-200">
                          Full Access
                        </span>
                      ) : isLeadership ? (
                        <span className="rounded border border-amber-500/45 bg-amber-500/15 px-1.5 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider text-amber-200">
                          Announcements &amp; Recruitment
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="p-1.5">
                    <Link
                      href={`/roster/${user.discordId}`}
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.05]"
                    >
                      <User className="h-4 w-4 text-zinc-400" />
                      My Profile
                    </Link>
                    {isLeadership && (
                      <>
                        <Link
                          href="/announcements"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.05]"
                        >
                          <Megaphone className="h-4 w-4 text-amber-300" />
                          Manage Announcements
                        </Link>
                        <Link
                          href="/recruitment"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.05]"
                        >
                          <UserCheck className="h-4 w-4 text-amber-300" />
                          Review Recruitment
                        </Link>
                      </>
                    )}
                    <Link
                      href="/settings"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-zinc-200 hover:bg-white/[0.05]"
                    >
                      <User className="h-4 w-4 text-zinc-400" />
                      Account Settings
                    </Link>
                    {user.isBotOwner && (
                      <Link
                        href="/bot-owner-control"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-rose-200 hover:bg-crimson/15"
                      >
                        <ShieldAlert className="h-4 w-4 text-crimson-bright" />
                        Bot Owner Control Center
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-zinc-300 hover:bg-white/[0.05]"
                    >
                      <LogOut className="h-4 w-4 text-zinc-400" />
                      Sign Out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          <Link
            href="/api/auth/login"
            className="inline-flex items-center gap-2 rounded-lg border border-crimson/60 bg-crimson/20 px-3.5 py-2 font-tactical text-xs font-bold uppercase tracking-[0.16em] text-white shadow-[0_0_20px_-8px_rgba(220,20,60,0.8)] transition hover:bg-crimson/35"
          >
            <LogIn className="h-3.5 w-3.5" />
            Discord Login
          </Link>
        )}
      </div>
    </header>
  );
}
