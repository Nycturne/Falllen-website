import crypto from "crypto";
import { type NextRequest } from "next/server";
import type { AnnouncementRecord, ServerConfigRecord } from "@shared/types";
import { requireLeadershipOrOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { createAnnouncementSchema } from "@/lib/validation";
import { writeActivityEvent, writeAdminLog } from "@/lib/audit";
import { isBotOwnerDiscordId } from "@/lib/permissions";
import { publishAnnouncementToDiscordChannels } from "@/lib/discord";

export async function GET(req: NextRequest) {
  const auth = await requireLeadershipOrOwner(req);
  if (!auth.ok) return auth.response;

  const db = getDb();
  if (!db) return ok([]);

  const snap = await db.collection(COLLECTIONS.announcements).orderBy("createdAt", "desc").limit(100).get();
  return ok(snap.docs.map((d) => d.data() as AnnouncementRecord));
}

export async function POST(req: NextRequest) {
  const auth = await requireLeadershipOrOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON payload.", 400);
  }

  const parsed = createAnnouncementSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Validation failed.", 400);
  }

  const isOwner = isBotOwnerDiscordId(auth.user.discordId);
  const cfgSnap = await db.collection(COLLECTIONS.serverConfig).doc("default").get();
  const cfg = cfgSnap.exists ? (cfgSnap.data() as Partial<ServerConfigRecord>) : null;

  const delivery = await publishAnnouncementToDiscordChannels({
    config: cfg,
    publishToDiscord: Boolean(parsed.data.publishToDiscord),
    publishToAnnouncementChannel: parsed.data.publishToAnnouncementChannel,
    publishToStaffChannel: parsed.data.publishToStaffChannel,
    title: parsed.data.title,
    description: parsed.data.description,
    category: parsed.data.category,
    authorName: auth.user.displayName,
  });

  if (delivery.errors.length > 0) {
    console.error("[leadership/announcements] Discord delivery errors:", delivery.errors.join("; "));
  }

  const announcementId = `ann_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  const primaryChannelId = delivery.channelIds[0] ?? null;
  const primaryMessageId = primaryChannelId ? delivery.messageIds[primaryChannelId] ?? null : null;

  const doc: AnnouncementRecord = {
    announcementId,
    title: parsed.data.title,
    description: parsed.data.description,
    category: parsed.data.category,
    authorId: auth.user.discordId,
    authorName: auth.user.displayName,
    authorAvatarUrl: auth.user.avatarUrl,
    pinned: parsed.data.pinned,
    publishedToDiscord: delivery.channelIds.length > 0,
    discordMessageId: primaryMessageId,
    discordChannelId: primaryChannelId,
    discordChannelIds: delivery.channelIds,
    discordMessageIds: delivery.messageIds,
    source: "website",
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.announcements).doc(announcementId).set(doc);

  await Promise.all([
    writeAdminLog({
      actorDiscordId: auth.user.discordId,
      action: isOwner ? "ANNOUNCEMENT_CREATED" : "LEADERSHIP_ANNOUNCEMENT_CREATED",
      target: announcementId,
      newValue: { title: doc.title, category: doc.category, role: auth.user.clanRankName },
    }),
    writeActivityEvent({
      type: "announcement",
      actorDiscordId: auth.user.discordId,
      actorName: auth.user.displayName,
      summary: `New ${doc.category} announcement by ${auth.user.displayName}: ${doc.title}`,
    }),
  ]);

  return ok(doc, undefined, 201);
}
