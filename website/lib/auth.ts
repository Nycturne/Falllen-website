import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import type { SessionUser } from "@shared/types";
import { getServerEnv } from "@/lib/env";
import {
  canAccessAdmin,
  canManageAnnouncementsAndRecruitment,
  isBotOwnerDiscordId,
  LEADERSHIP_ROLE_IDS,
  resolvePermissionTier,
} from "@/lib/permissions";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { fail } from "@/lib/api-response";

export const SESSION_COOKIE_NAME = "fallen_session";
export const OAUTH_STATE_COOKIE_NAME = "fallen_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSigningKey(): Buffer | null {
  const secret = getServerEnv().sessionSecret;
  if (!secret || secret.length < 32) {
    return null;
  }
  return crypto.createHash("sha256").update(secret, "utf8").digest();
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

function signPayload(payloadB64: string, key: Buffer): string {
  return crypto.createHmac("sha256", key).update(payloadB64, "utf8").digest("base64url");
}

export function createSessionToken(user: Omit<SessionUser, "isBotOwner" | "permissionTier" | "exp">): string | null {
  const key = getSigningKey();
  if (!key) return null;

  const isOwner = isBotOwnerDiscordId(user.discordId);
  const fullPayload: SessionUser = {
    discordId: user.discordId,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    isGuildMember: user.isGuildMember,
    guildRoleIds: user.guildRoleIds,
    clanRankName: user.clanRankName,
    clanRankColor: user.clanRankColor,
    isBotOwner: isOwner,
    permissionTier: resolvePermissionTier(user.discordId, user.clanRankName, user.isGuildMember),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };

  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const signature = signPayload(payloadB64, key);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): SessionUser | null {
  if (!token || typeof token !== "string") return null;
  const key = getSigningKey();
  if (!key) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = signPayload(payloadB64, key);
  const a = Buffer.from(sigB64, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(payloadB64)) as SessionUser;
    if (!parsed || typeof parsed.discordId !== "string" || typeof parsed.exp !== "number") {
      return null;
    }
    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    // Re-derive Bot Owner status & permission tier strictly from server env on EVERY read.
    const isOwner = isBotOwnerDiscordId(parsed.discordId);
    return {
      ...parsed,
      isBotOwner: isOwner,
      permissionTier: resolvePermissionTier(
        parsed.discordId,
        parsed.clanRankName,
        parsed.isGuildMember,
      ),
    };
  } catch {
    return null;
  }
}

export function createOAuthState(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export async function getServerSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const user = verifySessionToken(token);
  if (!user) return null;

  // Refresh rank/role membership from live Firestore so promotions, demotions,
  // and Discord → Website role syncs take effect immediately in website UI & pages.
  const db = getDb();
  if (db) {
    try {
      const snap = await db.collection(COLLECTIONS.members).doc(user.discordId).get();
      if (snap.exists) {
        const m = snap.data() as {
          rankName?: string;
          rankColor?: string;
          discordRoleIds?: string[];
          isActive?: boolean;
          displayName?: string;
          avatarUrl?: string | null;
        };
        const isActive = m.isActive !== false;
        const rankName = m.rankName || user.clanRankName;
        const guildRoleIds = isActive ? (m.discordRoleIds ?? user.guildRoleIds).map(String) : [];
        const isGuildMember = isActive ? user.isGuildMember : false;
        const isOwner = isBotOwnerDiscordId(user.discordId);
        return {
          ...user,
          displayName: m.displayName || user.displayName,
          avatarUrl: m.avatarUrl ?? user.avatarUrl,
          clanRankName: rankName,
          clanRankColor: m.rankColor || user.clanRankColor,
          guildRoleIds,
          isGuildMember,
          isBotOwner: isOwner,
          permissionTier: resolvePermissionTier(user.discordId, rankName, isGuildMember),
        };
      }
    } catch {
      // Fail safely to signed session cookie if Firestore is temporarily unreachable.
    }
  }
  return user;
}

export function getRequestSession(req: NextRequest): SessionUser | null {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function requireSession(req: NextRequest):
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse } {
  const user = getRequestSession(req);
  if (!user) {
    return { ok: false, response: fail("Authentication required.", 401) };
  }
  const env = getServerEnv();
  if (env.requireGuildMembership && !user.isBotOwner && !user.isGuildMember) {
    return {
      ok: false,
      response: fail("Verified FALLEN Discord server membership required.", 403),
    };
  }
  return { ok: true, user };
}

export function requireBotOwner(req: NextRequest):
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse } {
  const user = getRequestSession(req);
  if (!user) {
    return { ok: false, response: fail("Authentication required.", 401) };
  }
  if (!canAccessAdmin(user)) {
    return {
      ok: false,
      response: fail(
        "Forbidden: Only the verified Bot Owner account may perform administrative actions.",
        403,
      ),
    };
  }
  return { ok: true, user };
}

/**
 * Allows ONLY the verified Bot Owner OR current Founder / Leader / Co Leader
 * (re-checked against live Firestore member record when available so demotions take effect immediately).
 * Strictly scoped to Announcements & Recruitment routes.
 */
export async function requireLeadershipOrOwner(req: NextRequest): Promise<
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse }
> {
  const user = getRequestSession(req);
  if (!user) {
    return { ok: false, response: fail("Authentication required.", 401) };
  }
  if (user.isBotOwner === true && isBotOwnerDiscordId(user.discordId)) {
    return { ok: true, user };
  }
  if (!user.isGuildMember) {
    return {
      ok: false,
      response: fail("Forbidden: Verified FALLEN Founder, Leader, Co Leader, or Bot Owner required.", 403),
    };
  }

  const db = getDb();
  if (db) {
    const snap = await db.collection(COLLECTIONS.members).doc(user.discordId).get();
    if (snap.exists) {
      const m = snap.data() as {
        rankName?: string;
        discordRoleIds?: string[];
        isActive?: boolean;
      };
      if (m.isActive === false) {
        return { ok: false, response: fail("Forbidden: Inactive clan member.", 403) };
      }
      const roleIds = (m.discordRoleIds ?? []).map(String);
      const hasRoleId = roleIds.some((id) => LEADERSHIP_ROLE_IDS.has(id));
      const rankLower = (m.rankName ?? "").trim().toLowerCase();
      const hasRank =
        rankLower === "founder" ||
        rankLower === "leader" ||
        rankLower === "co leader" ||
        rankLower === "co-leader";
      if (!hasRoleId && !hasRank) {
        return {
          ok: false,
          response: fail(
            "Forbidden: Only Founder, Leader, Co Leader, or the Bot Owner can manage announcements and recruitment.",
            403,
          ),
        };
      }
      return { ok: true, user: { ...user, clanRankName: m.rankName || user.clanRankName, guildRoleIds: roleIds } };
    }
  }

  if (!canManageAnnouncementsAndRecruitment(user)) {
    return {
      ok: false,
      response: fail(
        "Forbidden: Only Founder, Leader, Co Leader, or the Bot Owner can manage announcements and recruitment.",
        403,
      ),
    };
  }
  return { ok: true, user };
}

export function applySessionCookie(res: NextResponse, token: string): void {
  const env = getServerEnv();
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  const env = getServerEnv();
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    path: "/",
    maxAge: 0,
  });
}
