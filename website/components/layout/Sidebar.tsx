"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BookOpen,
  LayoutDashboard,
  Megaphone,
  ScrollText,
  Settings,
  Shield,
  ShieldAlert,
  Swords,
  Trophy,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { SessionUser } from "@shared/types";
import { cn } from "@/lib/format";
import { isLeadershipOrOwnerUser } from "@/lib/leadership";
import { FallenCrest } from "@/components/ui/Primitives";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
  authOnly?: boolean;
  leadershipOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, authOnly: true },
  { href: "/roster", label: "Roster", icon: Users, authOnly: true },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/ranks", label: "Ranks", icon: Award },
  { href: "/matches", label: "Matches", icon: Swords, authOnly: true },
  { href: "/announcements", label: "Announcements", icon: Megaphone },
  { href: "/recruitment", label: "Recruitment", icon: UserCheck, leadershipOnly: true },
  { href: "/clan-info", label: "Clan Info", icon: BookOpen },
  { href: "/rules", label: "Rules", icon: ScrollText },
  { href: "/staff", label: "Staff", icon: Shield, authOnly: true },
  { href: "/settings", label: "Settings", icon: Settings, authOnly: true },
  { href: "/bot-owner-control", label: "Control Center", icon: ShieldAlert, ownerOnly: true },
];

export function Sidebar({
  user,
  mobileOpen,
  onClose,
}: {
  user: SessionUser | null;
  mobileOpen: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const visibleItems = NAV_ITEMS.filter(
    (item) =>
      (!item.ownerOnly || user?.isBotOwner === true) &&
      (!item.leadershipOnly || isLeadershipOrOwnerUser(user)) &&
      (!item.authOnly || Boolean(user)),
  );

  const navContent = (
    <div className="flex h-full flex-col border-r border-white/[0.07] bg-[#08080c]/95 backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between border-b border-white/[0.07] px-5">
        <Link href="/" className="flex items-center gap-3" onClick={onClose}>
          <FallenCrest className="h-8 w-8 text-crimson" />
          <div>
            <span className="block whitespace-nowrap font-display text-sm font-bold tracking-[0.16em] text-white">
              THE FALLENS
            </span>
            <span className="block font-tactical text-[10px] uppercase tracking-[0.24em] text-zinc-500">
              Clan Ecosystem
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        <p className="mb-2 px-3 font-tactical text-[10px] font-semibold uppercase tracking-[0.26em] text-zinc-500">
          Navigation
        </p>
        {visibleItems.map((item) => {
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                isActive
                  ? "bg-crimson/15 text-white shadow-[inset_0_0_0_1px_rgba(220,20,60,0.4)]"
                  : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100",
                item.ownerOnly &&
                  "mt-4 border border-crimson/35 bg-crimson/[0.08] text-rose-200 hover:bg-crimson/20",
              )}
            >
              {isActive && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-crimson shadow-[0_0_12px_#dc143c]" />
              )}
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  isActive || item.ownerOnly
                    ? "text-crimson-bright"
                    : "text-zinc-500 group-hover:text-zinc-200",
                )}
              />
              <span className="tracking-wide">{item.label}</span>
              {item.ownerOnly && (
                <span className="ml-auto rounded bg-crimson/25 px-1.5 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider text-rose-200">
                  Owner
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/[0.07] p-4">
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-crimson shadow-[0_0_8px_#dc143c]" />
            <span className="font-tactical text-xs font-semibold uppercase tracking-widest text-zinc-200">
              Creativethefallen
            </span>
          </div>
          <p className="mt-1 text-[11px] text-zinc-500">Protecting The Fallens • Shared Firebase Core</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
          <aside className="relative z-10 w-64 max-w-[82vw]">{navContent}</aside>
        </div>
      )}
    </>
  );
}
