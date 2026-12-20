"use client";

import { useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  Gavel,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Swords,
  Trash2,
  User,
  X,
} from "lucide-react";
import type { ClanRank, CommandActionType, MemberRecord } from "@shared/types";
import { adminFetch } from "@/components/admin/adminApi";
import { Avatar, RankBadge } from "@/components/ui/Primitives";
import { computeWinRate } from "@/lib/stats";
import { formatWinRate } from "@/lib/format";

type ModalTab = "stats" | "identity" | "achievements" | "moderation";

function clampInt(val: string | number, min = 0, max = 1_000_000): number {
  const n = typeof val === "number" ? val : Number.parseInt(val, 10);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export function MemberManagerModal({
  member,
  ranks,
  onClose,
  onSaved,
  onDeleted,
  onNotify,
}: {
  member: MemberRecord;
  ranks: ClanRank[];
  onClose: () => void;
  onSaved: (updated: MemberRecord) => void;
  onDeleted?: (discordId: string) => void;
  onNotify?: (kind: "ok" | "err", text: string) => void;
}) {
  const [tab, setTab] = useState<ModalTab>("stats");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [displayName, setDisplayName] = useState(member.displayName || member.username);
  const [username, setUsername] = useState(member.username);
  const [rankId, setRankId] = useState(member.rankId);
  const [verified, setVerified] = useState(member.verified);
  const [isActive, setIsActive] = useState(member.isActive);
  const [joinDate, setJoinDate] = useState((member.joinDate || "").slice(0, 10));

  const [wins, setWins] = useState(member.wins ?? 0);
  const [losses, setLosses] = useState(member.losses ?? 0);
  const [draws, setDraws] = useState(member.draws ?? 0);
  const [points, setPoints] = useState(member.points ?? 0);
  const [currentStreak, setCurrentStreak] = useState(member.currentStreak ?? 0);
  const [bestStreak, setBestStreak] = useState(member.bestStreak ?? 0);
  const [weeklyWins, setWeeklyWins] = useState(member.weeklyWins ?? 0);
  const [weeklyLosses, setWeeklyLosses] = useState(member.weeklyLosses ?? 0);
  const [weeklyPoints, setWeeklyPoints] = useState(member.weeklyPoints ?? 0);
  const [monthlyWins, setMonthlyWins] = useState(member.monthlyWins ?? 0);
  const [monthlyLosses, setMonthlyLosses] = useState(member.monthlyLosses ?? 0);
  const [monthlyPoints, setMonthlyPoints] = useState(member.monthlyPoints ?? 0);

  const [warningCount, setWarningCount] = useState(member.warningCount ?? 0);
  const [messageCount, setMessageCount] = useState(member.messageCount ?? 0);
  const [voiceMinutes, setVoiceMinutes] = useState(member.voiceMinutes ?? 0);
  const [achievements, setAchievements] = useState<string[]>(member.achievements ?? []);
  const [newAch, setNewAch] = useState("");

  const [modReason, setModReason] = useState("");
  const [timeoutMinutes, setTimeoutMinutes] = useState(60);

  const totalMatches = wins + losses + draws;
  const liveWinRate = useMemo(() => computeWinRate(wins, totalMatches), [wins, totalMatches]);
  const weeklyTotal = weeklyWins + weeklyLosses;
  const weeklyWr = useMemo(() => computeWinRate(weeklyWins, weeklyTotal), [weeklyWins, weeklyTotal]);
  const monthlyTotal = monthlyWins + monthlyLosses;
  const monthlyWr = useMemo(() => computeWinRate(monthlyWins, monthlyTotal), [monthlyWins, monthlyTotal]);

  const showMsg = (kind: "ok" | "err", text: string) => {
    setStatusMsg({ kind, text });
    onNotify?.(kind, text);
  };

  async function handleSaveAll() {
    setBusy(true);
    setStatusMsg(null);
    const res = await adminFetch<MemberRecord>(`/api/admin/members/${member.discordId}`, {
      method: "PATCH",
      body: JSON.stringify({
        displayName: displayName.trim() || member.username,
        username: username.trim() || member.username,
        rankId,
        syncDiscordRole: false,
        verified,
        isActive,
        ...(joinDate ? { joinDate: new Date(`${joinDate}T00:00:00.000Z`).toISOString() } : {}),
        wins,
        losses,
        draws,
        points,
        currentStreak,
        bestStreak: Math.max(bestStreak, currentStreak),
        weeklyWins,
        weeklyLosses,
        weeklyPoints,
        monthlyWins,
        monthlyLosses,
        monthlyPoints,
        warningCount,
        messageCount,
        voiceMinutes,
        achievements,
      }),
    });
    setBusy(false);
    if (res.ok && res.data) {
      showMsg("ok", `Saved! Win Rate recalculated to ${formatWinRate(res.data.winRate)}.`);
      onSaved(res.data);
    } else {
      showMsg("err", res.error || "Failed to save member changes.");
    }
  }

  async function queueAction(
    actionType: CommandActionType,
    payload: Record<string, unknown>,
    confirmText?: string,
  ) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    const res = await adminFetch("/api/admin/commands", {
      method: "POST",
      body: JSON.stringify({
        actionType,
        payload: { discordId: member.discordId, ...payload },
      }),
    });
    setBusy(false);
    if (res.ok) {
      showMsg("ok", `Queued ${actionType} for Creativethefallen.`);
    } else {
      showMsg("err", res.error || `Failed to queue ${actionType}.`);
    }
  }

  async function handleDelete() {
    if (
      !window.confirm(
        `Permanently remove ${member.displayName} (${member.discordId}) from Firebase?`,
      )
    ) {
      return;
    }
    setBusy(true);
    const res = await adminFetch(`/api/admin/members/${member.discordId}`, {
      method: "DELETE",
    });
    setBusy(false);
    if (res.ok) {
      onNotify?.("ok", "Member deleted from Firebase.");
      onDeleted?.(member.discordId);
      onClose();
    } else {
      showMsg("err", res.error || "Failed to delete member.");
    }
  }

  const inputCls =
    "w-full rounded-lg border border-white/10 bg-black/55 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-crimson/70 focus:outline-none";
  const labelCls =
    "mb-1 block font-tactical text-[11px] font-semibold uppercase tracking-wider text-zinc-400";
  const miniBtn =
    "rounded border border-white/15 bg-white/[0.04] p-1.5 text-zinc-200 hover:border-crimson/50 hover:text-white";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Manage ${member.displayName}`}
        className="fallen-panel-crimson flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-crimson/40"
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] bg-black/40 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar src={member.avatarUrl} name={displayName} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-display text-lg font-bold text-white">
                  Manage {displayName}
                </h2>
                <RankBadge name={member.rankName} color={member.rankColor} />
              </div>
              <p className="truncate font-mono text-[11px] text-zinc-500">
                @{member.username} • ID: {member.discordId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 p-2 text-zinc-400 hover:border-crimson/50 hover:text-white"
            aria-label="Close member manager"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto border-b border-white/[0.07] bg-black/25 px-5 py-2">
          {(
            [
              { id: "stats", label: "Wins / Losses & Stats", icon: Swords },
              { id: "identity", label: "Identity & Rank", icon: User },
              { id: "achievements", label: "Achievements & Activity", icon: Award },
              { id: "moderation", label: "Roles & Moderation", icon: Gavel },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-tactical text-xs font-semibold uppercase tracking-wider transition ${
                  tab === t.id
                    ? "border border-crimson/60 bg-crimson/25 text-white"
                    : "border border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {statusMsg && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                statusMsg.kind === "ok"
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                  : "border-crimson/50 bg-crimson/20 text-rose-200"
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          {tab === "stats" && (
            <div className="space-y-5">
              <div className="rounded-xl border border-crimson/35 bg-gradient-to-br from-crimson/15 via-black/45 to-black/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-tactical text-[11px] font-bold uppercase tracking-[0.22em] text-crimson-bright">
                      Live Auto-Calculated Win Rate
                    </p>
                    <p className="mt-1 font-tactical text-4xl font-bold text-white">
                      {formatWinRate(liveWinRate)}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {wins} Wins ÷ {totalMatches} Total Matches ({wins}W • {losses}L • {draws}D)
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setWins((v) => v + 1);
                        setWeeklyWins((v) => v + 1);
                        setMonthlyWins((v) => v + 1);
                        setPoints((v) => v + 25);
                        setWeeklyPoints((v) => v + 25);
                        setMonthlyPoints((v) => v + 25);
                        const nextStreak = currentStreak + 1;
                        setCurrentStreak(nextStreak);
                        setBestStreak((b) => Math.max(b, nextStreak));
                      }}
                      className="rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 font-tactical text-xs font-bold uppercase text-emerald-300 hover:bg-emerald-500/25"
                    >
                      +1 Win (+25 Pts)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLosses((v) => v + 1);
                        setWeeklyLosses((v) => v + 1);
                        setMonthlyLosses((v) => v + 1);
                        setCurrentStreak(0);
                      }}
                      className="rounded-lg border border-crimson/55 bg-crimson/15 px-3 py-1.5 font-tactical text-xs font-bold uppercase text-rose-200 hover:bg-crimson/30"
                    >
                      +1 Loss
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraws((v) => v + 1)}
                      className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 font-tactical text-xs font-bold uppercase text-zinc-200 hover:border-white/30"
                    >
                      +1 Draw
                    </button>
                  </div>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-crimson via-rose-500 to-emerald-400 transition-all duration-200"
                    style={{ width: `${Math.min(100, Math.max(0, liveWinRate))}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className={labelCls}>Wins</label>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => setWins((v) => Math.max(0, v - 1))} className={miniBtn}><Minus className="h-3.5 w-3.5" /></button>
                    <input type="number" min={0} value={wins} onChange={(e) => setWins(clampInt(e.target.value, 0, 100000))} className={`${inputCls} text-center font-tactical font-bold text-emerald-400`} />
                    <button type="button" onClick={() => setWins((v) => v + 1)} className={miniBtn}><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Losses</label>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => setLosses((v) => Math.max(0, v - 1))} className={miniBtn}><Minus className="h-3.5 w-3.5" /></button>
                    <input type="number" min={0} value={losses} onChange={(e) => setLosses(clampInt(e.target.value, 0, 100000))} className={`${inputCls} text-center font-tactical font-bold text-rose-400`} />
                    <button type="button" onClick={() => setLosses((v) => v + 1)} className={miniBtn}><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Draws</label>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => setDraws((v) => Math.max(0, v - 1))} className={miniBtn}><Minus className="h-3.5 w-3.5" /></button>
                    <input type="number" min={0} value={draws} onChange={(e) => setDraws(clampInt(e.target.value, 0, 100000))} className={`${inputCls} text-center font-tactical font-bold text-zinc-200`} />
                    <button type="button" onClick={() => setDraws((v) => v + 1)} className={miniBtn}><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className={labelCls}>Competitive Points</label>
                  <input type="number" min={0} value={points} onChange={(e) => setPoints(clampInt(e.target.value, 0, 1000000))} className={`${inputCls} font-tactical font-bold text-crimson-bright`} />
                </div>
                <div>
                  <label className={labelCls}>Current Win Streak</label>
                  <input type="number" min={0} value={currentStreak} onChange={(e) => setCurrentStreak(clampInt(e.target.value, 0, 10000))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Best Win Streak</label>
                  <input type="number" min={0} value={bestStreak} onChange={(e) => setBestStreak(clampInt(e.target.value, 0, 10000))} className={inputCls} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-tactical text-xs font-bold uppercase text-zinc-200">Monthly Stats</span>
                    <span className="font-tactical text-xs text-crimson-bright">WR: {formatWinRate(monthlyWr)}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div><label className="text-[10px] text-zinc-500">Wins</label><input type="number" min={0} value={monthlyWins} onChange={(e) => setMonthlyWins(clampInt(e.target.value, 0, 100000))} className={inputCls} /></div>
                    <div><label className="text-[10px] text-zinc-500">Losses</label><input type="number" min={0} value={monthlyLosses} onChange={(e) => setMonthlyLosses(clampInt(e.target.value, 0, 100000))} className={inputCls} /></div>
                    <div><label className="text-[10px] text-zinc-500">Points</label><input type="number" min={0} value={monthlyPoints} onChange={(e) => setMonthlyPoints(clampInt(e.target.value, 0, 1000000))} className={inputCls} /></div>
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-tactical text-xs font-bold uppercase text-zinc-200">Weekly Stats</span>
                    <span className="font-tactical text-xs text-crimson-bright">WR: {formatWinRate(weeklyWr)}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div><label className="text-[10px] text-zinc-500">Wins</label><input type="number" min={0} value={weeklyWins} onChange={(e) => setWeeklyWins(clampInt(e.target.value, 0, 100000))} className={inputCls} /></div>
                    <div><label className="text-[10px] text-zinc-500">Losses</label><input type="number" min={0} value={weeklyLosses} onChange={(e) => setWeeklyLosses(clampInt(e.target.value, 0, 100000))} className={inputCls} /></div>
                    <div><label className="text-[10px] text-zinc-500">Points</label><input type="number" min={0} value={weeklyPoints} onChange={(e) => setWeeklyPoints(clampInt(e.target.value, 0, 1000000))} className={inputCls} /></div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMonthlyWins(wins);
                    setMonthlyLosses(losses);
                    setMonthlyPoints(points);
                    setWeeklyWins(wins);
                    setWeeklyLosses(losses);
                    setWeeklyPoints(points);
                  }}
                  className="rounded-lg border border-white/15 bg-white/[0.03] px-3 py-1.5 text-[11px] text-zinc-300 hover:border-crimson/50 hover:text-white"
                >
                  Copy All-Time → Monthly & Weekly
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm("Reset all competitive stats for this member to 0?")) return;
                    setWins(0);
                    setLosses(0);
                    setDraws(0);
                    setPoints(0);
                    setCurrentStreak(0);
                    setBestStreak(0);
                    setWeeklyWins(0);
                    setWeeklyLosses(0);
                    setWeeklyPoints(0);
                    setMonthlyWins(0);
                    setMonthlyLosses(0);
                    setMonthlyPoints(0);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.03] px-3 py-1.5 text-[11px] text-zinc-300 hover:border-crimson/50 hover:text-rose-200"
                >
                  <RotateCcw className="h-3 w-3" /> Reset All Stats
                </button>
              </div>
            </div>
          )}

          {tab === "identity" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div><label className={labelCls}>Display Name</label><input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Username</label><input value={username} onChange={(e) => setUsername(e.target.value)} className={inputCls} /></div>
                <div>
                  <label className={labelCls}>Clan Rank</label>
                  <select value={rankId} onChange={(e) => setRankId(e.target.value)} className={inputCls}>
                    {ranks.map((r) => (<option key={r.rankId} value={r.rankId}>#{r.position} — {r.name}</option>))}
                  </select>
                </div>
                <div><label className={labelCls}>Join Date</label><input type="date" value={joinDate} onChange={(e) => setJoinDate(e.target.value)} className={inputCls} /></div>
              </div>
              <div className="flex flex-wrap gap-5 pt-2 text-xs text-zinc-200">
                <label className="flex items-center gap-2"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} /> Verified Clan Member</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Active Status</label>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-[11px] text-zinc-300">
                <strong>Manual Website Role Policy:</strong> Changing a member&apos;s role here updates the website and Firebase immediately. The Discord bot will <strong>never</strong> automatically add or remove Discord roles.
              </div>
            </div>
          )}

          {tab === "achievements" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div><label className={labelCls}>Warnings Count</label><input type="number" min={0} value={warningCount} onChange={(e) => setWarningCount(clampInt(e.target.value, 0, 10000))} className={inputCls} /></div>
                <div><label className={labelCls}>Messages Sent</label><input type="number" min={0} value={messageCount} onChange={(e) => setMessageCount(clampInt(e.target.value, 0, 10000000))} className={inputCls} /></div>
                <div><label className={labelCls}>Voice Minutes</label><input type="number" min={0} value={voiceMinutes} onChange={(e) => setVoiceMinutes(clampInt(e.target.value, 0, 10000000))} className={inputCls} /></div>
              </div>
              <div>
                <label className={labelCls}>Achievements / Badges</label>
                <div className="flex gap-2">
                  <input
                    value={newAch}
                    onChange={(e) => setNewAch(e.target.value)}
                    placeholder="e.g. Tournament MVP, Season 1 Champion"
                    className={inputCls}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const trimmed = newAch.trim();
                        if (trimmed && !achievements.includes(trimmed)) {
                          setAchievements([...achievements, trimmed]);
                          setNewAch("");
                        }
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = newAch.trim();
                      if (trimmed && !achievements.includes(trimmed)) {
                        setAchievements([...achievements, trimmed]);
                        setNewAch("");
                      }
                    }}
                    className="shrink-0 rounded-lg border border-crimson/60 bg-crimson/20 px-4 py-2 font-tactical text-xs font-bold uppercase text-white hover:bg-crimson/35"
                  >
                    Add
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {achievements.length === 0 && <p className="text-xs text-zinc-500">No achievements assigned yet.</p>}
                  {achievements.map((ach) => (
                    <span key={ach} className="inline-flex items-center gap-1.5 rounded-md border border-crimson/40 bg-crimson/15 px-2.5 py-1 font-tactical text-xs font-semibold text-rose-200">
                      {ach}
                      <button type="button" onClick={() => setAchievements(achievements.filter((a) => a !== ach))} className="text-rose-300 hover:text-white"><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "moderation" && (
            <div className="space-y-5">
              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                  <Shield className="h-4 w-4 text-crimson-bright" />
                  Verification & Manual Role Policy
                </div>
                <p className="text-[11px] text-zinc-400">
                  Roles are managed <strong>manually</strong> on the Identity &amp; Rank tab (website/Firebase only). The bot is disabled from automatically adding or removing Discord roles.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => void queueAction(verified ? "UNVERIFY_MEMBER" : "VERIFY_MEMBER", {})} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 font-tactical text-xs font-bold uppercase text-zinc-200">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {verified ? "Unverify" : "Verify"}
                  </button>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                  <Gavel className="h-4 w-4 text-crimson-bright" />
                  Moderation Actions (Queued Securely)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input value={modReason} onChange={(e) => setModReason(e.target.value)} placeholder="Reason for action..." className={`${inputCls} sm:col-span-2`} />
                  <select value={timeoutMinutes} onChange={(e) => setTimeoutMinutes(Number(e.target.value))} className={inputCls}>
                    <option value={10}>Timeout: 10 min</option>
                    <option value={60}>Timeout: 1 hour</option>
                    <option value={1440}>Timeout: 24 hours</option>
                    <option value={10080}>Timeout: 7 days</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => void queueAction("WARN_MEMBER", { reason: modReason || "Issued from Control Center" })} className="rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 font-tactical text-xs font-bold uppercase text-amber-300">Warn</button>
                  <button type="button" disabled={busy} onClick={() => void queueAction("TIMEOUT_MEMBER", { reason: modReason || "Timed out from Control Center", durationSeconds: timeoutMinutes * 60 })} className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 font-tactical text-xs font-bold uppercase text-amber-200">Timeout</button>
                  <button type="button" disabled={busy} onClick={() => void queueAction("UNTIMEOUT_MEMBER", { reason: modReason || "Timeout lifted" })} className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 font-tactical text-xs font-bold uppercase text-zinc-200">Untimeout</button>
                  <button type="button" disabled={busy} onClick={() => void queueAction("KICK_MEMBER", { reason: modReason || "Kicked from Control Center" }, `Kick ${displayName} from Discord?`)} className="rounded-lg border border-crimson/50 bg-crimson/15 px-3 py-1.5 font-tactical text-xs font-bold uppercase text-rose-200">Kick</button>
                  <button type="button" disabled={busy} onClick={() => void queueAction("BAN_MEMBER", { reason: modReason || "Banned from Control Center" }, `BAN ${displayName} from Discord?`)} className="rounded-lg border border-crimson/80 bg-crimson/30 px-3 py-1.5 font-tactical text-xs font-bold uppercase text-white">Ban</button>
                  <button type="button" disabled={busy} onClick={() => void queueAction("UNBAN_MEMBER", { reason: modReason || "Unbanned from Control Center" })} className="rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3 py-1.5 font-tactical text-xs font-bold uppercase text-emerald-300">Unban</button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-crimson/35 bg-crimson/10 p-4">
                <p className="text-xs text-rose-200">Remove this member record permanently from Firebase Cloud Firestore.</p>
                <button type="button" disabled={busy} onClick={() => void handleDelete()} className="inline-flex items-center gap-1.5 rounded-lg border border-crimson/70 bg-crimson/25 px-3 py-1.5 font-tactical text-xs font-bold uppercase text-white hover:bg-crimson/45">
                  <Trash2 className="h-3.5 w-3.5" /> Delete Member
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-black/45 px-5 py-3.5">
          <p className="text-[11px] text-zinc-400">
            Preview: <strong className="text-emerald-400">{wins}W</strong> /{" "}
            <strong className="text-rose-400">{losses}L</strong> /{" "}
            <strong className="text-zinc-200">{draws}D</strong> →{" "}
            <strong className="text-white">{formatWinRate(liveWinRate)}</strong> •{" "}
            <strong className="text-crimson-bright">{points} pts</strong>
          </p>
          <div className="flex gap-2.5">
            <button type="button" onClick={onClose} className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-300 hover:text-white">
              Close
            </button>
            <button type="button" disabled={busy} onClick={() => void handleSaveAll()} className="inline-flex items-center gap-2 rounded-lg border border-crimson/80 bg-crimson/30 px-5 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-white hover:bg-crimson/45 disabled:opacity-50">
              <Save className="h-3.5 w-3.5" />
              {busy ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
