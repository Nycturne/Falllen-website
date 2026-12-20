import { type NextRequest } from "next/server";
import type { ClanRank, MemberRecord, RecruitmentRecord } from "@shared/types";
import { requireBotOwner } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { getDefaultRanks } from "@/lib/defaults";
import { reviewRecruitmentSchema } from "@/lib/validation";
import { writeActivityEvent, writeAdminLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;

  const db = getDb();
  if (!db) return ok([]);

  const snap = await db
    .collection(COLLECTIONS.recruitment)
    .orderBy("submittedAt", "desc")
    .limit(200)
    .get();
  return ok(snap.docs.map((d) => d.data() as RecruitmentRecord));
}

export async function PATCH(req: NextRequest) {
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

  const parsed = reviewRecruitmentSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Validation failed.", 400);
  }

  const ref = db.collection(COLLECTIONS.recruitment).doc(parsed.data.applicationId);
  const snap = await ref.get();
  if (!snap.exists) return fail("Application not found.", 404);

  const app = snap.data() as RecruitmentRecord;
  const now = new Date().toISOString();
  const isApproved = parsed.data.status === "approved";

  const updatedApp: RecruitmentRecord = {
    ...app,
    status: parsed.data.status,
    reviewNote: parsed.data.reviewNote,
    reviewerDiscordId: parsed.data.status === "pending" ? null : auth.user.discordId,
    reviewedAt: parsed.data.status === "pending" ? null : now,
  };

  await ref.set(updatedApp, { merge: true });

  // When accepted, optionally add/verify the applicant on the WEBSITE roster ONLY.
  // MANUAL ROLE POLICY: Never automatically adds or removes Discord roles!
  let addedToRoster = false;
  let assignedRankName: string | null = null;
  if (isApproved && parsed.data.addToRoster !== false && app.applicantDiscordId) {
    const rankId = parsed.data.assignRankId || "wanderer";
    const rankSnap = await db.collection(COLLECTIONS.ranks).doc(rankId).get();
    const rank: ClanRank = rankSnap.exists
      ? (rankSnap.data() as ClanRank)
      : getDefaultRanks().find((r) => r.rankId === rankId) ??
        getDefaultRanks().find((r) => r.rankId === "wanderer")!;

    assignedRankName = rank.name;
    const memberRef = db.collection(COLLECTIONS.members).doc(app.applicantDiscordId);
    const memberSnap = await memberRef.get();

    if (memberSnap.exists) {
      await memberRef.set(
        {
          verified: true,
          isActive: true,
          ...(parsed.data.assignRankId
            ? {
                rankId: rank.rankId,
                rankName: rank.name,
                rankColor: rank.color,
                rankPosition: rank.position,
              }
            : {}),
          updatedAt: now,
        },
        { merge: true },
      );
    } else {
      const memberDoc: MemberRecord = {
        discordId: app.applicantDiscordId,
        username: app.applicantUsername,
        displayName: app.answers?.["In-Game Name"] || app.applicantUsername,
        avatarUrl: app.applicantAvatarUrl ?? null,
        rankId: rank.rankId,
        rankName: rank.name,
        rankColor: rank.color,
        rankPosition: rank.position,
        discordRoleIds: [],
        joinDate: now,
        leftAt: null,
        verified: true,
        isActive: true,
        totalMatches: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        winRate: 0,
        points: 0,
        currentStreak: 0,
        bestStreak: 0,
        weeklyWins: 0,
        weeklyLosses: 0,
        weeklyPoints: 0,
        monthlyWins: 0,
        monthlyLosses: 0,
        monthlyPoints: 0,
        warningCount: 0,
        achievements: [],
        messageCount: 0,
        voiceMinutes: 0,
        lastActiveAt: now,
        updatedAt: now,
      };
      await memberRef.set(memberDoc);
    }
    addedToRoster = true;
  }

  await Promise.all([
    writeAdminLog({
      actorDiscordId: auth.user.discordId,
      action: `RECRUITMENT_${parsed.data.status.toUpperCase()}`,
      target: parsed.data.applicationId,
      previousValue: { status: app.status },
      newValue: {
        status: parsed.data.status,
        reviewNote: parsed.data.reviewNote,
        addedToRoster,
        assignedRankName,
      },
    }),
    writeActivityEvent({
      type: isApproved ? "member_join" : "system",
      actorDiscordId: auth.user.discordId,
      actorName: auth.user.displayName,
      targetDiscordId: app.applicantDiscordId,
      summary:
        parsed.data.status === "approved"
          ? `Application accepted for ${app.applicantUsername}${assignedRankName ? ` (${assignedRankName})` : ""}.`
          : parsed.data.status === "rejected"
            ? `Application denied for ${app.applicantUsername}.`
            : `Application reopened for ${app.applicantUsername}.`,
    }),
  ]);

  return ok({
    application: updatedApp,
    addedToRoster,
    assignedRankName,
  });
}

export async function DELETE(req: NextRequest) {
  const auth = requireBotOwner(req);
  if (!auth.ok) return auth.response;
  if (!verifyCsrfOrigin(req)) return fail("Invalid request origin.", 403);

  const applicationId = (req.nextUrl.searchParams.get("applicationId") ?? "").trim();
  if (!applicationId) return fail("applicationId query parameter is required.", 400);

  const db = getDb();
  if (!db) return fail("Firebase is not configured.", 503);

  const ref = db.collection(COLLECTIONS.recruitment).doc(applicationId);
  const snap = await ref.get();
  if (!snap.exists) return fail("Application not found.", 404);

  const prev = snap.data() as RecruitmentRecord;
  await ref.delete();

  await writeAdminLog({
    actorDiscordId: auth.user.discordId,
    action: "RECRUITMENT_DELETED",
    target: applicationId,
    previousValue: { applicantUsername: prev.applicantUsername, status: prev.status },
  });

  return ok({ deleted: true, applicationId });
}
