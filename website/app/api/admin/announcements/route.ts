import crypto from "crypto";
import { type NextRequest } from "next/server";
import type { AnnouncementRecord } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { createAnnouncementSchema } from "@/lib/validation";
import { writeActivityEvent, writeAdminLog } from "@/lib/audit";
import { enqueueBotCommand } from "@/lib/commands";

export async function GET(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;

  const db = getDb();
  if (!db) return ok([]);

  const snap = await db.collection(COLLECTIONS.announcements).orderBy("createdAt", "desc").limit(100).get();
  return ok(snap.docs.map((d) => d.data() as AnnouncementRecord));
}

export async function POST(req: NextRequest) {
  const auth = requireBotOwner(req);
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

  const announcementId = `ann_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  const doc: AnnouncementRecord = {
    announcementId,
    title: parsed.data.title,
    description: parsed.data.description,
    category: parsed.data.category,
    authorId: auth.user.discordId,
    authorName: auth.user.displayName,
    authorAvatarUrl: auth.user.avatarUrl,
    pinned: parsed.data.pinned,
    publishedToDiscord: parsed.data.publishToDiscord,
    discordMessageId: null,
    discordChannelId: null,
    source: "website",
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.announcements).doc(announcementId).set(doc);

  if (parsed.data.publishToDiscord) {
    await enqueueBotCommand({
      requestedBy: auth.user.discordId,
      actionType: "PUBLISH_ANNOUNCEMENT",
      payload: {
        announcementId,
        title: doc.title,
        description: doc.description,
        category: doc.category,
        authorName: doc.authorName,
      },
    });
  }

  await Promise.all([
    writeAdminLog({
      actorDiscordId: auth.user.discordId,
      action: "ANNOUNCEMENT_CREATED",
      target: announcementId,
      newValue: { title: doc.title, category: doc.category, publishToDiscord: parsed.data.publishToDiscord },
    }),
    writeActivityEvent({
      type: "announcement",
      actorDiscordId: auth.user.discordId,
      actorName: auth.user.displayName,
      summary: `New ${doc.category} announcement: ${doc.title}`,
    }),
  ]);

  return ok(doc, undefined, 201);
}
