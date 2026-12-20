import crypto from "crypto";
import { type NextRequest } from "next/server";
import type { RecruitmentRecord } from "@shared/types";
import { getRequestSession } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { createApplicationSchema } from "@/lib/validation";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";
import { writeActivityEvent } from "@/lib/audit";

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const rl = checkRateLimit(getClientKey(req.headers, "recruitment_apply"), 5, 60_000 * 10);
  if (!rl.allowed) {
    return fail("Too many applications submitted recently. Please wait a few minutes.", 429);
  }

  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON payload.", 400);
  }

  const session = getRequestSession(req);
  const merged =
    typeof body === "object" && body !== null
      ? {
          ...(body as Record<string, unknown>),
          ...(session
            ? {
                discordId: session.discordId,
                username: session.username,
              }
            : {}),
        }
      : body;

  const parsed = createApplicationSchema.safeParse(merged);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Please complete all fields accurately.", 400);
  }

  const dupSnap = await db
    .collection(COLLECTIONS.recruitment)
    .where("applicantDiscordId", "==", parsed.data.discordId)
    .where("status", "==", "pending")
    .limit(1)
    .get();
  if (!dupSnap.empty) {
    return fail("You already have a pending The Fallens application under review.", 409);
  }

  const applicationId = `app_${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  const doc: RecruitmentRecord = {
    applicationId,
    applicantDiscordId: parsed.data.discordId,
    applicantUsername: parsed.data.username,
    applicantAvatarUrl: session?.avatarUrl ?? null,
    answers: {
      "In-Game Name": parsed.data.ign,
      "Role / Region": parsed.data.roleOrRegion,
      Experience: parsed.data.experience,
      "Why The Fallens": parsed.data.whyJoin,
    },
    status: "pending",
    reviewerDiscordId: null,
    reviewNote: null,
    submittedAt: now,
    reviewedAt: null,
  };

  await db.collection(COLLECTIONS.recruitment).doc(applicationId).set(doc);
  await writeActivityEvent({
    type: "system",
    actorDiscordId: doc.applicantDiscordId,
    actorName: doc.applicantUsername,
    summary: `New recruitment application submitted on website by ${doc.applicantUsername}.`,
  });

  return ok({ applicationId, status: "pending" }, undefined, 201);
}
