"""Creativethefallen — Official Discord Bot for the FALLEN Gaming Clan Ecosystem."""

from __future__ import annotations

import asyncio
import logging
import time
from collections import deque

import discord
from discord import app_commands
from discord.ext import commands, tasks

from config import load_config
from database.firebase_client import FirebaseClient
from database.repositories import FallenRepository, utc_now_iso

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)
log = logging.getLogger("fallen.bot")

COGS = [
    "cogs.moderation",
    "cogs.automod",
    "cogs.members",
    "cogs.clan",
    "cogs.staff",
    "cogs.recruitment",
    "cogs.logging_cog",
    "cogs.utilities",
    "cogs.command_processor",
]


class CreativeTheFallenBot(commands.Bot):
    def __init__(self) -> None:
        self.config = load_config()
        self.started_at = time.monotonic()
        self.recent_errors: deque[dict] = deque(maxlen=25)

        intents = discord.Intents.default()
        intents.members = True
        intents.message_content = True
        intents.voice_states = True

        super().__init__(command_prefix="!", intents=intents, help_command=None)
        self.fb = FirebaseClient(self.config)
        self.repo = FallenRepository(self.fb)

    def record_error(self, source: str, message: str) -> None:
        self.recent_errors.appendleft(
            {"timestamp": utc_now_iso(), "source": source, "message": message[:300]}
        )

    async def setup_hook(self) -> None:
        self.fb.connect()
        for ext in COGS:
            try:
                await self.load_extension(ext)
                log.info("Loaded cog: %s", ext)
            except Exception as exc:
                self.record_error(ext, str(exc))
                log.exception("Failed loading cog %s", ext)

        if self.config.discord_guild_id:
            guild = discord.Object(id=self.config.discord_guild_id)
            self.tree.copy_global_to(guild=guild)
            await self.tree.sync(guild=guild)
            log.info("Synced slash commands to guild %s", self.config.discord_guild_id)
        else:
            await self.tree.sync()
            log.info("Synced global slash commands")

        self.tree.on_error = self.on_app_command_error
        self.heartbeat.start()

    async def on_ready(self) -> None:
        log.info("Creativethefallen online as %s (ID=%s)", self.user, self.user.id if self.user else "?")
        await self.change_presence(
            status=discord.Status.online,
            activity=discord.Activity(type=discord.ActivityType.watching, name="Protecting The Fallens"),
        )
        self._push_heartbeat()

    async def on_app_command_error(
        self, interaction: discord.Interaction, error: app_commands.AppCommandError
    ) -> None:
        # Silently ignore commands owned by the companion bot so we never steal
        # its interaction or pollute recentErrors on the website dashboard.
        if isinstance(error, app_commands.CommandNotFound):
            return
        if (
            isinstance(error, app_commands.CommandInvokeError)
            and isinstance(error.original, discord.NotFound)
            and getattr(error.original, "code", None) == 10062
        ):
            return
        msg = str(error)
        if isinstance(error, app_commands.CheckFailure):
            msg = "Access Denied: Only the verified Bot Owner can execute this command."
        else:
            self.record_error("slash_command", msg)
            log.error("Slash command error: %s", msg)
        try:
            if interaction.response.is_done():
                await interaction.followup.send(msg, ephemeral=True)
            else:
                await interaction.response.send_message(msg, ephemeral=True)
        except discord.HTTPException:
            pass

    def _push_heartbeat(self) -> None:
        try:
            member_count = sum(g.member_count or 0 for g in self.guilds)
            self.repo.write_bot_status(
                {
                    "botName": self.config.bot_name,
                    "online": True,
                    "statusText": "Protecting The Fallens",
                    "uptimeSeconds": int(time.monotonic() - self.started_at),
                    "latencyMs": round(self.latency * 1000) if self.latency else 0,
                    "guildCount": len(self.guilds),
                    "memberCount": member_count,
                    "version": self.config.version,
                    "activeModules": [ext.replace("cogs.", "") for ext in COGS if ext in self.extensions],
                    "recentErrors": list(self.recent_errors),
                }
            )
        except Exception as exc:
            log.error("Heartbeat write failed: %s", exc)

    @tasks.loop(seconds=30.0)
    async def heartbeat(self) -> None:
        if self.is_ready():
            self._push_heartbeat()

    @heartbeat.before_loop
    async def before_heartbeat(self) -> None:
        await self.wait_until_ready()


async def main() -> None:
    bot = CreativeTheFallenBot()
    if not bot.config.discord_bot_token:
        raise RuntimeError("DISCORD_BOT_TOKEN is not set in bot/.env or environment.")
    if not bot.config.has_valid_owner_id:
        log.warning("BOT_OWNER_DISCORD_ID is missing or placeholder — privileged commands will fail closed!")
    async with bot:
        await bot.start(bot.config.discord_bot_token)


if __name__ == "__main__":
    asyncio.run(main())
