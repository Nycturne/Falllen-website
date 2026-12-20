"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, SlidersHorizontal } from "lucide-react";
import type { ClanRank, MemberRecord } from "@shared/types";
import { MemberManagerModal } from "@/components/admin/MemberManagerModal";

export function MemberProfileAdminBar({
  member,
  ranks,
}: {
  member: MemberRecord;
  ranks: ClanRank[];
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <div className="fallen-panel-crimson flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs text-rose-100">
          <ShieldAlert className="h-4 w-4 text-crimson-bright" />
          <span>
            <strong>Bot Owner Controls:</strong> Edit wins, losses (auto win rate), points, rank,
            achievements, Discord roles, and moderation actions.
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-crimson/70 bg-crimson/25 px-4 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-white hover:bg-crimson/40"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Manage Member
        </button>
      </div>

      {open && (
        <MemberManagerModal
          member={member}
          ranks={ranks}
          onClose={() => setOpen(false)}
          onSaved={() => {
            router.refresh();
          }}
          onDeleted={() => {
            router.push("/roster");
            router.refresh();
          }}
        />
      )}
    </>
  );
}
