export type PermissionTier =
  | "bot_owner"
  | "staff_view_only"
  | "member_view_only"
  | "guest";

export type AnnouncementCategory =
  | "General"
  | "Clan Updates"
  | "Recruitment"
  | "Tournaments"
  | "Events"
  | "Important Notices";

export type MatchResult = "win" | "loss" | "draw";

export type MatchVerificationStatus = "verified" | "pending" | "rejected";

export type MatchType =
  | "Clan War"
  | "Scrim"
  | "Tournament"
  | "Ranked"
  | "Exhibition";

export type RecruitmentStatus = "pending" | "approved" | "rejected";

export type ModerationActionType =
  | "ban"
  | "unban"
  | "kick"
  | "timeout"
  | "untimeout"
  | "warn"
  | "clear_warnings"
  | "lock"
  | "unlock"
  | "slowmode"
  | "automod_action"
  | "report";

export type CommandActionType =
  | "PROMOTE_MEMBER"
  | "DEMOTE_MEMBER"
  | "SET_MEMBER_RANK"
  | "ASSIGN_ROLE"
  | "REMOVE_ROLE"
  | "VERIFY_MEMBER"
  | "UNVERIFY_MEMBER"
  | "BAN_MEMBER"
  | "UNBAN_MEMBER"
  | "KICK_MEMBER"
  | "TIMEOUT_MEMBER"
  | "UNTIMEOUT_MEMBER"
  | "WARN_MEMBER"
  | "PUBLISH_ANNOUNCEMENT"
  | "EDIT_ANNOUNCEMENT"
  | "DELETE_ANNOUNCEMENT"
  | "SYNC_MEMBERS"
  | "SYNC_RANKS"
  | "UPDATE_CONFIG"
  | "TOGGLE_MODULE"
  | "RESTART_BOT";

export type CommandStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed";

export interface ClanRank {
  rankId: string;
  name: string;
  color: string;
  icon: string;
  description: string;
  position: number;
  discordRoleId: string | null;
  isStaffTitle: boolean;
  updatedAt: string;
}

export interface MemberRecord {
  discordId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  rankId: string;
  rankName: string;
  rankColor: string;
  rankPosition: number;
  discordRoleIds: string[];
  joinDate: string;
  leftAt: string | null;
  verified: boolean;
  isActive: boolean;
  totalMatches: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  points: number;
  currentStreak: number;
  bestStreak: number;
  weeklyWins: number;
  weeklyLosses: number;
  weeklyPoints: number;
  monthlyWins: number;
  monthlyLosses: number;
  monthlyPoints: number;
  warningCount: number;
  achievements: string[];
  messageCount: number;
  voiceMinutes: number;
  lastActiveAt: string | null;
  updatedAt: string;
}

export interface MatchRecord {
  matchId: string;
  matchDate: string;
  opponent: string;
  playerIds: string[];
  playerSnapshots?: Array<{ discordId: string; username: string; avatarUrl: string | null }>;
  matchType: MatchType;
  finalScore: string;
  result: MatchResult;
  pointsAwarded: number;
  notes: string;
  recordedBy: string;
  verificationStatus: MatchVerificationStatus;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementRecord {
  announcementId: string;
  title: string;
  description: string;
  category: AnnouncementCategory;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  pinned: boolean;
  publishedToDiscord: boolean;
  discordMessageId: string | null;
  discordChannelId: string | null;
  discordChannelIds?: string[];
  discordMessageIds?: Record<string, string>;
  source: "website" | "discord";
  createdAt: string;
  updatedAt: string;
}

export interface ModerationRecord {
  moderationId: string;
  targetDiscordId: string;
  targetUsername: string;
  moderatorDiscordId: string;
  moderatorUsername: string;
  action: ModerationActionType;
  reason: string;
  durationSeconds: number | null;
  active: boolean;
  source: "discord" | "website_command" | "automod";
  timestamp: string;
}

export interface StaffRecord {
  discordId: string;
  username: string;
  avatarUrl: string | null;
  rankId: string;
  rankName: string;
  rankColor: string;
  rankPosition: number;
  roleSummary: string;
  actionsLogged: number;
  lastActiveAt: string | null;
  updatedAt: string;
}

export interface RecruitmentRecord {
  applicationId: string;
  applicantDiscordId: string;
  applicantUsername: string;
  applicantAvatarUrl: string | null;
  answers: Record<string, string>;
  status: RecruitmentStatus;
  reviewerDiscordId: string | null;
  reviewNote: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface AutoModConfig {
  enabled: boolean;
  antiSpam: boolean;
  antiRaid: boolean;
  antiMassMention: boolean;
  antiMaliciousLink: boolean;
  antiInvite: boolean;
  suspiciousAccountDays: number;
  repeatedJoinLeaveLimit: number;
  maxMessagesPer5s: number;
  maxMentionsPerMessage: number;
  raidJoinThreshold: number;
  punishmentLadder: ("warn" | "timeout" | "kick" | "ban")[];
  blockedDomains: string[];
}

export interface BotModuleFlags {
  moderation: boolean;
  automod: boolean;
  members: boolean;
  clan: boolean;
  staff: boolean;
  recruitment: boolean;
  logging: boolean;
  utilities: boolean;
  announcementsSync: boolean;
}

export interface ServerConfigRecord {
  configId: string;
  guildId: string | null;
  clanName: string;
  clanTag: string;
  clanDescription: string;
  clanRankingLabel: string;
  discordInviteUrl: string | null;
  socials: Record<string, string>;
  rules: Array<{ id: string; title: string; description: string; severity: "standard" | "high" | "critical" }>;
  welcomeChannelId: string | null;
  goodbyeChannelId: string | null;
  announcementChannelId: string | null;
  staffAnnouncementChannelId: string | null;
  modLogChannelId: string | null;
  memberLogChannelId: string | null;
  recruitmentChannelId: string | null;
  verifiedRoleId: string | null;
  autoAssignRoleId: string | null;
  staffRoleIds: string[];
  welcomeMessageTemplate: string;
  goodbyeMessageTemplate: string;
  syncDiscordAnnouncementsToWeb: boolean;
  autoMod: AutoModConfig;
  modules: BotModuleFlags;
  updatedBy: string | null;
  updatedAt: string;
}

export interface ActivityRecord {
  activityId: string;
  type:
    | "member_join"
    | "member_leave"
    | "rank_change"
    | "match_result"
    | "announcement"
    | "moderation"
    | "system";
  actorDiscordId: string | null;
  actorName: string | null;
  summary: string;
  targetDiscordId: string | null;
  metadata?: Record<string, string | number | boolean | null>;
  timestamp: string;
}

export interface AdminLogRecord {
  logId: string;
  actorDiscordId: string;
  action: string;
  target: string;
  previousValue: Record<string, unknown> | string | null;
  newValue: Record<string, unknown> | string | null;
  source: "website" | "discord_bot";
  timestamp: string;
}

export interface SystemCommandRecord {
  requestId: string;
  actionType: CommandActionType;
  payload: Record<string, unknown>;
  requestedBy: string;
  status: CommandStatus;
  attempts: number;
  maxAttempts: number;
  result: Record<string, unknown> | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface BotStatusRecord {
  botName: string;
  online: boolean;
  statusText: string;
  uptimeSeconds: number;
  latencyMs: number;
  guildCount: number;
  memberCount: number;
  lastHeartbeat: string;
  version: string;
  activeModules: string[];
  recentErrors: Array<{ timestamp: string; source: string; message: string }>;
  pendingCommandsCount?: number;
}

export interface SessionUser {
  discordId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isGuildMember: boolean;
  guildRoleIds: string[];
  clanRankName: string;
  clanRankColor: string;
  isBotOwner: boolean;
  permissionTier: PermissionTier;
  exp: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: string | null;
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    hasMore?: boolean;
  };
}
