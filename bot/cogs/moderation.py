"""Moderation slash commands cog (strictly Bot-Owner enforced for privileged actions)."""

from __future__ import annotations

from datetime import timedelta
import discord
from discord import app_commands
from discord.ext import commands

from services.embeds import AMBER, CRIMSON, EMERALD, fallen_embed
from services.permissions import bot_owner_only


class ModerationCog(commands.Cog):
    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    @property
    def repo(self):
        return self.bot.repo  # type: ignore[attr-defined]

    async def _send_mod_log(self, guild: discord.Guild, embed: discord.Embed) -> None:
        cfg = self.repo.get_server_config()
        ch_id = cfg.get("modLogChannelId")
        if ch_id and str(ch_id).isdigit():
            ch = guild.get_channel(int(ch_id))
            if isinstance(ch, discord.TextChannel):
                try:
                    await ch.send(embed=embed)
                except discord.HTTPException:
                    pass

    @app_commands.command(name="ban", description="Ban a member from The Fallens (Bot Owner only)")
    @bot_owner_only()
    async def ban(self, interaction: discord.Interaction, member: discord.Member, reason: str = "No reason provided") -> None:
        if not interaction.guild:
            return
        await interaction.guild.ban(member, reason=f"[{interaction.user}] {reason}")
        self.repo.record_moderation(
            target_id=str(member.id),
            target_username=str(member),
            moderator_id=str(interaction.user.id),
            moderator_username=str(interaction.user),
            action="ban",
            reason=reason,
        )
        self.repo.mark_member_left(str(member.id))
        self.repo.log_admin(actor_id=str(interaction.user.id), action="BAN", target=str(member.id), new_value=reason)
        embed = fallen_embed("Member Banned", f"**Target:** {member.mention} (`{member.id}`)\n**Reason:** {reason}")
        await self._send_mod_log(interaction.guild, embed)
        await interaction.response.send_message(embed=embed, ephemeral=True)

    @app_commands.command(name="unban", description="Unban a user by Discord ID (Bot Owner only)")
    @bot_owner_only()
    async def unban(self, interaction: discord.Interaction, user_id: str, reason: str = "Unbanned by Bot Owner") -> None:
        if not interaction.guild or not user_id.isdigit():
            await interaction.response.send_message("Provide a valid numeric Discord user ID.", ephemeral=True)
            return
        user = await self.bot.fetch_user(int(user_id))
        await interaction.guild.unban(user, reason=reason)
        self.repo.record_moderation(
            target_id=str(user.id),
            target_username=str(user),
            moderator_id=str(interaction.user.id),
            moderator_username=str(interaction.user),
            action="unban",
            reason=reason,
        )
        embed = fallen_embed("Member Unbanned", f"**Target:** {user} (`{user.id}`)\n**Reason:** {reason}", color=EMERALD)
        await self._send_mod_log(interaction.guild, embed)
        await interaction.response.send_message(embed=embed, ephemeral=True)

    @app_commands.command(name="kick", description="Kick a member from The Fallens (Bot Owner only)")
    @bot_owner_only()
    async def kick(self, interaction: discord.Interaction, member: discord.Member, reason: str = "No reason provided") -> None:
        if not interaction.guild:
            return
        await member.kick(reason=f"[{interaction.user}] {reason}")
        self.repo.record_moderation(
            target_id=str(member.id),
            target_username=str(member),
            moderator_id=str(interaction.user.id),
            moderator_username=str(interaction.user),
            action="kick",
            reason=reason,
        )
        self.repo.mark_member_left(str(member.id))
        embed = fallen_embed("Member Kicked", f"**Target:** {member} (`{member.id}`)\n**Reason:** {reason}")
        await self._send_mod_log(interaction.guild, embed)
        await interaction.response.send_message(embed=embed, ephemeral=True)

    @app_commands.command(name="timeout", description="Timeout a member in minutes (Bot Owner only)")
    @bot_owner_only()
    async def timeout(self, interaction: discord.Interaction, member: discord.Member, minutes: int, reason: str = "No reason provided") -> None:
        if not interaction.guild:
            return
        safe_min = max(1, min(minutes, 40320))
        await member.timeout(timedelta(minutes=safe_min), reason=reason)
        self.repo.record_moderation(
            target_id=str(member.id),
            target_username=str(member),
            moderator_id=str(interaction.user.id),
            moderator_username=str(interaction.user),
            action="timeout",
            reason=reason,
            duration_seconds=safe_min * 60,
        )
        embed = fallen_embed("Member Timed Out", f"**Target:** {member.mention}\n**Duration:** {safe_min} min\n**Reason:** {reason}", color=AMBER)
        await self._send_mod_log(interaction.guild, embed)
        await interaction.response.send_message(embed=embed, ephemeral=True)

    @app_commands.command(name="untimeout", description="Remove timeout from a member (Bot Owner only)")
    @bot_owner_only()
    async def untimeout(self, interaction: discord.Interaction, member: discord.Member, reason: str = "Timeout lifted") -> None:
        await member.timeout(None, reason=reason)
        self.repo.record_moderation(
            target_id=str(member.id),
            target_username=str(member),
            moderator_id=str(interaction.user.id),
            moderator_username=str(interaction.user),
            action="untimeout",
            reason=reason,
        )
        embed = fallen_embed("Timeout Removed", f"**Target:** {member.mention}\n**Reason:** {reason}", color=EMERALD)
        await interaction.response.send_message(embed=embed, ephemeral=True)

    @app_commands.command(name="warn", description="Warn a member and record in Firebase (Bot Owner only)")
    @bot_owner_only()
    async def warn(self, interaction: discord.Interaction, member: discord.Member, reason: str) -> None:
        self.repo.record_moderation(
            target_id=str(member.id),
            target_username=str(member),
            moderator_id=str(interaction.user.id),
            moderator_username=str(interaction.user),
            action="warn",
            reason=reason,
        )
        embed = fallen_embed("Member Warned", f"**Target:** {member.mention}\n**Reason:** {reason}", color=AMBER)
        if interaction.guild:
            await self._send_mod_log(interaction.guild, embed)
        await interaction.response.send_message(embed=embed, ephemeral=True)

    @app_commands.command(name="warnings", description="View warnings recorded for a member")
    async def warnings(self, interaction: discord.Interaction, member: discord.Member) -> None:
        items = self.repo.get_warnings(str(member.id))
        if not items:
            await interaction.response.send_message(embed=fallen_embed("Warnings", f"No warnings recorded for {member.mention}.", color=EMERALD), ephemeral=True)
            return
        lines = [f"• **{w.get('timestamp', '')[:10]}** — {w.get('reason', 'No reason')}" for w in items[:15]]
        await interaction.response.send_message(
            embed=fallen_embed(f"Warnings for {member.display_name} ({len(items)})", "\n".join(lines), color=AMBER),
            ephemeral=True,
        )

    @app_commands.command(name="clear", description="Bulk delete recent messages (Bot Owner only)")
    @bot_owner_only()
    async def clear(self, interaction: discord.Interaction, amount: int) -> None:
        if not isinstance(interaction.channel, discord.TextChannel):
            await interaction.response.send_message("This command only works in text channels.", ephemeral=True)
            return
        await interaction.response.defer(ephemeral=True)
        safe_amount = max(1, min(amount, 100))
        deleted = await interaction.channel.purge(limit=safe_amount)
        await interaction.followup.send(f"Purged **{len(deleted)}** messages.", ephemeral=True)

    @app_commands.command(name="lock", description="Lock the current channel (Bot Owner only)")
    @bot_owner_only()
    async def lock(self, interaction: discord.Interaction, reason: str = "Channel locked by Bot Owner") -> None:
        if not interaction.guild or not isinstance(interaction.channel, discord.TextChannel):
            return
        await interaction.channel.set_permissions(interaction.guild.default_role, send_messages=False, reason=reason)
        self.repo.record_moderation(
            target_id=str(interaction.channel.id),
            target_username=f"#{interaction.channel.name}",
            moderator_id=str(interaction.user.id),
            moderator_username=str(interaction.user),
            action="lock",
            reason=reason,
        )
        await interaction.response.send_message(embed=fallen_embed("Channel Locked", f"{interaction.channel.mention} is now locked.\n**Reason:** {reason}"))

    @app_commands.command(name="unlock", description="Unlock the current channel (Bot Owner only)")
    @bot_owner_only()
    async def unlock(self, interaction: discord.Interaction, reason: str = "Channel unlocked by Bot Owner") -> None:
        if not interaction.guild or not isinstance(interaction.channel, discord.TextChannel):
            return
        await interaction.channel.set_permissions(interaction.guild.default_role, send_messages=None, reason=reason)
        await interaction.response.send_message(embed=fallen_embed("Channel Unlocked", f"{interaction.channel.mention} has been unlocked.", color=EMERALD))

    @app_commands.command(name="slowmode", description="Set slowmode delay in seconds (Bot Owner only)")
    @bot_owner_only()
    async def slowmode(self, interaction: discord.Interaction, seconds: int) -> None:
        if not isinstance(interaction.channel, discord.TextChannel):
            return
        safe_sec = max(0, min(seconds, 21600))
        await interaction.channel.edit(slowmode_delay=safe_sec)
        await interaction.response.send_message(embed=fallen_embed("Slowmode Updated", f"Slowmode set to **{safe_sec}s**.", color=CRIMSON), ephemeral=True)

    @app_commands.command(name="modhistory", description="View moderation history from Firebase")
    async def modhistory(self, interaction: discord.Interaction, member: discord.Member | None = None) -> None:
        history = self.repo.get_moderation_history(str(member.id) if member else None, limit=10)
        if not history:
            await interaction.response.send_message(embed=fallen_embed("Moderation History", "No moderation records found."), ephemeral=True)
            return
        lines = [f"• **{h.get('action', '').upper()}** — `{h.get('targetUsername', h.get('targetDiscordId'))}`: {h.get('reason', '')}" for h in history]
        await interaction.response.send_message(embed=fallen_embed("Moderation History", "\n".join(lines)), ephemeral=True)

    @app_commands.command(name="report", description="Report a member or incident to The Fallens staff")
    async def report(self, interaction: discord.Interaction, member: discord.Member, reason: str) -> None:
        self.repo.record_moderation(
            target_id=str(member.id),
            target_username=str(member),
            moderator_id=str(interaction.user.id),
            moderator_username=str(interaction.user),
            action="report",
            reason=reason,
        )
        embed = fallen_embed("Member Report Filed", f"**Reporter:** {interaction.user.mention}\n**Target:** {member.mention}\n**Reason:** {reason}", color=AMBER)
        if interaction.guild:
            await self._send_mod_log(interaction.guild, embed)
        await interaction.response.send_message("Your report has been securely recorded.", ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(ModerationCog(bot))
