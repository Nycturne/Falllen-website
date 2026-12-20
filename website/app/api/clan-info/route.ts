import type { ServerConfigRecord } from "@shared/types";
import { ok } from "@/lib/api-response";
import { getDefaultServerConfig } from "@/lib/defaults";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";

export async function GET() {
  const db = getDb();
  const fallback = getDefaultServerConfig();
  const config = db
    ? ((await db.collection(COLLECTIONS.serverConfig).doc("default").get()).data() as ServerConfigRecord | undefined) ?? fallback
    : fallback;

  // Return ONLY safe public clan information — never expose internal webhook/config secrets.
  return ok({
    clanName: config.clanName,
    clanTag: config.clanTag,
    clanDescription: config.clanDescription,
    clanRankingLabel: config.clanRankingLabel,
    discordInviteUrl: config.discordInviteUrl,
    socials: config.socials,
    rules: config.rules,
  });
}
