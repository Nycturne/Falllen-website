import { getServerEnv } from "@/lib/env";

export interface DiscordUserProfile {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
}

export interface DiscordGuildMember {
  nick?: string | null;
  roles: string[];
  joined_at?: string;
}

export function getDiscordAvatarUrl(
  userId: string,
  avatarHash: string | null | undefined,
): string {
  if (avatarHash) {
    const ext = avatarHash.startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${ext}?size=256`;
  }
  try {
    const index = Number((BigInt(userId) >> BigInt(22)) % BigInt(6));
    return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
  } catch {
    return "https://cdn.discordapp.com/embed/avatars/0.png";
  }
}

export function buildDiscordOAuthUrl(state: string): string {
  const env = getServerEnv();
  const params = new URLSearchParams({
    client_id: env.discordClientId,
    redirect_uri: env.discordRedirectUri,
    response_type: "code",
    scope: "identify guilds.members.read",
    state,
    prompt: "none",
  });
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

export async function exchangeCodeForToken(code: string): Promise<string> {
  const env = getServerEnv();
  const body = new URLSearchParams({
    client_id: env.discordClientId,
    client_secret: env.discordClientSecret,
    grant_type: "authorization_code",
    code,
    redirect_uri: env.discordRedirectUri,
  });

  const res = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Discord token exchange failed (${res.status}).`);
  }

  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error("Discord OAuth response did not contain an access token.");
  }
  return data.access_token;
}

export async function fetchDiscordUser(accessToken: string): Promise<DiscordUserProfile> {
  const res = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Discord user profile (${res.status}).`);
  }
  return (await res.json()) as DiscordUserProfile;
}

export async function fetchDiscordGuildMember(
  accessToken: string,
  guildId: string,
): Promise<DiscordGuildMember | null> {
  if (!guildId) return null;
  const res = await fetch(
    `https://discord.com/api/users/@me/guilds/${encodeURIComponent(guildId)}/member`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );
  if (res.status === 404 || res.status === 403) {
    return null;
  }
  if (!res.ok) {
    return null;
  }
  return (await res.json()) as DiscordGuildMember;
}

export async function postAnnouncementToDiscordChannel(input: {
  channelId: string;
  title: string;
  description: string;
  category: string;
  authorName: string;
}): Promise<{ messageId: string; channelId: string }> {
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim() ?? "";
  if (!botToken) {
    throw new Error("DISCORD_BOT_TOKEN is not configured on the server.");
  }

  const res = await fetch(
    `https://discord.com/api/v10/channels/${encodeURIComponent(input.channelId)}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        embeds: [
          {
            title: `[${input.category}] ${input.title}`.slice(0, 256),
            description: input.description.slice(0, 4096),
            color: 0xdc143c,
            footer: { text: `The Fallens • Published by ${input.authorName}` },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
      cache: "no-store",
    },
  );

  if (!res.ok) {
    throw new Error(`Discord rejected announcement post (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as { id?: string; channel_id?: string };
  if (!data.id) {
    throw new Error("Discord response did not include a message ID.");
  }
  return { messageId: data.id, channelId: data.channel_id || input.channelId };
}

export const DEFAULT_ANNOUNCEMENT_CHANNEL_ID = "1574004815225163827";
export const DEFAULT_STAFF_ANNOUNCEMENT_CHANNEL_ID = "1574066645318766714";

export async function publishAnnouncementToDiscordChannels(input: {
  config: {
    announcementChannelId?: string | null;
    staffAnnouncementChannelId?: string | null;
  } | null;
  publishToDiscord: boolean;
  publishToAnnouncementChannel?: boolean;
  publishToStaffChannel?: boolean;
  title: string;
  description: string;
  category: string;
  authorName: string;
}): Promise<{
  channelIds: string[];
  messageIds: Record<string, string>;
  errors: string[];
}> {
  const hasExplicitSelection =
    input.publishToAnnouncementChannel !== undefined ||
    input.publishToStaffChannel !== undefined;

  const sendMain = hasExplicitSelection
    ? Boolean(input.publishToAnnouncementChannel)
    : input.publishToDiscord;
  const sendStaff = hasExplicitSelection
    ? Boolean(input.publishToStaffChannel)
    : input.publishToDiscord;

  const targets = new Set<string>();
  const mainCh = input.config?.announcementChannelId || DEFAULT_ANNOUNCEMENT_CHANNEL_ID;
  const staffCh = input.config?.staffAnnouncementChannelId || DEFAULT_STAFF_ANNOUNCEMENT_CHANNEL_ID;

  if (sendMain && /^\d{17,20}$/.test(String(mainCh))) targets.add(String(mainCh));
  if (sendStaff && /^\d{17,20}$/.test(String(staffCh))) targets.add(String(staffCh));

  const channelIds: string[] = [];
  const messageIds: Record<string, string> = {};
  const errors: string[] = [];

  for (const chId of targets) {
    try {
      const sent = await postAnnouncementToDiscordChannel({
        channelId: chId,
        title: input.title,
        description: input.description,
        category: input.category,
        authorName: input.authorName,
      });
      channelIds.push(sent.channelId);
      messageIds[sent.channelId] = sent.messageId;
    } catch (err) {
      errors.push(`${chId}: ${err instanceof Error ? err.message : "unknown error"}`);
    }
  }

  return { channelIds, messageIds, errors };
}
