"""Clan information slash commands (/claninfo, /clanstats, /rules, /leader, /staff, /members, /rank, /socials, /announcements)."""

from __future__ import annotations

import discord
from discord import app_commands
from discord.ext import commands

from services.embeds import fallen_embed


class ClanCog(commands.Cog):
    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    @property
    def repo(self):
        return self.bot.repo  # type: ignore[attr-defined]

    @app_commands.command(name="claninfo", description="View official The Fallens clan information")
    async def claninfo(self, interaction: discord.Interaction) -> None:
        cfg = self.repo.get_server_config()
        embed = fallen_embed(
            f"{cfg.get('clanName', 'The Fallens')} {cfg.get('clanTag', '[FALLENS]')}",
            cfg.get("clanDescription", "One Clan. One Ecosystem."),
        )
        embed.add_field(name="Ranking", value=cfg.get("clanRankingLabel", "Unranked"), inline=True)
        embed.add_field(name="Official Bot", value="Creativethefallen", inline=True)
        await interaction.response.send_message(embed=embed)

    @app_commands.command(name="clanstats", description="View live The Fallens clan statistics from Firebase")
    async def clanstats(self, interaction: discord.Interaction) -> None:
        s = self.repo.get_clan_stats()
        embed = fallen_embed("The Fallens Competitive Stats", "Live data from Firebase Cloud Firestore.")
        embed.add_field(name="Total Members", value=str(s["totalMembers"]), inline=True)
        embed.add_field(name="Active", value=str(s["activeMembers"]), inline=True)
        embed.add_field(name="Win Rate", value=f"{s['winRate']:.1f}%", inline=True)
        embed.add_field(name="Wins", value=str(s["wins"]), inline=True)
        embed.add_field(name="Losses", value=str(s["losses"]), inline=True)
        embed.add_field(name="Verified Matches", value=str(s["totalMatches"]), inline=True)
        await interaction.response.send_message(embed=embed)

    @app_commands.command(name="rules", description="Display The Fallens clan rules")
    async def rules(self, interaction: discord.Interaction) -> None:
        cfg = self.repo.get_server_config()
        rules_list = cfg.get("rules", [])
        if not rules_list:
            await interaction.response.send_message(embed=fallen_embed("The Fallens Rules", "No rules configured yet."))
            return
        desc = "\n\n".join(f"**{i + 1}. {r.get('title')}**\n{r.get('description')}" for i, r in enumerate(rules_list))
        await interaction.response.send_message(embed=fallen_embed("The Fallens Rules", desc[:4000]))

    @app_commands.command(name="leader", description="Display the current The Fallens Leader and Founder")
    async def leader(self, interaction: discord.Interaction) -> None:
        snaps = self.repo.db.collection("members").where("rankPosition", "<=", 3).stream()
        leaders = [s.to_dict() for s in snaps]
        if not leaders:
            await interaction.response.send_message(embed=fallen_embed("The Fallens Leadership", "No Founder/Leader records synced yet."))
            return
        lines = [f"• **{m.get('rankName')}** — {m.get('displayName', m.get('username'))}" for m in sorted(leaders, key=lambda x: x.get("rankPosition", 99))]
        await interaction.response.send_message(embed=fallen_embed("The Fallens Leadership", "\n".join(lines)))

    @app_commands.command(name="members", description="View The Fallens member count summary")
    async def members(self, interaction: discord.Interaction) -> None:
        s = self.repo.get_clan_stats()
        await interaction.response.send_message(
            embed=fallen_embed("The Fallens Roster Summary", f"**Registered:** {s['totalMembers']}\n**Active:** {s['activeMembers']}")
        )

    @app_commands.command(name="rank", description="Check a member's clan rank and competitive stats")
    async def rank(self, interaction: discord.Interaction, member: discord.Member | None = None) -> None:
        target = member or interaction.user
        rec = self.repo.get_member(str(target.id))
        if not rec:
            await interaction.response.send_message("No Firebase profile found for that member yet.", ephemeral=True)
            return
        embed = fallen_embed(f"{rec.get('displayName', target.display_name)} — {rec.get('rankName', 'Recruit')}")
        embed.add_field(name="Points", value=str(rec.get("points", 0)), inline=True)
        embed.add_field(name="W / L", value=f"{rec.get('wins', 0)} / {rec.get('losses', 0)}", inline=True)
        embed.add_field(name="Win Rate", value=f"{float(rec.get('winRate', 0)):.1f}%", inline=True)
        embed.add_field(name="Streak", value=f"{rec.get('currentStreak', 0)} (Best: {rec.get('bestStreak', 0)})", inline=True)
        await interaction.response.send_message(embed=embed)

    @app_commands.command(name="socials", description="View official The Fallens social links")
    async def socials(self, interaction: discord.Interaction) -> None:
        cfg = self.repo.get_server_config()
        socials = cfg.get("socials", {})
        if not socials:
            await interaction.response.send_message(embed=fallen_embed("The Fallens Socials", "No socials configured yet."))
            return
        lines = [f"• **{k.title()}**: {v}" for k, v in socials.items()]
        await interaction.response.send_message(embed=fallen_embed("The Fallens Socials", "\n".join(lines)))

    @app_commands.command(name="announcements", description="Show the latest The Fallens announcements")
    async def announcements(self, interaction: discord.Interaction) -> None:
        items = self.repo.get_announcements(limit=5)
        if not items:
            await interaction.response.send_message(embed=fallen_embed("Announcements", "No announcements published yet."))
            return
        desc = "\n\n".join(f"**[{a.get('category', 'General')}] {a.get('title')}**\n{a.get('description', '')[:180]}" for a in items)
        await interaction.response.send_message(embed=fallen_embed("Latest Announcements", desc[:4000]))


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(ClanCog(bot))
