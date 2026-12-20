import type { ClanRank, ServerConfigRecord } from "@shared/types";

/**
 * Default FALLEN rank hierarchy (configuration metadata only — NO fabricated members or stats).
 * Note: Clan titles (Founder, Leader, Admin, Moderator) NEVER grant website admin access.
 */
export function getDefaultRanks(): ClanRank[] {
  const now = new Date().toISOString();
  return [
    // Leadership / Staff Hierarchy (strictly view-only on website)
    { rankId: "founder", name: "Founder", color: "#DC2626", icon: "crown", description: "Original founder and emblem bearer of The Fallens.", position: 1, discordRoleId: "1583876876030451843", isStaffTitle: true, updatedAt: now },
    { rankId: "leader", name: "Leader", color: "#EF4444", icon: "swords", description: "Supreme clan commander leading The Fallens divisions.", position: 2, discordRoleId: "1573830013374046299", isStaffTitle: true, updatedAt: now },
    { rankId: "co_leader", name: "Co Leader", color: "#F43F5E", icon: "swords", description: "Deputy commander supporting clan operations and leadership.", position: 3, discordRoleId: "1573833692114321459", isStaffTitle: true, updatedAt: now },
    { rankId: "head_moderator", name: "Head Moderator", color: "#E11D48", icon: "shield", description: "Lead moderator overseeing community discipline and staff.", position: 4, discordRoleId: "1578121130739372123", isStaffTitle: true, updatedAt: now },
    { rankId: "moderator", name: "Moderator", color: "#A855F7", icon: "scale", description: "Maintains order and respect across The Fallens channels.", position: 5, discordRoleId: "1573824379819655269", isStaffTitle: true, updatedAt: now },
    { rankId: "trial_mod", name: "Trial Mod", color: "#C084FC", icon: "shield", description: "Probationary moderator assisting The Fallens staff team.", position: 6, discordRoleId: "1580795719567024268", isStaffTitle: true, updatedAt: now },

    // Core The Fallens Clan Roles
    { rankId: "cosmic", name: "Cosmic", color: "#F59E0B", icon: "star", description: "Cosmic-tier vanguard of The Fallens.", position: 7, discordRoleId: "1574411269325463642", isStaffTitle: false, updatedAt: now },
    { rankId: "celestial", name: "Celestial", color: "#38BDF8", icon: "star", description: "Celestial-tier warrior of The Fallens.", position: 8, discordRoleId: "1574411083110813768", isStaffTitle: false, updatedAt: now },
    { rankId: "seraph", name: "Seraph", color: "#FBBF24", icon: "flame", description: "Seraph-tier champion under the crimson moon.", position: 9, discordRoleId: "1574410866336727133", isStaffTitle: false, updatedAt: now },
    { rankId: "ascendant", name: "Ascendant", color: "#FB7185", icon: "flame", description: "Ascendant-tier competitor proving mastery.", position: 10, discordRoleId: "1574410716969181224", isStaffTitle: false, updatedAt: now },
    { rankId: "vanquished", name: "Vanquished", color: "#94A3B8", icon: "shield", description: "Vanquished-tier warrior forged in battle.", position: 11, discordRoleId: "1574410562350227496", isStaffTitle: false, updatedAt: now },
    { rankId: "wingless", name: "Wingless", color: "#64748B", icon: "user", description: "Wingless-tier member walking the fallen path.", position: 12, discordRoleId: "1574410390857719998", isStaffTitle: false, updatedAt: now },
    { rankId: "wanderer", name: "Wanderer", color: "#A1A1AA", icon: "target", description: "Wanderer-tier initiate entering The Fallens.", position: 13, discordRoleId: "1574409776798896289", isStaffTitle: false, updatedAt: now },

    // Demi Tier Roles
    { rankId: "demi_cosmic", name: "Demi Cosmic", color: "#D97706", icon: "star", description: "Demi Cosmic rank within The Fallens hierarchy.", position: 14, discordRoleId: "1574428143609970788", isStaffTitle: false, updatedAt: now },
    { rankId: "demi_celestial", name: "Demi Celestial", color: "#0284C7", icon: "star", description: "Demi Celestial rank within The Fallens hierarchy.", position: 15, discordRoleId: "1574427954237411452", isStaffTitle: false, updatedAt: now },
    { rankId: "demi_seraph", name: "Demi Seraph", color: "#CA8A04", icon: "flame", description: "Demi Seraph rank within The Fallens hierarchy.", position: 16, discordRoleId: "1574427801396842496", isStaffTitle: false, updatedAt: now },
    { rankId: "demi_ascendant", name: "Demi Ascendant", color: "#E11D48", icon: "flame", description: "Demi Ascendant rank within The Fallens hierarchy.", position: 17, discordRoleId: "1574427514510516265", isStaffTitle: false, updatedAt: now },
    { rankId: "demi_vanquished", name: "Demi Vanquished", color: "#64748B", icon: "shield", description: "Demi Vanquished rank within The Fallens hierarchy.", position: 18, discordRoleId: "1574427276601327636", isStaffTitle: false, updatedAt: now },
    { rankId: "demi_wingless", name: "Demi Wingless", color: "#52525B", icon: "user", description: "Demi Wingless rank within The Fallens hierarchy.", position: 19, discordRoleId: "1574426441574121574", isStaffTitle: false, updatedAt: now },
    { rankId: "demi_wanderer", name: "Demi Wanderer", color: "#71717A", icon: "target", description: "Demi Wanderer rank within The Fallens hierarchy.", position: 20, discordRoleId: "1574426104989745152", isStaffTitle: false, updatedAt: now },
  ];
}

export function getDefaultServerConfig(): ServerConfigRecord {
  return {
    configId: "default",
    guildId: null,
    clanName: "The Fallens",
    clanTag: "[FALLENS]",
    clanDescription: "One Clan. One Ecosystem. Disciplined competitive gaming under the crimson moon.",
    clanRankingLabel: "Unranked",
    discordInviteUrl: process.env.NEXT_PUBLIC_DISCORD_INVITE_URL || null,
    socials: {},
    rules: [
      { id: "r1", title: "Respect Every Warrior", description: "No harassment, hate speech, doxxing, or toxic attacks inside The Fallens channels or matches.", severity: "critical" },
      { id: "r2", title: "Zero Cheating or Exploits", description: "Hacks, scripts, macros, account sharing, or match fixing result in immediate removal.", severity: "critical" },
      { id: "r3", title: "No Unauthorized Links or Invites", description: "Do not spam Discord invites, referral links, or unverified external files.", severity: "high" },
      { id: "r4", title: "Honor Clan Identity", description: "Follow match captains, show up for scheduled clan wars, and represent The Fallens professionally.", severity: "standard" },
      { id: "r5", title: "No Raid or Spam Behavior", description: "Avoid message flooding, mass mentions, or disruptive mic/chat behavior.", severity: "high" },
    ],
    welcomeChannelId: null,
    goodbyeChannelId: null,
    announcementChannelId: "1574004815225163827",
    staffAnnouncementChannelId: "1574066645318766714",
    modLogChannelId: null,
    memberLogChannelId: null,
    recruitmentChannelId: null,
    verifiedRoleId: null,
    autoAssignRoleId: null,
    staffRoleIds: [],
    welcomeMessageTemplate: "Welcome to **The Fallens**, {user}. Read the rules and sharpen your blade.",
    goodbyeMessageTemplate: "{username} has departed from **The Fallens**.",
    syncDiscordAnnouncementsToWeb: true,
    autoMod: {
      enabled: true,
      antiSpam: true,
      antiRaid: true,
      antiMassMention: true,
      antiMaliciousLink: true,
      antiInvite: true,
      suspiciousAccountDays: 7,
      repeatedJoinLeaveLimit: 3,
      maxMessagesPer5s: 6,
      maxMentionsPerMessage: 5,
      raidJoinThreshold: 8,
      punishmentLadder: ["warn", "timeout", "kick", "ban"],
      blockedDomains: [],
    },
    modules: {
      moderation: true,
      automod: true,
      members: true,
      clan: true,
      staff: true,
      recruitment: true,
      logging: true,
      utilities: true,
      announcementsSync: true,
    },
    updatedBy: null,
    updatedAt: new Date().toISOString(),
  };
}
