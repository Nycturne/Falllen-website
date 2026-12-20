"""Environment configuration loader for Creativethefallen Discord Bot."""

from __future__ import annotations

import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class BotConfig:
    bot_name: str
    clan_name: str
    discord_bot_token: str
    discord_guild_id: int | None
    bot_owner_discord_id: str
    firebase_project_id: str
    firebase_service_account: str
    firebase_service_account_path: str
    allow_bot_restart: bool
    version: str = "1.0.0"

    @property
    def has_valid_owner_id(self) -> bool:
        return (
            self.bot_owner_discord_id.isdigit()
            and 17 <= len(self.bot_owner_discord_id) <= 20
            and self.bot_owner_discord_id != "123456789012345678"
        )


def load_config() -> BotConfig:
    raw_guild = (os.getenv("DISCORD_GUILD_ID") or "").strip()
    guild_id = int(raw_guild) if raw_guild.isdigit() else None

    return BotConfig(
        bot_name="Creativethefallen",
        clan_name=(os.getenv("NEXT_PUBLIC_CLAN_NAME") or "The Fallens").strip(),
        discord_bot_token=(os.getenv("DISCORD_BOT_TOKEN") or "").strip(),
        discord_guild_id=guild_id,
        bot_owner_discord_id=(os.getenv("BOT_OWNER_DISCORD_ID") or "").strip(),
        firebase_project_id=(os.getenv("FIREBASE_PROJECT_ID") or "").strip(),
        firebase_service_account=(os.getenv("FIREBASE_SERVICE_ACCOUNT") or "").strip(),
        firebase_service_account_path=(os.getenv("FIREBASE_SERVICE_ACCOUNT_PATH") or "").strip(),
        allow_bot_restart=(os.getenv("ALLOW_BOT_RESTART") or "false").strip().lower() == "true",
    )
