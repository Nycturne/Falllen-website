"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Award,
  Bot,
  Database,
  FileText,
  Gavel,
  LayoutDashboard,
  Megaphone,
  Pin,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Swords,
  Trash2,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import type {
  AdminLogRecord,
  AnnouncementCategory,
  AnnouncementRecord,
  BotStatusRecord,
  ClanRank,
  CommandActionType,
  MatchRecord,
  MatchResult,
  MatchType,
  MemberRecord,
  ModerationRecord,
  RecruitmentRecord,
  ServerConfigRecord,
  SystemCommandRecord,
} from "@shared/types";
import { adminFetch } from "@/components/admin/adminApi";
import { MemberManagerModal } from "@/components/admin/MemberManagerModal";
import { Panel, RankBadge, SectionHeader, StatCard } from "@/components/ui/Primitives";
import { computeWinRate } from "@/lib/stats";
import { formatDateTime, formatUptime, formatWinRate } from "@/lib/format";

type TabId =
  | "overview"
  | "members"
  | "staff"
  | "ranks"
  | "matches"
  | "leaderboard"
  | "announcements"
  | "recruitment"
  | "bot"
  | "moderation"
  | "config"
  | "sync"
  | "bot_logs"
  | "audit";

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "members", label: "Members", icon: Users },
  { id: "staff", label: "Staff", icon: Shield },
  { id: "ranks", label: "Ranks", icon: Award },
  { id: "matches", label: "Matches", icon: Swords },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "recruitment", label: "Recruitment", icon: UserCheck },
  { id: "bot", label: "Bot Control", icon: Bot },
  { id: "moderation", label: "Moderation", icon: Gavel },
  { id: "config", label: "Server Config", icon: Settings },
  { id: "sync", label: "Firebase Sync", icon: Database },
  { id: "bot_logs", label: "Bot Logs", icon: FileText },
  { id: "audit", label: "Audit Logs", icon: ScrollText },
];

interface OverviewPayload {
  envStatus: {
    firebaseConfigured: boolean;
    discordOAuthConfigured: boolean;
    botOwnerConfigured: boolean;
    sessionSecretConfigured: boolean;
    guildIdConfigured: boolean;
    missingVars: string[];
  };
  counts: {
    members: number;
    matches: number;
    announcements: number;
    moderation: number;
    pendingRecruitment: number;
    pendingCommands: number;
  };
  botStatus: BotStatusRecord | null;
  recentCommands: SystemCommandRecord[];
}

export function BotOwnerControlClient({ ownerId }: { ownerId: string }) {
  const [tab, setTab] = useState<TabId>("overview");
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [ranks, setRanks] = useState<ClanRank[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [recruitment, setRecruitment] = useState<RecruitmentRecord[]>([]);
  const [commands, setCommands] = useState<SystemCommandRecord[]>([]);
  const [config, setConfig] = useState<ServerConfigRecord | null>(null);
  const [adminLogs, setAdminLogs] = useState<AdminLogRecord[]>([]);
  const [modLogs, setModLogs] = useState<ModerationRecord[]>([]);

  // Full Member Management Modal & Inline Stats Editor state
  const [selectedMember, setSelectedMember] = useState<MemberRecord | null>(null);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberRankFilter, setMemberRankFilter] = useState("all");
  const [inlineDrafts, setInlineDrafts] = useState<Record<string, { wins: number; losses: number; draws: number; points: number }>>({});

  // Recruitment review state
  const [appFilter, setAppFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [appSearch, setAppSearch] = useState("");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewRanks, setReviewRanks] = useState<Record<string, string>>({});
  const [reviewAddToRoster, setReviewAddToRoster] = useState<Record<string, boolean>>({});

  async function handleReviewApplication(
    app: RecruitmentRecord,
    status: "approved" | "rejected" | "pending",
  ) {
    setBusy(true);
    const note = reviewNotes[app.applicationId] ?? app.reviewNote ?? "";
    const assignRankId = reviewRanks[app.applicationId] ?? "wanderer";
    const addToRoster = reviewAddToRoster[app.applicationId] ?? true;

    const res = await adminFetch<{
      application: RecruitmentRecord;
      addedToRoster: boolean;
      assignedRankName: string | null;
    }>("/api/admin/recruitment", {
      method: "PATCH",
      body: JSON.stringify({
        applicationId: app.applicationId,
        status,
        reviewNote: note,
        addToRoster,
        assignRankId,
      }),
    });
    setBusy(false);
    if (res.ok && res.data) {
      setRecruitment((prev) =>
        prev.map((a) => (a.applicationId === app.applicationId ? res.data!.application : a)),
      );
      if (status === "approved") {
        notify(
          "ok",
          res.data.addedToRoster
            ? `Accepted ${app.applicantUsername} & added to website roster as ${res.data.assignedRankName} (no Discord roles altered).`
            : `Accepted ${app.applicantUsername}.`,
        );
      } else if (status === "rejected") {
        notify("ok", `Denied application from ${app.applicantUsername}.`);
      } else {
        notify("ok", `Reopened application from ${app.applicantUsername}.`);
      }
      void refreshAll();
    } else {
      notify("err", res.error || "Failed to update application.");
    }
  }

  async function handleDeleteApplication(app: RecruitmentRecord) {
    if (!window.confirm(`Permanently delete application from ${app.applicantUsername}?`)) return;
    setBusy(true);
    const res = await adminFetch(
      `/api/admin/recruitment?applicationId=${encodeURIComponent(app.applicationId)}`,
      { method: "DELETE" },
    );
    setBusy(false);
    if (res.ok) {
      setRecruitment((prev) => prev.filter((a) => a.applicationId !== app.applicationId));
      notify("ok", "Application deleted.");
    } else {
      notify("err", res.error || "Failed to delete application.");
    }
  }

  const getDraft = (m: MemberRecord) =>
    inlineDrafts[m.discordId] ?? {
      wins: m.wins ?? 0,
      losses: m.losses ?? 0,
      draws: m.draws ?? 0,
      points: m.points ?? 0,
    };

  const setDraftField = (
    m: MemberRecord,
    field: "wins" | "losses" | "draws" | "points",
    raw: string,
  ) => {
    const val = Math.max(0, Number.parseInt(raw, 10) || 0);
    setInlineDrafts((prev) => ({
      ...prev,
      [m.discordId]: {
        ...getDraft(m),
        [field]: val,
      },
    }));
  };

  async function saveInlineStats(m: MemberRecord) {
    const draft = inlineDrafts[m.discordId];
    if (!draft) return;
    setBusy(true);
    const res = await adminFetch<MemberRecord>(`/api/admin/members/${m.discordId}`, {
      method: "PATCH",
      body: JSON.stringify(draft),
    });
    setBusy(false);
    if (res.ok && res.data) {
      setMembers((prev) => prev.map((row) => (row.discordId === m.discordId ? res.data! : row)));
      setInlineDrafts((prev) => {
        const next = { ...prev };
        delete next[m.discordId];
        return next;
      });
      notify("ok", `Updated ${m.displayName}: ${res.data.wins}W / ${res.data.losses}L → ${formatWinRate(res.data.winRate)} WR`);
    } else {
      notify("err", res.error || "Failed to save stats.");
    }
  }

  // Forms
  const [newMember, setNewMember] = useState({ discordId: "", username: "", rankId: "wanderer" });
  const [newMatch, setNewMatch] = useState({
    opponent: "",
    matchType: "Clan War" as MatchType,
    finalScore: "",
    result: "win" as MatchResult,
    pointsAwarded: 25,
    playerIdsRaw: "",
    notes: "",
  });
  const [newAnn, setNewAnn] = useState({
    title: "",
    description: "",
    category: "General" as AnnouncementCategory,
    pinned: false,
    publishToDiscord: true,
    publishToAnnouncementChannel: true,
    publishToStaffChannel: true,
  });
  const [newRank, setNewRank] = useState({
    rankId: "",
    name: "",
    color: "#DC2626",
    position: 10,
    discordRoleId: "",
    description: "",
    isStaffTitle: false,
  });
  const [modForm, setModForm] = useState({
    actionType: "WARN_MEMBER" as CommandActionType,
    targetId: "",
    reason: "",
    durationSeconds: 600,
  });

  const notify = (kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 5000);
  };

  const refreshAll = useCallback(async () => {
    const [ov, mb, rk, mt, an, rc, cm, cf, lg] = await Promise.all([
      adminFetch<OverviewPayload>("/api/admin/overview"),
      adminFetch<MemberRecord[]>("/api/admin/members"),
      adminFetch<ClanRank[]>("/api/admin/ranks"),
      adminFetch<MatchRecord[]>("/api/admin/matches"),
      adminFetch<AnnouncementRecord[]>("/api/admin/announcements"),
      adminFetch<RecruitmentRecord[]>("/api/admin/recruitment"),
      adminFetch<SystemCommandRecord[]>("/api/admin/commands"),
      adminFetch<ServerConfigRecord>("/api/admin/config"),
      adminFetch<{ adminLogs: AdminLogRecord[]; moderationLogs: ModerationRecord[] }>("/api/admin/logs"),
    ]);
    if (ov.ok && ov.data) setOverview(ov.data);
    if (mb.ok && mb.data) setMembers(mb.data);
    if (rk.ok && rk.data) setRanks(rk.data);
    if (mt.ok && mt.data) setMatches(mt.data);
    if (an.ok && an.data) setAnnouncements(an.data);
    if (rc.ok && rc.data) setRecruitment(rc.data);
    if (cm.ok && cm.data) setCommands(cm.data);
    if (cf.ok && cf.data) setConfig(cf.data);
    if (lg.ok && lg.data) {
      setAdminLogs(lg.data.adminLogs);
      setModLogs(lg.data.moderationLogs);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  async function queueCommand(actionType: CommandActionType, payload: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    const res = await adminFetch<SystemCommandRecord>("/api/admin/commands", {
      method: "POST",
      body: JSON.stringify({ actionType, payload }),
    });
    setBusy(false);
    if (res.ok) {
      notify("ok", `Queued ${actionType} command for Creativethefallen.`);
      void refreshAll();
    } else {
      notify("err", res.error || "Failed to queue command.");
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await adminFetch<MemberRecord>("/api/admin/members", {
      method: "POST",
      body: JSON.stringify(newMember),
    });
    setBusy(false);
    if (res.ok) {
      setNewMember({ discordId: "", username: "", rankId: "wanderer" });
      notify("ok", "Member added to Firebase.");
      void refreshAll();
    } else {
      notify("err", res.error || "Failed to add member.");
    }
  }

  async function handleUpdateMember(discordId: string, patch: Record<string, unknown>) {
    setBusy(true);
    const res = await adminFetch<MemberRecord>(`/api/admin/members/${discordId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    setBusy(false);
    if (res.ok) {
      notify("ok", "Member updated and synchronized.");
      void refreshAll();
    } else {
      notify("err", res.error || "Update failed.");
    }
  }

  async function handleDeleteMember(discordId: string, username: string) {
    if (!window.confirm(`Permanently remove ${username} (${discordId}) from Firebase?`)) return;
    setBusy(true);
    const res = await adminFetch(`/api/admin/members/${discordId}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) {
      notify("ok", "Member removed.");
      void refreshAll();
    } else {
      notify("err", res.error || "Delete failed.");
    }
  }

  async function handleAddMatch(e: React.FormEvent) {
    e.preventDefault();
    const playerIds = newMatch.playerIdsRaw
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setBusy(true);
    const res = await adminFetch<MatchRecord>("/api/admin/matches", {
      method: "POST",
      body: JSON.stringify({
        matchDate: new Date().toISOString(),
        opponent: newMatch.opponent,
        matchType: newMatch.matchType,
        finalScore: newMatch.finalScore,
        result: newMatch.result,
        pointsAwarded: Number(newMatch.pointsAwarded),
        playerIds,
        notes: newMatch.notes,
        verificationStatus: "verified",
      }),
    });
    setBusy(false);
    if (res.ok) {
      setNewMatch({ opponent: "", matchType: "Clan War", finalScore: "", result: "win", pointsAwarded: 25, playerIdsRaw: "", notes: "" });
      notify("ok", "Verified match recorded. Member stats and leaderboard updated.");
      void refreshAll();
    } else {
      notify("err", res.error || "Failed to record match.");
    }
  }

  async function handleDeleteMatch(matchId: string) {
    if (!window.confirm(`Delete match ${matchId}?`)) return;
    const res = await adminFetch(`/api/admin/matches/${matchId}`, { method: "DELETE" });
    if (res.ok) {
      notify("ok", "Match deleted.");
      void refreshAll();
    } else notify("err", res.error || "Failed to delete match.");
  }

  async function handleCreateAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await adminFetch<AnnouncementRecord>("/api/admin/announcements", {
      method: "POST",
      body: JSON.stringify({
        ...newAnn,
        publishToDiscord: newAnn.publishToAnnouncementChannel || newAnn.publishToStaffChannel,
      }),
    });
    setBusy(false);
    if (res.ok) {
      const sentCount = res.data?.discordChannelIds?.length ?? (res.data?.publishedToDiscord ? 1 : 0);
      const wantedCount =
        (newAnn.publishToAnnouncementChannel ? 1 : 0) + (newAnn.publishToStaffChannel ? 1 : 0);
      setNewAnn({
        title: "",
        description: "",
        category: "General",
        pinned: false,
        publishToDiscord: true,
        publishToAnnouncementChannel: true,
        publishToStaffChannel: true,
      });
      notify(
        "ok",
        wantedCount > 0
          ? `Announcement published (${sentCount}/${wantedCount} Discord channels sent).`
          : "Announcement published on website.",
      );
      void refreshAll();
    } else notify("err", res.error || "Failed to publish announcement.");
  }

  async function handleSaveRank(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await adminFetch<ClanRank>("/api/admin/ranks", {
      method: "POST",
      body: JSON.stringify({
        rankId: newRank.rankId,
        name: newRank.name,
        color: newRank.color,
        position: Number(newRank.position),
        discordRoleId: newRank.discordRoleId.trim() || null,
        description: newRank.description,
        isStaffTitle: newRank.isStaffTitle,
      }),
    });
    setBusy(false);
    if (res.ok) {
      notify("ok", "Rank saved.");
      void refreshAll();
    } else notify("err", res.error || "Failed to save rank.");
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    setBusy(true);
    const res = await adminFetch<ServerConfigRecord>("/api/admin/config", {
      method: "PATCH",
      body: JSON.stringify({
        clanName: config.clanName,
        clanTag: config.clanTag,
        clanDescription: config.clanDescription,
        clanRankingLabel: config.clanRankingLabel,
        welcomeChannelId: config.welcomeChannelId || null,
        goodbyeChannelId: config.goodbyeChannelId || null,
        announcementChannelId: config.announcementChannelId || null,
        staffAnnouncementChannelId: config.staffAnnouncementChannelId || null,
        modLogChannelId: config.modLogChannelId || null,
        memberLogChannelId: config.memberLogChannelId || null,
        recruitmentChannelId: config.recruitmentChannelId || null,
        verifiedRoleId: config.verifiedRoleId || null,
        autoAssignRoleId: config.autoAssignRoleId || null,
        welcomeMessageTemplate: config.welcomeMessageTemplate,
        goodbyeMessageTemplate: config.goodbyeMessageTemplate,
        syncDiscordAnnouncementsToWeb: config.syncDiscordAnnouncementsToWeb,
        autoMod: config.autoMod,
        modules: config.modules,
      }),
    });
    setBusy(false);
    if (res.ok) {
      notify("ok", "Server configuration saved and queued for Creativethefallen.");
      void refreshAll();
    } else notify("err", res.error || "Failed to save config.");
  }

  async function handleInitializeSync() {
    setBusy(true);
    const res = await adminFetch<{ ranksInitialized: number; syncCommandId: string }>("/api/admin/sync", {
      method: "POST",
    });
    setBusy(false);
    if (res.ok && res.data) {
      notify("ok", `Initialized ${res.data.ranksInitialized} ranks and queued member sync (${res.data.syncCommandId}).`);
      void refreshAll();
    } else notify("err", res.error || "Sync failed.");
  }

  const staffMembers = members.filter((m) => m.rankPosition <= 6);
  const inputCls = "w-full rounded-lg border border-white/10 bg-black/45 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-crimson/60 focus:outline-none";
  const btnPrimary = "inline-flex items-center justify-center gap-2 rounded-lg border border-crimson/70 bg-crimson/25 px-4 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-white transition hover:bg-crimson/40 disabled:opacity-50";
  const btnGhost = "inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.03] px-3 py-1.5 font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-200 hover:border-crimson/50 hover:text-white disabled:opacity-50";

  return (
    <div className="space-y-6">
      <div className="fallen-panel-crimson flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-crimson/50 bg-crimson/20 text-crimson-bright">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <p className="font-tactical text-xs font-bold uppercase tracking-[0.26em] text-crimson-bright">
              Exclusive Bot Owner Authority
            </p>
            <h1 className="font-display text-2xl font-bold text-white">Bot Owner Control Center</h1>
            <p className="mt-0.5 font-mono text-xs text-zinc-400">Verified Owner ID: {ownerId}</p>
          </div>
        </div>
        <button type="button" onClick={() => void refreshAll()} className={btnGhost} disabled={busy}>
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {toast && (
        <div className={`rounded-lg border px-4 py-3 text-xs font-medium ${toast.kind === "ok" ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200" : "border-crimson/50 bg-crimson/20 text-rose-200"}`}>
          {toast.text}
        </div>
      )}

      {/* Horizontal Scroll Tab Bar */}
      <div className="fallen-panel flex gap-1.5 overflow-x-auto rounded-xl p-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 font-tactical text-xs font-semibold uppercase tracking-wider transition ${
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

      {/* 1. OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Members" value={overview?.counts.members ?? 0} icon={<Users className="h-5 w-5" />} />
            <StatCard label="Matches" value={overview?.counts.matches ?? 0} icon={<Swords className="h-5 w-5" />} />
            <StatCard label="Pending Apps" value={overview?.counts.pendingRecruitment ?? 0} icon={<UserCheck className="h-5 w-5" />} />
            <StatCard label="Pending Cmds" value={overview?.counts.pendingCommands ?? 0} highlight icon={<Activity className="h-5 w-5" />} />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Panel>
              <SectionHeader title="Environment Readiness" subtitle="Server-side secret checks (no values exposed)" />
              <div className="space-y-2 text-xs">
                {[
                  ["Firebase Admin SDK", overview?.envStatus.firebaseConfigured],
                  ["Discord OAuth2", overview?.envStatus.discordOAuthConfigured],
                  ["BOT_OWNER_DISCORD_ID", overview?.envStatus.botOwnerConfigured],
                  ["SESSION_SECRET", overview?.envStatus.sessionSecretConfigured],
                  ["DISCORD_GUILD_ID", overview?.envStatus.guildIdConfigured],
                ].map(([label, okFlag]) => (
                  <div key={String(label)} className="flex items-center justify-between rounded-lg bg-white/[0.02] px-3 py-2">
                    <span className="text-zinc-300">{String(label)}</span>
                    <span className={okFlag ? "font-semibold text-emerald-400" : "font-semibold text-amber-400"}>
                      {okFlag ? "Configured" : "Missing"}
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
            <Panel>
              <SectionHeader title="Creativethefallen Heartbeat" subtitle="Live runtime document from bot_status/runtime" />
              {overview?.botStatus ? (
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between"><dt className="text-zinc-400">Status</dt><dd className={overview.botStatus.online ? "text-emerald-400 font-semibold" : "text-rose-400"}>{overview.botStatus.online ? "Online" : "Offline"}</dd></div>
                  <div className="flex justify-between"><dt className="text-zinc-400">Latency</dt><dd className="text-white">{overview.botStatus.latencyMs} ms</dd></div>
                  <div className="flex justify-between"><dt className="text-zinc-400">Uptime</dt><dd className="text-white">{formatUptime(overview.botStatus.uptimeSeconds)}</dd></div>
                  <div className="flex justify-between"><dt className="text-zinc-400">Guild Members</dt><dd className="text-white">{overview.botStatus.memberCount}</dd></div>
                  <div className="flex justify-between"><dt className="text-zinc-400">Last Heartbeat</dt><dd className="text-zinc-300">{formatDateTime(overview.botStatus.lastHeartbeat)}</dd></div>
                </dl>
              ) : (
                <p className="text-xs text-zinc-500">Waiting for first heartbeat from the Python Discord bot.</p>
              )}
            </Panel>
          </div>
        </div>
      )}

      {/* 2. MEMBERS */}
      {tab === "members" && (
        <div className="space-y-6">
          <Panel>
            <SectionHeader title="Add Member" subtitle="Register a member of The Fallens in Firebase (manual role assignment only — bot will not alter Discord roles)" />
            <form onSubmit={handleAddMember} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input required placeholder="Discord ID (17-20 digits)" value={newMember.discordId} onChange={(e) => setNewMember({ ...newMember, discordId: e.target.value })} className={inputCls} />
              <input required placeholder="Username" value={newMember.username} onChange={(e) => setNewMember({ ...newMember, username: e.target.value })} className={inputCls} />
              <select value={newMember.rankId} onChange={(e) => setNewMember({ ...newMember, rankId: e.target.value })} className={inputCls}>
                {ranks.map((r) => (<option key={r.rankId} value={r.rankId}>{r.name}</option>))}
              </select>
              <button type="submit" disabled={busy} className={btnPrimary}>Add Member</button>
            </form>
          </Panel>

          <Panel>
            <SectionHeader
              title="Manage Roster"
              subtitle="Edit Wins, Losses & Points directly (Win Rate auto-calculates live) or click Manage for full control"
            />
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search name, username, or Discord ID..."
                  className={`${inputCls} pl-9`}
                />
              </div>
              <select
                value={memberRankFilter}
                onChange={(e) => setMemberRankFilter(e.target.value)}
                className={inputCls}
              >
                <option value="all">All Ranks ({members.length})</option>
                {ranks.map((r) => (
                  <option key={r.rankId} value={r.rankId}>{r.name}</option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] font-tactical uppercase tracking-wider text-zinc-400">
                    <th className="py-2 pr-3">Member</th>
                    <th className="py-2 pr-3">Rank</th>
                    <th className="py-2 pr-2 text-center">Wins</th>
                    <th className="py-2 pr-2 text-center">Losses</th>
                    <th className="py-2 pr-2 text-center">Win Rate</th>
                    <th className="py-2 pr-2 text-center">Points</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {members
                    .filter((m) => {
                      const q = memberSearch.trim().toLowerCase();
                      if (
                        q &&
                        !m.username.toLowerCase().includes(q) &&
                        !(m.displayName ?? "").toLowerCase().includes(q) &&
                        !m.discordId.includes(q)
                      ) {
                        return false;
                      }
                      if (memberRankFilter !== "all" && m.rankId !== memberRankFilter) return false;
                      return true;
                    })
                    .map((m) => {
                      const draft = getDraft(m);
                      const isDirty = Boolean(inlineDrafts[m.discordId]);
                      const liveWr = computeWinRate(draft.wins, draft.wins + draft.losses + draft.draws);
                      return (
                        <tr key={m.discordId} className={isDirty ? "bg-crimson/[0.06]" : ""}>
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-white">{m.displayName}</p>
                            <p className="font-mono text-[10px] text-zinc-500">{m.discordId}</p>
                          </td>
                          <td className="py-2.5 pr-3">
                            <select
                              value={m.rankId}
                              onChange={(e) => void handleUpdateMember(m.discordId, { rankId: e.target.value, syncDiscordRole: false })}
                              className="rounded border border-white/15 bg-black/50 px-2 py-1 text-xs text-white"
                            >
                              {ranks.map((r) => (<option key={r.rankId} value={r.rankId}>{r.name}</option>))}
                            </select>
                          </td>
                          <td className="py-2.5 pr-2 text-center">
                            <input
                              type="number"
                              min={0}
                              value={draft.wins}
                              onChange={(e) => setDraftField(m, "wins", e.target.value)}
                              className="w-16 rounded border border-white/15 bg-black/55 px-1.5 py-1 text-center font-tactical font-bold text-emerald-400 focus:border-crimson/70 focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 pr-2 text-center">
                            <input
                              type="number"
                              min={0}
                              value={draft.losses}
                              onChange={(e) => setDraftField(m, "losses", e.target.value)}
                              className="w-16 rounded border border-white/15 bg-black/55 px-1.5 py-1 text-center font-tactical font-bold text-rose-400 focus:border-crimson/70 focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 pr-2 text-center font-tactical font-bold text-white">
                            {formatWinRate(liveWr)}
                          </td>
                          <td className="py-2.5 pr-2 text-center">
                            <input
                              type="number"
                              min={0}
                              value={draft.points}
                              onChange={(e) => setDraftField(m, "points", e.target.value)}
                              className="w-20 rounded border border-white/15 bg-black/55 px-1.5 py-1 text-center font-tactical font-bold text-crimson-bright focus:border-crimson/70 focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 pr-3">
                            <button type="button" onClick={() => void handleUpdateMember(m.discordId, { verified: !m.verified })} className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${m.verified ? "bg-emerald-500/20 text-emerald-300" : "bg-zinc-700/40 text-zinc-400"}`}>
                              {m.verified ? "Verified" : "Unverified"}
                            </button>
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {isDirty && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void saveInlineStats(m)}
                                  className="rounded border border-emerald-500/60 bg-emerald-500/20 px-2.5 py-1 font-tactical text-[10px] font-bold uppercase text-emerald-200 hover:bg-emerald-500/35"
                                >
                                  Save
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedMember(m)}
                                className="inline-flex items-center gap-1 rounded border border-crimson/55 bg-crimson/20 px-2.5 py-1 font-tactical text-[10px] font-bold uppercase text-white hover:bg-crimson/35"
                              >
                                <SlidersHorizontal className="h-3 w-3" /> Manage
                              </button>
                              <button type="button" onClick={() => void handleDeleteMember(m.discordId, m.username)} className="rounded border border-white/10 p-1 text-zinc-400 hover:text-rose-400" title="Remove from DB"><Trash2 className="h-3.5 w-3.5" /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  {members.length === 0 && (
                    <tr><td colSpan={8} className="py-6 text-center text-zinc-500">No members in Firestore yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {/* 3. STAFF */}
      {tab === "staff" && (
        <Panel>
          <SectionHeader title="Clan Staff Overview" subtitle="View-only titles on the website — never grant admin privileges" />
          <div className="space-y-2.5">
            {staffMembers.length === 0 ? (
              <p className="text-xs text-zinc-500">No staff-tier members found.</p>
            ) : (
              staffMembers.map((s) => (
                <div key={s.discordId} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{s.displayName}</p>
                    <p className="font-mono text-[11px] text-zinc-500">{s.discordId}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <RankBadge name={s.rankName} color={s.rankColor} />
                    <span className="rounded border border-white/10 px-2 py-0.5 font-tactical text-[10px] uppercase text-zinc-400">View Only</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Panel>
      )}

      {/* 4. RANKS */}
      {tab === "ranks" && (
        <div className="space-y-6">
          <Panel>
            <SectionHeader title="Create / Update Rank" subtitle="Map clan ranks to Discord Role IDs" />
            <form onSubmit={handleSaveRank} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input required placeholder="rankId (e.g. elite)" value={newRank.rankId} onChange={(e) => setNewRank({ ...newRank, rankId: e.target.value })} className={inputCls} />
              <input required placeholder="Rank Name" value={newRank.name} onChange={(e) => setNewRank({ ...newRank, name: e.target.value })} className={inputCls} />
              <input placeholder="Discord Role ID (optional)" value={newRank.discordRoleId} onChange={(e) => setNewRank({ ...newRank, discordRoleId: e.target.value })} className={inputCls} />
              <input placeholder="Hex Color (#DC2626)" value={newRank.color} onChange={(e) => setNewRank({ ...newRank, color: e.target.value })} className={inputCls} />
              <input type="number" min={1} max={100} placeholder="Position" value={newRank.position} onChange={(e) => setNewRank({ ...newRank, position: Number(e.target.value) })} className={inputCls} />
              <input placeholder="Description" value={newRank.description} onChange={(e) => setNewRank({ ...newRank, description: e.target.value })} className={inputCls} />
              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <input type="checkbox" checked={newRank.isStaffTitle} onChange={(e) => setNewRank({ ...newRank, isStaffTitle: e.target.checked })} />
                Staff Title (still view-only on website)
              </label>
              <button type="submit" disabled={busy} className={btnPrimary}>Save Rank</button>
            </form>
          </Panel>
          <Panel>
            <SectionHeader title="Configured Ranks" />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {ranks.map((r) => (
                <div key={r.rankId} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                  <div>
                    <RankBadge name={`#${r.position} ${r.name}`} color={r.color} />
                    <p className="mt-1 font-mono text-[10px] text-zinc-500">Role ID: {r.discordRoleId || "—"}</p>
                  </div>
                  <button type="button" onClick={() => setNewRank({ rankId: r.rankId, name: r.name, color: r.color, position: r.position, discordRoleId: r.discordRoleId ?? "", description: r.description, isStaffTitle: r.isStaffTitle })} className={btnGhost}>Edit</button>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {/* 5. MATCHES */}
      {tab === "matches" && (
        <div className="space-y-6">
          <Panel>
            <SectionHeader title="Record Verified Match" subtitle="Transactionally updates member W/L, win rate, streaks, and leaderboards" />
            <form onSubmit={handleAddMatch} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input required placeholder="Opponent Clan / Team" value={newMatch.opponent} onChange={(e) => setNewMatch({ ...newMatch, opponent: e.target.value })} className={inputCls} />
              <select value={newMatch.matchType} onChange={(e) => setNewMatch({ ...newMatch, matchType: e.target.value as MatchType })} className={inputCls}>
                {["Clan War", "Scrim", "Tournament", "Ranked", "Exhibition"].map((t) => (<option key={t} value={t}>{t}</option>))}
              </select>
              <input required placeholder="Final Score (e.g. 13-7)" value={newMatch.finalScore} onChange={(e) => setNewMatch({ ...newMatch, finalScore: e.target.value })} className={inputCls} />
              <select value={newMatch.result} onChange={(e) => setNewMatch({ ...newMatch, result: e.target.value as MatchResult })} className={inputCls}>
                <option value="win">Victory</option>
                <option value="loss">Defeat</option>
                <option value="draw">Draw</option>
              </select>
              <input type="number" placeholder="Points delta" value={newMatch.pointsAwarded} onChange={(e) => setNewMatch({ ...newMatch, pointsAwarded: Number(e.target.value) })} className={inputCls} />
              <input placeholder="Player Discord IDs (comma-separated)" value={newMatch.playerIdsRaw} onChange={(e) => setNewMatch({ ...newMatch, playerIdsRaw: e.target.value })} className={inputCls} />
              <input placeholder="Notes (optional)" value={newMatch.notes} onChange={(e) => setNewMatch({ ...newMatch, notes: e.target.value })} className={`${inputCls} sm:col-span-2`} />
              <button type="submit" disabled={busy} className={btnPrimary}>Record Match</button>
            </form>
          </Panel>
          <Panel>
            <SectionHeader title="Recorded Matches" />
            <div className="space-y-2">
              {matches.map((m) => (
                <div key={m.matchId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs">
                  <div>
                    <p className="font-semibold text-white">The Fallens vs {m.opponent} ({m.finalScore})</p>
                    <p className="text-zinc-500">{m.matchType} • {m.result.toUpperCase()} • {formatDateTime(m.matchDate)}</p>
                  </div>
                  <button type="button" onClick={() => void handleDeleteMatch(m.matchId)} className="rounded border border-crimson/40 px-2.5 py-1 text-[10px] font-bold uppercase text-rose-200 hover:bg-crimson/25">Delete</button>
                </div>
              ))}
              {matches.length === 0 && <p className="text-xs text-zinc-500">No matches recorded yet.</p>}
            </div>
          </Panel>
        </div>
      )}

      {/* 6. LEADERBOARD */}
      {tab === "leaderboard" && (
        <Panel>
          <SectionHeader
            title="Leaderboard Override Editor"
            subtitle="Edit Wins, Losses, or Points inline — Win Rate recalculates live as you type"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] font-tactical uppercase text-zinc-400">
                  <th className="py-2 pr-3">Player</th>
                  <th className="py-2 text-center">Wins</th>
                  <th className="py-2 text-center">Losses</th>
                  <th className="py-2 text-center">Draws</th>
                  <th className="py-2 text-center">Auto WR</th>
                  <th className="py-2 text-center">Points</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {members.map((m) => {
                  const draft = getDraft(m);
                  const isDirty = Boolean(inlineDrafts[m.discordId]);
                  const liveWr = computeWinRate(draft.wins, draft.wins + draft.losses + draft.draws);
                  return (
                    <tr key={m.discordId} className={isDirty ? "bg-crimson/[0.06]" : ""}>
                      <td className="py-2.5 pr-3 font-medium text-white">{m.displayName}</td>
                      <td className="py-2.5 text-center">
                        <input type="number" min={0} value={draft.wins} onChange={(e) => setDraftField(m, "wins", e.target.value)} className="w-16 rounded border border-white/15 bg-black/55 px-1.5 py-1 text-center font-tactical font-bold text-emerald-400 focus:border-crimson/70 focus:outline-none" />
                      </td>
                      <td className="py-2.5 text-center">
                        <input type="number" min={0} value={draft.losses} onChange={(e) => setDraftField(m, "losses", e.target.value)} className="w-16 rounded border border-white/15 bg-black/55 px-1.5 py-1 text-center font-tactical font-bold text-rose-400 focus:border-crimson/70 focus:outline-none" />
                      </td>
                      <td className="py-2.5 text-center">
                        <input type="number" min={0} value={draft.draws} onChange={(e) => setDraftField(m, "draws", e.target.value)} className="w-16 rounded border border-white/15 bg-black/55 px-1.5 py-1 text-center font-tactical font-bold text-zinc-200 focus:border-crimson/70 focus:outline-none" />
                      </td>
                      <td className="py-2.5 text-center font-tactical font-bold text-white">{formatWinRate(liveWr)}</td>
                      <td className="py-2.5 text-center">
                        <input type="number" min={0} value={draft.points} onChange={(e) => setDraftField(m, "points", e.target.value)} className="w-20 rounded border border-white/15 bg-black/55 px-1.5 py-1 text-center font-tactical font-bold text-crimson-bright focus:border-crimson/70 focus:outline-none" />
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex gap-1.5">
                          {isDirty && (
                            <button type="button" disabled={busy} onClick={() => void saveInlineStats(m)} className="rounded border border-emerald-500/60 bg-emerald-500/20 px-2.5 py-1 font-tactical text-[10px] font-bold uppercase text-emerald-200 hover:bg-emerald-500/35">
                              Save
                            </button>
                          )}
                          <button type="button" onClick={() => setSelectedMember(m)} className="rounded border border-crimson/55 bg-crimson/20 px-2.5 py-1 font-tactical text-[10px] font-bold uppercase text-white hover:bg-crimson/35">
                            Manage
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* 7. ANNOUNCEMENTS */}
      {tab === "announcements" && (
        <div className="space-y-6">
          <Panel>
            <SectionHeader title="Publish Announcement" subtitle="Optionally broadcast to Discord via Creativethefallen" />
            <form onSubmit={handleCreateAnnouncement} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input required placeholder="Announcement Title" value={newAnn.title} onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })} className={inputCls} />
                <select value={newAnn.category} onChange={(e) => setNewAnn({ ...newAnn, category: e.target.value as AnnouncementCategory })} className={inputCls}>
                  {["General", "Clan Updates", "Recruitment", "Tournaments", "Events", "Important Notices"].map((c) => (<option key={c} value={c}>{c}</option>))}
                </select>
              </div>
              <textarea required rows={4} placeholder="Announcement details..." value={newAnn.description} onChange={(e) => setNewAnn({ ...newAnn, description: e.target.value })} className={inputCls} />
              <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-300">
                <label className="flex items-center gap-2"><input type="checkbox" checked={newAnn.pinned} onChange={(e) => setNewAnn({ ...newAnn, pinned: e.target.checked })} /> Pin to top</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={newAnn.publishToAnnouncementChannel} onChange={(e) => setNewAnn({ ...newAnn, publishToAnnouncementChannel: e.target.checked })} /> #announcements (Discord)</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={newAnn.publishToStaffChannel} onChange={(e) => setNewAnn({ ...newAnn, publishToStaffChannel: e.target.checked })} /> Staff Announcements (Discord)</label>
                <button type="submit" disabled={busy} className={`${btnPrimary} ml-auto`}>Publish</button>
              </div>
            </form>
          </Panel>
          <Panel>
            <SectionHeader title="Existing Announcements" />
            <div className="space-y-2.5">
              {announcements.map((a) => (
                <div key={a.announcementId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs">
                  <div>
                    <p className="font-semibold text-white">{a.title}</p>
                    <p className="text-zinc-500">{a.category} • {formatDateTime(a.createdAt)}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={async () => { await adminFetch(`/api/admin/announcements/${a.announcementId}`, { method: "PATCH", body: JSON.stringify({ pinned: !a.pinned }) }); void refreshAll(); }} className={btnGhost}><Pin className="h-3 w-3" /> {a.pinned ? "Unpin" : "Pin"}</button>
                    <button type="button" onClick={async () => { if (!window.confirm("Delete announcement?")) return; await adminFetch(`/api/admin/announcements/${a.announcementId}`, { method: "DELETE" }); void refreshAll(); }} className="rounded border border-crimson/40 px-2.5 py-1 text-[10px] font-bold uppercase text-rose-200 hover:bg-crimson/25">Delete</button>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {/* 8. RECRUITMENT */}
      {tab === "recruitment" && (
        <Panel>
          <SectionHeader
            title="Recruitment Applications"
            subtitle="Accept or deny clan applications from Discord (/apply) or the website (/apply). Manual role policy: accepting updates the website only."
          />

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: `All (${recruitment.length})` },
                  { id: "pending", label: `Pending (${recruitment.filter((a) => a.status === "pending").length})` },
                  { id: "approved", label: `Accepted (${recruitment.filter((a) => a.status === "approved").length})` },
                  { id: "rejected", label: `Denied (${recruitment.filter((a) => a.status === "rejected").length})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAppFilter(f.id)}
                  className={`rounded-lg px-3 py-1.5 font-tactical text-xs font-bold uppercase tracking-wider transition ${
                    appFilter === f.id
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
              <input
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder="Search applicant..."
                className={`${inputCls} pl-9`}
              />
            </div>
          </div>

          <div className="space-y-4">
            {recruitment
              .filter((app) => {
                if (appFilter !== "all" && app.status !== appFilter) return false;
                const q = appSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  app.applicantUsername.toLowerCase().includes(q) ||
                  app.applicantDiscordId.includes(q) ||
                  Object.values(app.answers || {}).some((v) => String(v).toLowerCase().includes(q))
                );
              })
              .map((app) => {
                const statusBadge =
                  app.status === "approved"
                    ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
                    : app.status === "rejected"
                      ? "border-crimson/55 bg-crimson/20 text-rose-200"
                      : "border-amber-500/45 bg-amber-500/15 text-amber-300";
                const statusText =
                  app.status === "approved"
                    ? "Accepted"
                    : app.status === "rejected"
                      ? "Denied"
                      : "Pending";
                return (
                  <div key={app.applicationId} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-white">{app.applicantUsername}</p>
                          <span className={`rounded border px-2 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider ${statusBadge}`}>
                            {statusText}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                          ID: {app.applicantDiscordId} • Submitted {formatDateTime(app.submittedAt)}
                          {app.reviewedAt ? ` • Reviewed ${formatDateTime(app.reviewedAt)}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDeleteApplication(app)}
                        className="rounded border border-white/10 p-1.5 text-zinc-400 hover:border-crimson/50 hover:text-rose-300"
                        title="Delete application"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-white/[0.05] bg-black/30 p-3 text-zinc-300 sm:grid-cols-2">
                      {Object.entries(app.answers || {}).map(([k, v]) => (
                        <div key={k}>
                          <span className="block font-tactical text-[10px] uppercase tracking-wider text-zinc-500">{k}</span>
                          <p className="mt-0.5 whitespace-pre-wrap text-xs text-zinc-200">{v}</p>
                        </div>
                      ))}
                    </div>

                    {app.reviewNote && (
                      <p className="mt-2.5 text-[11px] text-zinc-400">
                        <strong className="text-zinc-300">Review note:</strong> {app.reviewNote}
                      </p>
                    )}

                    {/* Decision Controls */}
                    <div className="mt-3.5 grid grid-cols-1 gap-2.5 border-t border-white/[0.06] pt-3 lg:grid-cols-12 lg:items-center">
                      <input
                        value={reviewNotes[app.applicationId] ?? app.reviewNote ?? ""}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [app.applicationId]: e.target.value }))
                        }
                        placeholder="Optional review note (e.g. Welcome / reason)..."
                        className={`${inputCls} lg:col-span-5`}
                      />
                      <select
                        value={reviewRanks[app.applicationId] ?? "wanderer"}
                        onChange={(e) =>
                          setReviewRanks((prev) => ({ ...prev, [app.applicationId]: e.target.value }))
                        }
                        className={`${inputCls} lg:col-span-3`}
                        title="Website rank if accepted"
                      >
                        {ranks.map((r) => (
                          <option key={r.rankId} value={r.rankId}>
                            Accept as: {r.name}
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap items-center justify-end gap-2 lg:col-span-4">
                        <label className="mr-auto flex items-center gap-1.5 text-[11px] text-zinc-400 lg:mr-1">
                          <input
                            type="checkbox"
                            checked={reviewAddToRoster[app.applicationId] ?? true}
                            onChange={(e) =>
                              setReviewAddToRoster((prev) => ({
                                ...prev,
                                [app.applicationId]: e.target.checked,
                              }))
                            }
                          />
                          Add to roster
                        </label>
                        {app.status !== "approved" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReviewApplication(app, "approved")}
                            className="rounded-lg border border-emerald-500/60 bg-emerald-500/20 px-3.5 py-1.5 font-tactical text-xs font-bold uppercase tracking-wider text-emerald-200 hover:bg-emerald-500/35 disabled:opacity-50"
                          >
                            Accept
                          </button>
                        )}
                        {app.status !== "rejected" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReviewApplication(app, "rejected")}
                            className="rounded-lg border border-crimson/60 bg-crimson/20 px-3.5 py-1.5 font-tactical text-xs font-bold uppercase tracking-wider text-rose-200 hover:bg-crimson/40 disabled:opacity-50"
                          >
                            Deny
                          </button>
                        )}
                        {app.status !== "pending" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReviewApplication(app, "pending")}
                            className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-300 hover:text-white disabled:opacity-50"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

            {recruitment.length === 0 && (
              <p className="py-6 text-center text-xs text-zinc-500">
                No recruitment applications yet. Applications from Discord <code>/apply</code> or the website <code>/apply</code> page appear here automatically.
              </p>
            )}
          </div>
        </Panel>
      )}

      {/* 9. BOT CONTROL */}
      {tab === "bot" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel>
            <SectionHeader title="Bot Operations Queue" subtitle="Secure Firestore command queue executed by Creativethefallen" />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void queueCommand("SYNC_MEMBERS", {})} className={btnPrimary}>Sync Discord Members</button>
              <button type="button" onClick={() => void queueCommand("SYNC_RANKS", {})} className={btnGhost}>Sync Ranks</button>
              <button type="button" onClick={() => void queueCommand("UPDATE_CONFIG", {})} className={btnGhost}>Reload Config</button>
              <button type="button" onClick={() => void queueCommand("RESTART_BOT", {}, "Send graceful restart command? Requires ALLOW_BOT_RESTART=true.")} className={btnGhost}>Restart Bot</button>
            </div>
            <div className="mt-5 space-y-2">
              {commands.slice(0, 10).map((c) => (
                <div key={c.requestId} className="flex items-center justify-between rounded-lg bg-white/[0.02] px-3 py-2 text-xs">
                  <div>
                    <p className="font-mono font-semibold text-white">{c.actionType}</p>
                    <p className="text-[10px] text-zinc-500">{formatDateTime(c.createdAt)}</p>
                  </div>
                  <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${c.status === "completed" ? "bg-emerald-500/20 text-emerald-300" : c.status === "failed" ? "bg-crimson/25 text-rose-200" : "bg-amber-500/20 text-amber-300"}`}>{c.status}</span>
                </div>
              ))}
            </div>
          </Panel>
          <Panel>
            <SectionHeader title="Module Toggles" subtitle="Enable or disable Creativethefallen cogs" />
            {config && (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {(Object.keys(config.modules) as Array<keyof typeof config.modules>).map((modKey) => (
                  <label key={modKey} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                    <span className="capitalize text-zinc-200">{modKey}</span>
                    <input
                      type="checkbox"
                      checked={config.modules[modKey]}
                      onChange={(e) => {
                        const next = { ...config, modules: { ...config.modules, [modKey]: e.target.checked } };
                        setConfig(next);
                        void queueCommand("TOGGLE_MODULE", { module: modKey, enabled: e.target.checked });
                      }}
                    />
                  </label>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* 10. MODERATION */}
      {tab === "moderation" && (
        <Panel>
          <SectionHeader title="Remote Moderation Control" subtitle="Queued securely through system_commands for Creativethefallen" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <select value={modForm.actionType} onChange={(e) => setModForm({ ...modForm, actionType: e.target.value as CommandActionType })} className={inputCls}>
              {["WARN_MEMBER", "TIMEOUT_MEMBER", "UNTIMEOUT_MEMBER", "KICK_MEMBER", "BAN_MEMBER", "UNBAN_MEMBER", "VERIFY_MEMBER", "UNVERIFY_MEMBER"].map((a) => (<option key={a} value={a}>{a}</option>))}
            </select>
            <input placeholder="Target Discord ID" value={modForm.targetId} onChange={(e) => setModForm({ ...modForm, targetId: e.target.value })} className={inputCls} />
            <input placeholder="Reason" value={modForm.reason} onChange={(e) => setModForm({ ...modForm, reason: e.target.value })} className={inputCls} />
            <button
              type="button"
              onClick={() => void queueCommand(modForm.actionType, { discordId: modForm.targetId, reason: modForm.reason || "Action issued from Control Center", durationSeconds: modForm.durationSeconds }, `Execute ${modForm.actionType} on ${modForm.targetId}?`)}
              className={btnPrimary}
            >
              Execute Action
            </button>
          </div>
          <div className="mt-6 space-y-2">
            {modLogs.slice(0, 20).map((log) => (
              <div key={log.moderationId} className="flex flex-wrap justify-between gap-2 rounded-lg bg-white/[0.02] px-3 py-2 text-xs">
                <span className="text-zinc-200"><strong className="uppercase text-crimson-bright">{log.action}</strong> → {log.targetUsername || log.targetDiscordId}: {log.reason}</span>
                <span className="text-zinc-500">{formatDateTime(log.timestamp)}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* 11. SERVER CONFIG */}
      {tab === "config" && config && (
        <Panel>
          <SectionHeader title="Server & Auto-Mod Configuration" subtitle="Changes sync immediately to Firebase & Creativethefallen" />
          <form onSubmit={handleSaveConfig} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div><label className="mb-1 block text-[11px] text-zinc-400">Clan Ranking Label</label><input value={config.clanRankingLabel} onChange={(e) => setConfig({ ...config, clanRankingLabel: e.target.value })} className={inputCls} /></div>
              <div><label className="mb-1 block text-[11px] text-zinc-400">Welcome Channel ID</label><input value={config.welcomeChannelId ?? ""} onChange={(e) => setConfig({ ...config, welcomeChannelId: e.target.value || null })} className={inputCls} /></div>
              <div><label className="mb-1 block text-[11px] text-zinc-400">Goodbye Channel ID</label><input value={config.goodbyeChannelId ?? ""} onChange={(e) => setConfig({ ...config, goodbyeChannelId: e.target.value || null })} className={inputCls} /></div>
              <div><label className="mb-1 block text-[11px] text-zinc-400">Announcement Channel ID</label><input value={config.announcementChannelId ?? ""} onChange={(e) => setConfig({ ...config, announcementChannelId: e.target.value || null })} className={inputCls} /></div>
              <div><label className="mb-1 block text-[11px] text-zinc-400">Staff Announcement Channel ID</label><input value={config.staffAnnouncementChannelId ?? ""} onChange={(e) => setConfig({ ...config, staffAnnouncementChannelId: e.target.value || null })} className={inputCls} /></div>
              <div><label className="mb-1 block text-[11px] text-zinc-400">Mod Log Channel ID</label><input value={config.modLogChannelId ?? ""} onChange={(e) => setConfig({ ...config, modLogChannelId: e.target.value || null })} className={inputCls} /></div>
              <div><label className="mb-1 block text-[11px] text-zinc-400">Verified Role ID</label><input value={config.verifiedRoleId ?? ""} onChange={(e) => setConfig({ ...config, verifiedRoleId: e.target.value || null })} className={inputCls} /></div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 text-xs">
              {(["enabled", "antiSpam", "antiRaid", "antiMassMention", "antiMaliciousLink", "antiInvite"] as const).map((k) => (
                <label key={k} className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <input type="checkbox" checked={config.autoMod[k]} onChange={(e) => setConfig({ ...config, autoMod: { ...config.autoMod, [k]: e.target.checked } })} />
                  AutoMod: {k}
                </label>
              ))}
            </div>
            <button type="submit" disabled={busy} className={btnPrimary}>Save Configuration</button>
          </form>
        </Panel>
      )}

      {/* 12. FIREBASE SYNC */}
      {tab === "sync" && (
        <Panel>
          <SectionHeader
            title="Firebase & Discord Synchronization"
            subtitle="One-way read-only pull from Discord → Website (never adds/removes Discord roles or overwrites wins/losses/points)"
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const res = await adminFetch<{ synced: number; botsSkipped: number; staffSynced: number }>(
                  "/api/admin/sync-discord-roles",
                  { method: "POST" },
                );
                setBusy(false);
                if (res.ok && res.data) {
                  notify(
                    "ok",
                    `Pulled roles from Discord → Website: ${res.data.synced} members synced (${res.data.staffSynced} staff, ${res.data.botsSkipped} bots skipped).`,
                  );
                  void refreshAll();
                } else {
                  notify("err", res.error || "Failed to pull roles from Discord.");
                }
              }}
              className={btnPrimary}
            >
              <RefreshCw className="h-4 w-4" /> Pull Roles from Discord → Website
            </button>
            <button type="button" onClick={() => void handleInitializeSync()} disabled={busy} className={btnGhost}>
              <Database className="h-4 w-4" /> Initialize 20 Ranks Schema
            </button>
          </div>
        </Panel>
      )}

      {/* 13. BOT LOGS */}
      {tab === "bot_logs" && (
        <Panel>
          <SectionHeader title="Bot Error & Runtime Logs" />
          {overview?.botStatus?.recentErrors?.length ? (
            <div className="space-y-2 text-xs">
              {overview.botStatus.recentErrors.map((err, i) => (
                <div key={i} className="rounded-lg border border-crimson/35 bg-crimson/10 p-3">
                  <p className="font-mono text-rose-200">[{err.source}] {err.message}</p>
                  <p className="mt-1 text-[10px] text-zinc-400">{formatDateTime(err.timestamp)}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500">No bot errors reported.</p>
          )}
        </Panel>
      )}

      {/* 14. AUDIT LOGS */}
      {tab === "audit" && (
        <Panel>
          <SectionHeader title="Administrative Audit Logs" subtitle="Immutable history of privileged actions" />
          <div className="space-y-2 text-xs">
            {adminLogs.map((l) => (
              <div key={l.logId} className="flex flex-wrap justify-between gap-2 rounded-lg bg-white/[0.02] px-3 py-2">
                <span className="text-zinc-200">
                  <strong className="font-mono text-crimson-bright">{l.action}</strong> → {l.target} ({l.source})
                </span>
                <span className="text-zinc-500">{formatDateTime(l.timestamp)}</span>
              </div>
            ))}
            {adminLogs.length === 0 && <p className="text-zinc-500">No administrative logs yet.</p>}
          </div>
        </Panel>
      )}

      {selectedMember && (
        <MemberManagerModal
          member={selectedMember}
          ranks={ranks}
          onClose={() => setSelectedMember(null)}
          onSaved={(updated) => {
            setMembers((prev) => prev.map((row) => (row.discordId === updated.discordId ? updated : row)));
            setSelectedMember(updated);
          }}
          onDeleted={(id) => {
            setMembers((prev) => prev.filter((row) => row.discordId !== id));
          }}
          onNotify={notify}
        />
      )}
    </div>
  );
}
