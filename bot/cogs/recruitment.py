"""Recruitment application cog (/apply)."""

from __future__ import annotations

import discord
from discord import app_commands
from discord.ext import commands

from services.embeds import EMERALD, fallen_embed


class RecruitmentCog(commands.Cog):
    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    @property
    def repo(self):
        return self.bot.repo  # type: ignore[attr-defined]

    @app_commands.command(name="apply", description="Submit a clan recruitment application to The Fallens")
    async def apply(
        self,
        interaction: discord.Interaction,
        ign: str,
        game_role: str,
        experience: str,
        why_join: str,
    ) -> None:
        app = self.repo.create_recruitment_application(
            applicant_id=str(interaction.user.id),
            applicant_username=str(interaction.user),
            applicant_avatar=interaction.user.display_avatar.url if interaction.user.display_avatar else None,
            answers={
                "In-Game Name": ign[:120],
                "Role / Region": game_role[:120],
                "Experience": experience[:500],
                "Why The Fallens": why_join[:500],
            },
        )
        cfg = self.repo.get_server_config()
        ch_id = cfg.get("recruitmentChannelId")
        if interaction.guild and ch_id and str(ch_id).isdigit():
            ch = interaction.guild.get_channel(int(ch_id))
            if isinstance(ch, discord.TextChannel):
                try:
                    await ch.send(
                        embed=fallen_embed(
                            "New Recruitment Application",
                            f"**Applicant:** {interaction.user.mention}\n**IGN:** {ign}\n**Role:** {game_role}\n**ID:** `{app['applicationId']}`",
                        )
                    )
                except discord.HTTPException:
                    pass
        await interaction.response.send_message(
            embed=fallen_embed("Application Submitted", f"Your application (`{app['applicationId']}`) is now pending Bot Owner review.", color=EMERALD),
            ephemeral=True,
        )


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(RecruitmentCog(bot))
