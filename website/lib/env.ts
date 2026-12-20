export interface ServerEnvStatus {
  firebaseConfigured: boolean;
  discordOAuthConfigured: boolean;
  botOwnerConfigured: boolean;
  sessionSecretConfigured: boolean;
  guildIdConfigured: boolean;
  missingVars: string[];
}

const PLACEHOLDER_PATTERNS = [
  /^$/,
  /^your_/i,
  /^replace_/i,
  /^123456789012345678$/,
  /^your-firebase-project-id$/i,
];

function isRealValue(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return !PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function isLocalhostUrl(value: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(value.trim());
}

export function getServerEnv() {
  const botOwnerDiscordId = process.env.BOT_OWNER_DISCORD_ID?.trim() ?? "";
  const discordClientId = process.env.DISCORD_CLIENT_ID?.trim() ?? "";
  const discordClientSecret = process.env.DISCORD_CLIENT_SECRET?.trim() ?? "";
  const discordGuildId = process.env.DISCORD_GUILD_ID?.trim() ?? "";

  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim() ||
    "";
  const vercelOrigin = vercelHost ? `https://${vercelHost.replace(/^https?:\/\//i, "").replace(/\/$/, "")}` : "";

  const configuredBaseUrl = process.env.APP_BASE_URL?.trim() ?? "";
  const appBaseUrl = (
    vercelOrigin && (!configuredBaseUrl || configuredBaseUrl.includes("REPLACE_WITH_") || isLocalhostUrl(configuredBaseUrl))
      ? vercelOrigin
      : configuredBaseUrl || "http://localhost:3000"
  ).replace(/\/$/, "");

  const configuredRedirectUri = process.env.DISCORD_REDIRECT_URI?.trim() ?? "";
  const discordRedirectUri =
    vercelOrigin && (!configuredRedirectUri || configuredRedirectUri.includes("REPLACE_WITH_") || isLocalhostUrl(configuredRedirectUri))
      ? `${appBaseUrl}/api/auth/callback`
      : configuredRedirectUri || `${appBaseUrl}/api/auth/callback`;

  const discordInviteUrl =
    process.env.DISCORD_INVITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_DISCORD_INVITE_URL?.trim() ||
    "";
  const firebaseProjectId = process.env.FIREBASE_PROJECT_ID?.trim() ?? "";
  const firebaseServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT?.trim() ?? "";
  const firebaseServiceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() ?? "";
  const sessionSecret = process.env.SESSION_SECRET?.trim() ?? "";
  const requireGuildMembership = (process.env.REQUIRE_GUILD_MEMBERSHIP ?? "true").toLowerCase() !== "false";
  const allowBotRestart = (process.env.ALLOW_BOT_RESTART ?? "false").toLowerCase() === "true";

  return {
    botOwnerDiscordId,
    discordClientId,
    discordClientSecret,
    discordGuildId,
    discordRedirectUri,
    discordInviteUrl,
    firebaseProjectId,
    firebaseServiceAccount,
    firebaseServiceAccountPath,
    sessionSecret,
    appBaseUrl,
    requireGuildMembership,
    allowBotRestart,
    isProduction: process.env.NODE_ENV === "production",
  };
}

export function isValidDiscordId(id: string | undefined | null): id is string {
  return typeof id === "string" && /^\d{17,20}$/.test(id.trim());
}

export function getEnvStatus(): ServerEnvStatus {
  const env = getServerEnv();
  const missingVars: string[] = [];

  const firebaseConfigured =
    isRealValue(env.firebaseProjectId) &&
    (isRealValue(env.firebaseServiceAccount) || isRealValue(env.firebaseServiceAccountPath));
  if (!isRealValue(env.firebaseProjectId)) missingVars.push("FIREBASE_PROJECT_ID");
  if (!isRealValue(env.firebaseServiceAccount) && !isRealValue(env.firebaseServiceAccountPath)) {
    missingVars.push("FIREBASE_SERVICE_ACCOUNT");
  }

  const discordOAuthConfigured =
    isRealValue(env.discordClientId) && isRealValue(env.discordClientSecret);
  if (!isRealValue(env.discordClientId)) missingVars.push("DISCORD_CLIENT_ID");
  if (!isRealValue(env.discordClientSecret)) missingVars.push("DISCORD_CLIENT_SECRET");

  const botOwnerConfigured =
    isRealValue(env.botOwnerDiscordId) && isValidDiscordId(env.botOwnerDiscordId);
  if (!botOwnerConfigured) missingVars.push("BOT_OWNER_DISCORD_ID");

  const sessionSecretConfigured =
    isRealValue(env.sessionSecret) && env.sessionSecret.length >= 32;
  if (!sessionSecretConfigured) missingVars.push("SESSION_SECRET");

  const guildIdConfigured =
    isRealValue(env.discordGuildId) && isValidDiscordId(env.discordGuildId);
  if (!guildIdConfigured) missingVars.push("DISCORD_GUILD_ID");

  return {
    firebaseConfigured,
    discordOAuthConfigured,
    botOwnerConfigured,
    sessionSecretConfigured,
    guildIdConfigured,
    missingVars,
  };
}
