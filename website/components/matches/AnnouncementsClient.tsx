"use client";

import { useMemo, useState } from "react";
import { Megaphone, Pencil, Pin, Plus, Trash2, X } from "lucide-react";
import type { AnnouncementCategory, AnnouncementRecord } from "@shared/types";
import { adminFetch } from "@/components/admin/adminApi";
import { Avatar, EmptyState, Panel } from "@/components/ui/Primitives";
import { formatDateTime } from "@/lib/format";

const CATEGORIES: Array<"All" | AnnouncementCategory> = [
  "All",
  "General",
  "Clan Updates",
  "Recruitment",
  "Tournaments",
  "Events",
  "Important Notices",
];

const POST_CATEGORIES: AnnouncementCategory[] = [
  "General",
  "Clan Updates",
  "Recruitment",
  "Tournaments",
  "Events",
  "Important Notices",
];

export function AnnouncementsClient({
  announcements: initial,
  canManage = false,
  isBotOwner = false,
}: {
  announcements: AnnouncementRecord[];
  canManage?: boolean;
  isBotOwner?: boolean;
}) {
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>(initial);
  const [category, setCategory] = useState<"All" | AnnouncementCategory>("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "General" as AnnouncementCategory,
    pinned: false,
    publishToDiscord: true,
    publishToAnnouncementChannel: true,
    publishToStaffChannel: true,
  });

  const resetForm = () => {
    setEditingId(null);
    setForm({
      title: "",
      description: "",
      category: "General",
      pinned: false,
      publishToDiscord: true,
      publishToAnnouncementChannel: true,
      publishToStaffChannel: true,
    });
    setShowForm(false);
  };

  const startEdit = (ann: AnnouncementRecord) => {
    setEditingId(ann.announcementId);
    setForm({
      title: ann.title,
      description: ann.description,
      category: ann.category,
      pinned: ann.pinned,
      publishToDiscord: false,
      publishToAnnouncementChannel: false,
      publishToStaffChannel: false,
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const notify = (kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 5000);
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    if (editingId) {
      const res = await adminFetch<AnnouncementRecord>(
        `/api/leadership/announcements/${editingId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            title: form.title,
            description: form.description,
            category: form.category,
            pinned: form.pinned,
          }),
        },
      );
      setBusy(false);
      if (res.ok && res.data) {
        setAnnouncements((prev) =>
          prev.map((a) => (a.announcementId === editingId ? res.data! : a)),
        );
        resetForm();
        notify("ok", "Announcement updated.");
      } else {
        notify("err", res.error || "Failed to update announcement.");
      }
      return;
    }

    const res = await adminFetch<AnnouncementRecord>("/api/leadership/announcements", {
      method: "POST",
      body: JSON.stringify({
        ...form,
        publishToDiscord: form.publishToAnnouncementChannel || form.publishToStaffChannel,
      }),
    });
    setBusy(false);
    if (res.ok && res.data) {
      setAnnouncements((prev) => [res.data!, ...prev]);
      const wantedCount =
        (form.publishToAnnouncementChannel ? 1 : 0) + (form.publishToStaffChannel ? 1 : 0);
      const sentCount = res.data.discordChannelIds?.length ?? (res.data.publishedToDiscord ? 1 : 0);
      resetForm();
      if (wantedCount > 0 && sentCount === 0) {
        notify(
          "ok",
          "Published on website, but Discord delivery failed. Check bot channel permissions.",
        );
      } else if (sentCount > 0 && sentCount < wantedCount) {
        notify(
          "ok",
          `Published on website and sent to ${sentCount}/${wantedCount} Discord channels (check permissions on the other channel).`,
        );
      } else if (sentCount > 0) {
        notify(
          "ok",
          `Announcement published and sent by the bot to ${sentCount} Discord channel${sentCount === 1 ? "" : "s"}.`,
        );
      } else {
        notify("ok", "Announcement published on website.");
      }
    } else {
      notify("err", res.error || "Failed to publish announcement.");
    }
  }

  async function handleTogglePin(ann: AnnouncementRecord) {
    setBusy(true);
    const res = await adminFetch<AnnouncementRecord>(
      `/api/leadership/announcements/${ann.announcementId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ pinned: !ann.pinned }),
      },
    );
    setBusy(false);
    if (res.ok && res.data) {
      setAnnouncements((prev) => prev.map((a) => (a.announcementId === ann.announcementId ? res.data! : a)));
      notify("ok", res.data.pinned ? "Announcement pinned." : "Announcement unpinned.");
    } else {
      notify("err", res.error || "Failed to update pin status.");
    }
  }

  async function handleDelete(ann: AnnouncementRecord) {
    if (!window.confirm(`Delete announcement "${ann.title}"?`)) return;
    setBusy(true);
    const res = await adminFetch(`/api/leadership/announcements/${ann.announcementId}`, {
      method: "DELETE",
    });
    setBusy(false);
    if (res.ok) {
      setAnnouncements((prev) => prev.filter((a) => a.announcementId !== ann.announcementId));
      notify("ok", "Announcement deleted.");
    } else {
      notify("err", res.error || "Failed to delete announcement.");
    }
  }

  const list = useMemo(() => {
    const filtered =
      category === "All"
        ? announcements
        : announcements.filter((a) => a.category === category);
    return [...filtered].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [announcements, category]);

  const inputCls =
    "w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-crimson/70 focus:outline-none";

  return (
    <div className="space-y-5">
      {toast && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs font-medium ${
            toast.kind === "ok"
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
              : "border-crimson/50 bg-crimson/20 text-rose-200"
          }`}
        >
          {toast.text}
        </div>
      )}

      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-zinc-400">
            Authorized to publish, edit &amp; manage announcements ({isBotOwner ? "Bot Owner" : "Founder / Leader / Co Leader"}).
          </p>
          <button
            type="button"
            onClick={() => (showForm ? resetForm() : setShowForm(true))}
            className="inline-flex items-center gap-2 rounded-lg border border-crimson/70 bg-crimson/25 px-4 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-white hover:bg-crimson/40"
          >
            {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showForm ? "Cancel" : "New Announcement"}
          </button>
        </div>
      )}

      {canManage && showForm && (
        <Panel accent>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-tactical text-xs font-bold uppercase tracking-wider text-crimson-bright">
                {editingId ? "Edit Announcement" : "Create Announcement"}
              </p>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] text-zinc-400 hover:text-white"
                >
                  Cancel edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Announcement Title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputCls}
              />
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as AnnouncementCategory })}
                className={inputCls}
              >
                {POST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={4}
              placeholder="Write your announcement..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputCls}
            />
            <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-300">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} />
                Pin to top
              </label>
              {!editingId && (
                <>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.publishToAnnouncementChannel}
                      onChange={(e) =>
                        setForm({ ...form, publishToAnnouncementChannel: e.target.checked })
                      }
                    />
                    Post to #announcements (Discord)
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.publishToStaffChannel}
                      onChange={(e) =>
                        setForm({ ...form, publishToStaffChannel: e.target.checked })
                      }
                    />
                    Post to Staff Announcements (Discord)
                  </label>
                </>
              )}
              <button
                type="submit"
                disabled={busy}
                className="ml-auto rounded-lg border border-crimson/80 bg-crimson/30 px-5 py-2 font-tactical text-xs font-bold uppercase tracking-wider text-white hover:bg-crimson/45 disabled:opacity-50"
              >
                {busy
                  ? editingId
                    ? "Saving..."
                    : "Publishing..."
                  : editingId
                    ? "Save Changes"
                    : "Publish Announcement"}
              </button>
            </div>
          </form>
        </Panel>
      )}

      <div className="fallen-panel flex flex-wrap gap-2 rounded-xl p-3">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-lg px-3 py-1.5 font-tactical text-xs font-semibold uppercase tracking-wider transition ${
              category === cat
                ? "border border-crimson/60 bg-crimson/25 text-white"
                : "border border-white/10 bg-white/[0.02] text-zinc-400 hover:text-white"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-5 w-5" />}
          title="No announcements found"
          description="Official The Fallens notices published by the Bot Owner, Founder, Leader, or Co Leader appear here."
        />
      ) : (
        <div className="space-y-4">
          {list.map((ann) => (
            <article
              key={ann.announcementId}
              className={ann.pinned ? "fallen-panel-crimson rounded-xl p-6" : "fallen-panel rounded-xl p-6"}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {ann.pinned && (
                    <span className="inline-flex items-center gap-1 rounded bg-crimson/25 px-2 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider text-rose-200">
                      <Pin className="h-3 w-3" />
                      Pinned
                    </span>
                  )}
                  <span className="rounded border border-crimson/35 bg-crimson/10 px-2 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider text-crimson-bright">
                    {ann.category}
                  </span>
                  {ann.publishedToDiscord && (
                    <span className="rounded border border-indigo-400/35 bg-indigo-500/15 px-2 py-0.5 font-tactical text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                      Synced with Discord
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-500">{formatDateTime(ann.createdAt)}</span>
                  {canManage && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => startEdit(ann)}
                        className="rounded border border-white/10 p-1 text-zinc-400 hover:border-crimson/50 hover:text-white"
                        title="Edit announcement"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleTogglePin(ann)}
                        className="rounded border border-white/15 bg-white/[0.04] px-2 py-1 text-[10px] font-semibold uppercase text-zinc-300 hover:border-crimson/50 hover:text-white"
                      >
                        {ann.pinned ? "Unpin" : "Pin"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(ann)}
                        className="rounded border border-white/10 p-1 text-zinc-400 hover:border-crimson/50 hover:text-rose-300"
                        title="Delete announcement"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              <h2 className="mt-3 font-display text-xl font-bold text-white">{ann.title}</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">
                {ann.description}
              </p>
              <div className="mt-4 flex items-center gap-2.5 border-t border-white/[0.06] pt-3 text-xs text-zinc-400">
                <Avatar src={ann.authorAvatarUrl} name={ann.authorName} size="sm" />
                <span>
                  Published by <strong className="text-zinc-200">{ann.authorName}</strong>
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
