"""Crimson-and-obsidian FALLEN branded Discord embeds."""

from __future__ import annotations

from datetime import datetime, timezone
import discord

CRIMSON = discord.Color.from_rgb(220, 20, 60)
OBSIDIAN = discord.Color.from_rgb(18, 18, 25)
EMERALD = discord.Color.from_rgb(16, 185, 129)
AMBER = discord.Color.from_rgb(245, 158, 11)


def fallen_embed(
    title: str,
    description: str = "",
    *,
    color: discord.Color = CRIMSON,
) -> discord.Embed:
    embed = discord.Embed(
        title=title,
        description=description,
        color=color,
        timestamp=datetime.now(timezone.utc),
    )
    embed.set_footer(text="The Fallens • Creativethefallen — One Clan. One Ecosystem.")
    return embed
