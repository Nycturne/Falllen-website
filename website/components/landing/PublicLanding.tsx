"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  ExternalLink,
  LogIn,
  Megaphone,
  Play,
  ScrollText,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import type { AnnouncementRecord, ServerConfigRecord } from "@shared/types";
import type { LeaderboardEntry } from "@/lib/stats";
import { Avatar, FallenCrest, RankBadge } from "@/components/ui/Primitives";
import { formatDate, formatWinRate } from "@/lib/format";

export interface PublicLandingData {
  clanName: string;
  clanTag: string;
  clanDescription: string;
  clanRankingLabel: string;
  discordInviteUrl: string | null;
  firebaseReady: boolean;
  stats: {
    totalMembers: number;
    activeMembers: number;
    totalMatches: number;
    totalWins: number;
    totalLosses: number;
    overallWinRate: number;
  };
  featuredMembers: LeaderboardEntry[];
  leaderboardPreview: LeaderboardEntry[];
  latestAnnouncements: AnnouncementRecord[];
  rulesPreview: ServerConfigRecord["rules"];
}

export function PublicLanding({ data }: { data: PublicLandingData }) {
  const replayIntro = () => {
    window.dispatchEvent(new Event("fallen:replay-intro"));
  };

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#06060a]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <FallenCrest className="h-8 w-8 text-crimson" />
            <div>
              <span className="block whitespace-nowrap font-display text-base font-bold tracking-[0.18em] text-white">{data.clanName}</span>
              <span className="hidden font-tactical text-[10px] uppercase tracking-[0.26em] text-zinc-500 sm:block">One Clan. One Legacy.</span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 font-tactical text-xs font-semibold uppercase tracking-[0.18em] text-zinc-300 md:flex">
            <a href="#about" className="transition hover:text-white">About</a>
            <a href="#stats" className="transition hover:text-white">Stats</a>
            <a href="#leaderboard" className="transition hover:text-white">Leaderboard</a>
            <a href="#announcements" className="transition hover:text-white">Announcements</a>
            <a href="#rules" className="transition hover:text-white">Rules</a>
            <a href="#recruitment" className="transition hover:text-white">Recruitment</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {data.discordInviteUrl && (
              <a href={data.discordInviteUrl} target="_blank" rel="noopener noreferrer" className="hidden items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.03] px-3 py-2 font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-200 transition hover:border-crimson/50 hover:text-white sm:inline-flex">
                Join Discord <ExternalLink className="h-3.5 w-3.5 text-crimson-bright" />
              </a>
            )}
            <Link href="/api/auth/login" className="inline-flex items-center gap-2 rounded-lg border border-crimson/70 bg-crimson/25 px-4 py-2 font-tactical text-xs font-bold uppercase tracking-[0.16em] text-white shadow-[0_0_22px_-8px_rgba(220,20,60,0.85)] transition hover:bg-crimson/40">
              <LogIn className="h-3.5 w-3.5" /> Login
            </Link>
          </div>
        </div>
      </header>

      <section className="relative flex min-h-[88vh] items-center justify-center overflow-hidden px-5 py-20 sm:px-8">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src="/assets/cinematic/scene1-blood-moon.jpg"
            alt=""
            className="h-full w-full scale-105 object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050507]/75 via-[#050507]/45 to-[#050507]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_25%,rgba(5,5,7,0.85)_100%)]" />
        </div>

        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} className="relative z-10 mx-auto max-w-4xl text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-crimson/40 bg-black/55 shadow-[0_0_40px_-8px_rgba(220,20,60,0.7)] backdrop-blur-sm">
            <FallenCrest className="h-10 w-10 text-crimson" />
          </div>
          <p className="font-tactical text-xs font-bold uppercase tracking-[0.42em] text-crimson-bright sm:text-sm">Official Gaming Clan Ecosystem</p>
          <h1
            className="mt-3 whitespace-nowrap font-display text-4xl font-extrabold uppercase tracking-[0.14em] text-transparent sm:text-7xl sm:tracking-[0.18em]"
            style={{ backgroundImage: "linear-gradient(180deg, #ffffff 0%, #e4e4e7 52%, #71717a 80%, #dc143c 100%)", WebkitBackgroundClip: "text" }}
          >
            {data.clanName}
          </h1>
          <p className="mt-4 font-tactical text-base font-semibold uppercase tracking-[0.38em] text-rose-200/90 sm:text-lg">One Clan. One Legacy.</p>
          <p className="mx-auto mt-6 max-w-2xl text-sm leading-relaxed text-zinc-300 sm:text-base">{data.clanDescription}</p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link href="/api/auth/login" className="inline-flex items-center gap-2.5 rounded-lg border border-crimson/80 bg-crimson/30 px-6 py-3.5 font-tactical text-sm font-bold uppercase tracking-[0.18em] text-white shadow-[0_0_32px_-8px_rgba(220,20,60,0.95)] transition hover:bg-crimson/45">
              <LogIn className="h-4 w-4" /> Login with Discord
            </Link>
            {data.discordInviteUrl ? (
              <a href={data.discordInviteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-black/50 px-6 py-3.5 font-tactical text-sm font-bold uppercase tracking-[0.18em] text-zinc-100 backdrop-blur transition hover:border-crimson/55 hover:bg-crimson/10">
                Join Discord <ExternalLink className="h-4 w-4 text-crimson-bright" />
              </a>
            ) : (
              <a href="#recruitment" className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-black/50 px-6 py-3.5 font-tactical text-sm font-bold uppercase tracking-[0.18em] text-zinc-100 backdrop-blur transition hover:border-crimson/55 hover:bg-crimson/10">
                Join The Fallens <ArrowRight className="h-4 w-4 text-crimson-bright" />
              </a>
            )}
            <button type="button" onClick={replayIntro} className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3.5 font-tactical text-xs font-semibold uppercase tracking-[0.18em] text-zinc-300 transition hover:border-crimson/40 hover:text-white">
              <Play className="h-3.5 w-3.5 text-crimson-bright" /> Replay 3D Intro
            </button>
          </div>
        </motion.div>
      </section>

      <section id="about" className="border-t border-white/[0.06] px-5 py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <p className="font-tactical text-xs font-bold uppercase tracking-[0.3em] text-crimson-bright">The Clan</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-wider text-white sm:text-4xl">About The Fallens</h2>
          </div>
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              { icon: Swords, title: "Competitive Precision", desc: "Every clan war, scrim, and tournament match is verified in Firebase Cloud Firestore with automatic leaderboard calculation." },
              { icon: ShieldCheck, title: "Creativethefallen Bot", desc: "Our custom Python Discord bot defends the server with auto-moderation, member synchronization, and real-time website integration." },
              { icon: Award, title: "Unified Ecosystem", desc: "Members sign in via Discord OAuth2 to access their personal stats, clan roster, rank progression, and match history." },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="fallen-panel fallen-card-hover rounded-2xl p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-crimson/40 bg-crimson/10 text-crimson-bright">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="stats" className="border-t border-white/[0.06] bg-black/30 px-5 py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <p className="font-tactical text-xs font-bold uppercase tracking-[0.3em] text-crimson-bright">Live Telemetry</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-wider text-white">Clan Statistics</h2>
            <p className="mt-2 text-xs text-zinc-500">
              {data.firebaseReady ? "Verified figures streamed directly from Firebase Cloud Firestore." : "Connect Firebase to stream live clan totals (zero fabricated data shown)."}
            </p>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-5">
            {[
              { label: "Total Members", value: data.stats.totalMembers },
              { label: "Active", value: data.stats.activeMembers },
              { label: "Verified Wins", value: data.stats.totalWins },
              { label: "Win Rate", value: formatWinRate(data.stats.overallWinRate) },
              { label: "Clan Ranking", value: data.clanRankingLabel },
            ].map((stat) => (
              <div key={stat.label} className="fallen-panel-crimson rounded-xl p-5 text-center">
                <p className="font-tactical text-3xl font-bold text-white">{stat.value}</p>
                <p className="mt-1 font-tactical text-[11px] uppercase tracking-[0.2em] text-zinc-400">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="leaderboard" className="border-t border-white/[0.06] px-5 py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-tactical text-xs font-bold uppercase tracking-[0.3em] text-crimson-bright">Vanguard</p>
              <h2 className="mt-1 font-display text-3xl font-bold text-white">Featured Members & Leaderboard</h2>
            </div>
            <Link href="/leaderboard" className="inline-flex items-center gap-1.5 font-tactical text-xs font-bold uppercase tracking-wider text-crimson-bright hover:text-white">
              Full Leaderboard <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.leaderboardPreview.length === 0 ? (
            <div className="fallen-panel rounded-2xl p-10 text-center text-sm text-zinc-400">
              <Trophy className="mx-auto mb-3 h-7 w-7 text-crimson-bright" />
              No verified competitive records yet. Sign in and sync with Creativethefallen to populate standings.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                {data.featuredMembers.map((m, idx) => (
                  <div key={m.discordId} className="fallen-panel flex items-center justify-between gap-3 rounded-xl p-4">
                    <div className="flex items-center gap-3">
                      <span className="font-display text-lg font-bold text-crimson-bright">#{idx + 1}</span>
                      <Avatar src={m.avatarUrl} name={m.displayName} size="md" />
                      <div>
                        <p className="font-semibold text-white">{m.displayName}</p>
                        <RankBadge name={m.rankName} color={m.rankColor} />
                      </div>
                    </div>
                    <div className="text-right font-tactical">
                      <p className="text-base font-bold text-white">{m.points} PTS</p>
                      <p className="text-xs text-zinc-400">{formatWinRate(m.winRate)} WR</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="fallen-panel overflow-x-auto rounded-xl p-4">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.07] font-tactical text-[11px] uppercase tracking-wider text-zinc-400">
                      <th className="pb-2">#</th>
                      <th className="pb-2">Player</th>
                      <th className="pb-2 text-right">W/L</th>
                      <th className="pb-2 text-right">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {data.leaderboardPreview.map((row) => (
                      <tr key={row.discordId}>
                        <td className="py-2.5 font-tactical font-bold text-zinc-300">{row.position}</td>
                        <td className="py-2.5 text-white">{row.displayName}</td>
                        <td className="py-2.5 text-right font-tactical text-zinc-300">{row.wins}/{row.losses}</td>
                        <td className="py-2.5 text-right font-tactical font-bold text-crimson-bright">{row.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>

      <section id="announcements" className="border-t border-white/[0.06] bg-black/30 px-5 py-20 sm:px-8">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 lg:grid-cols-2">
          <div>
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Megaphone className="h-5 w-5 text-crimson-bright" />
                <h2 className="font-display text-2xl font-bold text-white">Latest Announcements</h2>
              </div>
              <Link href="/announcements" className="font-tactical text-xs font-bold uppercase text-crimson-bright hover:text-white">View All →</Link>
            </div>
            {data.latestAnnouncements.length === 0 ? (
              <div className="fallen-panel rounded-xl p-8 text-center text-xs text-zinc-400">No announcements published yet.</div>
            ) : (
              <div className="space-y-3">
                {data.latestAnnouncements.map((a) => (
                  <article key={a.announcementId} className="fallen-panel rounded-xl p-4">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-tactical font-bold uppercase text-crimson-bright">{a.category}</span>
                      <span className="text-zinc-500">{formatDate(a.createdAt)}</span>
                    </div>
                    <h3 className="mt-1.5 font-semibold text-white">{a.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{a.description}</p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div id="rules">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ScrollText className="h-5 w-5 text-crimson-bright" />
                <h2 className="font-display text-2xl font-bold text-white">Clan Rules Overview</h2>
              </div>
              <Link href="/rules" className="font-tactical text-xs font-bold uppercase text-crimson-bright hover:text-white">Full Code →</Link>
            </div>
            <div className="space-y-3">
              {data.rulesPreview.slice(0, 4).map((r, i) => (
                <div key={r.id} className="fallen-panel flex items-start gap-3.5 rounded-xl p-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-crimson/40 bg-crimson/10 font-display text-xs font-bold text-crimson-bright">{i + 1}</span>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{r.title}</h3>
                    <p className="mt-0.5 text-xs text-zinc-400">{r.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="recruitment" className="border-t border-white/[0.06] px-5 py-24 sm:px-8">
        <div className="fallen-panel-crimson mx-auto max-w-4xl rounded-3xl p-8 text-center sm:p-12">
          <Users className="mx-auto h-9 w-9 text-crimson-bright" />
          <p className="mt-3 font-tactical text-xs font-bold uppercase tracking-[0.34em] text-crimson-bright">Recruitment Open</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">Walk Beneath the Crimson Moon</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-300">
            Join The Fallens Discord server and use <code className="rounded bg-black/50 px-1.5 py-0.5 text-rose-200">/apply</code> with <strong>Creativethefallen</strong> to submit your recruitment application. Existing members can log in now to enter the member dashboard.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link href="/apply" className="inline-flex items-center gap-2 rounded-lg border border-crimson/80 bg-crimson/30 px-6 py-3 font-tactical text-sm font-bold uppercase tracking-[0.18em] text-white hover:bg-crimson/45">
              Apply on Website <ArrowRight className="h-4 w-4" />
            </Link>
            {data.discordInviteUrl && (
              <a href={data.discordInviteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/[0.05] px-6 py-3 font-tactical text-sm font-bold uppercase tracking-[0.18em] text-white hover:border-crimson/55">
                Join Discord Server <ExternalLink className="h-4 w-4" />
              </a>
            )}
            <Link href="/api/auth/login" className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/[0.05] px-6 py-3 font-tactical text-sm font-bold uppercase tracking-[0.18em] text-white hover:border-crimson/55">
              <LogIn className="h-4 w-4" /> Member Login
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.07] bg-black/60 px-5 py-8 text-center">
        <p className="font-display text-sm uppercase tracking-[0.24em] text-zinc-300">{data.clanName} — ONE CLAN. ONE LEGACY.</p>
        <p className="mt-2 text-xs text-zinc-500">Powered by Firebase Cloud Firestore & Creativethefallen Discord Bot</p>
      </footer>
    </div>
  );
}
