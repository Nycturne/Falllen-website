"""Unit tests for Creativethefallen core security and stats helpers."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import BotConfig
from services.permissions import is_bot_owner
from services.stats import compute_win_rate


def _cfg(owner_id: str) -> BotConfig:
    return BotConfig(
        bot_name="Creativethefallen",
        clan_name="FALLEN",
        discord_bot_token="fake-token-for-unit-test",
        discord_guild_id=None,
        bot_owner_discord_id=owner_id,
        firebase_project_id="test-proj",
        firebase_service_account="",
        firebase_service_account_path="",
        allow_bot_restart=False,
    )


def test_bot_owner_only_accepts_exact_configured_id():
    cfg = _cfg("998877665544332211")
    assert is_bot_owner("998877665544332211", cfg) is True
    assert is_bot_owner(998877665544332211, cfg) is True
    assert is_bot_owner("112233445566778899", cfg) is False
    assert is_bot_owner("998877665544332210", cfg) is False


def test_bot_owner_fails_closed_for_placeholder_or_empty():
    assert is_bot_owner("123456789012345678", _cfg("123456789012345678")) is False
    assert is_bot_owner("998877665544332211", _cfg("")) is False


def test_compute_win_rate_handles_zero_and_ratios():
    assert compute_win_rate(0, 0) == 0.0
    assert compute_win_rate(3, 0) == 0.0
    assert compute_win_rate(3, 4) == 75.0
    assert compute_win_rate(2, 3) == 66.67
    assert compute_win_rate(10, 5) == 100.0
