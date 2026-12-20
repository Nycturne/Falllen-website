"""Staff information cog (/staff)."""

from __future__ import annotations

import discord
from discord import app_commands
from discord.ext import commands

from services.embeds import fallen_embed


class StaffCog(commands.Cog):
    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    @property
    def repo(self):
        return self.bot.repo  # type: ignore[attr-defined]

    @app_commands.command(name="staff", description="List The Fallens clan staff synced from Firebase")
    async def staff(self, interaction: discord.Interaction) -> None:
        snaps = self.repo.db.collection("staff").order_by("rankPosition").limit(25).stream()
        items = [s.to_dict() for s in snaps]
        if not items:
            await interaction.response.send_message(embed=fallen_embed("The Fallens Staff", "No staff records synced yet."))
            return
        lines = [f"• **{m.get('rankName', 'Staff')}** — {m.get('username')}" for m in items]
        await interaction.response.send_message(embed=fallen_embed("The Fallens Staff Roster", "\n".join(lines)))


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(StaffCog(bot))
