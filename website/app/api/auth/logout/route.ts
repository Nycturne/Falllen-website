import { type NextRequest } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { fail, ok } from "@/lib/api-response";
import { verifyCsrfOrigin } from "@/lib/csrf";

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return fail("Invalid request origin.", 403);
  }
  const res = ok({ loggedOut: true });
  clearSessionCookie(res);
  return res;
}
