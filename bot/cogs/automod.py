"""Configurable auto-moderation cog (anti-spam, anti-raid, anti-invite, anti-mass-mention, links)."""

from __future__ import annotations

import re
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

import discord
from discord.ext import commands

from services.embeds import AMBER, fallen_embed
from services.permissions import is_bot_owner

INVITE_REGEX = re.compile(r"(discord\.gg/|discord\.com/invite/|discordapp\.com/invite/)", re.IGNORECASE)
URL_REGEX = re.compile(r"https?://([^\s/]+)", re.IGNORECASE)


class AutoModCog(commands.Cog):
    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot
        self._msg_windows: dict[int, deque[float]] = defaultdict(deque)
        self._join_window: deque[float] = deque()
        self._member_join_leave: dict[int, deque[float]] = defaultdict(deque)
        self._offense_counts: dict[int, int] = defaultdict(int)

    @property
    def repo(self):
        return self.bot.repo  # type: ignore[attr-defined]

    async def _punish(self, member: discord.Member, reason: str, cfg: dict) -> None:
        if is_bot_owner(member.id, self.bot.config):  # type: ignore[attr-defined]
            return
        self._offense_counts[member.id] += 1
        ladder = cfg.get("autoMod", {}).get("punishmentLadder", ["warn", "timeout", "kick", "ban"])
        step_idx = min(self._offense_counts[member.id] - 1, len(ladder) - 1)
        action = ladder[step_idx]

        try:
            if action == "timeout":
                await member.timeout(timedelta(minutes=10), reason=f"[AutoMod] {reason}")
            elif action == "kick":
                await member.kick(reason=f"[AutoMod] {reason}")
            elif action == "ban":
                await member.ban(reason=f"[AutoMod] {reason}")
        except discord.HTTPException:
            pass

        self.repo.record_moderation(
            target_id=str(member.id),
            target_username=str(member),
            moderator_id=str(self.bot.user.id if self.bot.user else "automod"),
            moderator_username="Creativethefallen AutoMod",
            action=action if action in ("warn", "timeout", "kick", "ban") else "automod_action",
            reason=f"[AutoMod] {reason}",
            source="automod",
        )

        ch_id = cfg.get("modLogChannelId")
        if ch_id and str(ch_id).isdigit():
            ch = member.guild.get_channel(int(ch_id))
            if isinstance(ch, discord.TextChannel):
                try:
                    await ch.send(
                        embed=fallen_embed(
                            f"AutoMod: {action.upper()}",
                            f"**Member:** {member.mention} (`{member.id}`)\n**Reason:** {reason}",
                            color=AMBER,
                        )
                    )
                except discord.HTTPException:
                    pass

    @commands.Cog.listener()
    async def on_message(self, message: discord.Message) -> None:
        if message.author.bot or not message.guild or not isinstance(message.author, discord.Member):
            return
        if is_bot_owner(message.author.id, self.bot.config):  # type: ignore[attr-defined]
            return

        cfg = self.repo.get_server_config()
        if not cfg.get("modules", {}).get("automod", True):
            return
        am = cfg.get("autoMod", {})
        if not am.get("enabled", True):
            return

        # Anti-invite
        if am.get("antiInvite", True) and INVITE_REGEX.search(message.content):
            await self._delete_safely(message)
            await self._punish(message.author, "Unauthorized Discord invite link", cfg)
            return

        # Anti-malicious-link (blocked domains list)
        if am.get("antiMaliciousLink", True):
            blocked = {d.lower() for d in am.get("blockedDomains", []) if isinstance(d, str)}
            if blocked:
                for match in URL_REGEX.findall(message.content):
                    host = match.lower()
                    if any(host == b or host.endswith("." + b) for b in blocked):
                        await self._delete_safely(message)
                        await self._punish(message.author, f"Blocked domain detected: {host}", cfg)
                        return

        # Anti-mass-mention
        max_mentions = int(am.get("maxMentionsPerMessage", 5))
        if am.get("antiMassMention", True) and len(message.mentions) >= max_mentions:
            await self._delete_safely(message)
            await self._punish(message.author, f"Mass mention ({len(message.mentions)} mentions)", cfg)
            return

        # Anti-spam (sliding 5s window)
        if am.get("antiSpam", True):
            now = time.monotonic()
            win = self._msg_windows[message.author.id]
            while win and now - win[0] > 5.0:
                win.popleft()
            win.append(now)
            if len(win) >= int(am.get("maxMessagesPer5s", 6)):
                win.clear()
                await self._delete_safely(message)
                await self._punish(message.author, "Message spam detected", cfg)

    @commands.Cog.listener()
    async def on_member_join(self, member: discord.Member) -> None:
        if member.bot:
            return
        cfg = self.repo.get_server_config()
        if not cfg.get("modules", {}).get("automod", True):
            return
        am = cfg.get("autoMod", {})
        if not am.get("enabled", True):
            return

        now = time.monotonic()
        # Anti-raid detection
        if am.get("antiRaid", True):
            self._join_window.append(now)
            while self._join_window and now - self._join_window[0] > 15.0:
                self._join_window.popleft()
            if len(self._join_window) >= int(am.get("raidJoinThreshold", 8)):
                await self._punish(member, "Anti-raid threshold triggered", cfg)
                return

        # Suspiciously new account flag
        min_days = int(am.get("suspiciousAccountDays", 7))
        age_days = (datetime.now(timezone.utc) - member.created_at).days
        if min_days > 0 and age_days < min_days:
            self.repo.record_moderation(
                target_id=str(member.id),
                target_username=str(member),
                moderator_id="automod",
                moderator_username="Creativethefallen AutoMod",
                action="automod_action",
                reason=f"Suspicious new account joined ({age_days} days old)",
                source="automod",
            )

        # Repeated join/leave detection
        jl = self._member_join_leave[member.id]
        jl.append(now)
        while jl and now - jl[0] > 300.0:
            jl.popleft()
        if len(jl) >= int(am.get("repeatedJoinLeaveLimit", 3)):
            await self._punish(member, "Repeated join/leave pattern detected", cfg)

    async def _delete_safely(self, message: discord.Message) -> None:
        try:
            await message.delete()
        except discord.HTTPException:
            pass


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(AutoModCog(bot))
