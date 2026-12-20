"""Strict single-Bot-Owner permission guard for Creativethefallen."""

from __future__ import annotations

import hmac
import discord
from discord import app_commands

from config import BotConfig

# Exact Discord role IDs allowed to publish announcements (/announce) alongside Bot Owner
LEADERSHIP_ROLE_IDS = frozenset(
    {
        1583876876030451843,  # Founder
        1573830013374046299,  # Leader
        1573833692114321459,  # Co Leader
    }
)


def is_bot_owner(user_id: int | str, config: BotConfig) -> bool:
    """
    Constant-time verification against BOT_OWNER_DISCORD_ID.
    Clan Founder, Leader, Admins, Moderators, and Guild Owners do NOT pass this check.
    """
    if not config.has_valid_owner_id:
        return False
    candidate = str(user_id).strip()
    return hmac.compare_digest(candidate, config.bot_owner_discord_id)


def is_leadership_member(member: discord.abc.User | discord.Member) -> bool:
    if not isinstance(member, discord.Member):
        return False
    return any(role.id in LEADERSHIP_ROLE_IDS for role in member.roles)


def bot_owner_only():
    """App-command check restricting execution strictly to the verified Bot Owner."""

    async def predicate(interaction: discord.Interaction) -> bool:
        config: BotConfig = interaction.client.config  # type: ignore[attr-defined]
        if is_bot_owner(interaction.user.id, config):
            return True
        raise app_commands.CheckFailure(
            "Access Denied: This command is restricted exclusively to the verified Bot Owner."
        )

    return app_commands.check(predicate)


def bot_owner_or_leadership():
    """Allows Bot Owner OR Founder / Leader / Co Leader (scoped to /announce)."""

    async def predicate(interaction: discord.Interaction) -> bool:
        config: BotConfig = interaction.client.config  # type: ignore[attr-defined]
        if is_bot_owner(interaction.user.id, config):
            return True
        if is_leadership_member(interaction.user):
            return True
        raise app_commands.CheckFailure(
            "Access Denied: Only the Bot Owner, Founder, Leader, or Co Leader can use this command."
        )

    return app_commands.check(predicate)
