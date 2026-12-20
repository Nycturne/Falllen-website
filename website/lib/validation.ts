import { z } from "zod";

export const discordIdSchema = z
  .string()
  .trim()
  .regex(/^\d{17,20}$/, "Must be a valid Discord Snowflake ID (17-20 digits).");

export const announcementCategorySchema = z.enum([
  "General",
  "Clan Updates",
  "Recruitment",
  "Tournaments",
  "Events",
  "Important Notices",
]);

export const matchTypeSchema = z.enum([
  "Clan War",
  "Scrim",
  "Tournament",
  "Ranked",
  "Exhibition",
]);

export const matchResultSchema = z.enum(["win", "loss", "draw"]);

export const matchVerificationSchema = z.enum(["verified", "pending", "rejected"]);

export const createMatchSchema = z.object({
  matchDate: z.string().datetime({ offset: true }).or(z.string().min(8).max(40)),
  opponent: z.string().trim().min(1).max(80),
  playerIds: z.array(discordIdSchema).max(25).default([]),
  matchType: matchTypeSchema,
  finalScore: z.string().trim().min(1).max(32),
  result: matchResultSchema,
  pointsAwarded: z.number().int().min(-500).max(500).default(25),
  notes: z.string().trim().max(500).default(""),
  verificationStatus: matchVerificationSchema.default("verified"),
  idempotencyKey: z.string().trim().min(6).max(120).optional(),
});

export const updateMatchSchema = createMatchSchema.partial();

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(3000),
  category: announcementCategorySchema.default("General"),
  pinned: z.boolean().default(false),
  publishToDiscord: z.boolean().default(false),
  publishToAnnouncementChannel: z.boolean().optional(),
  publishToStaffChannel: z.boolean().optional(),
});

export const updateAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().min(5).max(3000).optional(),
  category: announcementCategorySchema.optional(),
  pinned: z.boolean().optional(),
});

export const upsertRankSchema = z.object({
  rankId: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_-]+$/i, "Rank ID may contain letters, numbers, underscores, and hyphens."),
  name: z.string().trim().min(2).max(40),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a 6-digit hex code."),
  icon: z.string().trim().min(1).max(40).default("shield"),
  description: z.string().trim().max(300).default(""),
  position: z.number().int().min(1).max(100),
  discordRoleId: discordIdSchema.nullable().default(null),
  isStaffTitle: z.boolean().default(false),
});

export const updateMemberSchema = z.object({
  username: z.string().trim().min(1).max(64).optional(),
  displayName: z.string().trim().min(1).max(64).optional(),
  rankId: z.string().trim().min(2).max(40).optional(),
  joinDate: z.string().min(8).max(40).optional(),
  verified: z.boolean().optional(),
  isActive: z.boolean().optional(),
  wins: z.number().int().min(0).max(100000).optional(),
  losses: z.number().int().min(0).max(100000).optional(),
  draws: z.number().int().min(0).max(100000).optional(),
  points: z.number().int().min(0).max(1000000).optional(),
  currentStreak: z.number().int().min(0).max(10000).optional(),
  bestStreak: z.number().int().min(0).max(10000).optional(),
  weeklyWins: z.number().int().min(0).max(100000).optional(),
  weeklyLosses: z.number().int().min(0).max(100000).optional(),
  weeklyPoints: z.number().int().min(0).max(1000000).optional(),
  monthlyWins: z.number().int().min(0).max(100000).optional(),
  monthlyLosses: z.number().int().min(0).max(100000).optional(),
  monthlyPoints: z.number().int().min(0).max(1000000).optional(),
  warningCount: z.number().int().min(0).max(10000).optional(),
  messageCount: z.number().int().min(0).max(10000000).optional(),
  voiceMinutes: z.number().int().min(0).max(10000000).optional(),
  achievements: z.array(z.string().trim().min(1).max(64)).max(30).optional(),
  syncDiscordRole: z.boolean().optional(),
});

export const createMemberSchema = z.object({
  discordId: discordIdSchema,
  username: z.string().trim().min(1).max(64),
  displayName: z.string().trim().min(1).max(64).optional(),
  rankId: z.string().trim().min(2).max(40).default("wanderer"),
  verified: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const botCommandSchema = z.object({
  actionType: z.enum([
    "PROMOTE_MEMBER",
    "DEMOTE_MEMBER",
    "SET_MEMBER_RANK",
    "ASSIGN_ROLE",
    "REMOVE_ROLE",
    "VERIFY_MEMBER",
    "UNVERIFY_MEMBER",
    "BAN_MEMBER",
    "UNBAN_MEMBER",
    "KICK_MEMBER",
    "TIMEOUT_MEMBER",
    "UNTIMEOUT_MEMBER",
    "WARN_MEMBER",
    "PUBLISH_ANNOUNCEMENT",
    "EDIT_ANNOUNCEMENT",
    "DELETE_ANNOUNCEMENT",
    "SYNC_MEMBERS",
    "SYNC_RANKS",
    "UPDATE_CONFIG",
    "TOGGLE_MODULE",
    "RESTART_BOT",
  ]),
  payload: z.record(z.unknown()).default({}),
  requestId: z.string().uuid().optional(),
});

export const reviewRecruitmentSchema = z.object({
  applicationId: z.string().trim().min(4).max(80),
  status: z.enum(["approved", "rejected", "pending"]),
  reviewNote: z.string().trim().max(500).default(""),
  addToRoster: z.boolean().default(true),
  assignRankId: z.string().trim().min(2).max(40).optional(),
});

export const createApplicationSchema = z.object({
  discordId: discordIdSchema,
  username: z.string().trim().min(2).max(64),
  ign: z.string().trim().min(2).max(80),
  roleOrRegion: z.string().trim().min(2).max(120),
  experience: z.string().trim().min(5).max(800),
  whyJoin: z.string().trim().min(5).max(800),
});

export const updateServerConfigSchema = z.object({
  clanName: z.string().trim().min(2).max(40).optional(),
  clanTag: z.string().trim().min(1).max(12).optional(),
  clanDescription: z.string().trim().max(1000).optional(),
  clanRankingLabel: z.string().trim().max(40).optional(),
  discordInviteUrl: z.string().url().nullable().optional(),
  welcomeChannelId: discordIdSchema.nullable().optional(),
  goodbyeChannelId: discordIdSchema.nullable().optional(),
  announcementChannelId: discordIdSchema.nullable().optional(),
  staffAnnouncementChannelId: discordIdSchema.nullable().optional(),
  modLogChannelId: discordIdSchema.nullable().optional(),
  memberLogChannelId: discordIdSchema.nullable().optional(),
  recruitmentChannelId: discordIdSchema.nullable().optional(),
  verifiedRoleId: discordIdSchema.nullable().optional(),
  autoAssignRoleId: discordIdSchema.nullable().optional(),
  staffRoleIds: z.array(discordIdSchema).max(20).optional(),
  welcomeMessageTemplate: z.string().trim().max(1000).optional(),
  goodbyeMessageTemplate: z.string().trim().max(1000).optional(),
  syncDiscordAnnouncementsToWeb: z.boolean().optional(),
  socials: z.record(z.string().max(200)).optional(),
  rules: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(32),
        title: z.string().trim().min(2).max(100),
        description: z.string().trim().min(2).max(500),
        severity: z.enum(["standard", "high", "critical"]),
      }),
    )
    .max(50)
    .optional(),
  autoMod: z
    .object({
      enabled: z.boolean(),
      antiSpam: z.boolean(),
      antiRaid: z.boolean(),
      antiMassMention: z.boolean(),
      antiMaliciousLink: z.boolean(),
      antiInvite: z.boolean(),
      suspiciousAccountDays: z.number().int().min(0).max(365),
      repeatedJoinLeaveLimit: z.number().int().min(1).max(20),
      maxMessagesPer5s: z.number().int().min(2).max(30),
      maxMentionsPerMessage: z.number().int().min(1).max(30),
      raidJoinThreshold: z.number().int().min(2).max(100),
      punishmentLadder: z.array(z.enum(["warn", "timeout", "kick", "ban"])).min(1).max(4),
      blockedDomains: z.array(z.string().trim().min(1).max(120)).max(200),
    })
    .optional(),
  modules: z
    .object({
      moderation: z.boolean(),
      automod: z.boolean(),
      members: z.boolean(),
      clan: z.boolean(),
      staff: z.boolean(),
      recruitment: z.boolean(),
      logging: z.boolean(),
      utilities: z.boolean(),
      announcementsSync: z.boolean(),
    })
    .optional(),
});
