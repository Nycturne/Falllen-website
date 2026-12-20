"""Processes Bot-Owner-authorized commands queued from the website in Firestore `system_commands`."""

from __future__ import annotations

import logging
import os
import sys
from datetime import timedelta

import discord
from discord.ext import commands, tasks

from services.embeds import fallen_embed

log = logging.getLogger("fallen.commands")


class CommandProcessorCog(commands.Cog):
    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot
        self.poll_commands.start()

    def cog_unload(self) -> None:
        self.poll_commands.cancel()

    @property
    def repo(self):
        return self.bot.repo  # type: ignore[attr-defined]

    @property
    def config(self):
        return self.bot.config  # type: ignore[attr-defined]

    def _get_primary_guild(self) -> discord.Guild | None:
        if self.config.discord_guild_id:
            g = self.bot.get_guild(self.config.discord_guild_id)
            if g:
                return g
        return self.bot.guilds[0] if self.bot.guilds else None

    @tasks.loop(seconds=5.0)
    async def poll_commands(self) -> None:
        if not self.bot.is_ready():
            return
        try:
            pending = self.repo.list_pending_commands(limit=10)
        except Exception as exc:
            log.error("Failed to list pending commands: %s", exc)
            return

        for doc in pending:
            req_id = doc.get("requestId")
            if not req_id:
                continue
            claimed = self.repo.claim_pending_command(req_id, self.config.bot_owner_discord_id)
            if not claimed:
                continue
            await self._execute(claimed)

    async def _execute(self, cmd: dict) -> None:
        req_id = cmd["requestId"]
        action = cmd.get("actionType", "")
        payload = cmd.get("payload") or {}
        guild = self._get_primary_guild()

        try:
            if action == "SYNC_MEMBERS" and guild:
                members_cog = self.bot.get_cog("MembersCog")
                ranks = self.repo.get_ranks()
                count = 0
                if members_cog:
                    for m in guild.members:
                        if not m.bot:
                            members_cog.sync_single_member(m, ranks)  # type: ignore[attr-defined]
                            count += 1
                self.repo.finish_command(req_id, ok=True, result={"syncedMembers": count})
                return

            if action == "PUBLISH_ANNOUNCEMENT" and guild:
                cfg = self.repo.get_server_config()
                raw_ids = [
                    cfg.get("announcementChannelId") or "1574004815225163827",
                    cfg.get("staffAnnouncementChannelId") or "1574066645318766714",
                ]
                channel_ids: list[str] = []
                for cid in raw_ids:
                    if cid and str(cid).isdigit() and str(cid) not in channel_ids:
                        channel_ids.append(str(cid))
                if not channel_ids:
                    raise ValueError("No announcement channel IDs configured in server_config.")

                embed = fallen_embed(
                    f"[{payload.get('category', 'General')}] {payload.get('title', 'Announcement')}",
                    payload.get("description", ""),
                )
                sent_ids: dict[str, str] = {}
                for cid in channel_ids:
                    ch = guild.get_channel(int(cid))
                    if isinstance(ch, discord.TextChannel):
                        sent = await ch.send(embed=embed)
                        sent_ids[str(ch.id)] = str(sent.id)

                if not sent_ids:
                    raise ValueError("None of the configured announcement channels were found.")

                first_ch = next(iter(sent_ids))
                if payload.get("announcementId"):
                    self.repo.record_announcement(
                        {
                            "announcementId": payload["announcementId"],
                            "discordMessageId": sent_ids[first_ch],
                            "discordChannelId": first_ch,
                            "discordChannelIds": list(sent_ids.keys()),
                            "discordMessageIds": sent_ids,
                            "publishedToDiscord": True,
                        }
                    )
                self.repo.finish_command(
                    req_id,
                    ok=True,
                    result={"discordChannelIds": list(sent_ids.keys()), "discordMessageIds": sent_ids},
                )
                return

            if action in ("SET_MEMBER_RANK", "PROMOTE_MEMBER", "DEMOTE_MEMBER", "ASSIGN_ROLE", "REMOVE_ROLE"):
                # MANUAL ROLE POLICY: The bot is strictly prevented from automatically adding or removing Discord roles.
                self.repo.finish_command(
                    req_id,
                    ok=False,
                    error="Disabled by policy: Discord roles are manual-only and cannot be added or removed automatically by the bot.",
                )
                return

            if action == "BAN_MEMBER" and guild:
                uid = str(payload.get("discordId", ""))
                user = await self.bot.fetch_user(int(uid))
                await guild.ban(user, reason=str(payload.get("reason", "Banned from Control Center")))
                self.repo.mark_member_left(uid)
                self.repo.record_moderation(
                    target_id=uid,
                    target_username=str(user),
                    moderator_id=self.config.bot_owner_discord_id,
                    moderator_username="Bot Owner (Web)",
                    action="ban",
                    reason=str(payload.get("reason", "Banned from Control Center")),
                    source="website_command",
                )
                self.repo.finish_command(req_id, ok=True, result={"banned": uid})
                return

            if action == "UNBAN_MEMBER" and guild:
                uid = str(payload.get("discordId", ""))
                user = await self.bot.fetch_user(int(uid))
                await guild.unban(user, reason=str(payload.get("reason", "Unbanned from Control Center")))
                self.repo.finish_command(req_id, ok=True, result={"unbanned": uid})
                return

            if action == "KICK_MEMBER" and guild:
                uid = str(payload.get("discordId", ""))
                member = guild.get_member(int(uid)) or await guild.fetch_member(int(uid))
                await member.kick(reason=str(payload.get("reason", "Kicked from Control Center")))
                self.repo.mark_member_left(uid)
                self.repo.finish_command(req_id, ok=True, result={"kicked": uid})
                return

            if action == "TIMEOUT_MEMBER" and guild:
                uid = str(payload.get("discordId", ""))
                secs = max(60, min(int(payload.get("durationSeconds", 600)), 2419200))
                member = guild.get_member(int(uid)) or await guild.fetch_member(int(uid))
                await member.timeout(timedelta(seconds=secs), reason=str(payload.get("reason", "Timeout from Control Center")))
                self.repo.finish_command(req_id, ok=True, result={"timedOut": uid, "seconds": secs})
                return

            if action == "UNTIMEOUT_MEMBER" and guild:
                uid = str(payload.get("discordId", ""))
                member = guild.get_member(int(uid)) or await guild.fetch_member(int(uid))
                await member.timeout(None, reason="Timeout removed from Control Center")
                self.repo.finish_command(req_id, ok=True, result={"untimeout": uid})
                return

            if action == "WARN_MEMBER":
                uid = str(payload.get("discordId", ""))
                self.repo.record_moderation(
                    target_id=uid,
                    target_username=uid,
                    moderator_id=self.config.bot_owner_discord_id,
                    moderator_username="Bot Owner (Web)",
                    action="warn",
                    reason=str(payload.get("reason", "Warning issued from Control Center")),
                    source="website_command",
                )
                self.repo.finish_command(req_id, ok=True, result={"warned": uid})
                return

            if action in ("VERIFY_MEMBER", "UNVERIFY_MEMBER"):
                uid = str(payload.get("discordId", ""))
                verified = action == "VERIFY_MEMBER"
                self.repo.upsert_member(uid, {"verified": verified})
                self.repo.finish_command(req_id, ok=True, result={"discordId": uid, "verified": verified})
                return

            if action in ("UPDATE_CONFIG", "SYNC_RANKS", "TOGGLE_MODULE"):
                self.repo.finish_command(req_id, ok=True, result={"acknowledged": action})
                return

            if action == "RESTART_BOT":
                if not self.config.allow_bot_restart:
                    raise PermissionError("RESTART_BOT disabled (ALLOW_BOT_RESTART=false).")
                self.repo.finish_command(req_id, ok=True, result={"restarting": True})
                os.execv(sys.executable, [sys.executable] + sys.argv)
                return

            raise ValueError(f"Unsupported command actionType: {action}")
        except Exception as exc:
            log.exception("Command %s (%s) failed", req_id, action)
            self.bot.record_error("command_processor", f"{action}: {exc}")  # type: ignore[attr-defined]
            self.repo.finish_command(req_id, ok=False, error=str(exc))

    @poll_commands.before_loop
    async def before_poll(self) -> None:
        await self.bot.wait_until_ready()


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(CommandProcessorCog(bot))
