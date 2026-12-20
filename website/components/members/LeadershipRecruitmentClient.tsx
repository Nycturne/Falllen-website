"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import type { ClanRank, RecruitmentRecord } from "@shared/types";
import { adminFetch } from "@/components/admin/adminApi";
import { Panel } from "@/components/ui/Primitives";
import { formatDateTime } from "@/lib/format";

export function LeadershipRecruitmentClient({
  initialApplications,
  ranks,
  isBotOwner,
}: {
  initialApplications: RecruitmentRecord[];
  ranks: ClanRank[];
  isBotOwner: boolean;
}) {
  const [applications, setApplications] = useState<RecruitmentRecord[]>(initialApplications);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selectedRanks, setSelectedRanks] = useState<Record<string, string>>({});
  const [addToRosterMap, setAddToRosterMap] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const selectableRanks = isBotOwner ? ranks : ranks.filter((r) => r.position >= 7);

  const notify = (kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 5000);
  };

  async function review(app: RecruitmentRecord, status: "approved" | "rejected" | "pending") {
    setBusy(true);
    const res = await adminFetch<{
      application: RecruitmentRecord;
      addedToRoster: boolean;
      assignedRankName: string | null;
    }>("/api/leadership/recruitment", {
      method: "PATCH",
      body: JSON.stringify({
        applicationId: app.applicationId,
        status,
        reviewNote: notes[app.applicationId] ?? app.reviewNote ?? "",
        addToRoster: addToRosterMap[app.applicationId] ?? true,
        assignRankId: selectedRanks[app.applicationId] ?? "wanderer",
      }),
    });
    setBusy(false);
    if (res.ok && res.data) {
      setApplications((prev) =>
        prev.map((a) => (a.applicationId === app.applicationId ? res.data!.application : a)),
      );
      notify(
        "ok",
        status === "approved"
          ? `Accepted ${app.applicantUsername}${res.data.assignedRankName ? ` as ${res.data.assignedRankName}` : ""} (website only — Discord roles untouched).`
          : status === "rejected"
            ? `Denied application from ${app.applicantUsername}.`
            : `Reopened application from ${app.applicantUsername}.`,
      );
    } else {
      notify("err", res.error || "Failed to update application.");
    }
  }

  const inputCls =
    "w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-crimson/70 focus:outline-none";

  const visible = applications.filter((app) => {
    if (filter !== "all" && app.status !== filter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      app.applicantUsername.toLowerCase().includes(q) ||
      app.applicantDiscordId.includes(q) ||
      Object.values(app.answers || {}).some((v) => String(v).toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-5">
      {toast && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs font-medium ${
            toast.kind === "ok"
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
              : "border-crimson/50 bg-crimson/20 text-rose-200"
          }`}
        >
          {toast.text}
        </div>
      )}

      <Panel className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `All (${applications.length})` },
              { id: "pending", label: `Pending (${applications.filter((a) => a.status === "pending").length})` },
              { id: "approved", label: `Accepted (${applications.filter((a) => a.status === "approved").length})` },
              { id: "rejected", label: `Denied (${applications.filter((a) => a.status === "rejected").length})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-lg px-3 py-1.5 font-tactical text-xs font-bold uppercase tracking-wider transition ${
                filter === f.id
                  ? "border border-crimson/60 bg-crimson/25 text-white"
                  : "border border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search applicant..." className={`${inputCls} pl-9`} />
        </div>
      </Panel>

      <div className="space-y-4">
        {visible.length === 0 ? (
          <Panel className="py-10 text-center text-xs text-zinc-500">No matching recruitment applications found.</Panel>
        ) : (
          visible.map((app) => {
            const badge =
              app.status === "approved"
                ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                : app.status === "rejected"
                  ? "border-crimson/55 bg-crimson/20 text-rose-200"
                  : "border-amber-500/45 bg-amber-500/15 text-amber-300";
            return (
              <Panel key={app.applicationId} className="space-y-3 p-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">{app.applicantUsername}</h3>
                      <span className={`rounded border px-2 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider ${badge}`}>
                        {app.status === "approved" ? "Accepted" : app.status === "rejected" ? "Denied" : "Pending"}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                      ID: {app.applicantDiscordId} • Submitted {formatDateTime(app.submittedAt)}
                      {app.reviewedAt ? ` • Reviewed ${formatDateTime(app.reviewedAt)}` : ""}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 rounded-lg border border-white/[0.06] bg-black/30 p-3 sm:grid-cols-2">
                  {Object.entries(app.answers || {}).map(([k, v]) => (
                    <div key={k}>
                      <span className="block font-tactical text-[10px] uppercase tracking-wider text-zinc-500">{k}</span>
                      <p className="mt-0.5 whitespace-pre-wrap text-zinc-200">{v}</p>
                    </div>
                  ))}
                </div>

                {app.reviewNote && (
                  <p className="text-[11px] text-zinc-400">
                    <strong className="text-zinc-300">Review note:</strong> {app.reviewNote}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-2.5 border-t border-white/[0.06] pt-3 lg:grid-cols-12 lg:items-center">
                  <input value={notes[app.applicationId] ?? app.reviewNote ?? ""} onChange={(e) => setNotes((prev) => ({ ...prev, [app.applicationId]: e.target.value }))} placeholder="Optional review note..." className={`${inputCls} lg:col-span-5`} />
                  <select value={selectedRanks[app.applicationId] ?? "wanderer"} onChange={(e) => setSelectedRanks((prev) => ({ ...prev, [app.applicationId]: e.target.value }))} className={`${inputCls} lg:col-span-3`}>
                    {selectableRanks.map((r) => (<option key={r.rankId} value={r.rankId}>Accept as: {r.name}</option>))}
                  </select>
                  <div className="flex flex-wrap items-center justify-end gap-2 lg:col-span-4">
                    <label className="mr-auto flex items-center gap-1.5 text-[11px] text-zinc-400 lg:mr-1">
                      <input type="checkbox" checked={addToRosterMap[app.applicationId] ?? true} onChange={(e) => setAddToRosterMap((prev) => ({ ...prev, [app.applicationId]: e.target.checked }))} />
                      Add to roster
                    </label>
                    {app.status !== "approved" && (
                      <button type="button" disabled={busy} onClick={() => void review(app, "approved")} className="rounded-lg border border-emerald-500/60 bg-emerald-500/20 px-3.5 py-1.5 font-tactical text-xs font-bold uppercase tracking-wider text-emerald-200 hover:bg-emerald-500/35 disabled:opacity-50">Accept</button>
                    )}
                    {app.status !== "rejected" && (
                      <button type="button" disabled={busy} onClick={() => void review(app, "rejected")} className="rounded-lg border border-crimson/60 bg-crimson/20 px-3.5 py-1.5 font-tactical text-xs font-bold uppercase tracking-wider text-rose-200 hover:bg-crimson/40 disabled:opacity-50">Deny</button>
                    )}
                    {app.status !== "pending" && (
                      <button type="button" disabled={busy} onClick={() => void review(app, "pending")} className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-300 hover:text-white disabled:opacity-50">Reopen</button>
                    )}
                  </div>
                </div>
              </Panel>
            );
          })
        )}
      </div>
    </div>
  );
}
