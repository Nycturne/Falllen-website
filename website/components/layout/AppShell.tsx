"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import type { SessionUser } from "@shared/types";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopNav } from "@/components/layout/TopNav";

export function AppShell({
  user,
  discordInviteUrl,
  firebaseReady,
  children,
}: {
  user: SessionUser | null;
  discordInviteUrl: string | null;
  firebaseReady: boolean;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  // Experience 2 (Public Landing Page): full-bleed layout with NO dashboard sidebar.
  const isPublicLanding = pathname === "/" && !user;
  if (isPublicLanding) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen">
      <Sidebar
        user={user}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />
      <div className="flex min-h-screen flex-col lg:pl-64">
        <TopNav
          user={user}
          discordInviteUrl={discordInviteUrl}
          onOpenMenu={() => setMobileOpen(true)}
        />

        {!firebaseReady && (
          <div className="border-b border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 sm:px-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Firebase credentials are not configured in{" "}
                <code className="rounded bg-black/40 px-1 py-0.5 text-amber-100">
                  website/.env.local
                </code>{" "}
                yet. No fabricated data is shown — connect your Firebase project to display live The Fallens clan data.
              </span>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="border-t border-white/[0.06] px-4 py-4 text-center font-tactical text-xs tracking-[0.2em] text-zinc-500 sm:px-6">
          THE FALLENS — ONE CLAN. ONE LEGACY. • POWERED BY CREATIVETHEFALLEN
        </footer>
      </div>
    </div>
  );
}
