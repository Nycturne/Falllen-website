"""Pure statistics helpers matching website/lib/stats.ts."""

from __future__ import annotations


def compute_win_rate(wins: int, total_matches: int) -> float:
    if total_matches <= 0:
        return 0.0
    safe_wins = max(0, min(wins, total_matches))
    return round((safe_wins / total_matches) * 100.0, 2)
