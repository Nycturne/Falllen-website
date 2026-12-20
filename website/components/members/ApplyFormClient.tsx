"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Send } from "lucide-react";
import type { SessionUser } from "@shared/types";
import { Panel } from "@/components/ui/Primitives";

export function ApplyFormClient({ user }: { user: SessionUser | null }) {
  const [discordId, setDiscordId] = useState(user?.discordId ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [ign, setIgn] = useState("");
  const [roleOrRegion, setRoleOrRegion] = useState("");
  const [experience, setExperience] = useState("");
  const [whyJoin, setWhyJoin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const inputCls =
    "w-full rounded-lg border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-crimson/70 focus:outline-none";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/recruitment/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discordId: discordId.trim(),
          username: username.trim(),
          ign: ign.trim(),
          roleOrRegion: roleOrRegion.trim(),
          experience: experience.trim(),
          whyJoin: whyJoin.trim(),
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        data?: { applicationId?: string };
        error?: string | null;
      };
      if (!res.ok || !json.success) {
        setError(json.error || "Could not submit your application.");
      } else {
        setSubmittedId(json.data?.applicationId ?? "submitted");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (submittedId) {
    return (
      <Panel accent className="mx-auto max-w-xl p-8 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
        <h2 className="mt-4 font-display text-2xl font-bold text-white">Application Received</h2>
        <p className="mt-2 text-sm text-zinc-300">
          Your The Fallens application (<code className="rounded bg-black/50 px-1.5 py-0.5 text-rose-200">{submittedId}</code>) is now pending review by The Fallens Leadership (Bot Owner, Founder, Leader, or Co Leader).
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/" className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-zinc-200 hover:border-crimson/50">
            Back to Home
          </Link>
        </div>
      </Panel>
    );
  }

  return (
    <Panel accent className="mx-auto max-w-2xl p-6 sm:p-8">
      {!user && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-crimson/35 bg-crimson/10 p-3 text-xs text-rose-100">
          <span>Tip: Sign in with Discord to auto-fill your verified Discord ID and avatar.</span>
          <Link href="/api/auth/login" className="font-tactical font-bold uppercase tracking-wider text-white underline">
            Login with Discord
          </Link>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-crimson/50 bg-crimson/20 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-400">Discord User ID</label>
            <input required disabled={Boolean(user)} value={discordId} onChange={(e) => setDiscordId(e.target.value)} placeholder="17-20 digit Discord ID" className={`${inputCls} disabled:opacity-70`} />
          </div>
          <div>
            <label className="mb-1 block font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-400">Discord Username</label>
            <input required disabled={Boolean(user)} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="your_username" className={`${inputCls} disabled:opacity-70`} />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-400">In-Game Name (IGN)</label>
            <input required value={ign} onChange={(e) => setIgn(e.target.value)} placeholder="e.g. FallenRonin" className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-400">Primary Role / Region</label>
            <input required value={roleOrRegion} onChange={(e) => setRoleOrRegion(e.target.value)} placeholder="e.g. Duelist / EU or NA" className={inputCls} />
          </div>
        </div>
        <div>
          <label className="mb-1 block font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-400">Competitive Experience</label>
          <textarea required rows={3} value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="Share your previous clans, ranks, or tournament experience..." className={inputCls} />
        </div>
        <div>
          <label className="mb-1 block font-tactical text-xs font-semibold uppercase tracking-wider text-zinc-400">Why do you want to join The Fallens?</label>
          <textarea required rows={3} value={whyJoin} onChange={(e) => setWhyJoin(e.target.value)} placeholder="Tell us what makes you a great fit for The Fallens..." className={inputCls} />
        </div>
        <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-crimson/80 bg-crimson/30 px-5 py-3 font-tactical text-sm font-bold uppercase tracking-[0.18em] text-white transition hover:bg-crimson/45 disabled:opacity-50">
          <Send className="h-4 w-4" />
          {busy ? "Submitting..." : "Submit Application"}
        </button>
      </form>
    </Panel>
  );
}
