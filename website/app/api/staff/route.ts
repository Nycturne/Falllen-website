import type { StaffRecord } from "@shared/types";
import { ok } from "@/lib/api-response";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";

export async function GET() {
  const db = getDb();
  if (!db) return ok([]);

  const snap = await db.collection(COLLECTIONS.staff).orderBy("rankPosition", "asc").limit(100).get();
  return ok(snap.docs.map((d) => d.data() as StaffRecord));
}
