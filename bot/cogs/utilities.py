"""Utility slash commands (/help, /userinfo, /serverinfo, /avatar, /ping, /poll, /announce, /embed, /remind, /role, /serverstats, /suggest)."""

from __future__ import annotations

import asyncio
import uuid
import discord
from discord import app_commands
from discord.ext import commands

from database.repositories import utc_now_iso
from services.embeds import EMERALD, fallen_embed
from services.permissions import bot_owner_only, bot_owner_or_leadership


class UtilitiesCog(commands.Cog):
    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    @property
    def repo(self):
        return self.bot.repo  # type: ignore[attr-defined]

    @app_commands.command(name="help", description="List Creativethefallen slash commands")
    async def help_cmd(self, interaction: discord.Interaction) -> None:
        embed = fallen_embed("Creativethefallen Commands", "The Fallens official Discord bot commands:")
        embed.add_field(
            name="Clan Info",
            value="`/claninfo` `/clanstats` `/rules` `/leader` `/staff` `/members` `/rank` `/socials` `/announcements` `/apply`",
            inline=False,
        )
        embed.add_field(
            name="Utilities",
            value="`/help` `/userinfo` `/serverinfo` `/avatar` `/ping` `/poll` `/remind` `/serverstats` `/suggest` `/report` `/warnings` `/modhistory`",
            inline=False,
        )
        embed.add_field(
            name="Bot Owner Only",
            value="`/ban` `/unban` `/kick` `/timeout` `/untimeout` `/warn` `/clear` `/lock` `/unlock` `/slowmode` `/verify` `/syncmembers` `/announce` `/embed` `/role`",
            inline=False,
        )
        await interaction.response.send_message(embed=embed, ephemeral=True)

    @app_commands.command(name="ping", description="Check Creativethefallen latency")
    async def ping(self, interaction: discord.Interaction) -> None:
        ms = round(self.bot.latency * 1000)
        await interaction.response.send_message(embed=fallen_embed("Pong", f"Gateway Latency: **{ms} ms**", color=EMERALD), ephemeral=True)

    @app_commands.command(name="avatar", description="Display a member's Discord avatar")
    async def avatar(self, interaction: discord.Interaction, member: discord.Member | None = None) -> None:
        target = member or interaction.user
        embed = fallen_embed(f"{target.display_name}'s Avatar")
        embed.set_image(url=target.display_avatar.url)
        await interaction.response.send_message(embed=embed)

    @app_commands.command(name="userinfo", description="Show Discord account info for a member")
    async def userinfo(self, interaction: discord.Interaction, member: discord.Member | None = None) -> None:
        target = member or interaction.user
        embed = fallen_embed(f"User Info — {target.display_name}")
        embed.set_thumbnail(url=target.display_avatar.url)
        embed.add_field(name="Discord ID", value=f"`{target.id}`", inline=True)
        embed.add_field(name="Created", value=target.created_at.strftime("%Y-%m-%d"), inline=True)
        if isinstance(target, discord.Member) and target.joined_at:
            embed.add_field(name="Joined", value=target.joined_at.strftime("%Y-%m-%d"), inline=True)
        await interaction.response.send_message(embed=embed)

    @app_commands.command(name="serverinfo", description="Display The Fallens Discord server information")
    async def serverinfo(self, interaction: discord.Interaction) -> None:
        g = interaction.guild
        if not g:
            return
        embed = fallen_embed(g.name, f"Server ID: `{g.id}`")
        embed.add_field(name="Members", value=str(g.member_count or 0), inline=True)
        embed.add_field(name="Channels", value=str(len(g.channels)), inline=True)
        embed.add_field(name="Roles", value=str(len(g.roles)), inline=True)
        await interaction.response.send_message(embed=embed)

    @app_commands.command(name="serverstats", description="Live guild and clan stats summary")
    async def serverstats(self, interaction: discord.Interaction) -> None:
        g = interaction.guild
        if not g:
            return
        s = self.repo.get_clan_stats()
        embed = fallen_embed("Server & Clan Statistics")
        embed.add_field(name="Discord Members", value=str(g.member_count or 0), inline=True)
        embed.add_field(name="Registered in Portal", value=str(s["totalMembers"]), inline=True)
        embed.add_field(name="Clan Win Rate", value=f"{s['winRate']:.1f}%", inline=True)
        await interaction.response.send_message(embed=embed)

    @app_commands.command(name="poll", description="Create a quick yes/no poll")
    async def poll(self, interaction: discord.Interaction, question: str) -> None:
        embed = fallen_embed("Clan Poll", question)
        await interaction.response.send_message(embed=embed)
        msg = await interaction.original_response()
        await msg.add_reaction("👍")
        await msg.add_reaction("👎")

    @app_commands.command(name="suggest", description="Submit a suggestion for The Fallens")
    async def suggest(self, interaction: discord.Interaction, suggestion: str) -> None:
        self.repo.log_activity(
            event_type="system",
            actor_id=str(interaction.user.id),
            actor_name=interaction.user.display_name,
            summary=f"Suggestion from {interaction.user.display_name}: {suggestion[:220]}",
        )
        await interaction.response.send_message("Your suggestion has been logged for review.", ephemeral=True)

    @app_commands.command(name="remind", description="Set a personal reminder in minutes")
    async def remind(self, interaction: discord.Interaction, minutes: int, message: str) -> None:
        safe_min = max(1, min(minutes, 1440))
        await interaction.response.send_message(f"Reminder set for **{safe_min}** minute(s).", ephemeral=True)

        async def _fire():
            await asyncio.sleep(safe_min * 60)
            try:
                await interaction.followup.send(f"⏰ Reminder for {interaction.user.mention}: {message}")
            except discord.HTTPException:
                pass

        asyncio.create_task(_fire())

    @app_commands.command(name="announce", description="Publish an announcement to Discord and the website (Bot Owner / Founder / Leader / Co Leader)")
    @bot_owner_or_leadership()
    async def announce(
        self,
        interaction: discord.Interaction,
        title: str,
        description: str,
        category: str = "General",
        pinned: bool = False,
    ) -> None:
        if not interaction.guild:
            return
        cfg = self.repo.get_server_config()
        ch_id = cfg.get("announcementChannelId")
        target_ch = (
            interaction.guild.get_channel(int(ch_id))
            if ch_id and str(ch_id).isdigit()
            else interaction.channel
        )
        embed = fallen_embed(f"[{category}] {title}", description)
        msg_id = None
        if isinstance(target_ch, discord.TextChannel):
            sent = await target_ch.send(embed=embed)
            msg_id = str(sent.id)

        if cfg.get("syncDiscordAnnouncementsToWeb", True):
            ann_id = f"ann_{uuid.uuid4().hex[:12]}"
            now = utc_now_iso()
            self.repo.record_announcement(
                {
                    "announcementId": ann_id,
                    "title": title,
                    "description": description,
                    "category": category,
                    "authorId": str(interaction.user.id),
                    "authorName": interaction.user.display_name,
                    "authorAvatarUrl": interaction.user.display_avatar.url if interaction.user.display_avatar else None,
                    "pinned": pinned,
                    "publishedToDiscord": True,
                    "discordMessageId": msg_id,
                    "discordChannelId": str(target_ch.id) if target_ch else None,
                    "source": "discord",
                    "createdAt": now,
                    "updatedAt": now,
                }
            )
        await interaction.response.send_message("Announcement published and synced with the website.", ephemeral=True)

    @app_commands.command(name="embed", description="Send a custom The Fallens branded embed (Bot Owner only)")
    @bot_owner_only()
    async def embed_cmd(self, interaction: discord.Interaction, title: str, description: str) -> None:
        if isinstance(interaction.channel, discord.TextChannel):
            await interaction.channel.send(embed=fallen_embed(title, description))
        await interaction.response.send_message("Embed sent.", ephemeral=True)

    @app_commands.command(name="role", description="Disabled — roles are manual-only and cannot be modified by the bot")
    @bot_owner_only()
    async def role_cmd(
        self,
        interaction: discord.Interaction,
        member: discord.Member,
        role: discord.Role,
        action: str = "add",
    ) -> None:
        await interaction.response.send_message(
            embed=fallen_embed(
                "Manual Role Policy",
                "Automatic Discord role addition/removal by the bot is disabled. Update clan roles manually in Discord or on the website.",
            ),
            ephemeral=True,
        )


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(UtilitiesCog(bot))
