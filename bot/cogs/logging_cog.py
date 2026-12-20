"""Bot logging & member/voice event tracking cog."""

from __future__ import annotations

import time
import discord
from discord.ext import commands


class LoggingCog(commands.Cog):
    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot
        self._voice_joined: dict[int, float] = {}

    @property
    def repo(self):
        return self.bot.repo  # type: ignore[attr-defined]

    @commands.Cog.listener()
    async def on_voice_state_update(
        self,
        member: discord.Member,
        before: discord.VoiceState,
        after: discord.VoiceState,
    ) -> None:
        if member.bot:
            return
        if before.channel is None and after.channel is not None:
            self._voice_joined[member.id] = time.monotonic()
        elif before.channel is not None and after.channel is None:
            started = self._voice_joined.pop(member.id, None)
            if started is not None:
                minutes = int((time.monotonic() - started) / 60)
                if minutes > 0:
                    self.repo.increment_activity(str(member.id), voice_minutes=minutes)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(LoggingCog(bot))
