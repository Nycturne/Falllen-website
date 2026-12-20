import { type NextRequest } from "next/server";
import { getRequestSession } from "@/lib/auth";
import { ok } from "@/lib/api-response";
import { getEnvStatus } from "@/lib/env";

export async function GET(req: NextRequest) {
  const user = getRequestSession(req);
  const envStatus = getEnvStatus();
  return ok({
    authenticated: Boolean(user),
    user,
    setupReady:
      envStatus.firebaseConfigured &&
      envStatus.discordOAuthConfigured &&
      envStatus.botOwnerConfigured &&
      envStatus.sessionSecretConfigured,
  });
}
