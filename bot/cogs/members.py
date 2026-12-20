"""Member lifecycle, welcome/goodbye, verification, activity tracking, and Firestore sync."""

from __future__ import annotations

import discord
from discord import app_commands
from discord.ext import commands

from services.embeds import EMERALD, fallen_embed
from services.permissions import bot_owner_only


class MembersCog(commands.Cog):
    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    @property
    def repo(self):
        return self.bot.repo  # type: ignore[attr-defined]

    def _resolve_rank_for_member(self, member: discord.Member, ranks: list[dict]) -> dict:
        role_ids = {str(r.id) for r in member.roles}
        for r in ranks:
            mapped = r.get("discordRoleId")
            if mapped and str(mapped) in role_ids:
                return r
        return next(
            (r for r in ranks if r.get("rankId") == "wanderer"),
            {
                "rankId": "wanderer",
                "name": "Wanderer",
                "color": "#A1A1AA",
                "position": 13,
            },
        )

    def sync_single_member(self, member: discord.Member, ranks: list[dict] | None = None) -> None:
        if member.bot:
            return
        # ONE-WAY DISCORD -> WEBSITE SYNC:
        # Mirror each member's current Discord role onto the website/Firebase while
        # preserving all wins/losses/points/achievements. NEVER modifies Discord roles.
        rank_list = ranks if ranks is not None else self.repo.get_ranks()
        rank = self._resolve_rank_for_member(member, rank_list)
        avatar_url = member.display_avatar.url if member.display_avatar else None
        payload = {
            "username": member.name,
            "displayName": member.display_name,
            "avatarUrl": avatar_url,
            "discordRoleIds": [str(r.id) for r in member.roles],
            "rankId": rank.get("rankId", "wanderer"),
            "rankName": rank.get("name", "Wanderer"),
            "rankColor": rank.get("color", "#A1A1AA"),
            "rankPosition": int(rank.get("position", 13)),
            "joinDate": member.joined_at.isoformat() if member.joined_at else None,
            "isActive": True,
        }
        self.repo.upsert_member(str(member.id), payload)
        if rank.get("isStaffTitle") or int(rank.get("position", 99)) <= 6:
            self.repo.upsert_staff(
                str(member.id),
                {
                    "username": member.display_name,
                    "avatarUrl": avatar_url,
                    "rankId": rank.get("rankId", "moderator"),
                    "rankName": rank.get("name", "Moderator"),
                    "rankColor": rank.get("color", "#A855F7"),
                    "rankPosition": int(rank.get("position", 5)),
                    "roleSummary": "View-Only Website Access",
                },
            )
        else:
            self.repo.db.collection("staff").document(str(member.id)).delete()

    @commands.Cog.listener()
    async def on_member_join(self, member: discord.Member) -> None:
        if member.bot:
            return
        cfg = self.repo.get_server_config()
        self.sync_single_member(member)
        self.repo.log_activity(
            event_type="member_join",
            summary=f"{member.display_name} joined The Fallens Discord server.",
            target_id=str(member.id),
        )

        # MANUAL ROLE POLICY: Bot never automatically adds or removes Discord roles on join.

        # Welcome message
        welcome_ch_id = cfg.get("welcomeChannelId")
        if welcome_ch_id and str(welcome_ch_id).isdigit():
            ch = member.guild.get_channel(int(welcome_ch_id))
            if isinstance(ch, discord.TextChannel):
                tmpl = cfg.get("welcomeMessageTemplate") or "Welcome to **The Fallens**, {user}."
                text = tmpl.replace("{user}", member.mention).replace("{username}", member.display_name)
                try:
                    await ch.send(embed=fallen_embed("Welcome to The Fallens", text))
                except discord.HTTPException:
                    pass

    @commands.Cog.listener()
    async def on_member_remove(self, member: discord.Member) -> None:
        if member.bot:
            return
        cfg = self.repo.get_server_config()
        self.repo.mark_member_left(str(member.id))
        self.repo.log_activity(
            event_type="member_leave",
            summary=f"{member.display_name} left The Fallens Discord server.",
            target_id=str(member.id),
        )
        goodbye_ch_id = cfg.get("goodbyeChannelId")
        if goodbye_ch_id and str(goodbye_ch_id).isdigit():
            ch = member.guild.get_channel(int(goodbye_ch_id))
            if isinstance(ch, discord.TextChannel):
                tmpl = cfg.get("goodbyeMessageTemplate") or "{username} has departed from **The Fallens**."
                text = tmpl.replace("{username}", member.display_name)
                try:
                    await ch.send(embed=fallen_embed("Member Departed", text))
                except discord.HTTPException:
                    pass

    @commands.Cog.listener()
    async def on_member_update(self, before: discord.Member, after: discord.Member) -> None:
        if after.bot:
            return
        if before.roles != after.roles or before.display_name != after.display_name:
            self.sync_single_member(after)

    @commands.Cog.listener()
    async def on_message(self, message: discord.Message) -> None:
        if message.author.bot or not message.guild:
            return
        self.repo.increment_activity(str(message.author.id), messages=1)

    @app_commands.command(name="verify", description="Mark a clan member verified in Firebase (Bot Owner only; no auto role changes)")
    @bot_owner_only()
    async def verify(self, interaction: discord.Interaction, member: discord.Member) -> None:
        # MANUAL ROLE POLICY: Never add/remove Discord roles automatically.
        self.repo.upsert_member(str(member.id), {"verified": True, "username": member.name, "displayName": member.display_name})
        self.repo.log_admin(actor_id=str(interaction.user.id), action="VERIFY_MEMBER", target=str(member.id))
        await interaction.response.send_message(embed=fallen_embed("Member Verified", f"{member.mention} is now verified in Firebase. (Roles remain manual-only.)", color=EMERALD), ephemeral=True)

    @app_commands.command(name="syncmembers", description="Synchronize all guild members to Firebase (Bot Owner only)")
    @bot_owner_only()
    async def syncmembers(self, interaction: discord.Interaction) -> None:
        if not interaction.guild:
            return
        await interaction.response.defer(ephemeral=True)
        ranks = self.repo.get_ranks()
        count = 0
        for member in interaction.guild.members:
            if member.bot:
                continue
            self.sync_single_member(member, ranks)
            count += 1
        await interaction.followup.send(f"Synchronized **{count}** The Fallens members with Firebase.", ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(MembersCog(bot))
