import type {
  ModerationActionType,
  ModerationRecord,
  RecruitmentRecord,
  RecruitmentStatus,
} from "@shared/types";

function toIsoString(val: unknown): string {
  if (typeof val === "string" && val.trim().length > 0) return val;
  if (typeof val === "number" && Number.isFinite(val)) {
    const ms = val > 1e12 ? val : val * 1000;
    return new Date(ms).toISOString();
  }
  return new Date(0).toISOString();
}

function normalizeAnswers(raw: unknown): Record<string, string> {
  if (Array.isArray(raw)) {
    const out: Record<string, string> = {};
    for (const item of raw) {
      if (item && typeof item === "object") {
        const q = String((item as { question?: unknown }).question ?? "Question");
        const a = String((item as { answer?: unknown }).answer ?? "");
        out[q] = a;
      }
    }
    return out;
  }
  if (raw && typeof raw === "object") {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      out[k] = String(v ?? "");
    }
    return out;
  }
  return {};
}

function normalizeRecruitmentStatus(raw: unknown): RecruitmentStatus {
  const s = String(raw ?? "pending").toLowerCase();
  if (s === "approved" || s === "accepted") return "approved";
  if (s === "rejected" || s === "denied") return "rejected";
  return "pending";
}

/**
 * Normalizes both website-created (`applicationId`, `applicantDiscordId`, `submittedAt`)
 * and Discord-bot-created (`app_id`, `applicant_id`, `created_at`) recruitment documents.
 * Returns null for internal bot pending-lock helper docs (`*_pending_*`).
 */
export function normalizeRecruitmentDoc(
  docId: string,
  data: Record<string, unknown>,
): RecruitmentRecord | null {
  if (docId.includes("_pending_")) return null;
  const applicantDiscordId = String(data.applicantDiscordId ?? data.applicant_id ?? "").trim();
  if (!applicantDiscordId) return null;

  return {
    applicationId: docId,
    applicantDiscordId,
    applicantUsername: String(data.applicantUsername ?? data.applicant_name ?? applicantDiscordId),
    applicantAvatarUrl:
      typeof data.applicantAvatarUrl === "string" ? data.applicantAvatarUrl : null,
    answers: normalizeAnswers(data.answers),
    status: normalizeRecruitmentStatus(data.status),
    reviewerDiscordId:
      typeof data.reviewerDiscordId === "string"
        ? data.reviewerDiscordId
        : typeof data.reviewer_id === "string"
          ? data.reviewer_id
          : null,
    reviewNote:
      typeof data.reviewNote === "string"
        ? data.reviewNote
        : typeof data.review_note === "string"
          ? data.review_note
          : null,
    submittedAt: toIsoString(data.submittedAt ?? data.created_at ?? data.timestamp),
    reviewedAt:
      data.reviewedAt || data.review_date
        ? toIsoString(data.reviewedAt ?? data.review_date)
        : null,
  };
}

/**
 * Returns the Discord bot's companion pending-lock document ID (if any) for a recruitment doc.
 */
export function getBotRecruitmentLockDocId(
  data: Record<string, unknown>,
  applicantDiscordId: string,
): string | null {
  const guildId = typeof data.guild_id === "string" ? data.guild_id : "";
  if (guildId && applicantDiscordId) {
    return `${guildId}_pending_${applicantDiscordId}`;
  }
  return null;
}

const VALID_MOD_ACTIONS = new Set<ModerationActionType>([
  "ban",
  "unban",
  "kick",
  "timeout",
  "untimeout",
  "warn",
  "clear_warnings",
  "lock",
  "unlock",
  "slowmode",
  "automod_action",
  "report",
]);

function normalizeModAction(rawType: unknown, rawAction: unknown): ModerationActionType {
  const t = String(rawType ?? "").toLowerCase();
  if (t === "warning") return "warn";
  if (VALID_MOD_ACTIONS.has(t as ModerationActionType)) return t as ModerationActionType;
  const a = String(rawAction ?? "").toLowerCase();
  if (a.includes("warning") || a === "warn") return "warn";
  if (a.includes("unban")) return "unban";
  if (a.includes("ban")) return "ban";
  if (a.includes("kick")) return "kick";
  if (a.includes("untimeout") || a.includes("timeout removed")) return "untimeout";
  if (a.includes("timeout")) return "timeout";
  if (a.includes("automod")) return "automod_action";
  return "warn";
}

/**
 * Normalizes both website-created and Discord-bot-created moderation documents.
 * Returns null for internal helper docs (`*_meta`, `*_appeals`).
 */
export function normalizeModerationDoc(
  docId: string,
  data: Record<string, unknown>,
): ModerationRecord | null {
  if (docId.endsWith("_meta") || docId.endsWith("_appeals")) return null;
  const targetDiscordId = String(data.targetDiscordId ?? data.target_id ?? "").trim();
  const moderatorDiscordId = String(data.moderatorDiscordId ?? data.moderator_id ?? "").trim();
  if (!targetDiscordId && !moderatorDiscordId) return null;

  const durationRaw = data.durationSeconds ?? data.duration_seconds;
  const durationSeconds = typeof durationRaw === "number" ? durationRaw : null;
  const srcRaw = String(data.source ?? "discord");
  const source: ModerationRecord["source"] =
    srcRaw === "website_command" || srcRaw === "automod" ? srcRaw : "discord";

  return {
    moderationId: String(data.moderationId ?? docId),
    targetDiscordId,
    targetUsername: String(data.targetUsername ?? targetDiscordId),
    moderatorDiscordId,
    moderatorUsername: String(data.moderatorUsername ?? moderatorDiscordId),
    action: normalizeModAction(data.record_type, data.action),
    reason: String(data.reason ?? "No reason provided."),
    durationSeconds,
    active: data.active !== false,
    source,
    timestamp: toIsoString(data.created_at ?? data.timestamp),
  };
}
