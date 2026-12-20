import type { NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";

/**
 * Validates same-origin CSRF protection for state-changing requests.
 * Checks Origin (or Referer fallback) against APP_BASE_URL and the request host.
 */
export function verifyCsrfOrigin(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const candidate = origin || referer;

  if (!candidate) {
    // Allow non-browser same-origin test clients only when not sending browser cookies,
    // otherwise reject missing Origin/Referer on mutating requests.
    return false;
  }

  try {
    const candidateHost = new URL(candidate).host.toLowerCase();
    const requestHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").toLowerCase();
    const appBaseHost = new URL(getServerEnv().appBaseUrl).host.toLowerCase();
    return candidateHost === requestHost || candidateHost === appBaseHost;
  } catch {
    return false;
  }
}
