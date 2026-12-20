# FALLEN Ecosystem — Complete Setup & Deployment Guide

This guide walks you through configuring **Firebase**, **Discord OAuth2**, **Creativethefallen**, **Vercel** (website), and **Railway / VPS** (bot).

---

## 1. Firebase Setup (Shared Database)

1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project (e.g. `fallen-clan-ecosystem`).
2. Enable **Cloud Firestore** (Production mode).
3. Go to **Project Settings → Service accounts → Generate new private key**.
4. Save the downloaded JSON securely (**never commit it to Git**).
5. Deploy Firestore security rules and composite indexes from the repo root:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add   # select your Firebase project
   firebase deploy --only firestore
   ```
   > **Security note:** `firestore.rules` intentionally denies all direct browser reads/writes (`allow read, write: if false;`). Both the Next.js API backend and the Python bot communicate via the Firebase Admin SDK so permissions and `BOT_OWNER_DISCORD_ID` checks can never be bypassed.

---

## 2. Discord Application & Bot Setup

1. Open [Discord Developer Portal](https://discord.com/developers/applications) → **New Application** → name it `Creativethefallen`.
2. **OAuth2 tab:**
   - Copy **Client ID** → `DISCORD_CLIENT_ID`.
   - Reset & copy **Client Secret** → `DISCORD_CLIENT_SECRET`.
   - Add Redirect URIs:
     - Local: `http://localhost:3000/api/auth/callback`
     - Production: `https://your-vercel-domain.vercel.app/api/auth/callback`
3. **Bot tab:**
   - Click **Reset Token** → copy to `DISCORD_BOT_TOKEN`.
   - Enable **Privileged Gateway Intents**:
     - **Server Members Intent** (required for member sync, welcome/goodbye, anti-raid)
     - **Message Content Intent** (required for auto-moderation)
4. **Invite the bot** via OAuth2 URL Generator:
   - Scopes: `bot`, `applications.commands`
   - Permissions: Manage Roles, Kick Members, Ban Members, Moderate Members, Manage Channels, Manage Messages, Read Message History, Send Messages, Embed Links, Add Reactions.
5. Enable **Developer Mode** in Discord, right-click your personal account → **Copy User ID** → `BOT_OWNER_DISCORD_ID`.
6. Right-click your FALLEN Discord server → **Copy Server ID** → `DISCORD_GUILD_ID`.

---

## 3. Environment Variables

Copy `.env.example` into:
- `website/.env.local` (for local website dev)
- `bot/.env` (for local bot dev)

Generate a cryptographically random `SESSION_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

For `FIREBASE_SERVICE_ACCOUNT`, paste the service account JSON as a **single line** (or set `FIREBASE_SERVICE_ACCOUNT_PATH` for local/VPS use).

---

## 4. Website Deployment (Vercel)

1. Push the repository to GitHub (confirm `.gitignore` excludes `.env*` and service account JSONs).
2. Import the repo into [Vercel](https://vercel.com/).
3. Set **Root Directory** to `website`.
4. Add all environment variables from `.env.example`:
   - `BOT_OWNER_DISCORD_ID`
   - `DISCORD_CLIENT_ID`
   - `DISCORD_CLIENT_SECRET`
   - `DISCORD_GUILD_ID`
   - `DISCORD_REDIRECT_URI` (`https://your-domain.vercel.app/api/auth/callback`)
   - `APP_BASE_URL` (`https://your-domain.vercel.app`)
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_SERVICE_ACCOUNT`
   - `SESSION_SECRET`
   - `REQUIRE_GUILD_MEMBERSHIP=true`
   - `NEXT_PUBLIC_DISCORD_INVITE_URL`
   - `NEXT_PUBLIC_CLAN_NAME=FALLEN`
5. Deploy!
6. Sign in with your **Bot Owner** Discord account → open **Control Center → Firebase Sync → Initialize Schema & Sync Discord Members**.

---

## 5. Bot Deployment (Railway or VPS)

### Option A: Railway
1. Create a new Railway project from the same GitHub repo.
2. Set **Root Directory** to `bot` (Railway detects `Dockerfile` / `Procfile`).
3. Add environment variables:
   - `BOT_OWNER_DISCORD_ID`
   - `DISCORD_BOT_TOKEN`
   - `DISCORD_GUILD_ID`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_SERVICE_ACCOUNT`
   - `ALLOW_BOT_RESTART=false`
4. Deploy as a Worker service. Verify the bot status turns **Online** in `/bot-owner-control`.

### Option B: Linux VPS (systemd / Docker)
```bash
cd bot
docker build -t creativethefallen-bot .
docker run -d --restart unless-stopped --env-file .env --name fallen-bot creativethefallen-bot
```

---

## 6. Post-Deployment Security Verification Checklist

Test with separate accounts before inviting staff:
- [ ] **Bot Owner** (`BOT_OWNER_DISCORD_ID`) can open `/bot-owner-control`, record matches, publish announcements, edit ranks, and run `/ban`, `/kick`, `/announce`, `/syncmembers`.
- [ ] **Clan Founder** account sees **403 Access Denied** on `/bot-owner-control`, receives HTTP **403** on any `POST`/`PATCH`/`DELETE` to `/api/admin/**`, and is denied privileged Discord slash commands.
- [ ] **Clan Leader**, **Admin**, **Moderator**, and **Member** accounts receive HTTP **403** on `/api/admin/**` and can only view read-only pages.
- [ ] **Unauthenticated guest** receives HTTP **401** on `/api/admin/**` and `/api/moderation`.
- [ ] Direct browser/client access to Firestore is blocked by `firestore.rules`.
- [ ] Confirm **zero** `DISCORD_BOT_TOKEN`, `DISCORD_CLIENT_SECRET`, or `FIREBASE_SERVICE_ACCOUNT` strings appear in any `NEXT_PUBLIC_*` variable or client bundle.
