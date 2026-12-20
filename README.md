# FALLEN — Official Gaming Clan Ecosystem

**One Clan. One Ecosystem.**

A unified, production-ready gaming clan ecosystem consisting of:
1. **FALLEN Official Clan Portal (`website/`)** — Next.js 15, React 19, TypeScript, Tailwind CSS v4, GSAP, Framer Motion, Discord OAuth2, Firebase Admin SDK.
2. **Creativethefallen Discord Bot (`bot/`)** — Python 3.12, `discord.py`, Slash Commands, Auto-Moderation, Welcome/Goodbye, Member & Rank Sync, and Firestore Command Queue Processor.
3. **Shared Firebase Cloud Firestore (`firestore.rules`, `firestore.indexes.json`, `shared/`)** — Single source of truth for both applications.

> **Security Model:** Exactly **one** permanent Discord User ID (`BOT_OWNER_DISCORD_ID`) holds full administrative access to the website, the Bot Owner Control Center (`/bot-owner-control`), all `/api/admin/**` routes, and privileged Discord bot commands. **Clan Founder, Co-Founder, Leader, Co-Leader, Head Admin, Admin, and Moderator** retain their clan titles and have **strictly view-only** access.

---

## Project Structure

```text
FALLEN/
├── website/
│   ├── app/
│   │   ├── page.tsx                  # Dashboard (live Firebase KPIs & sections)
│   │   ├── login/page.tsx            # Discord OAuth2 Login
│   │   ├── roster/page.tsx           # Clan Roster (search/filter/sort)
│   │   ├── roster/[discordId]/       # Individual Member Profiles
│   │   ├── leaderboard/page.tsx      # All-Time / Monthly / Weekly Leaderboard
│   │   ├── ranks/page.tsx            # 11-Tier Rank Hierarchy
│   │   ├── matches/page.tsx          # Competitive Match History
│   │   ├── announcements/page.tsx    # Clan Announcements & Categories
│   │   ├── clan-info/page.tsx        # Clan Overview & Socials
│   │   ├── rules/page.tsx            # Clan Code of Conduct
│   │   ├── staff/page.tsx            # Staff Roster (view-only titles)
│   │   ├── bot-owner-control/        # Exclusive Bot Owner Control Center (14 sections)
│   │   └── api/                      # Public read-only + Bot-Owner-only Admin APIs
│   ├── components/
│   │   ├── intro/CinematicIntro.tsx  # Exact supplied GIF + GSAP crimson katana slash
│   │   ├── layout/                   # AppShell, Sidebar, TopNav
│   │   ├── dashboard/                # DashboardView
│   │   ├── members/                  # RosterClient, LeaderboardClient
│   │   ├── matches/                  # MatchesClient, AnnouncementsClient
│   │   ├── admin/                    # BotOwnerControlClient
│   │   └── ui/                       # Dark samurai UI primitives
│   ├── lib/                          # Firebase Admin, Auth, Permissions, Stats, Validation, CSRF, Rate Limit
│   ├── public/assets/fallen-intro.gif # Exact unmodified opening animation
│   └── tests/                        # Vitest security & stats tests
├── bot/
│   ├── cogs/                         # moderation, automod, members, clan, staff, recruitment, logging_cog, utilities, command_processor
│   ├── database/                     # firebase_client.py, repositories.py
│   ├── services/                     # permissions.py, embeds.py, stats.py
│   ├── config.py
│   ├── main.py
│   ├── requirements.txt
│   ├── Procfile
│   ├── Dockerfile
│   └── tests/
├── shared/
│   ├── schemas/collections.schema.json
│   └── types/index.ts
├── firebase.json
├── firestore.rules
├── firestore.indexes.json
├── .env.example
├── SETUP_GUIDE.md
└── README.md
```

---

## Quick Start

See **[SETUP_GUIDE.md](./SETUP_GUIDE.md)** for complete step-by-step instructions covering Firebase, Discord OAuth2, bot setup, Vercel, and Railway/VPS deployment.

### Local Commands

**Website:**
```bash
cd website
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm test
npm run build
```

**Discord Bot:**
```bash
cd bot
pip install -r requirements.txt
pytest
python main.py
```

---

## Note on the Intro Animation GIF

The opening animation uses the exact unmodified GIF copied to `website/public/assets/fallen-intro.gif` (SHA-256: `23A6093B40EBCB210C9D1366AE7E2FF122C741DEC4BCA86835043CDE7CCA3205`, 552×307, 9 frames, 3150 ms). If you have a different copy named `Fallen Samurai Clan Dashboard Animation(1).gif`, replace `website/public/assets/fallen-intro.gif` with that exact file.
