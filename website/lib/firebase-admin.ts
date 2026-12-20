import fs from "fs";
import path from "path";
import { initializeApp, getApps, cert, type App, type ServiceAccount } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getServerEnv, getEnvStatus } from "@/lib/env";

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;

function parseServiceAccount(): ServiceAccount | null {
  const env = getServerEnv();
  try {
    if (env.firebaseServiceAccount && env.firebaseServiceAccount.startsWith("{")) {
      const parsed = JSON.parse(env.firebaseServiceAccount) as ServiceAccount & {
        private_key?: string;
      };
      if (typeof parsed.private_key === "string") {
        parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
      }
      return parsed;
    }

    if (env.firebaseServiceAccountPath) {
      const resolved = path.isAbsolute(env.firebaseServiceAccountPath)
        ? env.firebaseServiceAccountPath
        : path.resolve(process.cwd(), env.firebaseServiceAccountPath);
      if (fs.existsSync(resolved)) {
        const raw = fs.readFileSync(resolved, "utf-8");
        const parsed = JSON.parse(raw) as ServiceAccount & { private_key?: string };
        if (typeof parsed.private_key === "string") {
          parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
        }
        return parsed;
      }
    }
  } catch (err) {
    console.error("[firebase-admin] Failed to parse service account credentials:", err instanceof Error ? err.message : "unknown error");
  }
  return null;
}

export function isFirebaseReady(): boolean {
  return getEnvStatus().firebaseConfigured && parseServiceAccount() !== null;
}

export function getDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  const env = getServerEnv();
  const status = getEnvStatus();
  if (!status.firebaseConfigured) {
    return null;
  }

  const existing = getApps();
  if (existing.length > 0) {
    cachedApp = existing[0];
    cachedDb = getFirestore(cachedApp);
    return cachedDb;
  }

  const serviceAccount = parseServiceAccount();
  if (!serviceAccount) {
    return null;
  }

  cachedApp = initializeApp({
    credential: cert(serviceAccount),
    projectId: env.firebaseProjectId,
  });

  cachedDb = getFirestore(cachedApp);
  cachedDb.settings({ ignoreUndefinedProperties: true });
  return cachedDb;
}

export const COLLECTIONS = {
  members: "members",
  matches: "matches",
  announcements: "announcements",
  ranks: "ranks",
  moderation: "moderation",
  staff: "staff",
  recruitment: "recruitment",
  serverConfig: "server_config",
  activity: "activity",
  adminLogs: "admin_logs",
  systemCommands: "system_commands",
  botStatus: "bot_status",
} as const;
