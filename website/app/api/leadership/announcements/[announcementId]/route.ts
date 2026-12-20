import { type NextRequest } from "next/server";
import type { AnnouncementRecord } from "@shared/types";
import { requireLeadershipOrOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { updateAnnouncementSchema } from "@/lib/validation";
import { writeAdminLog } from "@/lib/audit";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ announcementId: string }> },
) {
  const auth = await requireLeadershipOrOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const { announcementId } = await context.params;
  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON payload.", 400);
  }

  const parsed = updateAnnouncementSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Validation failed.", 400);
  }

  const ref = db.collection(COLLECTIONS.announcements).doc(announcementId);
  const snap = await ref.get();
  if (!snap.exists) return fail("Announcement not found.", 404);

  const prev = snap.data() as AnnouncementRecord;
  const updated: AnnouncementRecord = {
    ...prev,
    ...parsed.data,
    updatedAt: new Date().toISOString(),
  };
  await ref.set(updated);

  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "LEADERSHIP_ANNOUNCEMENT_UPDATED",
    target: announcementId,
    previousValue: { title: prev.title, pinned: prev.pinned, category: prev.category },
    newValue: { title: updated.title, pinned: updated.pinned, category: updated.category, role: auth.user.clanRankName },
  });

  return ok(updated);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ announcementId: string }> },
) {
  const auth = await requireLeadershipOrOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const { announcementId } = await context.params;
  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  const ref = db.collection(COLLECTIONS.announcements).doc(announcementId);
  const snap = await ref.get();
  if (!snap.exists) return fail("Announcement not found.", 404);

  const prev = snap.data() as AnnouncementRecord;
  await ref.delete();

  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "LEADERSHIP_ANNOUNCEMENT_DELETED",
    target: announcementId,
    previousValue: { title: prev.title },
    newValue: { role: auth.user.clanRankName },
  });

  return ok({ deleted: true, announcementId });
}
