import { NextResponse, type NextRequest } from "next/server";
import { buildDiscordOAuthUrl } from "@/lib/discord";
import { createOAuthState, OAUTH_STATE_COOKIE_NAME } from "@/lib/auth";
import { getEnvStatus, getServerEnv } from "@/lib/env";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(getClientKey(req.headers, "auth_login"), 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ success: false, data: null, error: "Too many login attempts." }, { status: 429 });
  }

  const status = getEnvStatus();
  const env = getServerEnv();
  if (!status.discordOAuthConfigured || !status.sessionSecretConfigured) {
    const loginUrl = new URL("/login?error=oauth_not_configured", env.appBaseUrl);
    return NextResponse.redirect(loginUrl);
  }

  const state = createOAuthState();
  const authUrl = buildDiscordOAuthUrl(state);
  const res = NextResponse.redirect(authUrl);
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    path: "/",
    maxAge: 600,
  });
  return res;
}
